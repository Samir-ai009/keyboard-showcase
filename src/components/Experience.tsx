import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as THREE from "three";

export type Finish = "carbon" | "frost" | "onyx";

export type ChapterState = {
  /** 0..1 across the whole scroll track */
  progress: number;
  /** 0..1 inside the active chapter */
  local: number;
  index: number;
  paused: boolean;
  pressSeq: number;
  pressKey: string;
};

type Rig = {
  pos: [number, number, number];
  look: [number, number, number];
  rotY: number;
  rotX: number;
  lift: number;
  plateLift: number;
  shiftX: number;
  scale: number;
};

const RIGS: Rig[] = [
  { pos: [0, 8.4, 17.8], look: [0, 1.2, 0], rotY: -0.28, rotX: 0.02, lift: 0, plateLift: 0, shiftX: 5.7, scale: 0.63 },
  { pos: [4.6, 9.0, 17.8], look: [0, 1.9, 0], rotY: 0.34, rotX: 0.0, lift: 1.2, plateLift: 0.55, shiftX: -5.7, scale: 0.6 },
  { pos: [-5.8, 7.4, 18.4], look: [0, 1.5, 0], rotY: 0.3, rotX: 0.0, lift: 0.2, plateLift: 3.4, shiftX: 5.8, scale: 0.56 },
  { pos: [0, 7.0, 18.8], look: [0, 1.3, 0], rotY: -0.32, rotX: 0.0, lift: 0, plateLift: 0, shiftX: -5.7, scale: 0.63 },
  { pos: [3.4, 9.2, 17.6], look: [0, 1.2, 0], rotY: 0.36, rotX: 0.03, lift: 0, plateLift: 0, shiftX: 5.7, scale: 0.6 },
  { pos: [0, 7.2, 17.8], look: [0, 1.4, 0], rotY: -0.16, rotX: 0.0, lift: 0.04, plateLift: 0, shiftX: -5.7, scale: 0.63 },
];

const WORLD_UP = new THREE.Vector3(0, 1, 0);

function isStackedViewport(width: number, height: number) {
  const aspect = width / Math.max(height, 1);
  return aspect <= 1 || (width <= 860 && height >= 560);
}

function getCameraPlan(s: ChapterState, width: number, height: number, fovDeg: number) {
  const a = RIGS[s.index];
  const b = RIGS[Math.min(s.index + 1, RIGS.length - 1)];
  const t = THREE.MathUtils.smoothstep(s.local, 0.62, 0.98);
  const aspect = width / Math.max(height, 1);
  const stacked = isStackedViewport(width, height);
  const lx = THREE.MathUtils.lerp(a.look[0], b.look[0], t);
  const ly = THREE.MathUtils.lerp(a.look[1], b.look[1], t);
  const lz = THREE.MathUtils.lerp(a.look[2], b.look[2], t);
  const fit = stacked ? 1.3 : THREE.MathUtils.clamp(1.8 / Math.max(aspect, 0.42), 1.12, 3.6);
  const cx = lx + (THREE.MathUtils.lerp(a.pos[0], b.pos[0], t) - lx) * fit;
  const cy = ly + (THREE.MathUtils.lerp(a.pos[1], b.pos[1], t) - ly) * fit;
  const cz = lz + (THREE.MathUtils.lerp(a.pos[2], b.pos[2], t) - lz) * fit;

  const D = Math.hypot(cx - lx, cy - ly, cz - lz);
  const halfH = D * Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
  const halfW = halfH * aspect;

  if (!stacked) {
    return { stacked, px: cx, py: cy, pz: cz, lx, ly, lz, D, halfW };
  }

  const short = height < 680;
  const textTopPx = height * (short ? 0.4 : 0.45);
  const zoneTop = short ? 56 : 78;
  const zoneBottom = Math.max(zoneTop + 90, textTopPx - (short ? 14 : 20));
  const centerY = (zoneTop + zoneBottom) / 2;
  const ndcY = 1 - (2 * centerY) / height;

  const fwd = new THREE.Vector3(lx - cx, ly - cy, lz - cz).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, WORLD_UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const look = up.multiplyScalar(-ndcY * halfH);

  return {
    stacked,
    px: look.x - fwd.x * D,
    py: look.y - fwd.y * D,
    pz: look.z - fwd.z * D,
    lx: look.x,
    ly: look.y,
    lz: look.z,
    D,
    halfW,
  };
}

