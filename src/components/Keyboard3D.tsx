import { useRef, useMemo, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Environment, Html, ContactShadows } from "@react-three/drei";
import * as THREE from "three";

// Keyboard case geometry
function KeyboardCase({ position = [0, 0, 0] as [number, number, number], color = 0x1a1a2e }) {
 const caseRef = useRef<THREE.Mesh>(null);
 
 return (
   <group position={position}>
     {/* Bottom case */}
     <mesh
       ref={caseRef}
       castShadow
       receiveShadow
       position={[0, -0.15, 0] as [number, number, number]}
     >
       <boxGeometry args={[18, 0.6, 6.5]} />
       <meshStandardMaterial
         color={color}
         roughness={0.3}
         metalness={0.1}
       />
     </mesh>
     
     {/* Top plate */}
     <mesh
       castShadow
       receiveShadow
       position={[0, 0.15, 0] as [number, number, number]}
     >
       <boxGeometry args={[17.5, 0.3, 6]} />
       <meshStandardMaterial
         color={0x0d0d1a}
         roughness={0.2}
         metalness={0.3}
       />
     </mesh>
     
     {/* Side accents */}
     <mesh
       castShadow
       position={[-8.9, -0.05, 0] as [number, number, number]}
     >
       <boxGeometry args={[0.2, 0.5, 6.2]} />
       <meshStandardMaterial
         color={0x2a2a4a}
         roughness={0.4}
         metalness={0.2}
       />
     </mesh>
     <mesh
       castShadow
       position={[8.9, -0.05, 0] as [number, number, number]}
     >
       <boxGeometry args={[0.2, 0.5, 6.2]} />
       <meshStandardMaterial
         color={0x2a2a4a}
         roughness={0.4}
         metalness={0.2}
       />
     </mesh>
   </group>
 );
}

// Keycap geometry
function Keycap({
 position = [0, 0, 0] as [number, number, number],
 size = [1, 1, 1] as [number, number, number],
 color = 0x2a2a3e,
 legend = "",
 isMod = false,
 rotation = [0, 0, 0] as [number, number, number]
}) {
 const keyRef = useRef<THREE.Group>(null);
 
 return (
   <group ref={keyRef} position={position} rotation={rotation}>
     {/* Keycap base */}
     <mesh castShadow receiveShadow>
       <boxGeometry args={[size[0] * 0.85, size[1] * 0.6, size[2] * 0.85]} />
       <meshStandardMaterial
         color={color}
         roughness={isMod ? 0.4 : 0.35}
         metalness={0.05}
       />
     </mesh>
     
     {/* Keycap top - slightly lighter */}
     <mesh position={[0, 0.33, 0] as [number, number, number]} castShadow>
       <boxGeometry args={[size[0] * 0.8, 0.1, size[2] * 0.8]} />
       <meshStandardMaterial
         color={isMod ? 0x3a3a5e : 0x3a3a4e}
         roughness={0.3}
         metalness={0.05}
       />
     </mesh>
     
     {/* Legend */}
     {legend && (
       <Html
         position={[0, 0.4, 0] as [number, number, number]}
         rotation={[-Math.PI / 2, 0, 0] as [number, number, number]}
         style={{ 
           transform: 'scale(0.1)',
           color: '#e0e0e0',
           fontSize: '12px',
           fontWeight: 600,
           fontFamily: 'ui-monospace, Consolas, monospace',
           textAlign: 'center',
           pointerEvents: 'none',
           width: `${size[0] * 8}px`,
           lineHeight: '1'
         }}
       >
         {legend}
       </Html>
     )}
   </group>
 );
}

