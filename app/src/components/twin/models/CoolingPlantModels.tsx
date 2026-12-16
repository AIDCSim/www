import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { SimulationConfig } from "../../../types/simulation";
import type { AssetId, TwinFrameSnapshot } from "../twinPhysics";

interface CoolingPlantModelsProps {
  frame: TwinFrameSnapshot;
  config: SimulationConfig;
  selectedAsset: AssetId;
  onSelectAsset: (a: AssetId) => void;
}

export function CoolingPlantModels({
  frame,
  config,
  selectedAsset,
  onSelectAsset,
}: CoolingPlantModelsProps) {
  const fanRefs = useRef<Array<THREE.Group | null>>([]);
  const plumeRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }, delta) => {
    const radPerSec = (frame.coolingFanRpm / 60) * Math.PI * 2;
    for (const fan of fanRefs.current) {
      if (fan) fan.rotation.y += delta * radPerSec;
    }
    const t = clock.elapsedTime;
    for (let i = 0; i < plumeRefs.current.length; i++) {
      const m = plumeRefs.current[i];
      if (!m) continue;
      const phase = (t * 0.45 + i * 0.28) % 1;
      m.position.y = 4.45 + phase * 1.9;
      const sc = 0.75 + phase * 0.95;
      m.scale.set(sc, 0.55 + phase * 0.6, sc);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(phase * Math.PI) * (frame.tDbC > 22 ? 0.28 : 0.14);
    }
  });

  const tesFillRatio = Math.max(0.06, Math.min(0.95, frame.tesSocPct / 100));
  const tesHeight = 5.8;
  const coldH = tesHeight * tesFillRatio;
  const warmH = Math.max(0.15, tesHeight - coldH);
  const hasTes = config.tes_capacity_mwh_th > 0.1;

  return (
    <group>
      {/* Reinforced Concrete Mechanical Yard Pad */}
      <mesh position={[-6, 0.14, -13.1]} receiveShadow>
        <boxGeometry args={[16.2, 0.18, 6.8]} />
        <meshStandardMaterial color="#334155" roughness={0.8} metalness={0.15} />
      </mesh>

      {/* 4 Industrial Counterflow Cooling Towers */}
      {[-11.8, -8.4, -5.0, -1.6].map((xPos, i) => (
        <group
          key={i}
          position={[xPos, 0.23, -13.7]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("cooling");
          }}
        >
          {/* Steel support leg frame & cold-water basin */}
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.85, 0.7, 3.65]} />
            <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.6} />
          </mesh>
          {/* Main FRP/Galvanized tower casing */}
          <mesh position={[0, 2.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.75, 2.7, 3.5]} />
            <meshStandardMaterial
              color={selectedAsset === "cooling" ? "#0e7490" : "#64748b"}
              roughness={0.42}
              metalness={0.45}
            />
          </mesh>
          {/* Slanted air intake louver grilles (front & back) */}
          {[1.76, -1.76].map((zFace, fi) => (
            <group key={fi} position={[0, 1.05, zFace]}>
              {[-0.36, -0.12, 0.12, 0.36].map((yBar, bi) => (
                <mesh key={bi} position={[0, yBar, 0]} rotation={[fi === 0 ? 0.35 : -0.35, 0, 0]}>
                  <boxGeometry args={[2.35, 0.14, 0.08]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.4} />
                </mesh>
              ))}
            </group>
          ))}
          {/* Top yellow safety handrails around service deck */}
          {[
            [0, 3.65, 1.72, 2.75, 0.05, 0.05],
            [0, 3.65, -1.72, 2.75, 0.05, 0.05],
            [-1.36, 3.65, 0, 0.05, 0.05, 3.45],
            [1.36, 3.65, 0, 0.05, 0.05, 3.45],
          ].map(([rx, ry, rz, rw, rh, rd], ri) => (
            <mesh key={ri} position={[rx, ry, rz]}>
              <boxGeometry args={[rw, rh, rd]} />
              <meshStandardMaterial color="#eab308" roughness={0.4} metalness={0.35} />
            </mesh>
          ))}
          {/* Tapered FRP Fan Stack Cylinder */}
          <mesh position={[0, 3.78, 0]} castShadow>
            <cylinderGeometry args={[1.02, 1.22, 0.78, 24]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.5} />
          </mesh>
          {/* Dark interior throat */}
          <mesh position={[0, 3.62, 0]}>
            <cylinderGeometry args={[0.94, 1.08, 0.42, 20]} />
            <meshStandardMaterial color="#0f172a" roughness={0.8} />
          </mesh>
          {/* Spinning 6-Blade Airfoil Fan Rotor */}
          <group
            ref={(el) => {
              fanRefs.current[i] = el;
            }}
            position={[0, 4.06, 0]}
          >
            <mesh>
              <cylinderGeometry args={[0.22, 0.22, 0.2, 14]} />
              <meshStandardMaterial color="#0284c7" metalness={0.65} roughness={0.25} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((b) => (
              <mesh key={b} rotation={[0, (b * Math.PI) / 3, 0.22]} position={[0, 0, 0]}>
                <boxGeometry args={[1.82, 0.04, 0.18]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.65} roughness={0.28} />
              </mesh>
            ))}
          </group>
          {/* Soft Evaporative Plume Ring */}
          <mesh
            ref={(el) => {
              plumeRefs.current[i] = el;
            }}
            position={[0, 4.6, 0]}
          >
            <sphereGeometry args={[0.92, 12, 10]} />
            <meshStandardMaterial color="#e0f2fe" transparent opacity={0.18} roughness={1} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* Magnetic-Bearing Chiller Plant Skid (South side of Cooling Yard) */}
      <group
        position={[-6.5, 0.23, -10.35]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("cooling");
        }}
      >
        {/* 3 Horizontal Centrifugal Chillers (Evaporator + Condenser Barrels + Control Panel) */}
        {[-3.4, 0, 3.4].map((xOff, ci) => (
          <group key={ci} position={[xOff, 0, 0]}>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[2.8, 0.2, 1.55]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
            </mesh>
            {/* Insulated cyan evaporator drum */}
            <mesh position={[0, 0.58, 0.34]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 2.3, 16]} />
              <meshStandardMaterial color="#0284c7" metalness={0.55} roughness={0.3} />
            </mesh>
            {/* Condenser barrel */}
            <mesh position={[0, 0.58, -0.34]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.32, 0.32, 2.3, 16]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Magnetic-bearing compressor volute on top */}
            <mesh position={[0.35, 1.05, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 0.52, 14]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.22} />
            </mesh>
            {/* Chiller HMI control cabinet */}
            <mesh position={[-0.75, 0.98, 0.55]}>
              <boxGeometry args={[0.45, 0.65, 0.25]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[-0.75, 1.08, 0.68]}>
              <boxGeometry args={[0.28, 0.2, 0.02]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.5} />
            </mesh>
          </group>
        ))}

        {/* Overhead Steel Pipe Bridge connecting Chiller Yard -> Compute Hall */}
        <group position={[0, 2.4, 2.2]}>
          {[-4.2, 0, 4.2].map((xP, pi) => (
            <group key={pi} position={[xP, -1.2, 0]}>
              <mesh position={[-0.8, 0, 0]}>
                <boxGeometry args={[0.14, 2.4, 0.14]} />
                <meshStandardMaterial color="#64748b" metalness={0.75} />
              </mesh>
              <mesh position={[0.8, 0, 0]}>
                <boxGeometry args={[0.14, 2.4, 0.14]} />
                <meshStandardMaterial color="#64748b" metalness={0.75} />
              </mesh>
              <mesh position={[0, 1.15, 0]}>
                <boxGeometry args={[1.8, 0.14, 0.16]} />
                <meshStandardMaterial color="#64748b" metalness={0.75} />
              </mesh>
            </group>
          ))}
          {/* Chilled Supply & Warm Return Steel Mains */}
          <mesh position={[-1.6, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 4.8, 14]} />
            <meshStandardMaterial color="#0ea5e9" metalness={0.65} roughness={0.25} />
          </mesh>
          <mesh position={[2.6, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 4.8, 14]} />
            <meshStandardMaterial color="#fb7185" metalness={0.65} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* High-Detail Cylindrical Chilled-Water TES Tank with Spiral Staircase & Thermocline */}
      {hasTes && (
        <group
          position={[5.5, 0.14, -12.6]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("tes");
          }}
        >
          {/* Octagonal reinforced concrete ring foundation */}
          <mesh position={[0, 0.18, 0]} receiveShadow>
            <cylinderGeometry args={[3.45, 3.65, 0.36, 16]} />
            <meshStandardMaterial color="#475569" roughness={0.78} metalness={0.15} />
          </mesh>

          {/* Outer frosted insulated steel tank cutaway shell */}
          <mesh position={[0, 0.36 + tesHeight / 2, 0]} castShadow>
            <cylinderGeometry args={[2.9, 2.9, tesHeight, 32]} />
            <meshStandardMaterial
              color={selectedAsset === "tes" ? "#67e8f9" : "#cbd5e1"}
              transparent
              opacity={0.24}
              roughness={0.18}
              metalness={0.45}
            />
          </mesh>

          {/* Vertical structural steel stiffening ribs around perimeter */}
          {Array.from({ length: 12 }).map((_, ri) => {
            const ang = (ri / 12) * Math.PI * 2;
            return (
              <mesh
                key={ri}
                position={[Math.cos(ang) * 2.93, 0.36 + tesHeight / 2, Math.sin(ang) * 2.93]}
                rotation={[0, -ang, 0]}
              >
                <boxGeometry args={[0.09, tesHeight, 0.12]} />
                <meshStandardMaterial color="#64748b" metalness={0.72} roughness={0.32} />
              </mesh>
            );
          })}

          {/* Horizontal structural weld bands */}
          {[1.8, 3.6, 5.4].map((yRing, bi) => (
            <mesh key={bi} position={[0, yRing, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[2.93, 0.045, 8, 36]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.28} />
            </mesh>
          ))}

          {/* Live Cold-Water Thermocline Lower Column (glowing cyan) */}
          <mesh position={[0, 0.36 + coldH / 2, 0]}>
            <cylinderGeometry args={[2.68, 2.68, coldH, 32]} />
            <meshStandardMaterial
              color="#06b6d4"
              emissive="#0891b2"
              emissiveIntensity={0.9}
              transparent
              opacity={0.82}
              roughness={0.15}
            />
          </mesh>

          {/* Warm Return Upper Stratified Layer */}
          <mesh position={[0, 0.36 + coldH + warmH / 2, 0]}>
            <cylinderGeometry args={[2.65, 2.65, warmH, 32]} />
            <meshStandardMaterial
              color="#fb7185"
              emissive="#e11d48"
              emissiveIntensity={0.35}
              transparent
              opacity={0.24}
              roughness={0.2}
            />
          </mesh>

          {/* Conical insulated roof dome + top yellow safety ring railing */}
          <mesh position={[0, 0.36 + tesHeight + 0.32, 0]} castShadow>
            <coneGeometry args={[2.98, 0.65, 32]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.62} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.36 + tesHeight + 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.86, 0.045, 8, 36]} />
            <meshStandardMaterial color="#eab308" roughness={0.4} metalness={0.35} />
          </mesh>

          {/* Exterior Spiral Access Staircase steps wrapping up tank side */}
          {Array.from({ length: 18 }).map((_, si) => {
            const frac = si / 18;
            const ang = frac * Math.PI * 1.45 - 0.6;
            const yStep = 0.6 + frac * (tesHeight - 0.2);
            return (
              <mesh
                key={si}
                position={[Math.cos(ang) * 3.22, yStep, Math.sin(ang) * 3.22]}
                rotation={[0, -ang, 0]}
                castShadow
              >
                <boxGeometry args={[0.56, 0.06, 0.32]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.35} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
