import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { SimulationConfig } from "../../types/simulation";
import { FlowConduit } from "./FlowParticles";
import { BuildingDistributedModels } from "./models/BuildingDistributedModels";
import { CampusEnvironment } from "./models/CampusEnvironment";
import { ComputeHallBuilding } from "./models/ComputeHallBuilding";
import { CoolingPlantModels } from "./models/CoolingPlantModels";
import { MicrogridModels } from "./models/MicrogridModels";
import { createCampusTextures } from "./proceduralTextures";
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
  overview: { pos: [29, 21.5, 27], target: [0.5, 1.5, -0.5] },
  hall: { pos: [-14.2, 8.6, 11.2], target: [-5.2, 1.8, -0.4] },
  thermal: { pos: [-6, 14.5, 11.2], target: [-6, 1.3, 0] },
  cooling: { pos: [11, 11.2, -24.5], target: [-1.2, 2.4, -12.5] },
  microgrid: { pos: [23.5, 12.5, 18.5], target: [7.5, 1.6, 3.8] },
};

const BUILDING_CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [38, 25, 40], target: [0, 10.5, 0] },
  hall: { pos: [-11.5, 5.2, 9.5], target: [-1.2, 1.4, 0] },
  thermal: { pos: [-1.5, 10.5, 7.8], target: [-1.5, 1.3, 0] },
  cooling: { pos: [12.5, 28.5, -15.5], target: [-1.5, 21.5, -0.5] },
  microgrid: { pos: [21.5, 12.0, 14.5], target: [6.8, 3.0, 0.4] },
};