// Spacebar
function Spacebar({ position = [0, 0, 0] as [number, number, number], color = 0x2a2a3e }) {
 return (
   <group position={position}>
     <mesh castShadow receiveShadow>
       <boxGeometry args={[6.5, 0.6, 1.2]} />
       <meshStandardMaterial
         color={color}
         roughness={0.35}
         metalness={0.05}
       />
     </mesh>
     <mesh position={[0, 0.33, 0] as [number, number, number]} castShadow>
       <boxGeometry args={[6.2, 0.1, 1]} />
       <meshStandardMaterial
         color={0x3a3a4e}
         roughness={0.3}
         metalness={0.05}
       />
     </mesh>
     <Html
       position={[0, 0.4, 0] as [number, number, number]}
       rotation={[-Math.PI / 2, 0, 0] as [number, number, number]}
       style={{ 
         transform: 'scale(0.1)',
         color: '#e0e0e0',
         fontSize: '12px',
         fontWeight: 600,
         fontFamily: 'ui-monospace, Consolas, monospace',
         textAlign: 'center',
         pointerEvents: 'none',
         width: '65px',
         lineHeight: '1'
       }}
     >
       SPACE
     </Html>
   </group>
 );
}

// Key data type
interface KeyData {
 x: number;
 y: number;
 width: number;
 legend: string;
 isMod?: boolean;
 isSpace?: boolean;
}

// Simplified keyboard keys for performance
function KeyboardKeys() {
 const keys = useMemo((): KeyData[] => {
   const keyData: KeyData[] = [];
   
   // Function row
   const row1 = ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Back'];
   row1.forEach((key, i) => {
     const width = key === 'Back' ? 1.5 : 1;
     keyData.push({ x: i * 1.1 - 7.15, y: 2.2, width, legend: key, isMod: width > 1 });
   });
   
   // QWERTY row
   const row2 = ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'];
   row2.forEach((key, i) => {
     const width = key === 'Tab' ? 1.25 : key === '\\' ? 1.25 : 1;
     keyData.push({ x: i * 1.1 - 7.15 + 0.55, y: 1.1, width, legend: key, isMod: width > 1 });
   });
   
   // ASDF row
   const row3 = ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter'];
   row3.forEach((key, i) => {
     const width = key === 'Caps' ? 1.5 : key === 'Enter' ? 1.75 : 1;
     keyData.push({ x: i * 1.1 - 7.15 + 1.1, y: 0, width, legend: key, isMod: width > 1 });
   });
   
   // ZXCV row
   const row4 = ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'Shift'];
   row4.forEach((key, i) => {
     const width = key === 'Shift' ? (i === 0 ? 1.75 : 2.25) : 1;
     keyData.push({ x: i * 1.1 - 7.15 + 1.65, y: -1.1, width, legend: key, isMod: width > 1 });
   });
   
   // Bottom row
   keyData.push({ x: -7.15, y: -2.2, width: 1.25, legend: 'Ctrl', isMod: true });
   keyData.push({ x: -5.5, y: -2.2, width: 1.25, legend: 'Win', isMod: true });
   keyData.push({ x: -3.85, y: -2.2, width: 1.25, legend: 'Alt', isMod: true });
   keyData.push({ x: 0, y: -2.2, width: 6.5, legend: 'SPACE', isSpace: true });
   keyData.push({ x: 3.85, y: -2.2, width: 1.25, legend: 'Alt', isMod: true });
   keyData.push({ x: 5.5, y: -2.2, width: 1.25, legend: 'Fn', isMod: true });
   keyData.push({ x: 7.15, y: -2.2, width: 1.25, legend: 'Ctrl', isMod: true });
   
   return keyData;
 }, []);

 return (
   <group name="keycaps">
     {keys.map((key, i) =>
       key.isSpace ? (
         <Spacebar
           key={i}
           position={[key.x * 1.1, 0.5, key.y * 1.1] as [number, number, number]}
         />
       ) : (
         <Keycap
           key={i}
           position={[key.x * 1.1, 0.5, key.y * 1.1] as [number, number, number]}
           size={[key.width, 1, 1] as [number, number, number]}
           legend={key.legend}
           isMod={key.isMod}
         />
       )
     )}
   </group>
 );
}

