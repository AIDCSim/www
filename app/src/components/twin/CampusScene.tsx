import { Grid, OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { SimulationConfig } from "../../types/simulation";
import { FlowConduit } from "./FlowParticles";
import type { AssetId, CameraPresetId, RackTelemetry, TwinFrameSnapshot } from "./twinPhysics";

export interface SceneOverlayOptions {
  thermalMode: boolean;
  showPowerFlow: boolean;
  showCoolantFlow: boolean;
  cutawayRoof: boolean;
  showLabels: boolean;
}

export interface CampusSceneProps {
  frame: TwinFrameSnapshot;
  config: SimulationConfig;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  overlays: SceneOverlayOptions;
  selectedAsset: AssetId;
  selectedRackIdx: number | null;
  onSelectAsset: (asset: AssetId) => void;
  onSelectRack: (rack: RackTelemetry) => void;
  labels: Record<AssetId, string>;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [28, 22, 27], target: [0.5, 1.5, -0.5] },
  hall: { pos: [-17, 9.5, 11], target: [-6, 1.6, 0] },
  thermal: { pos: [-6, 15.5, 11.5], target: [-6, 1.2, 0] },
  cooling: { pos: [12, 11.5, -24], target: [-1.5, 2.2, -12.5] },
  microgrid: { pos: [24, 13.5, 18], target: [8, 1.5, 4] },
};

function CameraRig({
  preset,
  trigger,
}: {
  preset: CameraPresetId;
  trigger: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const animating = useRef(false);

  useEffect(() => {
    const p = CAMERA_PRESETS[preset];
    desiredPos.current.set(...p.pos);
    desiredTarget.current.set(...p.target);
    animating.current = true;
  }, [preset, trigger]);

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const step = 1 - Math.exp(-delta * 5.2);
    camera.position.lerp(desiredPos.current, step);
    controlsRef.current.target.lerp(desiredTarget.current, step);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(desiredPos.current) < 0.08 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.08
    ) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={6}
      maxDistance={65}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
}

