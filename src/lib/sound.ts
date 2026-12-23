type RawSample = { data: Float32Array; sampleRate: number };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let decoded: { keys: AudioBuffer[]; space: AudioBuffer | null } | null = null;
let rawPromise: Promise<{ keys: RawSample[]; space: RawSample | null }> | null = null;
let rawSamples: { keys: RawSample[]; space: RawSample | null } | null = null;

function parseWav(buf: ArrayBuffer): RawSample {
  const view = new DataView(buf);
  let offset = 12;
  let channels = 1;
  let sampleRate = 44100;
  while (offset + 8 <= buf.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
    } else if (id === "data") {
      const count = Math.floor(size / 2 / channels);
      const data = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) sum += view.getInt16(body + (i * channels + c) * 2, true);
        data[i] = sum / channels / 32768;
      }
      return { data, sampleRate };
    }
    offset = body + size + (size % 2);
  }
  throw new Error("Invalid WAV");
}

function loadRaw(): Promise<{ keys: RawSample[]; space: RawSample | null }> {
  if (rawPromise) return rawPromise;
  const fetchWav = (url: string): Promise<RawSample | null> =>
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then(parseWav)
      .catch(() => null);

  rawPromise = Promise.all([
    Promise.all([1, 2, 3, 4, 5, 6].map((n) => fetchWav(`/sounds/key-${n}.wav`))),
    fetchWav("/sounds/space.wav"),
  ]).then(([keys, space]) => {
    rawSamples = {
      keys: keys.filter((s): s is RawSample => s !== null),
      space,
    };
    return rawSamples;
  });
  return rawPromise;
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  if (!decoded && rawSamples) {
    const toBuf = (s: RawSample) => {
      const b = ctx!.createBuffer(1, s.data.length, s.sampleRate);
      b.getChannelData(0).set(s.data);
      return b;
    };
    decoded = {
      keys: rawSamples.keys.map(toBuf),
      space: rawSamples.space ? toBuf(rawSamples.space) : null,
    };
  }
  return ctx;
}

if (typeof window !== "undefined") void loadRaw();

export function unlockAudio(): void {
  getCtx();
}

let lastIdx = -1;

export function playBottomOut(space: boolean, enabled: boolean): void {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac || !master || !decoded) return;

  const buf = space
    ? decoded.space
    : decoded.keys.length
      ? pickKey(decoded.keys)
      : null;
  if (!buf) return;

  const src = ac.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = space ? 0.98 + Math.random() * 0.05 : 0.96 + Math.random() * 0.08;

  const g = ac.createGain();
  g.gain.value = space ? 0.95 : 0.85 + Math.random() * 0.15;
  src.connect(g).connect(master);
  src.start(ac.currentTime);
  src.onended = () => {
    src.disconnect();
    g.disconnect();
  };
}

function pickKey(list: AudioBuffer[]): AudioBuffer {
  let i = Math.floor(Math.random() * list.length);
  if (i === lastIdx) i = (i + 1) % list.length;
  lastIdx = i;
  return list[i];
}
