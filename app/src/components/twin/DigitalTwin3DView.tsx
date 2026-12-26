import type * as echarts from "echarts";
import {
  Activity,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  Flame,
  Layers,
  Pause,
  Play,
  Snowflake,
  Sun,
  Tag,
  Zap,
} from "lucide-react";
import { Component, type ReactNode, useEffect, useMemo, useState } from "react";
import { useI18n } from "../../i18n";
import type { SimulationResult, TypicalDayType } from "../../types/simulation";
import { EChartBox } from "../EChartBox";
import { CampusScene, type SceneOverlayOptions } from "./CampusScene";
import {
  type AssetId,
  type CameraPresetId,
  type RackTelemetry,
  computeTwinFrame,
} from "./twinPhysics";

interface DigitalTwin3DViewProps {
  sim: SimulationResult;
  selectedDay: TypicalDayType;
  onSelectDay: (d: TypicalDayType) => void;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const DAY_TYPES: TypicalDayType[] = [
  "summer_peak",
  "meiyu_cloudy",
  "spring_valley",
  "winter_free_cool",
];

const CAMERA_IDS: CameraPresetId[] = ["overview", "hall", "thermal", "cooling", "microgrid"];

const SPEEDS = [1, 4, 8] as const;

export default function DigitalTwin3DView({
  sim,
  selectedDay,
  onSelectDay,
}: DigitalTwin3DViewProps) {
  const { t } = useI18n();
  // Default to 12:30 (step 50) so initial view shows bright midday solar PV peak, high rack load & lively cooling!
  const [stepIdx, setStepIdx] = useState(50);
  const [playing, setPlaying] = useState(true);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>("overview");
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [selectedAsset, setSelectedAsset] = useState<AssetId>("hall");
  const [selectedRack, setSelectedRack] = useState<RackTelemetry | null>(null);
  const [overlays, setOverlays] = useState<SceneOverlayOptions>({
    thermalMode: false,
    showPowerFlow: true,
    showCoolantFlow: true,
    cutawayRoof: true,
    showLabels: true,
  });

  const speed = SPEEDS[speedIdx];

  useEffect(() => {
    if (!playing) return;
    const ms = Math.round(900 / speed);
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % 96);
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const frame = useMemo(() => computeTwinFrame(sim, stepIdx), [sim, stepIdx]);

  // Keep selected rack telemetry synced to current timestamp
  const activeRack = useMemo(() => {
    if (!selectedRack) return null;
    return frame.racks[selectedRack.index] ?? null;
  }, [frame.racks, selectedRack]);

  const isBuilding = sim.config.site_topology === "building_distributed";

  const labels = useMemo<Record<AssetId, string>>(
    () =>
      isBuilding
        ? {
            hall: t("twin.assetHallBuilding"),
            cdu: t("twin.assetCduBuilding"),
            cooling: t("twin.assetCoolingBuilding"),
            tes: t("twin.assetTesBuilding"),
            pv: t("twin.assetPvBuilding"),
            wind: t("twin.assetWind"),
            bess: t("twin.assetBessBuilding"),
            substation: t("twin.assetSubstationBuilding"),
          }
        : {
            hall: t("twin.assetHall"),
            cdu: t("twin.assetCdu"),
            cooling: t("twin.assetCooling"),
            tes: t("twin.assetTes"),
            pv: t("twin.assetPv"),
            wind: t("twin.assetWind"),
            bess: t("twin.assetBess"),
            substation: t("twin.assetSubstation"),
          },
    [isBuilding, t],
  );

  const handleSelectCamera = (id: CameraPresetId) => {
    setCameraPreset(id);
    setCameraTrigger((v) => v + 1);
    if (id === "thermal") {
      setOverlays((prev) => ({ ...prev, thermalMode: true, cutawayRoof: true }));
    } else if (id === "hall") {
      setOverlays((prev) => ({ ...prev, cutawayRoof: true }));
    }
  };

  const toggleOverlay = (key: keyof SceneOverlayOptions) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Real-time Sankey Diagram synced to current timestamp
  const liveSankeyOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pv = Math.max(frame.pPvMw, 0);
    const wind = Math.max(frame.pWindMw, 0);
    const gridIn = Math.max(frame.pGridImportMw, 0);
    const bessDis = Math.max(frame.pBessNetMw, 0);
    const bessChg = Math.max(-frame.pBessNetMw, 0);
    const it = Math.max(frame.pItOptMw, 0.01);
    const cool = Math.max(frame.pCoolingMw, 0.01);
    const loss = Math.max(frame.pElecLossMw, 0.01);
    const gridOut = Math.max(frame.pGridExportMw, 0);
    const curt = Math.max(frame.pCurtailMw, 0);

    const nPv = t("twin.sankeyPv");
    const nWind = t("twin.sankeyWind");
    const nGridIn = t("twin.sankeyGridIn");
    const nBessDis = t("twin.sankeyBessDis");
    const nBus = t("twin.sankeyBus");
    const nIt = t("twin.sankeyIt");
    const nCool = t("twin.sankeyCool");
    const nLoss = t("twin.sankeyLoss");
    const nBessChg = t("twin.sankeyBessChg");
    const nGridOut = t("twin.sankeyGridOut");
    const nCurt = t("twin.sankeyCurtail");
    const nOffice = t("twin.sankeyOffice");
    const nHeat = t("twin.sankeyHeatReuse");
    const officeBase = isBuilding ? Math.max(frame.pBuildingBaseMw, 0) : 0;
    const heatReuse = isBuilding ? Math.max(frame.qHeatReusedMwTh, 0) : 0;
    const gridNodeVal = isBuilding ? Math.max(frame.pTransformerLoadMw, 0) : gridIn;

    const links: Array<{ source: string; target: string; value: number }> = [];
    if (pv > 0.005) links.push({ source: nPv, target: nBus, value: Number(pv.toFixed(3)) });
    if (wind > 0.005) links.push({ source: nWind, target: nBus, value: Number(wind.toFixed(3)) });
    if (gridNodeVal > 0.005) links.push({ source: nGridIn, target: nBus, value: Number(gridNodeVal.toFixed(3)) });
    if (bessDis > 0.005) links.push({ source: nBessDis, target: nBus, value: Number(bessDis.toFixed(3)) });

    links.push({ source: nBus, target: nIt, value: Number(it.toFixed(3)) });
    if (officeBase > 0.005) links.push({ source: nBus, target: nOffice, value: Number(officeBase.toFixed(3)) });
    links.push({ source: nBus, target: nCool, value: Number(cool.toFixed(3)) });
    links.push({ source: nBus, target: nLoss, value: Number(loss.toFixed(3)) });
    if (bessChg > 0.005) links.push({ source: nBus, target: nBessChg, value: Number(bessChg.toFixed(3)) });
    if (gridOut > 0.005) links.push({ source: nBus, target: nGridOut, value: Number(gridOut.toFixed(3)) });
    if (curt > 0.005) links.push({ source: nBus, target: nCurt, value: Number(curt.toFixed(3)) });
    if (heatReuse > 0.005) links.push({ source: nIt, target: nHeat, value: Number(heatReuse.toFixed(3)) });

    const usedNames = new Set<string>();
    for (const l of links) {
      usedNames.add(l.source);
      usedNames.add(l.target);
    }
    const colorMap: Record<string, string> = {
      [nPv]: "#F59E0B",
      [nWind]: "#14B8A6",
      [nGridIn]: "#64748B",
      [nBessDis]: "#A855F7",
      [nBus]: "#0F172A",
      [nIt]: "#4F46E5",
      [nOffice]: "#EAB308",
      [nCool]: "#06B6D4",
      [nLoss]: "#94A3B8",
      [nBessChg]: "#38BDF8",
      [nGridOut]: "#10B981",
      [nCurt]: "#E11D48",
      [nHeat]: "#F97316",
    };

    return {
      tooltip: {
        trigger: "item",
        formatter: (p: { name?: string; value?: number }) =>
          `${p.name ?? ""}: <b>${typeof p.value === "number" ? p.value.toFixed(isBuilding ? 3 : 2) : ""} MW</b>`,
      },
      series: [
        {
          type: "sankey",
          left: 14,
          right: 112,
          top: 12,
          bottom: 12,
          nodeWidth: 14,
          nodeGap: 12,
          emphasis: { focus: "adjacency" },
          lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.48 },
          label: { fontSize: 11, color: "#1e293b" },
          data: Array.from(usedNames).map((name) => ({
            name,
            itemStyle: { color: colorMap[name] ?? "#475569" },
          })),
          links,
        },
      ],
    };
  }, [frame, isBuilding, t]);

  const tierLabelKey =
    frame.touTier === "critical_peak"
      ? "twin.tierCritical"
      : frame.touTier === "peak"
        ? "twin.tierPeak"
        : frame.touTier === "valley"
          ? "twin.tierValley"
          : frame.touTier === "deep_valley"
            ? "twin.tierDeepValley"
            : "twin.tierFlat";

  const tierStyle =
    frame.touTier === "critical_peak" || frame.touTier === "peak"
      ? "bg-rose-500/20 text-rose-200 border-rose-400/40"
      : frame.touTier === "valley" || frame.touTier === "deep_valley"
        ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
        : "bg-slate-700/70 text-slate-200 border-slate-500/40";

  return (
    <div className="space-y-4">
      {/* Typical Day + Camera Preset + Overlay Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-500">{t("twin.cameraLabel")}:</span>
          {CAMERA_IDS.map((cid) => (
            <button
              key={cid}
              type="button"
              onClick={() => handleSelectCamera(cid)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                cameraPreset === cid
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              {t(isBuilding ? `twin.camBuilding_${cid}` : `twin.cam_${cid}`)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleOverlay("thermalMode")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              overlays.thermalMode
                ? "border-rose-500 bg-rose-50 text-rose-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            {t("twin.overlayThermal")}
          </button>
          <button
            type="button"
            onClick={() => toggleOverlay("showPowerFlow")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              overlays.showPowerFlow
                ? "border-amber-500 bg-amber-50 text-amber-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {t("twin.overlayPower")}
          </button>
          <button
            type="button"
            onClick={() => toggleOverlay("showCoolantFlow")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              overlays.showCoolantFlow
                ? "border-cyan-500 bg-cyan-50 text-cyan-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Snowflake className="h-3.5 w-3.5" />
            {t("twin.overlayCoolant")}
          </button>
          <button
            type="button"
            onClick={() => toggleOverlay("cutawayRoof")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              overlays.cutawayRoof
                ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {t("twin.overlayCutaway")}
          </button>
          <button
            type="button"
            onClick={() => toggleOverlay("showLabels")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              overlays.showLabels
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            {t("twin.overlayLabels")}
          </button>
        </div>
      </div>

      {/* Main 3D WebGL Digital Twin Viewport + Glassmorphic Telemetry HUDs */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#070d19] shadow-lg">
        <div className="h-[540px] w-full">
          <WebGLErrorBoundary
            fallback={
              <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-300">
                {t("twin.webglFallback")}
              </div>
            }
          >
            <CampusScene
              frame={frame}
              config={sim.config}
              cameraPreset={cameraPreset}
              cameraTrigger={cameraTrigger}
              overlays={overlays}
              selectedAsset={selectedAsset}
              selectedRackIdx={activeRack?.index ?? null}
              onSelectAsset={(a) => {
                setSelectedAsset(a);
                setSelectedRack(null);
              }}
              onSelectRack={(r) => {
                setSelectedAsset("hall");
                setSelectedRack(r);
              }}
              labels={labels}
            />
          </WebGLErrorBoundary>
        </div>

        {/* Top-Left Live Clock, Weather & Tariff Telemetry HUD */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-slate-100 backdrop-blur-md">
            <Sun className="h-4 w-4 text-amber-400" />
            <span className="font-mono text-base font-bold tabular-nums">{frame.timestamp}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${tierStyle}`}>
              {t(tierLabelKey)} · ¥{frame.priceCnyKwh.toFixed(3)}
            </span>
            <span className="hidden text-xs text-slate-300 sm:inline tabular-nums">
              {t("twin.weatherShort", {
                tdb: frame.tDbC.toFixed(1),
                twb: frame.tWbC.toFixed(1),
              })}
            </span>
          </div>

          {frame.drActive && (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-400/60 bg-rose-950/85 px-3 py-2 text-xs font-semibold text-rose-200 shadow-md backdrop-blur-md">
              <Activity className="h-3.5 w-3.5 animate-pulse text-rose-400" />
              {t("twin.drAlertBadge", { mw: frame.drTotalReductionMw.toFixed(2) })}
            </div>
          )}
        </div>

        {/* Right Floating Asset / Rack Telemetry Inspector */}
        <div className="absolute top-3 right-3 hidden w-72 rounded-xl border border-slate-700/80 bg-slate-950/82 p-3.5 text-slate-100 shadow-xl backdrop-blur-md lg:block">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <Layers className="h-3.5 w-3.5" />
              <span>
                {activeRack
                  ? t("twin.rackTitle", {
                      row: activeRack.row + 1,
                      col: activeRack.col + 1,
                    })
                  : labels[selectedAsset]}
              </span>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              {t("twin.liveBadge")}
            </span>
          </div>

          {activeRack ? (
            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">{t("twin.metricPod")}</span>
                <span className="font-semibold text-indigo-300">
                  {t(`twin.pod_${activeRack.pod}`)}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-400">{t("twin.metricRackPower")}</span>
                <span className="font-mono font-semibold text-white">
                  {activeRack.powerKw.toFixed(1)} kW ({activeRack.utilPct}%)
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-400">{t("twin.metricCoolantTemp")}</span>
                <span className="font-mono font-semibold text-cyan-300">
                  {activeRack.inletTempC}°C → {activeRack.outletTempC}°C
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${activeRack.utilPct}%`,
                    backgroundColor: activeRack.thermalColorHex,
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedRack(null)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                {t("twin.backToHall")}
              </button>
            </div>
          ) : (
            <div className="mt-2.5 space-y-1.5 text-xs tabular-nums">
              {selectedAsset === "hall" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricItOpt")}</span>
                    <span className="font-mono font-semibold text-indigo-300">
                      {frame.pItOptMw.toFixed(2)} MW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricScale")}</span>
                    <span className="font-mono text-slate-200">
                      {sim.cluster_summary.est_racks} Racks · {sim.cluster_summary.rack_density_kw} kW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricAvgUtil")}</span>
                    <span className="font-mono text-emerald-300">{frame.avgRackUtilPct}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricMaxTemp")}</span>
                    <span className="font-mono text-amber-300">{frame.maxRackTempC}°C</span>
                  </div>
                </>
              )}
              {selectedAsset === "cdu" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricHeatReject")}</span>
                    <span className="font-mono font-semibold text-cyan-300">
                      {frame.qCoolingMwTh.toFixed(2)} MW_th
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricCoolantTemp")}</span>
                    <span className="font-mono text-white">
                      {frame.coolantSupplyTempC}°C → {frame.coolantReturnTempC}°C
                    </span>
                  </div>
                  {isBuilding && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">{t("twin.metricHeatReuse")}</span>
                      <span className="font-mono font-semibold text-orange-300">
                        {frame.qHeatReusedMwTh.toFixed(2)} MW_th · ERE {frame.instantEre.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricCoolingArch")}</span>
                    <span className="font-mono text-slate-200">{sim.config.cooling_type}</span>
                  </div>
                </>
              )}
              {selectedAsset === "cooling" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricCoolingPower")}</span>
                    <span className="font-mono font-semibold text-cyan-300">
                      {frame.pCoolingMw.toFixed(2)} MW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricCoolingTons")}</span>
                    <span className="font-mono text-slate-200">
                      {Math.round(frame.qCoolingRt).toLocaleString()} RT
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricCopPue")}</span>
                    <span className="font-mono text-emerald-300">
                      COP {frame.coolingCop.toFixed(2)} · PUE {frame.pue.toFixed(3)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricFanRpm")}</span>
                    <span className="font-mono text-slate-200">{Math.round(frame.coolingFanRpm)} RPM</span>
                  </div>
                </>
              )}
              {selectedAsset === "tes" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricTesCap")}</span>
                    <span className="font-mono text-slate-200">
                      {sim.config.tes_capacity_mwh_th.toFixed(1)} MWh_th
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricTesSoc")}</span>
                    <span className="font-mono font-semibold text-cyan-300">
                      {frame.tesSocPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricDrContrib")}</span>
                    <span className="font-mono text-emerald-300">
                      {frame.drTesReductionMw.toFixed(2)} MW
                    </span>
                  </div>
                </>
              )}
              {selectedAsset === "pv" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricPvCap")}</span>
                    <span className="font-mono text-slate-200">
                      {sim.config.pv_capacity_mw.toFixed(1)} MWp
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricPvOut")}</span>
                    <span className="font-mono font-semibold text-amber-300">
                      {frame.pPvMw.toFixed(2)} MW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricLoadFactor")}</span>
                    <span className="font-mono text-emerald-300">
                      {(frame.pvGlowIntensity * 100).toFixed(1)}%
                    </span>
                  </div>
                </>
              )}
              {selectedAsset === "wind" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricWindCap")}</span>
                    <span className="font-mono text-slate-200">
                      {sim.config.wind_capacity_mw.toFixed(1)} MW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricWindOut")}</span>
                    <span className="font-mono font-semibold text-teal-300">
                      {frame.pWindMw.toFixed(2)} MW
                    </span>
                  </div>
                </>
              )}
              {selectedAsset === "bess" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricBessRating")}</span>
                    <span className="font-mono text-slate-200">
                      {sim.config.bess_power_mw.toFixed(1)} MW / {sim.config.bess_energy_mwh.toFixed(1)} MWh
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricBessSoc")}</span>
                    <span className="font-mono font-semibold text-violet-300">
                      {frame.bessSocPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t("twin.metricBessNet")}</span>
                    <span className="font-mono text-cyan-300">
                      {frame.pBessNetMw >= 0 ? "+" : ""}
                      {frame.pBessNetMw.toFixed(2)} MW ({t(`twin.bess_${frame.bessMode}`)})
                    </span>
                  </div>
                </>
              )}
              {selectedAsset === "substation" && (
                <>
                  {isBuilding ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t("twin.metricTxLoad")}</span>
                        <span className="font-mono font-semibold text-orange-300">
                          {frame.pTransformerLoadMw.toFixed(2)} / {frame.pTransformerLimitMw.toFixed(1)} MW ({frame.transformerUtilPct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t("twin.metricOfficeBase")}</span>
                        <span className="font-mono text-amber-300">
                          {frame.pBuildingBaseMw.toFixed(2)} MW
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t("twin.metricHeatReuse")}</span>
                        <span className="font-mono text-emerald-300">
                          {frame.qHeatReusedMwTh.toFixed(2)} MW_th · ERE {frame.instantEre.toFixed(2)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t("twin.metricGridImport")}</span>
                        <span className="font-mono font-semibold text-orange-300">
                          {frame.pGridImportMw.toFixed(2)} MW
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t("twin.metricGridExport")}</span>
                        <span className="font-mono text-emerald-300">
                          {frame.pGridExportMw.toFixed(2)} MW
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t("twin.metricTotalLoad")}</span>
                        <span className="font-mono text-white">{frame.pTotalOptMw.toFixed(2)} MW</span>
                      </div>
                    </>
                  )}
                </>
              )}
              <p className="pt-1.5 text-[10.5px] text-slate-400">{t("twin.clickHint")}</p>
            </div>
          )}
        </div>

        {/* Bottom-Left Legend (Thermal Colorbar or Workload Pod Legend) */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-200 backdrop-blur-md">
          {overlays.thermalMode ? (
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-300">{t("twin.thermalScale")}:</span>
              <span className="font-mono text-[10px] text-blue-300">20°C</span>
              <div
                className="h-2.5 w-28 rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, #1e64f0 0%, #0eb9e1 25%, #10b981 50%, #f59e0b 75%, #ef4444 100%)",
                }}
              />
              <span className="font-mono text-[10px] text-rose-300">50°C</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                {t("twin.pod_pretrain")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-purple-500" />
                {t("twin.pod_posttrain")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                {t("twin.pod_inference")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {t("twin.pod_batch")}
              </span>
            </div>
          )}
        </div>

        {/* Bottom-Right Typical Climate Day Switcher */}
        <div className="absolute right-3 bottom-3 hidden flex-wrap gap-1 rounded-xl border border-slate-700/80 bg-slate-950/80 p-1.5 backdrop-blur-md md:flex">
          {DAY_TYPES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDay(d)}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                selectedDay === d
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {t(`twin.dayShort_${d}`)}
            </button>
          ))}
        </div>
      </div>

      {/* 24-Hour Time-Travel Playback & Live Telemetry Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStepIdx((s) => (s + 95) % 96)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label={t("twin.stepPrev")}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? t("twin.pause") : t("twin.play")}
            </button>
            <button
              type="button"
              onClick={() => setStepIdx((s) => (s + 1) % 96)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label={t("twin.stepNext")}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {speed}x
            </button>
          </div>

          <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-slate-800 tabular-nums">
              {frame.timestamp}
            </span>
            <input
              type="range"
              min={0}
              max={95}
              step={1}
              value={stepIdx}
              onChange={(e) => {
                setPlaying(false);
                setStepIdx(Number(e.target.value));
              }}
              aria-label={t("twin.timelineLabel")}
              className="h-2 flex-1 cursor-pointer accent-emerald-600"
            />
            <span className="font-mono text-[11px] text-slate-400">23:45</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[11px] sm:grid-cols-6 tabular-nums">
            <div className="rounded-lg bg-slate-50 px-2.5 py-1">
              <div className="text-slate-400">{t("twin.stripIt")}</div>
              <div className="font-mono font-bold text-indigo-700">{frame.pItOptMw.toFixed(2)} MW</div>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1">
              <div className="text-slate-400">
                {isBuilding ? t("twin.stripOfficeBase") : t("twin.stripCool")}
              </div>
              <div className={`font-mono font-bold ${isBuilding ? "text-amber-600" : "text-cyan-700"}`}>
                {(isBuilding ? frame.pBuildingBaseMw : frame.pCoolingMw).toFixed(2)} MW
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1">
              <div className="text-slate-400">
                {isBuilding ? t("twin.stripHeatReuse") : t("twin.stripPv")}
              </div>
              <div className={`font-mono font-bold ${isBuilding ? "text-orange-600" : "text-amber-600"}`}>
                {isBuilding
                  ? `${frame.qHeatReusedMwTh.toFixed(2)} MW_th`
                  : `${frame.pPvMw.toFixed(2)} MW`}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1">
              <div className="text-slate-400">{t("twin.stripBess")}</div>
              <div className="font-mono font-bold text-purple-700">
                {frame.pBessNetMw >= 0 ? "+" : ""}
                {frame.pBessNetMw.toFixed(2)} MW
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1">
              <div className="text-slate-400">
                {isBuilding ? t("twin.stripTxUtil") : t("twin.stripGrid")}
              </div>
              <div className="font-mono font-bold text-slate-800">
                {isBuilding
                  ? `${frame.transformerUtilPct.toFixed(0)}%`
                  : `${frame.pGridImportMw.toFixed(2)} MW`}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1">
              <div className="text-slate-400">
                {isBuilding ? t("twin.stripEre") : t("twin.stripPue")}
              </div>
              <div className="font-mono font-bold text-emerald-700">
                {(isBuilding ? frame.instantEre : frame.pue).toFixed(3)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Synchronized 2D Visualizers: Live Sankey + 64-Rack Thermal Matrix */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {t("twin.liveSankeyTitle", { time: frame.timestamp })}
            </h3>
            <span className="font-mono text-[11px] text-slate-500">
              {t("twin.totalLoadBadge", { mw: frame.pTotalOptMw.toFixed(2) })}
            </span>
          </div>
          <EChartBox option={liveSankeyOption} height={240} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Cpu className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                {t(isBuilding ? "twin.rackMatrixTitleBuilding" : "twin.rackMatrixTitle")}
              </h3>
            </div>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {t("twin.rackMatrixSub", {
                max: frame.maxRackTempC.toFixed(1),
                util: frame.avgRackUtilPct.toFixed(1),
              })}
            </span>
          </div>

          <div className="space-y-2.5">
            {[0, 1, 2, 3].map((rowIdx) => {
              const colsPerRow = Math.max(1, Math.round(frame.racks.length / 4));
              const rowRacks = frame.racks.slice(rowIdx * colsPerRow, rowIdx * colsPerRow + colsPerRow);
              const pod = rowRacks[0]?.pod ?? "pretrain";
              return (
                <div key={rowIdx} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">
                      R{rowIdx + 1} · {t(`twin.pod_${pod}`)}
                    </span>
                    <span className="font-mono tabular-nums">
                      {rowRacks[0]?.inletTempC}°C → {Math.max(...rowRacks.map((r) => r.outletTempC)).toFixed(1)}°C
                    </span>
                  </div>
                  <div
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${colsPerRow}, minmax(0, 1fr))` }}
                  >
                    {rowRacks.map((rack) => {
                      const isSel = activeRack?.index === rack.index;
                      return (
                        <button
                          key={rack.index}
                          type="button"
                          onClick={() => {
                            setSelectedAsset("hall");
                            setSelectedRack(rack);
                            handleSelectCamera("hall");
                          }}
                          title={`R${rack.row + 1}-C${rack.col + 1} · ${rack.powerKw} kW · ${rack.outletTempC}°C`}
                          className={`h-7 rounded-sm transition hover:scale-110 ${
                            isSel ? "ring-2 ring-slate-900 ring-offset-1" : ""
                          }`}
                          style={{ backgroundColor: rack.thermalColorHex }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">{t("twin.rackMatrixHint")}</p>
        </div>
      </div>
    </div>
  );
}