const GASKET_BARS: [number, number, number, number][] = (() => {
  const bars: [number, number, number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const x = -7.2 + i * 1.6;
    bars.push([x, 3.02, 1.1, 0.18], [x, -3.02, 1.1, 0.18]);
  }
  for (const z of [1.5, -1.5]) {
    bars.push([8.7, z, 0.18, 1.1], [-8.7, z, 0.18, 1.1]);
  }
  return bars;
})();

const FINISHES: Record<
  Finish,
  { case: number; plate: number; cap: number; capTop: number; rough: number; metal: number }
> = {
  carbon: { case: 0x23262b, plate: 0x1b1e23, cap: 0x1e2126, capTop: 0x363a41, rough: 0.32, metal: 0.72 },
  frost: { case: 0x9a9da4, plate: 0x5c6066, cap: 0xb9bdc4, capTop: 0xe4e6ea, rough: 0.28, metal: 0.85 },
  onyx: { case: 0x0d0e11, plate: 0x121519, cap: 0x0b0c0e, capTop: 0x1a1d22, rough: 0.24, metal: 0.55 },
};

type Key = { x: number; y: number; w: number; legend: string; mod: boolean; space?: boolean };

function buildLayout(): Key[] {
  const keys: Key[] = [];
  const push = (row: string[], y: number, widths: (k: string, i: number) => number) => {
    let x = -8.25;
    row.forEach((k, i) => {
      const w = widths(k, i);
      keys.push({ x: x + w / 2, y, w, legend: k, mod: w > 1 });
      x += w + 0.12;
    });
  };
  const flat = () => 1;
  push(["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "Backspace"], 2.55, (k) =>
    k === "Backspace" ? 1.6 : flat(),
  );
  push(["Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"], 1.4, (k) =>
    k === "Tab" ? 1.3 : k === "\\" ? 1.3 : flat(),
  );
  push(["Caps", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "Enter"], 0.25, (k) =>
    k === "Caps" ? 1.5 : k === "Enter" ? 1.9 : flat(),
  );
  push(["Shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "Shift"], -0.9, (k, i) =>
    k === "Shift" ? (i === 0 ? 1.7 : 1.3) : flat(),
  );
  let x = -8.25;
  const bottom: [string, number][] = [["Ctrl", 1.1], ["Win", 1.1], ["Alt", 1.1], ["", 6.0], ["Alt", 1.1], ["Fn", 1.1], ["Ctrl", 1.1]];
  bottom.forEach(([legend, w]) => {
    if (legend === "") keys.push({ x: x + w / 2, y: -2.05, w, legend: "SPACE", mod: false, space: true });
    else keys.push({ x: x + w / 2, y: -2.05, w, legend, mod: true });
    x += w + 0.12;
  });
  return keys;
}

const ATLAS_COLS = 14;
const ATLAS_ROWS = 8;

function useLegendAtlas(keys: Key[], dark: boolean): THREE.CanvasTexture | null {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const cell = 128;
    const canvas = document.createElement("canvas");
    canvas.width = ATLAS_COLS * cell;
    canvas.height = ATLAS_ROWS * cell;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = dark ? "#1b1e23" : "#e8eaed";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    keys.forEach((k, i) => {
      const col = i % ATLAS_COLS;
      const row = Math.floor(i / ATLAS_COLS) % ATLAS_ROWS;
      const cx = col * cell + cell / 2;
      const cy = row * cell + cell / 2;
      const long = k.legend.length > 3;
      ctx.font = `${long ? 34 : 52}px "IBM Plex Mono", ui-monospace, monospace`;
      ctx.fillText(k.legend, cx, cy);
    });
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, [keys, dark]);
}

const CAP_H = 0.52;

function makeKeycapGeometry(w: number, space: boolean): THREE.BufferGeometry {
  const W = w * 0.92;
  const D = space ? 0.96 : 0.94;
  const g = new RoundedBoxGeometry(W, CAP_H, D, 3, 0.075);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = THREE.MathUtils.smoothstep(y, -CAP_H * 0.3, CAP_H * 0.5);
    pos.setX(i, pos.getX(i) * (1 - 0.2 * k));
    pos.setZ(i, pos.getZ(i) * (1 - 0.22 * k));
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function TopFace({
  w,
  d,
  cellIndex,
  atlas,
}: {
  w: number;
  d: number;
  cellIndex: number;
  atlas: THREE.CanvasTexture;
}) {
  const geo = useMemo(() => {
    const size = Math.min(w * 0.92 * 0.62, d * 0.62);
    const g = new THREE.PlaneGeometry(size, size);
    const col = cellIndex % ATLAS_COLS;
    const row = Math.floor(cellIndex / ATLAS_COLS) % ATLAS_ROWS;
    const u0 = col / ATLAS_COLS;
    const u1 = (col + 1) / ATLAS_COLS;
    const v1 = 1 - row / ATLAS_ROWS;
    const v0 = 1 - (row + 1) / ATLAS_ROWS;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const su = uv.getX(i);
      const sv = uv.getY(i);
      uv.setXY(i, u0 + su * (u1 - u0), v0 + sv * (v1 - v0));
    }
    uv.needsUpdate = true;
    return g;
  }, [w, d, cellIndex]);

  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, CAP_H / 2 + 0.003, 0]}>
      <meshBasicMaterial map={atlas} transparent alphaTest={0.25} toneMapped={false} />
    </mesh>
  );
}

