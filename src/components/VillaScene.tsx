"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Float, RoundedBox, Sparkles } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group, MeshStandardMaterial } from "three";

const WHITE = "#fbf8f2";
const STONE = "#d8cdb9";
const WOOD = "#8a5a3b";
const WARM = "#ffb36b";

function Glass({ position, size }: { position: [number, number, number]; size: [number, number, number] }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#ffd9a8" emissive={WARM} emissiveIntensity={1.6} roughness={0.2} toneMapped={false} />
    </mesh>
  );
}

function Block({ position, size, color = WHITE }: { position: [number, number, number]; size: [number, number, number]; color?: string }) {
  return (
    <RoundedBox args={size} radius={0.03} smoothness={2} position={position} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.85} />
    </RoundedBox>
  );
}

function Pool() {
  const mat = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.emissiveIntensity = 0.9 + Math.sin(clock.elapsedTime * 1.6) * 0.2;
  });
  return (
    <mesh position={[1.15, 0.13, 1.25]} receiveShadow>
      <boxGeometry args={[2.1, 0.06, 1.1]} />
      <meshStandardMaterial ref={mat} color="#2bb3d6" emissive="#22c3ee" roughness={0.15} metalness={0.3} toneMapped={false} />
    </mesh>
  );
}

function Cypress({ position, h = 1.6 }: { position: [number, number, number]; h?: number }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.04, 0.05, 0.2, 6]} /><meshStandardMaterial color={WOOD} /></mesh>
      <mesh position={[0, 0.2 + h / 2, 0]} castShadow><coneGeometry args={[0.2, h, 8]} /><meshStandardMaterial color="#2f5d3a" roughness={0.9} /></mesh>
    </group>
  );
}

function Slats() {
  const xs = useMemo(() => Array.from({ length: 9 }, (_, i) => -1.55 + i * 0.12), []);
  return <>{xs.map((x) => <Block key={x} position={[x, 1.55, 0.62]} size={[0.05, 0.7, 0.05]} color={WOOD} />)}</>;
}

function Villa() {
  const g = useRef<Group>(null);
  useFrame(({ pointer, clock }, dt) => {
    if (!g.current) return;
    const target = -0.55 + pointer.x * 0.35 + Math.sin(clock.elapsedTime * 0.15) * 0.15;
    g.current.rotation.y += (target - g.current.rotation.y) * Math.min(1, dt * 2);
    g.current.rotation.x += (pointer.y * 0.06 - g.current.rotation.x) * Math.min(1, dt * 2);
  });
  return (
    <group ref={g}>
      {/* parcela */}
      <Block position={[0, 0, 0]} size={[5.2, 0.2, 3.8]} color={STONE} />
      <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5, 3.6]} />
        <meshStandardMaterial color="#e9dfcd" roughness={1} />
      </mesh>
      <Pool />
      <pointLight position={[-0.9, 0.7, 1.0]} intensity={2.5} distance={3} color={WARM} />
      <pointLight position={[0.2, 1.6, 1.2]} intensity={2} distance={3} color={WARM} />
      {/* planta baja */}
      <Block position={[-0.9, 0.6, -0.5]} size={[2.6, 0.9, 1.8]} />
      <Glass position={[-0.9, 0.58, 0.41]} size={[2.2, 0.75, 0.03]} />
      {/* planta alta en voladizo */}
      <Block position={[-0.35, 1.55, -0.35]} size={[3.3, 0.85, 1.9]} />
      <Glass position={[0.2, 1.55, 0.61]} size={[1.8, 0.6, 0.03]} />
      <Slats />
      {/* cubierta */}
      <Block position={[-0.35, 2.03, -0.35]} size={[3.6, 0.1, 2.15]} color="#ffffff" />
      {/* terraza y escalera */}
      <Block position={[1.55, 0.2, -0.6]} size={[1.3, 0.04, 1.3]} color={WOOD} />
      <Cypress position={[-2.3, 0.1, -1.4]} h={1.9} />
      <Cypress position={[-2.0, 0.1, 1.4]} h={1.3} />
      <Cypress position={[2.35, 0.1, -1.45]} h={1.6} />
    </group>
  );
}

export default function VillaScene() {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [8.4, 4.6, 8.4], fov: 30 }} gl={{ antialias: true, alpha: true }}>
      <hemisphereLight args={["#ffd9b8", "#2a2440", 0.7]} />
      <directionalLight position={[-5, 6, 4]} intensity={2.2} color="#ffc48a" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <directionalLight position={[5, 3, -4]} intensity={0.5} color="#8fb4ff" />
      <Float speed={1.2} rotationIntensity={0.08} floatIntensity={0.4}>
        <group position={[0, -0.6, 0]}>
          <Villa />
        </group>
      </Float>
      <ContactShadows position={[0, -1.15, 0]} opacity={0.45} scale={12} blur={2.6} far={3} color="#1b1030" />
      <Sparkles count={40} scale={[9, 4, 9]} size={2.2} speed={0.25} color="#ffd6a0" opacity={0.7} />
    </Canvas>
  );
}