function CameraRig({
  preset,
  trigger,
  isBuilding,
}: {
  preset: CameraPresetId;
  trigger: number;
  isBuilding: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const map = isBuilding ? BUILDING_CAMERA_PRESETS : CAMERA_PRESETS;
  const desiredPos = useRef(new THREE.Vector3(...map.overview.pos));
  const desiredTarget = useRef(new THREE.Vector3(...map.overview.target));
  const animating = useRef(false);

  useEffect(() => {
    const p = (isBuilding ? BUILDING_CAMERA_PRESETS : CAMERA_PRESETS)[preset];
    desiredPos.current.set(...p.pos);
    desiredTarget.current.set(...p.target);
    animating.current = true;
  }, [preset, trigger, isBuilding]);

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
      minDistance={5}
      maxDistance={96}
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
      ctx.strokeStyle = active ? "#34d399" : "rgba(148, 163, 184, 0.78)";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(38, canvas.height / 2, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = "#10b981";
      ctx.fill();

      ctx.font = "600 26px system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillStyle = "#f8fafc";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 58, canvas.height / 2, 240);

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
      scale={[0.175, 0.033, 1]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <spriteMaterial
        map={texture}
        transparent
        sizeAttenuation={false}
        depthTest={false}
        depthWrite={false}
      />
    </sprite>
  );
}

function SceneContent({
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
  const textures = useMemo(() => createCampusTextures(), []);
  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  const ambientIntensity = 0.6 + frame.daylightFactor * 0.55;
  const sunIntensity = 0.75 + frame.daylightFactor * 1.95;

  return (
    <>
      <color attach="background" args={[frame.skyHex]} />
      <fog attach="fog" args={[frame.fogHex, 48, 128]} />

      {/* Procedural Studio HDR IBL for realistic metallic & glass reflections (zero external fetches) */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="ring" intensity={1.8} position={[0, 14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[22, 22, 1]} color="#e0f2fe" />
        <Lightformer form="rect" intensity={2.2} position={[20, 12, 16]} rotation={[0, -Math.PI / 4, 0]} scale={[14, 8, 1]} color="#fff7ed" />
        <Lightformer form="rect" intensity={1.1} position={[-20, 8, -14]} rotation={[0, Math.PI / 3, 0]} scale={[16, 8, 1]} color="#93c5fd" />
        <Lightformer form="rect" intensity={0.6} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color="#1e293b" />
      </Environment>

      <ambientLight intensity={ambientIntensity} color="#e0f2fe" />
      <hemisphereLight args={["#bae6fd", "#1e293b", 0.75]} />
      <directionalLight
        position={frame.sunPosition}
        intensity={sunIntensity}
        color={frame.daylightFactor > 0.35 ? "#fff7ed" : "#93c5fd"}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />

      {/* Visual Sun Orb tracking solar elevation arc */}
      {frame.daylightFactor > 0.05 && (
        <mesh position={frame.sunPosition}>
          <sphereGeometry args={[1.4, 16, 16]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      )}

      {config.site_topology === "building_distributed" ? (
        <>
          <BuildingDistributedModels
            frame={frame}
            config={config}
            textures={textures}
            thermalMode={overlays.thermalMode}
            cutawayRoof={overlays.cutawayRoof}
            selectedAsset={selectedAsset}
            selectedRackIdx={selectedRackIdx}
            onSelectAsset={onSelectAsset}
            onSelectRack={onSelectRack}
          />
          <ZoneTag
            position={[-1.5, 4.6, 4.6]}
            text={labels.hall}
            metric={`${(frame.pItOptMw * 1000).toFixed(0)} kW`}
            active={selectedAsset === "hall"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("hall")}
          />
          <ZoneTag
            position={[3.8, 3.0, 2.2]}
            text={labels.cdu}
            metric={
              frame.qHeatReusedMwTh > 0.01
                ? `+${frame.qHeatReusedMwTh.toFixed(2)} MW_th`
                : `${frame.coolantSupplyTempC}/${frame.coolantReturnTempC}°C`
            }
            active={selectedAsset === "cdu"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("cdu")}
          />
          <ZoneTag
            position={[-3.8, 24.4, -1.6]}
            text={labels.cooling}
            metric={`COP ${frame.coolingCop.toFixed(1)} · ERE ${frame.instantEre.toFixed(2)}`}
            active={selectedAsset === "cooling"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("cooling")}
          />
          {config.tes_capacity_mwh_th > 0.05 && (
            <ZoneTag
              position={[1.8, 25.0, -1.8]}
              text={labels.tes}
              metric={`SoC ${frame.tesSocPct.toFixed(0)}%`}
              active={selectedAsset === "tes"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("tes")}
            />
          )}
          {config.pv_capacity_mw > 0.01 && (
            <ZoneTag
              position={[-1.5, 22.8, 4.2]}
              text={labels.pv}
              metric={`${(frame.pPvMw * 1000).toFixed(0)} kW`}
              active={selectedAsset === "pv"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("pv")}
            />
          )}
          {config.bess_energy_mwh > 0.05 && (
            <ZoneTag
              position={[8.4, 3.8, 3.4]}
              text={labels.bess}
              metric={`SoC ${frame.bessSocPct.toFixed(0)}% · ${frame.pBessNetMw >= 0 ? "+" : ""}${(frame.pBessNetMw * 1000).toFixed(0)} kW`}
              active={selectedAsset === "bess"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("bess")}
            />
          )}
          <ZoneTag
            position={[8.4, 3.8, -2.6]}
            text={labels.substation}
            metric={`${frame.pTransformerLoadMw.toFixed(2)}/${frame.pTransformerLimitMw.toFixed(1)} MW (${frame.transformerUtilPct.toFixed(0)}%)`}
            active={selectedAsset === "substation"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("substation")}
          />
        </>
      ) : (
        <>
          <CampusEnvironment textures={textures} daylightFactor={frame.daylightFactor} />

          <ComputeHallBuilding
            frame={frame}
            textures={textures}
            thermalMode={overlays.thermalMode}
            cutawayRoof={overlays.cutawayRoof}
            selectedAsset={selectedAsset}
            selectedRackIdx={selectedRackIdx}
            onSelectAsset={onSelectAsset}
            onSelectRack={onSelectRack}
          />

          <CoolingPlantModels
            frame={frame}
            config={config}
            selectedAsset={selectedAsset}
            onSelectAsset={onSelectAsset}
          />

          <MicrogridModels
            frame={frame}
            config={config}
            textures={textures}
            selectedAsset={selectedAsset}
            onSelectAsset={onSelectAsset}
          />

          {/* Pure WebGL Zone Telemetry Tags */}
          <ZoneTag
            position={[-6, overlays.cutawayRoof ? 5.6 : 7.0, 0]}
            text={labels.hall}
            metric={`${frame.pItOptMw.toFixed(2)} MW`}
            active={selectedAsset === "hall"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("hall")}
          />
          <ZoneTag
            position={[2.4, 3.8, 4.5]}
            text={labels.cdu}
            metric={`${frame.coolantSupplyTempC}/${frame.coolantReturnTempC}°C`}
            active={selectedAsset === "cdu"}
            visible={overlays.showLabels && overlays.cutawayRoof}
            onClick={() => onSelectAsset("cdu")}
          />
          <ZoneTag
            position={[-6.5, 5.7, -13.6]}
            text={labels.cooling}
            metric={`COP ${frame.coolingCop.toFixed(1)} · PUE ${frame.pue.toFixed(2)}`}
            active={selectedAsset === "cooling"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("cooling")}
          />
          {config.tes_capacity_mwh_th > 0.1 && (
            <ZoneTag
              position={[5.5, 7.6, -12.6]}
              text={labels.tes}
              metric={`SoC ${frame.tesSocPct.toFixed(0)}%`}
              active={selectedAsset === "tes"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("tes")}
            />
          )}
          {config.pv_capacity_mw > 0.1 && (
            <ZoneTag
              position={[-4.5, 3.2, 13.5]}
              text={labels.pv}
              metric={`${frame.pPvMw.toFixed(2)} MW`}
              active={selectedAsset === "pv"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("pv")}
            />
          )}
          {config.bess_energy_mwh > 0.1 && (
            <ZoneTag
              position={[12.5, 4.2, 6.8]}
              text={labels.bess}
              metric={`SoC ${frame.bessSocPct.toFixed(0)}% · ${frame.pBessNetMw >= 0 ? "+" : ""}${frame.pBessNetMw.toFixed(2)} MW`}
              active={selectedAsset === "bess"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("bess")}
            />
          )}
          {config.wind_capacity_mw > 0.1 && (
            <ZoneTag
              position={[16.5, 19.2, -11.5]}
              text={labels.wind}
              metric={`${frame.pWindMw.toFixed(2)} MW`}
              active={selectedAsset === "wind"}
              visible={overlays.showLabels}
              onClick={() => onSelectAsset("wind")}
            />
          )}
          <ZoneTag
            position={[11.2, 5.3, -2.5]}
            text={labels.substation}
            metric={
              frame.pGridExportMw > 0.05
                ? `↑ ${frame.pGridExportMw.toFixed(2)} MW`
                : `↓ ${frame.pGridImportMw.toFixed(2)} MW`
            }
            active={selectedAsset === "substation"}
            visible={overlays.showLabels}
            onClick={() => onSelectAsset("substation")}
          />
        </>
      )}

      {/* Animated 3D Energy & Thermal Flow Streams */}
      {frame.streams.map((stream) => (
        <FlowConduit
          key={stream.id}
          stream={stream}
          visible={stream.kind === "power" ? overlays.showPowerFlow : overlays.showCoolantFlow}
        />
      ))}

      <CameraRig
        preset={cameraPreset}
        trigger={cameraTrigger}
        isBuilding={config.site_topology === "building_distributed"}
      />
    </>
  );
}

export function CampusScene(props: CampusSceneProps) {
  const isBuilding = props.config.site_topology === "building_distributed";
  const initPos = (isBuilding ? BUILDING_CAMERA_PRESETS : CAMERA_PRESETS).overview.pos;
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: initPos, fov: 40, near: 0.5, far: 210 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
    >
      <SceneContent {...props} />
    </Canvas>
  );
}