function KeyboardModel({
  state,
  finish,
  onKeyPress,
}: {
  state: RefObject<ChapterState>;
  finish: Finish;
  onKeyPress: (legend: string) => void;
}) {
  const keys = useMemo(buildLayout, []);
  const atlas = useLegendAtlas(keys, finish === "frost");
  const group = useRef<THREE.Group>(null);
  const caps = useRef<THREE.Group>(null);
  const gasket = useRef<THREE.Group>(null);
  const deck = useRef<THREE.Group>(null);
  const interior = useRef<THREE.Group>(null);
  const f = FINISHES[finish];
  const idle = useRef(0);
  const pressAt = useRef<Float32Array>(new Float32Array(keys.length).fill(-10));
  const baseY = useRef<Float32Array>(new Float32Array(keys.length).fill(0.74));
  const seenSeq = useRef(0);

  const capGeos = useMemo(() => {
    const m = new Map<string, THREE.BufferGeometry>();
    keys.forEach((k) => {
      const key = `${k.w}_${k.space ? 1 : 0}`;
      if (!m.has(key)) m.set(key, makeKeycapGeometry(k.w, !!k.space));
    });
    return m;
  }, [keys]);

  const swHousing = useRef<THREE.InstancedMesh>(null);
  const swStemA = useRef<THREE.InstancedMesh>(null);
  const swStemB = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    keys.forEach((k, i) => {
      m.makeTranslation(k.x, 0.48 + 0.11, -k.y);
      swHousing.current?.setMatrixAt(i, m);
      m.makeTranslation(k.x, 0.48 + 0.26, -k.y);
      swStemA.current?.setMatrixAt(i, m);
      swStemB.current?.setMatrixAt(i, m);
    });
    for (const ref of [swHousing, swStemA, swStemB]) {
      if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    }
  }, [keys]);

  const camDir = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame(({ clock, camera, size }, dt) => {
    const s = state.current;
    if (!group.current || !s) return;
    const now = clock.getElapsedTime();

    if (s.pressSeq !== seenSeq.current) {
      seenSeq.current = s.pressSeq;
      const want = s.pressKey.toUpperCase();
      let idx = keys.findIndex((k) => k.legend.toUpperCase() === want);
      if (idx < 0) idx = Math.floor(Math.random() * 50) + 14;
      pressAt.current[idx] = now;
    }

    const a = RIGS[s.index];
    const b = RIGS[Math.min(s.index + 1, RIGS.length - 1)];
    const t = THREE.MathUtils.smoothstep(s.local, 0.62, 0.98);
    const swing = Math.sin(t * Math.PI);
    const dir = s.index % 2 === 0 ? 1 : -1;

    camera.getWorldDirection(camDir);
    rightVec.crossVectors(camDir, upVec).normalize();
    const aspect = size.width / Math.max(size.height, 1);
    const stacked = isStackedViewport(size.width, size.height);
    const fov = (camera as THREE.PerspectiveCamera).fov || 40;
    const plan = getCameraPlan(s, size.width, size.height, fov);

    let targetScale: number;
    if (stacked) {
      const short = size.height < 680;
      const textTopPx = size.height * (short ? 0.4 : 0.45);
      const zoneTop = short ? 56 : 78;
      const zoneBottom = Math.max(zoneTop + 90, textTopPx - (short ? 14 : 20));
      const zoneH = zoneBottom - zoneTop;
      const widthFrac = short ? 0.84 : size.width >= 600 ? 0.84 : 0.88;
      const targetW = Math.min(size.width * widthFrac, zoneH * (short ? 2.4 : 2.75));
      const baseRot = THREE.MathUtils.lerp(a.rotY, b.rotY, t) + swing * dir * 1.45;
      const projW = 17.8 * Math.abs(Math.cos(baseRot)) + 6.3 * Math.abs(Math.sin(baseRot));
      targetScale = THREE.MathUtils.clamp(((targetW / size.width) * (2 * plan.halfW)) / projW, 0.15, 1.3);
      group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 0, 8, dt);
      group.current.position.z = THREE.MathUtils.damp(group.current.position.z, 0, 8, dt);
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, swing * 0.2, 8, dt);
    } else {
      const frac = aspect < 1.45 ? 0.475 : 0.47;
      const rawShift = THREE.MathUtils.lerp(a.shiftX, b.shiftX, t);
      const sign = (rawShift || 1) >= 0 ? 1 : -1;
      const shiftX = sign * plan.halfW * frac;
      targetScale = THREE.MathUtils.lerp(a.scale, b.scale, t) * (size.height < 560 ? 0.92 : aspect < 1.45 ? 0.92 : 1);
      group.current.position.x = THREE.MathUtils.damp(group.current.position.x, rightVec.x * shiftX, 8, dt);
      group.current.position.z = THREE.MathUtils.damp(group.current.position.z, rightVec.z * shiftX, 8, dt);
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, swing * 0.65, 8, dt);
    }
    const sc = THREE.MathUtils.damp(group.current.scale.x, targetScale, 8, dt);
    group.current.scale.setScalar(sc);

    const lift = THREE.MathUtils.lerp(a.lift, b.lift, t);
    const plateLift = THREE.MathUtils.lerp(a.plateLift, b.plateLift, t);
    if (gasket.current) gasket.current.visible = plateLift > 0.15;
    if (interior.current) interior.current.visible = plateLift > 0.8;
    if (deck.current) {
      deck.current.position.y = THREE.MathUtils.damp(deck.current.position.y, plateLift, 5, dt);
    }
    if (caps.current) {
      caps.current.children.forEach((child, i) => {
        const stagger = ((i * 37) % 100) / 100;
        const target = plateLift + lift * (0.55 + stagger * 0.9);
        baseY.current[i] = THREE.MathUtils.damp(baseY.current[i], 0.74 + target, 6, dt);
        const pt = now - pressAt.current[i];
        const dip = pt >= 0 && pt < 0.5 ? -0.14 * Math.exp(-pt * 13) : 0;
        child.position.y = baseY.current[i] + dip;
      });
    }
    const spin = s.paused ? 0 : 0.06;
    idle.current += dt * spin;
    const baseRotY = THREE.MathUtils.lerp(a.rotY, b.rotY, t);
    group.current.rotation.y = THREE.MathUtils.damp(
      group.current.rotation.y,
      baseRotY + swing * dir * 1.45 + Math.sin(idle.current) * 0.05,
      7,
      dt,
    );
    group.current.rotation.x = THREE.MathUtils.damp(
      group.current.rotation.x,
      THREE.MathUtils.lerp(a.rotX, b.rotX, t) - swing * 0.26,
      7,
      dt,
    );
    group.current.rotation.z = THREE.MathUtils.damp(
      group.current.rotation.z,
      swing * dir * -0.09,
      7,
      dt,
    );
  });

  return (
    <group ref={group} position={[0, 0, 0]}>
      {/* CNC case shell + raised bezel rim, stays put when the deck lifts */}
      <group>
        <RoundedBox args={[17.8, 1.05, 6.3]} radius={0.16} smoothness={4} castShadow receiveShadow position={[0, -0.36, 0]}>
          <meshStandardMaterial color={f.case} roughness={f.rough} metalness={f.metal} />
        </RoundedBox>
        <RoundedBox args={[17.8, 0.26, 0.28]} radius={0.05} smoothness={3} castShadow receiveShadow position={[0, 0.24, 3.01]}>
          <meshStandardMaterial color={f.case} roughness={f.rough * 0.85} metalness={f.metal} />
        </RoundedBox>
        <RoundedBox args={[17.8, 0.26, 0.28]} radius={0.05} smoothness={3} castShadow receiveShadow position={[0, 0.24, -3.01]}>
          <meshStandardMaterial color={f.case} roughness={f.rough * 0.85} metalness={f.metal} />
        </RoundedBox>
        <RoundedBox args={[0.28, 0.26, 5.74]} radius={0.05} smoothness={3} castShadow receiveShadow position={[8.76, 0.24, 0]}>
          <meshStandardMaterial color={f.case} roughness={f.rough * 0.85} metalness={f.metal} />
        </RoundedBox>
        <RoundedBox args={[0.28, 0.26, 5.74]} radius={0.05} smoothness={3} castShadow receiveShadow position={[-8.76, 0.24, 0]}>
          <meshStandardMaterial color={f.case} roughness={f.rough * 0.85} metalness={f.metal} />
        </RoundedBox>
        {/* machined front badge + accent LED bar */}
        <RoundedBox args={[2.3, 0.24, 0.05]} radius={0.02} position={[-6.4, -0.38, 3.15]}>
          <meshStandardMaterial color={0xc8ccd2} roughness={0.28} metalness={0.92} />
        </RoundedBox>
        <mesh position={[7.1, -0.42, 3.155]}>
          <boxGeometry args={[1.4, 0.05, 0.02]} />
          <meshStandardMaterial color={0xff5a1f} emissive={0xff5a1f} emissiveIntensity={1.6} />
        </mesh>
        {[[-7.3, -2.3], [7.3, -2.3], [-7.3, 2.3], [7.3, 2.3]].map(([fx, fz], i) => (
          <mesh key={i} position={[fx, -0.9, fz]}>
            <cylinderGeometry args={[0.36, 0.38, 0.1, 20]} />
            <meshStandardMaterial color={0x101113} roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* poron case foam + brass weight sitting on the case floor */}
      <group ref={interior} visible={false}>
        <mesh receiveShadow position={[0, 0.175, 0]}>
          <boxGeometry args={[17.2, 0.03, 5.7]} />
          <meshStandardMaterial color={0x232622} roughness={0.95} metalness={0} />
        </mesh>
        <RoundedBox args={[14.4, 0.13, 4.2]} radius={0.03} smoothness={3} castShadow receiveShadow position={[0, 0.255, 0]}>
          <meshStandardMaterial color={0xd4b164} roughness={0.24} metalness={0.85} />
        </RoundedBox>
        <mesh position={[0, 0.255, 2.11]}>
          <boxGeometry args={[11.5, 0.045, 0.02]} />
          <meshStandardMaterial color={0xff5a1f} roughness={0.4} metalness={0.3} />
        </mesh>
      </group>
      {/* floating deck: plate, gaskets and instanced hot-swap switches */}
      <group ref={deck}>
        <RoundedBox args={[17.16, 0.16, 5.66]} radius={0.03} smoothness={2} receiveShadow position={[0, 0.4, 0]}>
          <meshStandardMaterial color={f.plate} roughness={0.32} metalness={0.55} />
        </RoundedBox>
        <group ref={gasket} visible={false}>
          {GASKET_BARS.map(([x, z, w, d], i) => (
            <mesh key={i} position={[x, 0.2, z]}>
              <boxGeometry args={[w, 0.14, d]} />
              <meshStandardMaterial color={0x9e3a12} roughness={0.9} metalness={0} />
            </mesh>
          ))}
        </group>
        <instancedMesh ref={swHousing} args={[undefined, undefined, keys.length]} castShadow receiveShadow>
          <boxGeometry args={[0.66, 0.22, 0.66]} />
          <meshStandardMaterial color={0x2a2e35} roughness={0.35} metalness={0.2} />
        </instancedMesh>
        <instancedMesh ref={swStemA} args={[undefined, undefined, keys.length]}>
          <boxGeometry args={[0.25, 0.1, 0.08]} />
          <meshStandardMaterial color={0xff5a1f} roughness={0.4} />
        </instancedMesh>
        <instancedMesh ref={swStemB} args={[undefined, undefined, keys.length]}>
          <boxGeometry args={[0.08, 0.1, 0.25]} />
          <meshStandardMaterial color={0xff5a1f} roughness={0.4} />
        </instancedMesh>
      </group>
      <group ref={caps}>
        {keys.map((k, i) => (
          <group
            key={i}
            position={[k.x, 0.74, -k.y]}
            onPointerDown={(e) => {
              e.stopPropagation();
              onKeyPress(k.legend);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "";
            }}
          >
            <mesh geometry={capGeos.get(`${k.w}_${k.space ? 1 : 0}`)} castShadow receiveShadow>
              <meshStandardMaterial
                color={k.mod ? f.cap : f.capTop}
                roughness={0.46}
                metalness={0.06}
              />
            </mesh>
            {atlas && !k.space && (
              <TopFace
                w={k.w}
                d={k.space ? 0.96 : 0.94}
                cellIndex={i}
                atlas={atlas}
              />
            )}
          </group>
        ))}
      </group>
      <ContactShadows position={[0, -0.98, 0]} opacity={0.55} scale={26} blur={2.6} far={5} resolution={256} />
    </group>
  );
}

function CameraRig({ state }: { state: RefObject<ChapterState> }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 0.4, 0));
  useFrame((_, dt) => {
    const s = state.current;
    if (!s) return;
    const fov = (camera as THREE.PerspectiveCamera).fov || 40;
    const plan = getCameraPlan(s, size.width, size.height, fov);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, plan.px, 4.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, plan.py, 4.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, plan.pz, 4.5, dt);
    look.current.x = THREE.MathUtils.damp(look.current.x, plan.lx, 4.5, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, plan.ly, 4.5, dt);
    look.current.z = THREE.MathUtils.damp(look.current.z, plan.lz, 4.5, dt);
    camera.lookAt(look.current);
  });
  return null;
}

