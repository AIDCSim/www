import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { SimulationConfig } from "../../../types/simulation";
import type { CampusTextures } from "../proceduralTextures";
import type { AssetId, RackTelemetry, TwinFrameSnapshot } from "../twinPhysics";

interface BuildingDistributedModelsProps {
  frame: TwinFrameSnapshot;
  config: SimulationConfig;
  textures: CampusTextures;
  thermalMode: boolean;
  cutawayRoof: boolean;
  selectedAsset: AssetId;
  selectedRackIdx: number | null;
  onSelectAsset: (a: AssetId) => void;
  onSelectRack: (r: RackTelemetry) => void;
}

const NEIGHBOR_TOWERS: Array<{ pos: [number, number, number]; w: number; d: number; h: number }> = [
  { pos: [-17, 0, -10], w: 7.5, d: 6.5, h: 16.5 },
  { pos: [18, 0, -11], w: 8.2, d: 6.2, h: 20.0 },
  { pos: [-16, 0, 12], w: 6.8, d: 6.2, h: 14.5 },
  { pos: [17, 0, 13], w: 7.4, d: 6.8, h: 17.5 },
  { pos: [0, 0, -18], w: 9.0, d: 6.5, h: 19.0 },
];

export function BuildingDistributedModels({
  frame,
  config,
  textures,
  thermalMode,
  cutawayRoof,
  selectedAsset,
  selectedRackIdx,
  onSelectAsset,
  onSelectRack,
}: BuildingDistributedModelsProps) {
  const racksRef = useRef<THREE.InstancedMesh>(null);
  const ledsRef = useRef<THREE.InstancedMesh>(null);
  const fanRefs = useRef<Array<THREE.Group | null>>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  const rackMaterials = useMemo(() => {
    const sideMat = new THREE.MeshStandardMaterial({
      map: textures.rackSideMap,
      roughness: 0.42,
      metalness: 0.62,
    });
    const topMat = new THREE.MeshStandardMaterial({
      color: "#1e293b",
      roughness: 0.5,
      metalness: 0.55,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: textures.rackFrontMap,
      emissiveMap: textures.rackFrontEmissive,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 1.3,
      roughness: 0.35,
      metalness: 0.55,
    });
    return [sideMat, sideMat, topMat, topMat, frontMat, frontMat];
  }, [textures]);

  const thermalMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.32,
        metalness: 0.35,
      }),
    [],
  );

  const neighborCount = Math.min(Math.max(frame.buildingCount - 1, 0), NEIGHBOR_TOWERS.length);
  const vppArcGeoms = useMemo(() => {
    return NEIGHBOR_TOWERS.slice(0, neighborCount).map((nt) => {
      const start = new THREE.Vector3(-1.5, 19.6, 0);
      const end = new THREE.Vector3(nt.pos[0], nt.h * 0.85, nt.pos[2]);
      const mid = new THREE.Vector3(
        (start.x + end.x) / 2,
        Math.max(start.y, end.y) + 4.2,
        (start.z + end.z) / 2,
      );
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      return new THREE.TubeGeometry(curve, 24, 0.08, 6, false);
    });
  }, [neighborCount]);

  useEffect(() => {
    return () => {
      rackMaterials.forEach((m) => m.dispose());
      thermalMaterial.dispose();
    };
  }, [rackMaterials, thermalMaterial]);

  useEffect(() => {
    return () => {
      vppArcGeoms.forEach((g) => g.dispose());
    };
  }, [vppArcGeoms]);

  useEffect(() => {
    if (!racksRef.current || !ledsRef.current) return;
    frame.racks.forEach((rack, i) => {
      dummy.position.set(rack.x, 1.36, rack.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      racksRef.current!.setMatrixAt(i, dummy.matrix);

      if (thermalMode) color.set(rack.thermalColorHex);
      else if (selectedRackIdx === i) color.set("#34d399");
      else color.set("#ffffff");
      racksRef.current!.setColorAt(i, color);

      dummy.position.set(rack.x, 2.52, rack.z);
      dummy.updateMatrix();
      ledsRef.current!.setMatrixAt(i, dummy.matrix);

      color.set(thermalMode ? rack.thermalColorHex : rack.ledColorHex);
      ledsRef.current!.setColorAt(i, color);
    });
    racksRef.current.instanceMatrix.needsUpdate = true;
    if (racksRef.current.instanceColor) racksRef.current.instanceColor.needsUpdate = true;
    ledsRef.current.instanceMatrix.needsUpdate = true;
    if (ledsRef.current.instanceColor) ledsRef.current.instanceColor.needsUpdate = true;
  }, [frame.racks, thermalMode, selectedRackIdx, dummy, color]);

  useFrame((_, delta) => {
    const radPerSec = (frame.coolingFanRpm / 60) * Math.PI * 2;
    for (const f of fanRefs.current) {
      if (f) f.rotation.y += delta * radPerSec;
    }
  });

  const handleRackClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (typeof e.instanceId === "number" && frame.racks[e.instanceId]) {
      onSelectRack(frame.racks[e.instanceId]);
    }
  };

  const bessColor =
    frame.bessMode === "discharging"
      ? "#a855f7"
      : frame.bessMode === "charging"
        ? "#38bdf8"
        : "#10b981";
  const txColor = frame.transformerUtilPct > 92 ? "#ef4444" : frame.transformerUtilPct > 78 ? "#f59e0b" : "#10b981";
  const tesFillRatio = Math.max(0.1, Math.min(0.95, frame.tesSocPct / 100));
  const officeEmissive = 0.25 + frame.officeOccupancyFactor * 1.15;
  const rowZs = [-2.7, -0.9, 0.9, 2.7];

  return (
    <group>
      {/* Urban CBD Granite Plaza & Street Grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#111a28" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[48, 0.08, 46]} />
        <meshStandardMaterial map={textures.concreteMap} color="#475569" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[26, 0.06, 18]} />
        <meshStandardMaterial color="#334155" roughness={0.7} metalness={0.1} />
      </mesh>
      {/* Perimeter urban street curbs & emerald landscape strips */}
      {[-15.5, 15.5].map((zOff, i) => (
        <mesh key={i} position={[0, 0.07, zOff]} receiveShadow>
          <boxGeometry args={[36, 0.08, 2.2]} />
          <meshStandardMaterial color="#1b3a2e" roughness={0.92} />
        </mesh>
      ))}
      {[
        [-14, 14.2],
        [-5, 14.2],
        [4, 14.2],
        [13, 14.2],
      ].map(([tx, tz], i) => (
        <group key={i} position={[tx, 0.08, tz]}>
          <mesh position={[0, 0.8, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.19, 1.6, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.2, 0]} castShadow>
            <sphereGeometry args={[1.05, 10, 10]} />
            <meshStandardMaterial color="#1f5a44" roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Podium Embedded AI Compute Room (1F-2F) */}
      <group>
        {/* Podium concrete plinth & anti-static raised floor */}
        <mesh
          position={[-1.5, 0.16, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("hall");
          }}
        >
          <boxGeometry args={[12.2, 0.22, 9.4]} />
          <meshStandardMaterial color="#334155" roughness={0.72} metalness={0.22} />
        </mesh>
        <mesh
          position={[-1.5, 0.29, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("hall");
          }}
        >
          <boxGeometry args={[11.6, 0.04, 8.8]} />
          <meshStandardMaterial
            map={textures.raisedFloorMap}
            color={selectedAsset === "hall" ? "#dbeafe" : "#cbd5e1"}
            roughness={0.48}
          />
        </mesh>

        {/* Cold-aisle LED strips */}
        {[-1.8, 1.8].map((zPos, i) => (
          <mesh key={i} position={[-1.8, 0.32, zPos]}>
            <boxGeometry args={[7.8, 0.015, 0.14]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.6} />
          </mesh>
        ))}

        {/* 32 Instanced 42U Edge AI Server Racks (4 rows x 8 cols) */}
        <instancedMesh
          ref={racksRef}
          args={[undefined, undefined, frame.racks.length]}
          material={thermalMode ? thermalMaterial : rackMaterials}
          castShadow
          receiveShadow
          onClick={handleRackClick}
        >
          <boxGeometry args={[0.74, 2.22, 1.08]} />
        </instancedMesh>
        <instancedMesh ref={ledsRef} args={[undefined, undefined, frame.racks.length]}>
          <boxGeometry args={[0.68, 0.08, 0.22]} />
          <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.75} roughness={0.2} />
        </instancedMesh>

        {/* In-Row Liquid Cooling CDUs & Waste-Heat Plate Heat Exchanger */}
        {rowZs.map((zPos, i) => (
          <group
            key={i}
            position={[3.1, 0.3, zPos]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectAsset("cdu");
            }}
          >
            <mesh position={[0, 1.1, 0]} castShadow>
              <boxGeometry args={[0.92, 2.2, 0.98]} />
              <meshStandardMaterial
                color={selectedAsset === "cdu" ? "#0e7490" : frame.qHeatReusedMwTh > 0.01 ? "#9a3412" : "#334155"}
                roughness={0.3}
                metalness={0.72}
              />
            </mesh>
            <mesh position={[0.47, 1.5, 0]}>
              <boxGeometry args={[0.02, 0.42, 0.5]} />
              <meshStandardMaterial
                color={frame.qHeatReusedMwTh > 0.01 ? "#fb923c" : "#0ea5e9"}
                emissive={frame.qHeatReusedMwTh > 0.01 ? "#f97316" : "#38bdf8"}
                emissiveIntensity={1.6}
              />
            </mesh>
          </group>
        ))}

        {/* Podium Perimeter Steel Columns & Fascia */}
        {[-7.2, -3.4, 0.4, 4.2].map((xCol, i) => (
          <group key={i}>
            <mesh position={[xCol, 1.9, -4.45]} castShadow>
              <boxGeometry args={[0.32, 3.6, 0.32]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
            </mesh>
            <mesh position={[xCol, 1.9, 4.45]} castShadow>
              <boxGeometry args={[0.32, 3.6, 0.32]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
            </mesh>
          </group>
        ))}
        <mesh position={[-1.5, 3.62, 0]}>
          <boxGeometry args={[12.4, 0.28, 9.6]} />
          <meshStandardMaterial
            color="#334155"
            transparent
            opacity={cutawayRoof ? 0.14 : 0.92}
            metalness={0.6}
            roughness={0.35}
          />
        </mesh>
        {/* Podium glazing */}
        {!cutawayRoof && (
          <>
            <mesh position={[-1.5, 1.9, 4.45]}>
              <boxGeometry args={[11.8, 3.2, 0.08]} />
              <meshStandardMaterial color="#93c5fd" transparent opacity={0.28} roughness={0.1} metalness={0.7} />
            </mesh>
            <mesh position={[-1.5, 1.9, -4.45]}>
              <boxGeometry args={[11.8, 3.2, 0.08]} />
              <meshStandardMaterial color="#93c5fd" transparent opacity={0.28} roughness={0.1} metalness={0.7} />
            </mesh>
          </>
        )}
      </group>

      {/* High-Rise Glass Curtain-Wall Office Tower Shaft (3F-16F) */}
      <group position={[-1.5, 3.76, 0]}>
        {/* Structural corner steel piers */}
        {[
          [-5.45, -3.9],
          [5.45, -3.9],
          [-5.45, 3.9],
          [5.45, 3.9],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 8.7, cz]} castShadow>
            <boxGeometry args={[0.38, 17.5, 0.38]} />
            <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.25} />
          </mesh>
        ))}

        {/* Interior office floorplates visible during cutaway */}
        {Array.from({ length: 6 }).map((_, fi) => (
          <mesh key={fi} position={[0, 1.5 + fi * 2.8, 0]}>
            <boxGeometry args={[10.5, 0.14, 7.4]} />
            <meshStandardMaterial
              color="#64748b"
              transparent
              opacity={cutawayRoof ? 0.28 : 0.72}
              roughness={0.5}
            />
          </mesh>
        ))}

        {/* Central vertical HVAC/power riser core */}
        <mesh position={[4.1, 8.7, 0]}>
          <boxGeometry args={[1.6, 17.4, 2.2]} />
          <meshStandardMaterial
            color="#1e293b"
            transparent
            opacity={cutawayRoof ? 0.45 : 0.85}
            metalness={0.4}
          />
        </mesh>

        {/* Curtain-wall textured office facade shell */}
        <mesh position={[0, 8.7, 0]} castShadow={!cutawayRoof}>
          <boxGeometry args={[10.9, 17.4, 7.8]} />
          <meshStandardMaterial
            map={textures.officeFacadeMap}
            emissiveMap={textures.officeFacadeEmissive}
            emissive="#fde68a"
            emissiveIntensity={officeEmissive}
            transparent
            opacity={cutawayRoof ? 0.22 : 0.88}
            roughness={0.18}
            metalness={0.72}
          />
        </mesh>

        {/* South-facade vertical BIPV spandrel bands */}
        {config.pv_capacity_mw > 0.01 &&
          [3.2, 6.2, 9.2, 12.2, 15.2].map((yPos, bi) => (
            <mesh
              key={bi}
              position={[0, yPos, 3.96]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAsset("pv");
              }}
            >
              <boxGeometry args={[10.2, 0.56, 0.08]} />
              <meshStandardMaterial
                map={textures.pvCellMap}
                emissive="#f59e0b"
                emissiveIntensity={frame.pvGlowIntensity * 0.45}
                roughness={0.16}
                metalness={0.78}
              />
            </mesh>
          ))}

        {/* Rooftop parapet slab & glowing architectural crown */}
        <mesh position={[0, 17.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[11.4, 0.34, 8.4]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, 17.7, 4.18]}>
          <boxGeometry args={[11.1, 0.09, 0.09]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.5} />
        </mesh>
      </group>

      {/* Rooftop Mechanical Crown: Dry Coolers, Buffer TES Tank & BIPV Array */}
      <group position={[0, 21.45, 0]}>
        {/* Modular Rooftop Dry-Coolers / Chillers */}
        {[-5.2, -2.5].map((xPos, i) => (
          <group
            key={i}
            position={[xPos, 0, -1.6]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectAsset("cooling");
            }}
          >
            <mesh position={[0, 0.85, 0]} castShadow>
              <boxGeometry args={[2.2, 1.7, 2.8]} />
              <meshStandardMaterial
                color={selectedAsset === "cooling" ? "#0e7490" : "#64748b"}
                roughness={0.4}
                metalness={0.5}
              />
            </mesh>
            <group
              ref={(el) => {
                fanRefs.current[i] = el;
              }}
              position={[0, 1.78, 0]}
            >
              <mesh>
                <cylinderGeometry args={[0.16, 0.16, 0.14, 12]} />
                <meshStandardMaterial color="#1e293b" metalness={0.8} />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((bi) => (
                <mesh key={bi} rotation={[0.18, (bi * Math.PI) / 3, 0]} position={[0, 0, 0]}>
                  <boxGeometry args={[0.16, 0.04, 1.55]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.7} />
                </mesh>
              ))}
            </group>
          </group>
        ))}

        {/* Rooftop Chilled-Water Buffer TES Tank */}
        {config.tes_capacity_mwh_th > 0.05 && (
          <group
            position={[1.8, 0, -1.8]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectAsset("tes");
            }}
          >
            <mesh position={[0, 1.3, 0]}>
              <cylinderGeometry args={[1.15, 1.15, 2.6, 20]} />
              <meshStandardMaterial color="#94a3b8" transparent opacity={0.28} metalness={0.6} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.05 + 1.2 * tesFillRatio, 0]}>
              <cylinderGeometry args={[1.05, 1.05, Math.max(0.2, 2.4 * tesFillRatio), 20]} />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive="#0284c7"
                emissiveIntensity={0.45}
                roughness={0.2}
              />
            </mesh>
          </group>
        )}

        {/* Tilted Rooftop Solar PV Array */}
        {config.pv_capacity_mw > 0.01 &&
          [-4.2, -1.5, 1.2].map((xOff, i) => (
            <group key={i} position={[xOff, 0.65, 2.0]}>
              <mesh
                rotation={[0.35, 0, 0]}
                castShadow
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAsset("pv");
                }}
              >
                <boxGeometry args={[2.35, 0.07, 2.1]} />
                <meshStandardMaterial
                  map={textures.pvCellMap}
                  emissive="#f59e0b"
                  emissiveIntensity={frame.pvGlowIntensity * 0.5}
                  roughness={0.18}
                  metalness={0.76}
                />
              </mesh>
            </group>
          ))}
      </group>

      {/* Courtyard 10kV Building Transformer Vault */}
      <group
        position={[8.4, 0.1, -2.6]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("substation");
        }}
      >
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[3.6, 0.24, 3.2]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
        <mesh position={[-0.75, 1.15, 0]} castShadow>
          <boxGeometry args={[1.4, 1.9, 2.2]} />
          <meshStandardMaterial
            color={selectedAsset === "substation" ? "#0f766e" : "#475569"}
            metalness={0.62}
            roughness={0.38}
          />
        </mesh>
        <mesh position={[0.85, 1.15, 0]} castShadow>
          <boxGeometry args={[1.3, 1.9, 2.2]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Live load indicator bar */}
        <mesh position={[0, 2.24, 0]}>
          <boxGeometry args={[2.8, 0.18, 0.3]} />
          <meshStandardMaterial color={txColor} emissive={txColor} emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* Courtyard Fire-Rated Cabinet LFP BESS */}
      {config.bess_energy_mwh > 0.05 && (
        <group
          position={[8.4, 0.1, 3.4]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("bess");
          }}
        >
          <mesh position={[0, 0.1, 0]} receiveShadow>
            <boxGeometry args={[3.4, 0.2, 4.2]} />
            <meshStandardMaterial color="#334155" roughness={0.8} />
          </mesh>
          {[-1.1, 0.9].map((zOff, i) => (
            <group key={i} position={[0, 1.1, zOff]}>
              <mesh castShadow>
                <boxGeometry args={[2.6, 1.85, 1.45]} />
                <meshStandardMaterial
                  map={textures.bessWallMap}
                  color={selectedAsset === "bess" ? "#dbeafe" : "#f8fafc"}
                  roughness={0.4}
                  metalness={0.35}
                />
              </mesh>
              <mesh position={[0, 0.96, 0.65]}>
                <boxGeometry args={[2.2, 0.08, 0.08]} />
                <meshStandardMaterial color={bessColor} emissive={bessColor} emissiveIntensity={1.6} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Surrounding Distributed Neighbor Towers + VPP Fiber Interconnect Arcs */}
      {NEIGHBOR_TOWERS.slice(0, neighborCount).map((nt, i) => (
        <group key={i} position={nt.pos}>
          <mesh position={[0, nt.h / 2, 0]} castShadow>
            <boxGeometry args={[nt.w, nt.h, nt.d]} />
            <meshStandardMaterial
              map={textures.officeFacadeMap}
              emissiveMap={textures.officeFacadeEmissive}
              emissive="#93c5fd"
              emissiveIntensity={0.25 + frame.officeOccupancyFactor * 0.45}
              transparent
              opacity={0.55}
              roughness={0.25}
              metalness={0.65}
            />
          </mesh>
          <mesh position={[0, nt.h + 0.18, 0]}>
            <boxGeometry args={[nt.w + 0.2, 0.2, nt.d + 0.2]} />
            <meshStandardMaterial color="#0ea5e9" emissive="#38bdf8" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}
      {vppArcGeoms.map((geom, i) => (
        <mesh key={i} geometry={geom}>
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={frame.drActive ? 2.2 : 1.1}
            transparent
            opacity={0.75}
          />
        </mesh>
      ))}
    </group>
  );
}
