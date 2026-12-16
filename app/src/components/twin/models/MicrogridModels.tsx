import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { SimulationConfig } from "../../../types/simulation";
import type { CampusTextures } from "../proceduralTextures";
import type { AssetId, TwinFrameSnapshot } from "../twinPhysics";

interface MicrogridModelsProps {
  frame: TwinFrameSnapshot;
  config: SimulationConfig;
  textures: CampusTextures;
  selectedAsset: AssetId;
  onSelectAsset: (a: AssetId) => void;
}

export function MicrogridModels({
  frame,
  config,
  textures,
  selectedAsset,
  onSelectAsset,
}: MicrogridModelsProps) {
  const windRotorRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const drPulseRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, delta) => {
    if (windRotorRef.current && frame.windRotorRpm > 0) {
      windRotorRef.current.rotation.z -= delta * (frame.windRotorRpm / 60) * Math.PI * 2;
    }
    if (beaconRef.current) {
      const mat = beaconRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.6 + Math.abs(Math.sin(clock.elapsedTime * 2.5)) * 2.4;
    }
    if (drPulseRef.current && frame.drActive) {
      const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.14;
      drPulseRef.current.scale.set(s, 1, s);
    }
  });

  // Realistic sagging catenary HV transmission lines from Substation Gantry -> Lattice Tower -> Grid
  const catenaryGeoms = useMemo(() => {
    const zOffsets = [-1.6, 0, 1.6];
    return zOffsets.map((zOff) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(11.4, 4.4, -2.5 + zOff * 0.65),
        new THREE.Vector3(15.2, 4.9, -2.5 + zOff * 0.85),
        new THREE.Vector3(19.1, 6.2, -2.5 + zOff),
      ]);
      return new THREE.TubeGeometry(curve, 24, 0.035, 6, false);
    });
  }, []);

  useEffect(() => {
    return () => {
      catenaryGeoms.forEach((g) => g.dispose());
    };
  }, [catenaryGeoms]);

  const bessColor =
    frame.bessMode === "discharging"
      ? "#a855f7"
      : frame.bessMode === "charging"
        ? "#38bdf8"
        : "#10b981";
  const bessSocScale = Math.max(0.08, Math.min(1, frame.bessSocPct / 100));

  return (
    <group>
      {/* 1. Ground Monocrystalline PV Solar Carport / Farm (South Yard) */}
      {config.pv_capacity_mw > 0.1 && (
        <group
          position={[-4.5, 0.12, 13.5]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("pv");
          }}
        >
          {/* Gravel / Concrete Solar Pad */}
          <mesh position={[0, 0.02, 0]} receiveShadow>
            <boxGeometry args={[21.0, 0.08, 8.6]} />
            <meshStandardMaterial color="#273447" roughness={0.88} />
          </mesh>

          {/* 3x4 Tilted Steel-Truss Solar Array Tables */}
          {[-2.6, 0, 2.6].map((zOff, rIdx) =>
            [-7.4, -2.5, 2.5, 7.4].map((xOff, cIdx) => (
              <group key={`${rIdx}-${cIdx}`} position={[xOff, 0.88, zOff]}>
                {/* Dual Galvanized H-Beam Stanchions + Diagonal Strut */}
                {[-1.4, 1.4].map((lx, li) => (
                  <group key={li} position={[lx, -0.45, 0]}>
                    <mesh castShadow>
                      <boxGeometry args={[0.12, 0.9, 0.12]} />
                      <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.28} />
                    </mesh>
                    {/* Concrete footing block */}
                    <mesh position={[0, -0.4, 0]}>
                      <boxGeometry args={[0.28, 0.14, 0.28]} />
                      <meshStandardMaterial color="#64748b" roughness={0.85} />
                    </mesh>
                  </group>
                ))}
                {/* Horizontal Aluminum Purlin Rails */}
                {[-0.55, 0.55].map((pz, pi) => (
                  <mesh key={pi} position={[0, pz * -0.35 - 0.05, pz]} rotation={[0.36, 0, 0]}>
                    <boxGeometry args={[4.2, 0.06, 0.08]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
                  </mesh>
                ))}
                {/* Textured Monocrystalline Silicon PV Panel */}
                <mesh rotation={[0.36, 0, 0]} castShadow receiveShadow>
                  <boxGeometry args={[4.3, 0.07, 1.95]} />
                  <meshStandardMaterial
                    map={textures.pvCellMap}
                    color={selectedAsset === "pv" ? "#fef3c7" : "#ffffff"}
                    emissive="#f59e0b"
                    emissiveIntensity={frame.pvGlowIntensity * 0.45}
                    roughness={0.18}
                    metalness={0.76}
                  />
                </mesh>
              </group>
            )),
          )}

          {/* String Inverter & DC Combiner Cabinets along East Edge */}
          {[-2.6, 0, 2.6].map((zOff, i) => (
            <group key={i} position={[10.1, 0.6, zOff]}>
              <mesh castShadow>
                <boxGeometry args={[0.45, 1.05, 0.68]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.45} roughness={0.35} />
              </mesh>
              <mesh position={[0.24, 0.2, 0]}>
                <boxGeometry args={[0.02, 0.12, 0.3]} />
                <meshStandardMaterial
                  color="#10b981"
                  emissive="#10b981"
                  emissiveIntensity={frame.pvGlowIntensity > 0.05 ? 1.8 : 0.2}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 2. Industrial LFP BESS Container Yard + PCS Inverter Skids (Southeast) */}
      {config.bess_energy_mwh > 0.1 && (
        <group
          position={[12.5, 0.12, 6.8]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("bess");
          }}
        >
          {/* Concrete Equipment Pad with Yellow Perimeter Hazard Markings */}
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[11.6, 0.14, 9.4]} />
            <meshStandardMaterial color="#334155" roughness={0.82} />
          </mesh>

          {/* 6 Corrugated 40ft Liquid-Cooled LFP Battery Containers */}
          {[-2.8, 0, 2.8].map((zOff, rIdx) =>
            [-2.6, 2.6].map((xOff, cIdx) => (
              <group key={`${rIdx}-${cIdx}`} position={[xOff, 1.32, zOff]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[4.2, 2.28, 1.68]} />
                  <meshStandardMaterial
                    map={textures.bessWallMap}
                    color={selectedAsset === "bess" ? "#dbeafe" : "#f8fafc"}
                    roughness={0.42}
                    metalness={0.45}
                  />
                </mesh>
                {/* Rooftop liquid-cooling chiller unit on each container */}
                <mesh position={[-1.45, 1.28, 0]} castShadow>
                  <boxGeometry args={[0.9, 0.34, 1.32]} />
                  <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
                </mesh>
                {/* Recessed Front Live SoC LED Status Bar */}
                <mesh position={[0.4, -0.35, 0.85]}>
                  <boxGeometry args={[2.9, 0.28, 0.04]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.4} />
                </mesh>
                <mesh position={[-1.02 + (bessSocScale * 2.84) / 2, -0.35, 0.875]}>
                  <boxGeometry args={[2.84 * bessSocScale, 0.2, 0.03]} />
                  <meshStandardMaterial
                    color={bessColor}
                    emissive={bessColor}
                    emissiveIntensity={1.9}
                  />
                </mesh>
              </group>
            )),
          )}

          {/* Dedicated PCS Inverter & Step-Up Transformer Skid (North Edge of BESS Yard) */}
          <group position={[0, 1.05, -4.15]}>
            <mesh castShadow>
              <boxGeometry args={[4.6, 1.8, 1.1]} />
              <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.2, 0.56]}>
              <boxGeometry args={[3.8, 0.2, 0.03]} />
              <meshStandardMaterial color={bessColor} emissive={bessColor} emissiveIntensity={1.5} />
            </mesh>
          </group>
        </group>
      )}

      {/* 3. Multi-MW Direct-Connected Wind Turbine (Northeast, when wind_capacity_mw > 0) */}
      {config.wind_capacity_mw > 0.1 && (
        <group
          position={[16.5, 0.12, -11.5]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("wind");
          }}
        >
          {/* Octagonal Reinforced Foundation Pedestal */}
          <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[1.65, 2.0, 0.5, 8]} />
            <meshStandardMaterial color="#475569" roughness={0.8} />
          </mesh>
          {/* Tapered Tubular Steel Tower */}
          <mesh position={[0, 8.2, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.68, 15.8, 20]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.32} metalness={0.38} />
          </mesh>
          {/* Red Aviation Safety Warning Band */}
          <mesh position={[0, 11.4, 0]}>
            <cylinderGeometry args={[0.45, 0.48, 0.85, 20]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
          {/* Tower Base Steel Service Door */}
          <mesh position={[0, 1.15, 0.66]}>
            <boxGeometry args={[0.42, 0.95, 0.08]} />
            <meshStandardMaterial color="#334155" metalness={0.7} />
          </mesh>
          {/* Sculpted Aerodynamic Nacelle + Cooling Radiator Hood */}
          <mesh position={[0, 16.25, -0.15]} castShadow>
            <boxGeometry args={[1.15, 1.1, 2.9]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.45} />
          </mesh>
          {/* Blinking Red Aviation Beacon Light */}
          <mesh ref={beaconRef} position={[0, 17.0, -1.2]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
          </mesh>
          {/* Animated 3-Blade Rotor Assembly */}
          <group ref={windRotorRef} position={[0, 16.25, 1.45]}>
            {/* Conical aerodynamic spinner nose */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.56, 1.1, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.25} metalness={0.35} />
            </mesh>
            {[0, 1, 2].map((b) => (
              <group key={b} rotation={[0, 0, (b * Math.PI * 2) / 3]}>
                <mesh position={[0, 3.4, 0]} rotation={[0, 0.25, 0]} castShadow>
                  <boxGeometry args={[0.36, 6.6, 0.08]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.22} metalness={0.25} />
                </mesh>
                {/* Red blade tip safety stripe */}
                <mesh position={[0, 6.25, 0]} rotation={[0, 0.25, 0]}>
                  <boxGeometry args={[0.26, 0.9, 0.085]} />
                  <meshStandardMaterial color="#dc2626" roughness={0.35} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      )}

      {/* 4. 110kV Substation, Finned Transformers, Gantry & Lattice Steel Transmission Tower */}
      <group
        position={[10.5, 0.12, -2.5]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("substation");
        }}
      >
        {/* Concrete Oil-Containment Bund */}
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[7.4, 0.16, 7.2]} />
          <meshStandardMaterial color="#334155" roughness={0.82} />
        </mesh>

        {/* 2 Detailed 110kV/10kV Oil-Immersed Main Transformers */}
        {[-1.7, 1.7].map((zOff, i) => (
          <group key={i} position={[-0.7, 0.16, zOff]}>
            {/* Transformer main tank */}
            <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.1, 2.2, 1.55]} />
              <meshStandardMaterial
                color={selectedAsset === "substation" ? "#475569" : "#64748b"}
                roughness={0.38}
                metalness={0.68}
              />
            </mesh>
            {/* Side radiator cooling fin banks */}
            {[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((fx, fi) => (
              <mesh key={fi} position={[fx, 1.25, 0.92]}>
                <boxGeometry args={[0.07, 1.85, 0.35]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
              </mesh>
            ))}
            {/* Cylindrical Oil Conservator Tank on top */}
            <mesh position={[-0.4, 2.7, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.26, 1.35, 14]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
            </mesh>
            {/* 3 Ribbed Porcelain HV Bushings */}
            {[-0.5, 0, 0.5].map((bz, bi) => (
              <group key={bi} position={[0.45, 2.65, bz]} rotation={[0, 0, -0.22]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.08, 0.12, 1.05, 12]} />
                  <meshStandardMaterial color="#78350f" roughness={0.25} metalness={0.3} />
                </mesh>
                <mesh position={[0, 0.52, 0]}>
                  <sphereGeometry args={[0.09, 10, 10]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* Steel Busbar Gantry Portal Frame */}
        <group position={[1.4, 0.16, 0]}>
          {[-2.8, 2.8].map((zP, pi) => (
            <mesh key={pi} position={[0, 2.2, zP]} castShadow>
              <boxGeometry args={[0.24, 4.4, 0.24]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, 4.3, 0]} castShadow>
            <boxGeometry args={[0.26, 0.28, 6.0]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.3} />
          </mesh>
        </group>

        {/* True 4-Legged Tapered Lattice Steel Transmission Tower (Grid Interconnect) */}
        <group position={[8.6, 0.04, 0]}>
          {/* 4 Angled Corner Lattice Legs */}
          {[
            [-0.85, -0.85, -0.24, -0.24],
            [0.85, -0.85, 0.24, -0.24],
            [-0.85, 0.85, -0.24, 0.24],
            [0.85, 0.85, 0.24, 0.24],
          ].map(([bx, bz, tx, tz], li) => {
            const dx = tx - bx;
            const dz = tz - bz;
            const len = Math.sqrt(dx * dx + 9.2 * 9.2 + dz * dz);
            return (
              <mesh
                key={li}
                position={[(bx + tx) / 2, 4.6, (bz + tz) / 2]}
                rotation={[Math.atan2(dz, 9.2), 0, -Math.atan2(dx, 9.2)]}
                castShadow
              >
                <boxGeometry args={[0.11, len, 0.11]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.32} />
              </mesh>
            );
          })}
          {/* Horizontal Tower Bracing Tiers */}
          {[1.8, 3.8, 5.8, 7.6].map((ty, ti) => {
            const w = 1.48 - ti * 0.28;
            return (
              <mesh key={ti} position={[0, ty, 0]}>
                <boxGeometry args={[w, 0.08, w]} />
                <meshStandardMaterial color="#64748b" wireframe metalness={0.7} />
              </mesh>
            );
          })}
          {/* Upper & Lower Crossarms + Hanging Ceramic Insulator Strings */}
          {[
            [6.6, 4.4],
            [4.9, 3.6],
          ].map(([cy, cw], ci) => (
            <group key={ci} position={[0, cy, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.2, 0.22, cw]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.28} />
              </mesh>
              {[-cw * 0.42, cw * 0.42].map((iz, ii) => (
                <mesh key={ii} position={[0, -0.45, iz]}>
                  <cylinderGeometry args={[0.07, 0.09, 0.72, 10]} />
                  <meshStandardMaterial color="#38bdf8" roughness={0.25} metalness={0.4} />
                </mesh>
              ))}
            </group>
          ))}
        </group>

        {/* Active Grid Demand Response (DR) Pulsing Alert Ring */}
        {frame.drActive && (
          <mesh ref={drPulseRef} position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.7, 4.2, 40]} />
            <meshStandardMaterial
              color="#f43f5e"
              emissive="#f43f5e"
              emissiveIntensity={2.2}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>

      {/* Sagging Catenary HV Conductors from Substation Gantry -> Lattice Tower */}
      {catenaryGeoms.map((geom, idx) => (
        <mesh key={idx} geometry={geom}>
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}