function ZoneTag({
  position,
  text,
  metric,
  active,
  visible,
  onClick,
}: {
  position: [number, number, number];
  text: string;
  metric: string;
  active: boolean;
  visible: boolean;
  onClick: () => void;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = 42;
      const pad = 6;
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      ctx.beginPath();
      ctx.roundRect(pad, pad, w, h, r);
      ctx.fillStyle = active ? "rgba(6, 78, 59, 0.92)" : "rgba(15, 23, 42, 0.86)";
      ctx.fill();
      ctx.lineWidth = active ? 4 : 2.5;
      ctx.strokeStyle = active ? "#34d399" : "rgba(100, 116, 139, 0.85)";
      ctx.stroke();

      // Status dot
      ctx.beginPath();
      ctx.arc(38, canvas.height / 2, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = "#10b981";
      ctx.fill();

      // Zone name
      ctx.font = "600 26px system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillStyle = "#f8fafc";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 58, canvas.height / 2, 240);

      // Metric pill right side
      ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = "#67e8f9";
      ctx.textAlign = "right";
      ctx.fillText(metric, canvas.width - 28, canvas.height / 2, 195);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [text, metric, active]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  if (!visible) return null;
  return (
    <sprite
      position={position}
      scale={[6.2, 1.16, 1]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}

function ComputeHall({
  frame,
  overlays,
  selectedAsset,
  selectedRackIdx,
  onSelectAsset,
  onSelectRack,
  hallLabel,
  cduLabel,
}: {
  frame: TwinFrameSnapshot;
  overlays: SceneOverlayOptions;
  selectedAsset: AssetId;
  selectedRackIdx: number | null;
  onSelectAsset: (a: AssetId) => void;
  onSelectRack: (r: RackTelemetry) => void;
  hallLabel: string;
  cduLabel: string;
}) {
  const racksRef = useRef<THREE.InstancedMesh>(null);
  const ledsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (!racksRef.current || !ledsRef.current) return;
    frame.racks.forEach((rack, i) => {
      dummy.position.set(rack.x, 1.32, rack.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      racksRef.current!.setMatrixAt(i, dummy.matrix);

      if (overlays.thermalMode) {
        color.set(rack.thermalColorHex);
      } else if (selectedRackIdx === i) {
        color.set("#10b981");
      } else {
        color.set("#1e293b");
      }
      racksRef.current!.setColorAt(i, color);

      dummy.position.set(rack.x, 2.48, rack.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ledsRef.current!.setMatrixAt(i, dummy.matrix);

      color.set(overlays.thermalMode ? rack.thermalColorHex : rack.ledColorHex);
      ledsRef.current!.setColorAt(i, color);
    });
    racksRef.current.instanceMatrix.needsUpdate = true;
    if (racksRef.current.instanceColor) racksRef.current.instanceColor.needsUpdate = true;
    ledsRef.current.instanceMatrix.needsUpdate = true;
    if (ledsRef.current.instanceColor) ledsRef.current.instanceColor.needsUpdate = true;
  }, [frame.racks, overlays.thermalMode, selectedRackIdx, dummy, color]);

  const handleRackClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (typeof e.instanceId === "number" && frame.racks[e.instanceId]) {
      onSelectRack(frame.racks[e.instanceId]);
    }
  };

  return (
    <group>
      {/* Raised floor platform */}
      <mesh
        position={[-6, 0.16, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("hall");
        }}
      >
        <boxGeometry args={[18.8, 0.32, 13.4]} />
        <meshStandardMaterial
          color={selectedAsset === "hall" ? "#1e3a52" : "#152033"}
          roughness={0.65}
          metalness={0.25}
        />
      </mesh>

      {/* Subtle glowing perimeter strip */}
      <mesh position={[-6, 0.34, 0]}>
        <boxGeometry args={[19.0, 0.04, 13.6]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={selectedAsset === "hall" ? 1.4 : 0.4}
          transparent
          opacity={0.45}
        />
      </mesh>

      {/* 64 Instanced GPU Server Racks */}
      <instancedMesh
        ref={racksRef}
        args={[undefined, undefined, frame.racks.length]}
        castShadow
        receiveShadow
        onClick={handleRackClick}
      >
        <boxGeometry args={[0.74, 2.24, 1.12]} />
        <meshStandardMaterial roughness={0.42} metalness={0.55} />
      </instancedMesh>

      {/* Per-rack top telemetry LED bars */}
      <instancedMesh ref={ledsRef} args={[undefined, undefined, frame.racks.length]}>
        <boxGeometry args={[0.68, 0.09, 0.22]} />
        <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.45} roughness={0.2} />
      </instancedMesh>

      {/* Cold aisle translucent containment roofs */}
      {[-2.9, 2.9].map((zPos, idx) => (
        <mesh key={idx} position={[-6, 2.66, zPos]}>
          <boxGeometry args={[15.6, 0.08, 1.35]} />
          <meshStandardMaterial
            color={overlays.thermalMode ? "#38bdf8" : "#7dd3fc"}
            emissive="#0284c7"
            emissiveIntensity={overlays.thermalMode ? 0.6 : 0.2}
            transparent
            opacity={0.26}
            roughness={0.15}
          />
        </mesh>
      ))}

      {/* 4 In-Row Liquid Cooling CDUs at aisle ends */}
      {[-4.2, -1.6, 1.6, 4.2].map((zPos, i) => (
        <group
          key={i}
          position={[2.0, 1.25, zPos]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("cdu");
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.92, 2.15, 1.05]} />
            <meshStandardMaterial
              color={selectedAsset === "cdu" ? "#0e7490" : "#1e3a4c"}
              roughness={0.35}
              metalness={0.65}
            />
          </mesh>
          <mesh position={[0.47, 0.35, 0]}>
            <boxGeometry args={[0.04, 0.55, 0.5]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={1.2}
            />
          </mesh>
        </group>
      ))}

      {/* Overhead liquid cooling supply (blue) & return (red) headers */}
      {[-4.2, -1.6, 1.6, 4.2].map((zPos, i) => (
        <group key={i}>
          <mesh position={[-6, 3.05, zPos - 0.22]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 16.4, 8]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} metalness={0.7} roughness={0.2} />
          </mesh>
          <mesh position={[-6, 3.05, zPos + 0.22]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 16.4, 8]} />
            <meshStandardMaterial color="#fb7185" emissive="#e11d48" emissiveIntensity={0.45} metalness={0.7} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Building Shell Walls (semi-transparent glass in cutaway mode) */}
      <group>
        {/* Corner architectural columns */}
        {[
          [-15.2, -6.5],
          [3.2, -6.5],
          [-15.2, 6.5],
          [3.2, 6.5],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 2.45, z]} castShadow>
            <boxGeometry args={[0.38, 4.6, 0.38]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}

        {/* Glass facade panels */}
        <mesh position={[-6, 2.4, 6.55]}>
          <boxGeometry args={[18.4, 4.4, 0.08]} />
          <meshStandardMaterial
            color="#94a3b8"
            transparent
            opacity={overlays.cutawayRoof ? 0.1 : 0.28}
            roughness={0.1}
            metalness={0.6}
          />
        </mesh>
        <mesh position={[-6, 2.4, -6.55]}>
          <boxGeometry args={[18.4, 4.4, 0.08]} />
          <meshStandardMaterial
            color="#94a3b8"
            transparent
            opacity={overlays.cutawayRoof ? 0.1 : 0.28}
            roughness={0.1}
            metalness={0.6}
          />
        </mesh>

        {/* Roof deck + Rooftop PV (hidden or ghosted in cutaway mode) */}
        {!overlays.cutawayRoof && (
          <group position={[-6, 4.82, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[19.0, 0.22, 13.5]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.45} />
            </mesh>
            {/* Rooftop PV rows */}
            {[-4.2, -1.4, 1.4, 4.2].map((zOff, rIdx) => (
              <mesh
                key={rIdx}
                position={[0, 0.42, zOff]}
                rotation={[0.32, 0, 0]}
                castShadow
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAsset("pv");
                }}
              >
                <boxGeometry args={[16.2, 0.08, 1.7]} />
                <meshStandardMaterial
                  color="#0f294a"
                  emissive="#f59e0b"
                  emissiveIntensity={frame.pvGlowIntensity * 0.55}
                  roughness={0.22}
                  metalness={0.78}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>

      <ZoneTag
        position={[-6, overlays.cutawayRoof ? 4.4 : 6.4, 0]}
        text={hallLabel}
        metric={`${frame.pItOptMw.toFixed(2)} MW`}
        active={selectedAsset === "hall"}
        visible={overlays.showLabels}
        onClick={() => onSelectAsset("hall")}
      />
      <ZoneTag
        position={[2.4, 3.6, 4.5]}
        text={cduLabel}
        metric={`${frame.coolantSupplyTempC}/${frame.coolantReturnTempC}°C`}
        active={selectedAsset === "cdu"}
        visible={overlays.showLabels && overlays.cutawayRoof}
        onClick={() => onSelectAsset("cdu")}
      />
    </group>
  );
}

function CoolingYard({
  frame,
  config,
  overlays,
  selectedAsset,
  onSelectAsset,
  coolingLabel,
  tesLabel,
}: {
  frame: TwinFrameSnapshot;
  config: SimulationConfig;
  overlays: SceneOverlayOptions;
  selectedAsset: AssetId;
  onSelectAsset: (a: AssetId) => void;
  coolingLabel: string;
  tesLabel: string;
}) {
  const fanRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((_, delta) => {
    const radPerSec = (frame.coolingFanRpm / 60) * Math.PI * 2;
    for (const fan of fanRefs.current) {
      if (fan) fan.rotation.y += delta * radPerSec;
    }
  });

  const tesFillRatio = Math.max(0.06, Math.min(0.96, frame.tesSocPct / 100));
  const tesHeight = 5.4;
  const coldH = tesHeight * tesFillRatio;
  const hasTes = config.tes_capacity_mwh_th > 0.1;

  return (
    <group>
      {/* Cooling Plant Pad */}
      <mesh position={[-6, 0.12, -13]} receiveShadow>
        <boxGeometry args={[15.5, 0.24, 6.2]} />
        <meshStandardMaterial color="#162234" roughness={0.75} metalness={0.2} />
      </mesh>

      {/* 4 Modular Cooling Tower Cells with Spinning Fans */}
      {[-11.2, -7.8, -4.4, -1.0].map((xPos, i) => (
        <group
          key={i}
          position={[xPos, 0.24, -13.2]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("cooling");
          }}
        >
          <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.8, 3.3, 3.6]} />
            <meshStandardMaterial
              color={selectedAsset === "cooling" ? "#155e75" : "#334155"}
              roughness={0.5}
              metalness={0.45}
            />
          </mesh>
          {/* Louver intake grilles */}
          <mesh position={[0, 0.85, 1.82]}>
            <boxGeometry args={[2.3, 1.1, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.6} />
          </mesh>
          {/* Fan shroud cylinder */}
          <mesh position={[0, 3.55, 0]} castShadow>
            <cylinderGeometry args={[1.05, 1.18, 0.55, 20]} />
            <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.55} />
          </mesh>
          {/* Spinning multi-blade rotor */}
          <group
            ref={(el) => {
              fanRefs.current[i] = el;
            }}
            position={[0, 3.65, 0]}
          >
            <mesh>
              <cylinderGeometry args={[0.2, 0.2, 0.18, 12]} />
              <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.6} />
            </mesh>
            {[0, 1, 2, 3].map((b) => (
              <mesh key={b} rotation={[0, (b * Math.PI) / 2, 0.16]} position={[0, 0, 0]}>
                <boxGeometry args={[1.85, 0.05, 0.22]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      <ZoneTag
        position={[-6, 5.2, -13.2]}
        text={coolingLabel}
        metric={`COP ${frame.coolingCop.toFixed(1)} · PUE ${frame.pue.toFixed(2)}`}
        active={selectedAsset === "cooling"}
        visible={overlays.showLabels}
        onClick={() => onSelectAsset("cooling")}
      />

      {/* Translucent Cylindrical Chilled-Water TES Tank */}
      {hasTes && (
        <group
          position={[5.5, 0.12, -12.5]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("tes");
          }}
        >
          {/* Base plinth */}
          <mesh position={[0, 0.15, 0]} receiveShadow>
            <cylinderGeometry args={[3.2, 3.4, 0.3, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
          {/* Outer frosted translucent shell */}
          <mesh position={[0, 0.3 + tesHeight / 2, 0]} castShadow>
            <cylinderGeometry args={[2.75, 2.75, tesHeight, 28]} />
            <meshStandardMaterial
              color={selectedAsset === "tes" ? "#67e8f9" : "#94a3b8"}
              transparent
              opacity={0.22}
              roughness={0.15}
              metalness={0.3}
            />
          </mesh>
          {/* Live animated Cold Water Thermocline Column */}
          <mesh position={[0, 0.3 + coldH / 2, 0]}>
            <cylinderGeometry args={[2.52, 2.52, coldH, 28]} />
            <meshStandardMaterial
              color="#06b6d4"
              emissive="#0891b2"
              emissiveIntensity={0.85}
              transparent
              opacity={0.78}
              roughness={0.2}
            />
          </mesh>
          {/* Top dome cap */}
          <mesh position={[0, 0.3 + tesHeight + 0.1, 0]}>
            <cylinderGeometry args={[2.8, 2.8, 0.2, 28]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
          </mesh>
          <ZoneTag
            position={[0, tesHeight + 1.5, 0]}
            text={tesLabel}
            metric={`SoC ${frame.tesSocPct.toFixed(0)}%`}
            active={selectedAsset === "tes"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("tes")}
          />
        </group>
      )}
    </group>
  );
}

function MicrogridYard({
  frame,
  config,
  overlays,
  selectedAsset,
  onSelectAsset,
  pvLabel,
  windLabel,
  bessLabel,
  subLabel,
}: {
  frame: TwinFrameSnapshot;
  config: SimulationConfig;
  overlays: SceneOverlayOptions;
  selectedAsset: AssetId;
  onSelectAsset: (a: AssetId) => void;
  pvLabel: string;
  windLabel: string;
  bessLabel: string;
  subLabel: string;
}) {
  const windRotorRef = useRef<THREE.Group>(null);
  const drPulseRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, delta) => {
    if (windRotorRef.current && frame.windRotorRpm > 0) {
      windRotorRef.current.rotation.z -= delta * (frame.windRotorRpm / 60) * Math.PI * 2;
    }
    if (drPulseRef.current && frame.drActive) {
      const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.14;
      drPulseRef.current.scale.set(s, 1, s);
    }
  });

  const bessColor =
    frame.bessMode === "discharging"
      ? "#a855f7"
      : frame.bessMode === "charging"
        ? "#38bdf8"
        : "#10b981";
  const bessSocScale = Math.max(0.08, Math.min(1, frame.bessSocPct / 100));

  return (
    <group>
      {/* Ground PV Solar Array (South Yard) */}
      {config.pv_capacity_mw > 0.1 && (
        <group
          position={[-4.5, 0, 13.5]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("pv");
          }}
        >
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[20.5, 0.16, 8.2]} />
            <meshStandardMaterial color="#111c2d" roughness={0.85} />
          </mesh>
          {[-2.5, 0, 2.5].map((zOff, rIdx) =>
            [-7.2, -2.4, 2.4, 7.2].map((xOff, cIdx) => (
              <group key={`${rIdx}-${cIdx}`} position={[xOff, 0.72, zOff]}>
                <mesh position={[0, -0.32, 0]}>
                  <boxGeometry args={[0.16, 0.65, 0.16]} />
                  <meshStandardMaterial color="#64748b" metalness={0.7} />
                </mesh>
                <mesh rotation={[0.38, 0, 0]} castShadow receiveShadow>
                  <boxGeometry args={[4.1, 0.08, 1.85]} />
                  <meshStandardMaterial
                    color={selectedAsset === "pv" ? "#1e40af" : "#0f294a"}
                    emissive="#f59e0b"
                    emissiveIntensity={frame.pvGlowIntensity * 0.65}
                    roughness={0.2}
                    metalness={0.82}
                  />
                </mesh>
              </group>
            )),
          )}
          <ZoneTag
            position={[0, 2.8, 0]}
            text={pvLabel}
            metric={`${frame.pPvMw.toFixed(2)} MW`}
            active={selectedAsset === "pv"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("pv")}
          />
        </group>
      )}

      {/* LFP BESS Container Yard (Southeast) */}
      {config.bess_energy_mwh > 0.1 && (
        <group
          position={[12.5, 0, 6.5]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("bess");
          }}
        >
          <mesh position={[0, 0.1, 0]} receiveShadow>
            <boxGeometry args={[10.8, 0.2, 8.6]} />
            <meshStandardMaterial color="#162234" roughness={0.8} />
          </mesh>
          {[-2.4, 0, 2.4].map((zOff, rIdx) =>
            [-2.4, 2.4].map((xOff, cIdx) => (
              <group key={`${rIdx}-${cIdx}`} position={[xOff, 1.28, zOff]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[3.9, 2.15, 1.55]} />
                  <meshStandardMaterial
                    color={selectedAsset === "bess" ? "#312e81" : "#1e293b"}
                    roughness={0.45}
                    metalness={0.55}
                  />
                </mesh>
                {/* Front SoC glowing progress bar */}
                <mesh position={[-1.55 + (bessSocScale * 3.1) / 2, 0, 0.8]}>
                  <boxGeometry args={[3.1 * bessSocScale, 0.34, 0.05]} />
                  <meshStandardMaterial
                    color={bessColor}
                    emissive={bessColor}
                    emissiveIntensity={1.6}
                  />
                </mesh>
              </group>
            )),
          )}
          <ZoneTag
            position={[0, 3.6, 0]}
            text={bessLabel}
            metric={`SoC ${frame.bessSocPct.toFixed(0)}% · ${frame.pBessNetMw >= 0 ? "+" : ""}${frame.pBessNetMw.toFixed(2)} MW`}
            active={selectedAsset === "bess"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("bess")}
          />
        </group>
      )}

      {/* Direct-Connected Wind Turbine (Northeast, when wind_capacity_mw > 0) */}
      {config.wind_capacity_mw > 0.1 && (
        <group
          position={[16.5, 0, -11.5]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAsset("wind");
          }}
        >
          <mesh position={[0, 7.5, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.56, 15, 16]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh position={[0, 15.1, 0.25]} castShadow>
            <boxGeometry args={[0.9, 0.9, 2.2]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.5} />
          </mesh>
          <group ref={windRotorRef} position={[0, 15.1, 1.4]}>
            <mesh>
              <sphereGeometry args={[0.42, 12, 12]} />
              <meshStandardMaterial color="#14b8a6" emissive="#14b8a6" emissiveIntensity={0.6} />
            </mesh>
            {[0, 1, 2].map((b) => (
              <group key={b} rotation={[0, 0, (b * Math.PI * 2) / 3]}>
                <mesh position={[0, 3.1, 0]} castShadow>
                  <boxGeometry args={[0.26, 6.0, 0.08]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.25} />
                </mesh>
              </group>
            ))}
          </group>
          <ZoneTag
            position={[0, 17.6, 0]}
            text={windLabel}
            metric={`${frame.pWindMw.toFixed(2)} MW`}
            active={selectedAsset === "wind"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("wind")}
          />
        </group>
      )}

      {/* 110kV Substation & Grid Interconnect (East) */}
      <group
        position={[10.5, 0, -2.5]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectAsset("substation");
        }}
      >
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[6.8, 0.2, 6.4]} />
          <meshStandardMaterial color="#162234" roughness={0.8} />
        </mesh>
        {/* Main step-down power transformers */}
        {[-1.5, 1.5].map((zOff, i) => (
          <group key={i} position={[-0.6, 1.35, zOff]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[2.1, 2.3, 1.65]} />
              <meshStandardMaterial
                color={selectedAsset === "substation" ? "#475569" : "#334155"}
                roughness={0.45}
                metalness={0.65}
              />
            </mesh>
            {/* High-voltage ceramic bushings */}
            {[-0.5, 0, 0.5].map((bx, bi) => (
              <mesh key={bi} position={[bx, 1.55, 0]}>
                <cylinderGeometry args={[0.08, 0.11, 0.85, 10]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.5} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Grid transmission pylon */}
        <group position={[8.6, 0, 0]}>
          <mesh position={[0, 4.2, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.55, 8.4, 4]} />
            <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 6.2, 0]}>
            <boxGeometry args={[0.25, 0.25, 4.6]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.7} />
          </mesh>
          <mesh position={[0, 4.7, 0]}>
            <boxGeometry args={[0.22, 0.22, 3.6]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.7} />
          </mesh>
        </group>

        {/* Active Grid Demand Response (DR) pulsing alert ring */}
        {frame.drActive && (
          <mesh ref={drPulseRef} position={[0, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.4, 3.85, 36]} />
            <meshStandardMaterial
              color="#f43f5e"
              emissive="#f43f5e"
              emissiveIntensity={2.0}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        <ZoneTag
          position={[0.8, 4.2, 0]}
          text={subLabel}
          metric={
            frame.pGridExportMw > 0.05
              ? `↑ ${frame.pGridExportMw.toFixed(2)} MW`
              : `↓ ${frame.pGridImportMw.toFixed(2)} MW`
          }
          active={selectedAsset === "substation"}
          visible={overlays.showLabels}
          onClick={() => onSelectAsset("substation")}
        />
      </group>
    </group>
  );
}

export function CampusScene({
  frame,
  config,
  cameraPreset,
  cameraTrigger,
  overlays,
  selectedAsset,
  selectedRackIdx,
  onSelectAsset,
  onSelectRack,
  labels,
}: CampusSceneProps) {
  const ambientIntensity = 0.48 + frame.daylightFactor * 0.45;
  const sunIntensity = 0.55 + frame.daylightFactor * 1.45;

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAMERA_PRESETS.overview.pos, fov: 42, near: 0.5, far: 180 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <color attach="background" args={[frame.skyHex]} />
      <fog attach="fog" args={[frame.fogHex, 42, 115]} />

      <ambientLight intensity={ambientIntensity} color="#dbeafe" />
      <hemisphereLight args={["#93c5fd", "#0f172a", 0.55]} />
      <directionalLight
        position={frame.sunPosition}
        intensity={sunIntensity}
        color={frame.daylightFactor > 0.35 ? "#fff7ed" : "#93c5fd"}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
      />

      {/* Visual sun orb tracking Changzhou solar arc */}
      {frame.daylightFactor > 0.05 && (
        <mesh position={frame.sunPosition}>
          <sphereGeometry args={[1.35, 16, 16]} />
          <meshBasicMaterial color="#fde68a" />
        </mesh>
      )}

      {/* Ground Engineering Campus Plane & Grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#0b1322" roughness={0.92} metalness={0.08} />
      </mesh>
      <Grid
        position={[1, 0.02, 0]}
        args={[80, 80]}
        cellSize={2}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={10}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={60}
      />

      <ComputeHall
        frame={frame}
        overlays={overlays}
        selectedAsset={selectedAsset}
        selectedRackIdx={selectedRackIdx}
        onSelectAsset={onSelectAsset}
        onSelectRack={onSelectRack}
        hallLabel={labels.hall}
        cduLabel={labels.cdu}
      />

      <CoolingYard
        frame={frame}
        config={config}
        overlays={overlays}
        selectedAsset={selectedAsset}
        onSelectAsset={onSelectAsset}
        coolingLabel={labels.cooling}
        tesLabel={labels.tes}
      />

      <MicrogridYard
        frame={frame}
        config={config}
        overlays={overlays}
        selectedAsset={selectedAsset}
        onSelectAsset={onSelectAsset}
        pvLabel={labels.pv}
        windLabel={labels.wind}
        bessLabel={labels.bess}
        subLabel={labels.substation}
      />

      {/* Animated 3D Energy & Thermal Flow Streams */}
      {frame.streams.map((stream) => (
        <FlowConduit
          key={stream.id}
          stream={stream}
          visible={stream.kind === "power" ? overlays.showPowerFlow : overlays.showCoolantFlow}
        />
      ))}

      <CameraRig preset={cameraPreset} trigger={cameraTrigger} />
    </Canvas>
  );
}