// Animated keyboard component that responds to scroll
function AnimatedKeyboard({ scrollProgress }: { scrollProgress: number }) {
 const groupRef = useRef<THREE.Group>(null);
 const { camera } = useThree();
 
 useFrame(() => {
   if (!groupRef.current) return;
   
   const time = performance.now() * 0.001;
   
   // Scroll-driven animations
   // 0 to 1 scroll progress maps to various transformations
   
   // Rotation based on scroll
   groupRef.current.rotation.y = scrollProgress * Math.PI * 0.5 - Math.PI * 0.25;
   groupRef.current.rotation.x = -0.15 + scrollProgress * 0.2;
   
   // Position - lift up slightly as scroll progresses
   groupRef.current.position.y = 0.5 + scrollProgress * 0.3;
   groupRef.current.position.z = scrollProgress * -0.5;
   
   // Subtle floating animation on top of scroll
   groupRef.current.position.y += Math.sin(time * 0.7) * 0.03;
   groupRef.current.rotation.z += Math.sin(time * 0.4) * 0.01;
   
   // Explode keys slightly on deep scroll
   if (scrollProgress > 0.5) {
     const explodeAmount = (scrollProgress - 0.5) * 2;
     groupRef.current.children.forEach((child) => {
       if (child.name === 'keycaps') {
         child.children.forEach((keycap, i) => {
           const delay = i * 0.01;
           keycap.position.y = 0.5 + Math.sin(time * 2 + delay) * 0.02 * explodeAmount;
         });
       }
     });
   }
   
   // Camera follows slightly
   camera.position.x = scrollProgress * 2;
   camera.position.y = 3 + scrollProgress * 1;
   camera.lookAt(0, 0.5 + scrollProgress * 0.3, 0);
 });
 
 return (
   <group ref={groupRef} name="keyboard-group">
     <KeyboardCase />
     <KeyboardKeys />
   </group>
 );
}

// Main Keyboard Scene with scroll tracking
export function KeyboardScene() {
 const [scrollY, setScrollY] = useState(0);
 
 useEffect(() => {
   const handleScroll = () => {
     setScrollY(window.scrollY);
   };
   window.addEventListener('scroll', handleScroll, { passive: true });
   return () => window.removeEventListener('scroll', handleScroll);
 }, []);
 
 // Calculate scroll progress through the canvas section
 const canvasHeight = window.innerHeight;
 const scrollProgress = Math.min(Math.max(scrollY / (canvasHeight * 2), 0), 1);
 
 return (
   <Canvas
     className="keyboard-canvas"
     camera={{ position: [0, 3, 8], fov: 40 }}
     shadows="variance"
     dpr={[1, 2]}
     gl={{ preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
   >
     <color attach="background" args={['#0a0a0f']} />
     
     {/* Lighting */}
     <ambientLight intensity={0.5} />
     <directionalLight
       position={[5, 10, 5] as [number, number, number]}
       intensity={2}
       castShadow
       shadow-mapSize-width={2048}
       shadow-mapSize-height={2048}
       shadow-camera-near={0.1}
       shadow-camera-far={20}
       shadow-camera-left={-10}
       shadow-camera-right={10}
       shadow-camera-top={10}
       shadow-camera-bottom={-10}
     />
     <directionalLight position={[-5, 5, -5] as [number, number, number]} intensity={0.8} />
     <pointLight position={[0, 5, 0] as [number, number, number]} intensity={1} color="#aa3bff" distance={20} decay={2} />
     
     <Environment
       preset="warehouse"
       background={false}
     />
     
     {/* Keyboard with scroll animation */}
     <AnimatedKeyboard scrollProgress={scrollProgress} />
     
     {/* Ground plane */}
     <mesh
       rotation={[-Math.PI / 2, 0, 0] as [number, number, number]}
       position={[0, -0.3, 0] as [number, number, number]}
       receiveShadow
     >
       <planeGeometry args={[50, 50]} />
       <meshStandardMaterial
         color={0x0a0a0f}
         roughness={0.8}
         metalness={0.1}
       />
     </mesh>
     
     <ContactShadows
       position={[0, -0.29, 0] as [number, number, number]}
       opacity={0.4}
       scale={20}
       blur={2}
       far={10}
     />
     
     <OrbitControls
       makeDefault
       enablePan={false}
       enableZoom={true}
       minDistance={4}
       maxDistance={15}
       minPolarAngle={0.3}
       maxPolarAngle={Math.PI / 2 - 0.1}
       autoRotate={false}
       autoRotateSpeed={0.5}
     />
   </Canvas>
 );
}
export { KeyboardCase, Keycap, Spacebar };
