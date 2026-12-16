import { useMemo } from "react";
import type { CampusTextures } from "../proceduralTextures";

interface CampusEnvironmentProps {
  textures: CampusTextures;
  daylightFactor: number;
}

const TREE_POSITIONS: Array<[number, number, number]> = [
  [-21, 0, -16],
  [-21, 0, -9],
  [-21, 0, -2],
  [-21, 0, 5],
  [-21, 0, 12],
  [-21, 0, 18],
  [-15, 0, 21.5],
  [-8, 0, 21.5],
  [-1, 0, 21.5],
  [6, 0, 21.5],
  [14, 0, 21.5],
  [21, 0, 16],
  [21, 0, 8],
  [21, 0, -16],
  [11, 0, -20.5],
  [-1, 0, -20.5],
  [-12, 0, -20.5],
];

const BOLLARD_POSITIONS: Array<[number, number]> = [
  [-17.2, 8.8],
  [-11.5, 8.8],
  [-5.5, 8.8],
  [0.5, 8.8],
  [5.8, 8.8],
  [5.8, 3.0],
  [5.8, -7.8],
  [-17.2, -7.8],
  [-11.5, -7.8],
  [-5.5, -7.8],
  [0.5, -7.8],
];

export function CampusEnvironment({ textures, daylightFactor }: CampusEnvironmentProps) {
  const lampIntensity = useMemo(() => 0.35 + (1 - daylightFactor) * 2.1, [daylightFactor]);

  return (
    <group>
      {/* Base outer landscape terrain */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#14202e" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Landscaped green perimeter buffer park */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[48, 0.06, 47]} />
        <meshStandardMaterial color="#1b3a2e" roughness={0.92} metalness={0.02} />
      </mesh>

      {/* Asphalt perimeter campus ring road */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[41.5, 0.06, 40.5]} />
        <meshStandardMaterial color="#202938" roughness={0.85} metalness={0.08} />
      </mesh>

      {/* Road yellow safety perimeter border stripes */}
      {[
        [0, 0.055, 19.6, 39.2, 0.14],
        [0, 0.055, -19.6, 39.2, 0.14],
        [-20.1, 0.055, 0, 0.14, 39.2],
        [20.1, 0.055, 0, 0.14, 39.2],
      ].map(([x, y, z, w, d], i) => (
        <mesh key={i} position={[x, y, z]}>
          <boxGeometry args={[w, 0.015, d]} />
          <meshStandardMaterial color="#d97706" roughness={0.6} />
        </mesh>
      ))}

      {/* Central Concrete Campus Equipment Apron */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[36.4, 0.08, 35.6]} />
        <meshStandardMaterial
          map={textures.concreteMap}
          color="#64748b"
          roughness={0.82}
          metalness={0.08}
        />
      </mesh>

      {/* Raised concrete pedestrian walkway around Compute Hall */}
      <mesh position={[-6, 0.09, 0]} receiveShadow>
        <boxGeometry args={[21.4, 0.08, 16.0]} />
        <meshStandardMaterial color="#475569" roughness={0.78} metalness={0.1} />
      </mesh>

      {/* Service access road between Hall and Microgrid Yard */}
      <mesh position={[5.6, 0.095, 2.0]} receiveShadow>
        <boxGeometry args={[2.4, 0.02, 26]} />
        <meshStandardMaterial color="#1e293b" roughness={0.88} />
      </mesh>
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} position={[5.6, 0.11, -9.5 + i * 2.8]}>
          <boxGeometry args={[0.12, 0.01, 1.3]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
        </mesh>
      ))}

      {/* Architectural Evergreen Trees lining the campus */}
      {TREE_POSITIONS.map(([tx, , tz], i) => {
        const s = 0.85 + ((i * 19) % 5) * 0.1;
        return (
          <group key={i} position={[tx, 0.04, tz]} scale={[s, s, s]}>
            <mesh position={[0, 0.7, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.2, 1.4, 8]} />
              <meshStandardMaterial color="#4a3728" roughness={0.9} />
            </mesh>
            <mesh position={[0, 2.0, 0]} castShadow>
              <coneGeometry args={[1.15, 2.2, 8]} />
              <meshStandardMaterial color="#1e4d3b" roughness={0.85} />
            </mesh>
            <mesh position={[0, 3.1, 0]} castShadow>
              <coneGeometry args={[0.85, 1.8, 8]} />
              <meshStandardMaterial color="#25634a" roughness={0.82} />
            </mesh>
          </group>
        );
      })}

      {/* Architectural Pathway Bollard Lights */}
      {BOLLARD_POSITIONS.map(([bx, bz], i) => (
        <group key={i} position={[bx, 0.1, bz]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.08, 0.84, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.14, 8]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fbbf24"
              emissiveIntensity={lampIntensity}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
