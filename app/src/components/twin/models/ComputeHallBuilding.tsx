import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CampusTextures } from "../proceduralTextures";
import type { AssetId, RackTelemetry, TwinFrameSnapshot } from "../twinPhysics";

interface ComputeHallBuildingProps {
  frame: TwinFrameSnapshot;
  textures: CampusTextures;
  thermalMode: boolean;
  cutawayRoof: boolean;
  selectedAsset: AssetId;
  selectedRackIdx: number | null;
  onSelectAsset: (a: AssetId) => void;
  onSelectRack: (r: RackTelemetry) => void;
}

export function ComputeHallBuilding({
  frame,
  textures,
  thermalMode,
  cutawayRoof,
  selectedAsset,
  selectedRackIdx,
  onSelectAsset,
  onSelectRack,
}: ComputeHallBuildingProps) {
  const racksRef = useRef<THREE.InstancedMesh>(null);
  const ledsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  // Multi-material for GPU server racks: textured front/back with glowing LEDs, brushed steel sides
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
      emissiveIntensity: 1.35,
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

  useEffect(() => {
    return () => {
      rackMaterials.forEach((m) => m.dispose());
      thermalMaterial.dispose();
    };
  }, [rackMaterials, thermalMaterial]);

  useEffect(() => {
    if (!racksRef.current || !ledsRef.current) return;
    frame.racks.forEach((rack, i) => {
      dummy.position.set(rack.x, 1.38, rack.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      racksRef.current!.setMatrixAt(i, dummy.matrix);

      if (thermalMode) {
        color.set(rack.thermalColorHex);
      } else if (selectedRackIdx === i) {
        color.set("#34d399");
      } else {
        color.set("#ffffff");
      }
      racksRef.current!.setColorAt(i, color);

      dummy.position.set(rack.x, 2.55, rack.z);
      dummy.scale.set(1, 1, 1);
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

  const handleRackClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (typeof e.instanceId === "number" && frame.racks[e.instanceId]) {
      onSelectRack(frame.racks[e.instanceId]);
    }
  };

  const rowZs = [-4.2, -1.6, 1.6, 4.2];

  return (
    <group>
      {/* Concrete Plinth Foundation */}
      <mesh
        position={[-6, 0.19, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("hall");
        }}
      >
        <boxGeometry args={[19.4, 0.22, 13.8]} />
        <meshStandardMaterial color="#334155" roughness={0.75} metalness={0.2} />
      </mesh>

      {/* 600mm Anti-Static Raised White-Space Floor */}
      <mesh
        position={[-6, 0.31, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("hall");
        }}
      >
        <boxGeometry args={[18.8, 0.04, 13.2]} />
        <meshStandardMaterial
          map={textures.raisedFloorMap}
          color={selectedAsset === "hall" ? "#dbeafe" : "#cbd5e1"}
          roughness={0.48}
          metalness={0.18}
        />
      </mesh>

      {/* Recessed Cold-Aisle Blue LED Floor Strips */}
      {[-2.9, 2.9].map((zPos, i) => (
        <mesh key={i} position={[-6.0, 0.335, zPos]}>
          <boxGeometry args={[15.4, 0.015, 0.14]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={1.6}
          />
        </mesh>
      ))}
      {/* Center Hot-Aisle Warm LED Accent Strip */}
      <mesh position={[-6.0, 0.335, 0]}>
        <boxGeometry args={[15.4, 0.015, 0.12]} />
        <meshStandardMaterial color="#fb7185" emissive="#f43f5e" emissiveIntensity={1.0} />
      </mesh>

      {/* 64 High-Detail Instanced 42U GPU Server Racks */}
      <instancedMesh
        ref={racksRef}
        args={[undefined, undefined, frame.racks.length]}
        material={thermalMode ? thermalMaterial : rackMaterials}
        castShadow
        receiveShadow
        onClick={handleRackClick}
      >
        <boxGeometry args={[0.76, 2.26, 1.14]} />
      </instancedMesh>

      {/* Per-Rack Top Telemetry Status Bars */}
      <instancedMesh ref={ledsRef} args={[undefined, undefined, frame.racks.length]}>
        <boxGeometry args={[0.7, 0.08, 0.24]} />
        <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.7} roughness={0.2} />
      </instancedMesh>

      {/* Cold-Aisle Containment Glass Arches + Steel Portal Frames + Sliding End Doors */}
      {[-2.9, 2.9].map((zPos, idx) => (
        <group key={idx} position={[-6.0, 0, zPos]}>
          {/* Glass skylight roof */}
          <mesh position={[0, 2.74, 0]}>
            <boxGeometry args={[15.8, 0.06, 1.44]} />
            <meshStandardMaterial
              color="#bae6fd"
              emissive="#0284c7"
              emissiveIntensity={thermalMode ? 0.5 : 0.15}
              transparent
              opacity={0.28}
              roughness={0.1}
              metalness={0.35}
            />
          </mesh>
          {/* Steel containment arch ribs */}
          {[-7.6, -3.8, 0, 3.8, 7.6].map((xRib, ri) => (
            <mesh key={ri} position={[xRib, 2.74, 0]}>
              <boxGeometry args={[0.08, 0.11, 1.52]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} />
            </mesh>
          ))}
          {/* Sliding glass end doors */}
          {[-7.85, 7.85].map((xEnd, ei) => (
            <group key={ei} position={[xEnd, 1.52, 0]}>
              <mesh>
                <boxGeometry args={[0.06, 2.4, 1.38]} />
                <meshStandardMaterial
                  color="#93c5fd"
                  transparent
                  opacity={0.22}
                  roughness={0.1}
                  metalness={0.5}
                />
              </mesh>
              <mesh position={[0, 1.2, 0]}>
                <boxGeometry args={[0.1, 0.1, 1.48]} />
                <meshStandardMaterial color="#334155" metalness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* 4 Detailed In-Row Liquid Cooling CDUs (Coolant Distribution Units) */}
      {rowZs.map((zPos, i) => (
        <group
          key={i}
          position={[2.1, 0.32, zPos]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("cdu");
          }}
        >
          {/* Stainless cabinet chassis */}
          <mesh position={[0, 1.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 2.24, 1.12]} />
            <meshStandardMaterial
              color={selectedAsset === "cdu" ? "#0e7490" : "#334155"}
              roughness={0.3}
              metalness={0.72}
            />
          </mesh>
          {/* Brushed front stainless panel */}
          <mesh position={[0.49, 1.12, 0]}>
            <boxGeometry args={[0.03, 2.1, 0.98]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.28} metalness={0.8} />
          </mesh>
          {/* Glowing CDU touchscreen HMI */}
          <mesh position={[0.515, 1.55, 0]}>
            <boxGeometry args={[0.02, 0.42, 0.56]} />
            <meshStandardMaterial color="#0ea5e9" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
          {/* Dual vertical insulated blue/red riser pipes into overhead header */}
          <mesh position={[-0.18, 2.52, -0.22]}>
            <cylinderGeometry args={[0.07, 0.07, 0.65, 10]} />
            <meshStandardMaterial color="#0284c7" metalness={0.65} roughness={0.25} />
          </mesh>
          <mesh position={[-0.18, 2.52, 0.22]}>
            <cylinderGeometry args={[0.07, 0.07, 0.65, 10]} />
            <meshStandardMaterial color="#e11d48" metalness={0.65} roughness={0.25} />
          </mesh>
          {/* Flanged pipe collars */}
          <mesh position={[-0.18, 2.28, -0.22]}>
            <cylinderGeometry args={[0.11, 0.11, 0.06, 10]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[-0.18, 2.28, 0.22]}>
            <cylinderGeometry args={[0.11, 0.11, 0.06, 10]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Overhead Insulated Liquid Cooling Manifolds + Yellow Fiber Runner + Power Busways */}
      {rowZs.map((zPos, i) => (
        <group key={i}>
          {/* Supply blue chilled manifold */}
          <mesh position={[-6.0, 3.12, zPos - 0.24]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.085, 0.085, 16.5, 12]} />
            <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.4} metalness={0.65} roughness={0.22} />
          </mesh>
          {/* Return warm rose manifold */}
          <mesh position={[-6.0, 3.12, zPos + 0.24]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.085, 0.085, 16.5, 12]} />
            <meshStandardMaterial color="#fb7185" emissive="#e11d48" emissiveIntensity={0.4} metalness={0.65} roughness={0.22} />
          </mesh>
          {/* High-density overhead 400V silver busway */}
          <mesh position={[-6.0, 2.92, zPos]}>
            <boxGeometry args={[16.2, 0.1, 0.16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
          </mesh>
          {/* Yellow InfiniBand optical fiber raceway */}
          <mesh position={[-6.0, 3.3, zPos]}>
            <boxGeometry args={[16.0, 0.07, 0.22]} />
            <meshStandardMaterial color="#eab308" roughness={0.45} metalness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Architectural Data Center Exterior Shell (Steel Piers + Mullioned Curtain Wall + Louvers) */}
      <group>
        {/* Structural perimeter steel H-columns */}
        {[-15.4, -10.7, -6.0, -1.3, 3.4].map((xCol, i) => (
          <group key={i}>
            <mesh position={[xCol, 2.65, -6.65]} castShadow>
              <boxGeometry args={[0.36, 4.7, 0.36]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
            </mesh>
            <mesh position={[xCol, 2.65, 6.65]} castShadow>
              <boxGeometry args={[0.36, 4.7, 0.36]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
            </mesh>
          </group>
        ))}

        {/* Horizontal architectural fascia header beams */}
        <mesh position={[-6.0, 4.92, 6.65]}>
          <boxGeometry args={[19.2, 0.34, 0.42]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[-6.0, 4.92, -6.65]}>
          <boxGeometry args={[19.2, 0.34, 0.42]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[-15.4, 4.92, 0]}>
          <boxGeometry args={[0.42, 0.34, 13.7]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[3.4, 4.92, 0]}>
          <boxGeometry args={[0.42, 0.34, 13.7]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.28} />
        </mesh>

        {/* Subtle glowing emerald architectural roofline accent */}
        <mesh position={[-6.0, 5.1, 6.82]}>
          <boxGeometry args={[18.8, 0.06, 0.06]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.3} />
        </mesh>

        {/* Glass Curtain Wall Panels + Architectural Vertical Louvers on West Core */}
        <mesh position={[-6.0, 2.55, 6.65]}>
          <boxGeometry args={[18.6, 4.35, 0.06]} />
          <meshStandardMaterial
            color="#93c5fd"
            transparent
            opacity={cutawayRoof ? 0.08 : 0.28}
            roughness={0.08}
            metalness={0.75}
          />
        </mesh>
        <mesh position={[-6.0, 2.55, -6.65]}>
          <boxGeometry args={[18.6, 4.35, 0.06]} />
          <meshStandardMaterial
            color="#93c5fd"
            transparent
            opacity={cutawayRoof ? 0.08 : 0.28}
            roughness={0.08}
            metalness={0.75}
          />
        </mesh>

        {/* Architectural vertical louvers on west facade */}
        {!cutawayRoof &&
          Array.from({ length: 14 }).map((_, i) => (
            <mesh key={i} position={[-15.52, 2.55, -5.85 + i * 0.9]} castShadow>
              <boxGeometry args={[0.18, 4.3, 0.08]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
            </mesh>
          ))}

        {/* Solid Roof Deck + Parapet + Tilted Monocrystalline Rooftop PV Array */}
        {!cutawayRoof && (
          <group position={[-6.0, 5.12, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[19.2, 0.22, 13.7]} />
              <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.35} />
            </mesh>
            {/* Parapet safety coping */}
            <mesh position={[0, 0.24, 6.72]}>
              <boxGeometry args={[19.2, 0.28, 0.22]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.24, -6.72]}>
              <boxGeometry args={[19.2, 0.28, 0.22]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
            </mesh>
            {/* Rooftop PV Array Rows */}
            {[-4.3, -1.45, 1.45, 4.3].map((zOff, rIdx) => (
              <group key={rIdx} position={[0, 0.48, zOff]}>
                {/* Galvanized mounting frame */}
                {[-6.5, -2.2, 2.2, 6.5].map((xLeg, li) => (
                  <mesh key={li} position={[xLeg, -0.18, 0]}>
                    <boxGeometry args={[0.1, 0.36, 1.2]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
                  </mesh>
                ))}
                <mesh
                  rotation={[0.3, 0, 0]}
                  castShadow
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectAsset("pv");
                  }}
                >
                  <boxGeometry args={[16.2, 0.07, 1.85]} />
                  <meshStandardMaterial
                    map={textures.pvCellMap}
                    color="#ffffff"
                    emissive="#f59e0b"
                    emissiveIntensity={frame.pvGlowIntensity * 0.42}
                    roughness={0.18}
                    metalness={0.72}
                  />
                </mesh>
              </group>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}