export function Experience({
  state,
  finish,
  onKeyPress,
}: {
  state: RefObject<ChapterState>;
  finish: Finish;
  onKeyPress: (legend: string) => void;
}) {
  return (
    <Canvas
      shadows
      className="experience-canvas"
      camera={{ position: [0, 7.6, 16.6], fov: 40 }}
      dpr={[1, 1.8]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#090b09"]} />
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[8, 11, 7]}
        intensity={2.5}
        color="#f2f4ef"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-camera-near={1}
        shadow-camera-far={45}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-10, 6, 10]} intensity={1.1} color="#e8f0e0" />
      <directionalLight position={[-9, 5, -8]} intensity={0.7} color="#ff5a1f" />
      <directionalLight position={[0, -4, 8]} intensity={0.3} color="#ffffff" />
      <KeyboardModel state={state} finish={finish} onKeyPress={onKeyPress} />
      <Environment resolution={256}>
        <Lightformer intensity={2.4} position={[0, 7, 3]} scale={[14, 3, 1]} />
        <Lightformer intensity={1.6} position={[0, 5, -6]} scale={[14, 1.5, 1]} />
        <Lightformer intensity={1.1} position={[-7, 2, -4]} scale={[6, 6, 1]} color="#ff5a1f" />
        <Lightformer intensity={0.9} position={[7, 1, 4]} scale={[5, 5, 1]} color="#f2f4ef" />
      </Environment>
      <CameraRig state={state} />
    </Canvas>
  );
}
