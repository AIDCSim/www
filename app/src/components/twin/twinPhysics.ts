import type { SimulationResult } from "../../types/simulation";

export type CameraPresetId = "overview" | "hall" | "thermal" | "cooling" | "microgrid";

export type AssetId =
  | "hall"
  | "cdu"
  | "cooling"
  | "tes"
  | "pv"
  | "wind"
  | "bess"
  | "substation";

export type WorkloadPod = "pretrain" | "posttrain" | "inference" | "batch";

export interface RackTelemetry {
  index: number;
  row: number;
  col: number;
  x: number;
  z: number;
  pod: WorkloadPod;
  powerKw: number;
  utilPct: number;
  inletTempC: number;
  outletTempC: number;
  thermalColorHex: string;
  ledColorHex: string;
}

export interface EnergyStreamSpec {
  id: string;
  kind: "power" | "coolant";
  active: boolean;
  magnitudeMw: number;
  color: string;
  reverse: boolean;
  points: Array<[number, number, number]>;
}

export interface TwinFrameSnapshot {
  stepIdx: number;
  timestamp: string;
  hourFloat: number;
  touTier: string;
  priceCnyKwh: number;
  drActive: boolean;
  tDbC: number;
  tWbC: number;
  pItRigidMw: number;
  pItOptMw: number;
  pCoolingMw: number;
  pElecLossMw: number;
  pTotalOptMw: number;
  qCoolingMwTh: number;
  qCoolingRt: number;
  coolingCop: number;
  pue: number;
  pPvMw: number;
  pWindMw: number;
  pBessNetMw: number; // >0 discharge, <0 charge
  bessSocPct: number;
  tesSocPct: number;
  pGridImportMw: number;
  pGridExportMw: number;
  pCurtailMw: number;
  drTotalReductionMw: number;
  drItReductionMw: number;
  drCoolingCoreductionMw: number;
  drTesReductionMw: number;
  drBessReductionMw: number;
  // Building-distributed telemetry
  isBuildingDistributed: boolean;
  buildingCount: number;
  pBuildingBaseMw: number;
  pTransformerLoadMw: number;
  pTransformerLimitMw: number;
  transformerUtilPct: number;
  qHeatReusedMwTh: number;
  instantEre: number;
  officeOccupancyFactor: number;
  // Derived 3D physical animation parameters
  sunElevationRad: number;
  sunPosition: [number, number, number];
  daylightFactor: number; // 0 (night) .. 1 (noon)
  skyHex: string;
  fogHex: string;
  pvGlowIntensity: number;
  windRotorRpm: number;
  coolingFanRpm: number;
  coolantSupplyTempC: number;
  coolantReturnTempC: number;
  avgRackUtilPct: number;
  maxRackTempC: number;
  bessMode: "charging" | "discharging" | "idle";
  racks: RackTelemetry[];
  streams: EnergyStreamSpec[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function rgbToHex(r: number, g: number, b: number): string {
  const to2 = (x: number) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0");
  return `#${to2(r)}${to2(g)}${to2(b)}`;
}

/** Perceptual Blue -> Cyan -> Emerald -> Amber -> Crimson thermal colormap (20°C..50°C). */
export function temperatureToThermalHex(tempC: number): string {
  const t = clamp((tempC - 20) / 30, 0, 1);
  const stops: Array<[number, number, number, number]> = [
    [0.0, 30, 100, 240], // 20C cool blue
    [0.25, 14, 185, 225], // 27.5C cyan
    [0.5, 16, 185, 129], // 35C emerald
    [0.75, 245, 158, 11], // 42.5C amber
    [1.0, 239, 68, 68], // 50C crimson
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, r0, g0, b0] = stops[i];
    const [t1, r1, g1, b1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const f = (t - t0) / (t1 - t0);
      return rgbToHex(lerp(r0, r1, f), lerp(g0, g1, f), lerp(b0, b1, f));
    }
  }
  return "#ef4444";
}

function lerpColorHex(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  return rgbToHex(
    lerp((a >> 16) & 255, (b >> 16) & 255, t),
    lerp((a >> 8) & 255, (b >> 8) & 255, t),
    lerp(a & 255, b & 255, t),
  );
}

const POD_COLORS: Record<WorkloadPod, string> = {
  pretrain: "#6366f1",
  posttrain: "#a855f7",
  inference: "#0ea5e9",
  batch: "#10b981",
};

/** Compute full 3D Digital Twin physical frame for a given 15-min step (0..95). */
export function computeTwinFrame(sim: SimulationResult, rawStepIdx: number): TwinFrameSnapshot {
  const td = sim.typical_day;
  const n = td.timestamps.length;
  const stepIdx = ((Math.round(rawStepIdx) % n) + n) % n;
  const cfg = sim.config;

  const timestamp = td.timestamps[stepIdx];
  const hourFloat = stepIdx * 0.25;
  const touTier = td.tou_tiers[stepIdx];
  const priceCnyKwh = td.price_cny_kwh[stepIdx];
  const drActive = td.dr_active[stepIdx];
  const tDbC = td.t_db_c[stepIdx];
  const tWbC = td.t_wb_c[stepIdx];

  const pItRigidMw = td.p_it_rigid_mw[stepIdx];
  const pItOptMw = td.p_it_opt_mw[stepIdx];
  const pCoolingMw = td.p_cooling_mw[stepIdx];
  const pElecLossMw = td.p_elec_loss_mw[stepIdx];
  const pTotalOptMw = td.p_total_opt_mw[stepIdx];
  const qCoolingMwTh = td.q_cooling_mw_th[stepIdx];
  const qCoolingRt = td.q_cooling_rt[stepIdx];
  const coolingCop = td.cooling_cop[stepIdx];
  const pue = td.pue[stepIdx];
  const pPvMw = td.p_pv_mw[stepIdx];
  const pWindMw = td.p_wind_mw[stepIdx];
  const pBessNetMw = td.p_bess_net_mw[stepIdx];
  const bessSocPct = td.bess_soc_pct[stepIdx];
  const tesSocPct = td.tes_soc_pct[stepIdx];
  const pGridImportMw = td.p_grid_import_mw[stepIdx];
  const pGridExportMw = td.p_grid_export_mw[stepIdx];
  const pCurtailMw = td.p_curtail_mw[stepIdx];

  const drTotalReductionMw = td.dr_total_reduction_mw[stepIdx];
  const drItReductionMw = td.dr_it_reduction_mw[stepIdx];
  const drCoolingCoreductionMw = td.dr_cooling_coreduction_mw[stepIdx];
  const drTesReductionMw = td.dr_tes_reduction_mw[stepIdx];
  const drBessReductionMw = td.dr_bess_reduction_mw[stepIdx];

  const isBuildingDistributed = cfg.site_topology === "building_distributed";
  const buildingCount = cfg.building_count ?? 1;
  const pBuildingBaseMw = td.p_building_base_mw?.[stepIdx] ?? 0;
  const pTransformerLoadMw = td.p_transformer_load_mw?.[stepIdx] ?? pGridImportMw;
  const pTransformerLimitMw = td.p_transformer_limit_mw ?? cfg.building_transformer_mw;
  const transformerUtilPct =
    pTransformerLimitMw > 0.05 ? clamp((pTransformerLoadMw / pTransformerLimitMw) * 100, 0, 150) : 0;
  const qHeatReusedMwTh = td.q_heat_reused_mw_th?.[stepIdx] ?? 0;
  const instantEre = Number(((pTotalOptMw - qHeatReusedMwTh) / Math.max(pItOptMw, 0.05)).toFixed(3));
  const officeOccupancyFactor =
    isBuildingDistributed && cfg.building_base_load_mw > 0.01
      ? clamp((pBuildingBaseMw / cfg.building_base_load_mw - 0.22) / 0.78, 0.08, 1)
      : 0;

  // Solar arc for Changzhou (31.8N)
  const sunAngle = ((hourFloat - 6) / 12) * Math.PI; // 0 at 06:00, PI/2 at 12:00, PI at 18:00
  const sunSin = Math.sin(sunAngle);
  const daylightFactor = hourFloat >= 5.2 && hourFloat <= 18.8 ? clamp(Math.pow(Math.max(sunSin, 0), 0.72), 0, 1) : 0;
  const sunElevationRad = Math.asin(clamp(sunSin, -0.4, 0.92));
  const sunX = -Math.cos(sunAngle) * 42;
  const sunY = Math.max(sunSin * 38, 4);
  const sunZ = 18 - daylightFactor * 6;

  // Smooth night -> golden dawn/dusk -> architectural daylight sky
  const skyHex =
    daylightFactor < 0.25
      ? lerpColorHex("#0b1324", "#1b2e4b", daylightFactor / 0.25)
      : lerpColorHex("#1b2e4b", "#2a4c77", (daylightFactor - 0.25) / 0.75);
  const fogHex =
    daylightFactor < 0.25
      ? lerpColorHex("#0b1324", "#15253d", daylightFactor / 0.25)
      : lerpColorHex("#15253d", "#223f64", (daylightFactor - 0.25) / 0.75);

  // Coolant supply & return temperatures based on cooling architecture + wet-bulb temp
  const baseSupply =
    cfg.cooling_type === "immersion"
      ? clamp(28 + 0.35 * tWbC, 30, 40)
      : cfg.cooling_type === "hybrid_dlc"
        ? clamp(22 + 0.38 * tWbC, 24, 34)
        : clamp(14 + 0.26 * tWbC, 15, 22);
  const deltaT =
    cfg.cooling_type === "immersion"
      ? 7.5
      : cfg.cooling_type === "hybrid_dlc"
        ? 9.5
        : 12.0;

  const activeItRated = Math.max(cfg.it_power_mw * cfg.onboarding_rate, 0.2);
  const avgRackUtilPct = clamp((pItOptMw / activeItRated) * 100, 12, 100);
  const coolantSupplyTempC = Number(baseSupply.toFixed(1));
  const coolantReturnTempC = Number((baseSupply + deltaT * (0.45 + 0.55 * (avgRackUtilPct / 100))).toFixed(1));

  // Build 4 rows x 16 racks = 64 instanced GPU racks inside Compute Hall (center at x=-6, z=0)
  const podShares: Array<[WorkloadPod, number, number]> = [
    ["pretrain", cfg.pretrain_share, td.p_pretrain_mw[stepIdx]],
    ["posttrain", cfg.posttrain_share, td.p_posttrain_mw[stepIdx]],
    ["inference", cfg.inference_share, td.p_inference_mw[stepIdx]],
    ["batch", cfg.batch_hpc_share, td.p_batch_mw[stepIdx]],
  ];

  // Assign each of the 4 rows to a workload pod proportionally, weighted cleanly
  const rowPods: WorkloadPod[] = ["pretrain", "posttrain", "inference", "batch"];
  const cols = isBuildingDistributed ? 8 : 16;
  const rowZPositions = isBuildingDistributed ? [-2.7, -0.9, 0.9, 2.7] : [-4.2, -1.6, 1.6, 4.2];
  const startX = isBuildingDistributed ? -5.0 : -13.2;
  const stepX = isBuildingDistributed ? 0.92 : 0.96;
  const racks: RackTelemetry[] = [];
  let maxRackTempC = coolantSupplyTempC;
  const rackDensityKw = sim.cluster_summary.rack_density_kw;
  const flexScale = pItRigidMw > 1e-4 ? pItOptMw / pItRigidMw : 1;

  for (let r = 0; r < 4; r++) {
    const pod = rowPods[r];
    const [, share, podMw] = podShares[r];
    const podRatedMw = Math.max(activeItRated * Math.max(share, 0.05), 0.05);
    const basePodUtil = clamp((podMw * flexScale) / podRatedMw, 0.18, 0.99);

    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      // Deterministic slight spatial variation (hotter toward center of aisle, cooler near CDU ends)
      const centerHotspot = 1 - Math.abs(c - (cols - 1) / 2) / (cols / 2 + 0.5);
      const microRipple = Math.sin(idx * 1.7 + stepIdx * 0.35) * 0.045;
      const util = clamp(basePodUtil * (0.88 + 0.18 * centerHotspot) + microRipple, 0.15, 1.0);
      const powerKw = Number((rackDensityKw * util).toFixed(1));
      const inletC = Number((coolantSupplyTempC + 1.2 * centerHotspot).toFixed(1));
      const outletC = Number((inletC + deltaT * (0.35 + 0.78 * util) + 1.6 * centerHotspot).toFixed(1));
      if (outletC > maxRackTempC) maxRackTempC = outletC;

      racks.push({
        index: idx,
        row: r,
        col: c,
        x: startX + c * stepX,
        z: rowZPositions[r],
        pod,
        powerKw,
        utilPct: Number((util * 100).toFixed(1)),
        inletTempC: inletC,
        outletTempC: outletC,
        thermalColorHex: temperatureToThermalHex(outletC),
        ledColorHex: POD_COLORS[pod],
      });
    }
  }

  const pvGlowIntensity = cfg.pv_capacity_mw > 0.01 ? clamp(pPvMw / cfg.pv_capacity_mw, 0, 1) : 0;
  const windRotorRpm = cfg.wind_capacity_mw > 0.05 ? clamp((pWindMw / cfg.wind_capacity_mw) * 24, 2, 26) : 0;
  const coolingFanRpm = clamp((qCoolingMwTh / Math.max(cfg.it_power_mw * 1.25, 0.1)) * 42, 8, 52);

  const bessMode: TwinFrameSnapshot["bessMode"] =
    pBessNetMw > 0.01 ? "discharging" : pBessNetMw < -0.01 ? "charging" : "idle";

  const streams: EnergyStreamSpec[] = isBuildingDistributed
    ? [
        {
          id: "grid_interconnect",
          kind: "power",
          active: pTransformerLoadMw > 0.01,
          magnitudeMw: pTransformerLoadMw,
          color: drActive ? "#f43f5e" : transformerUtilPct > 92 ? "#ef4444" : "#fb923c",
          reverse: false,
          points: [
            [15.5, 0.9, -2.6],
            [11.5, 0.9, -2.6],
            [9.1, 1.2, -2.6],
          ],
        },
        {
          id: "pv_to_bus",
          kind: "power",
          active: cfg.pv_capacity_mw > 0.01 && pPvMw > 0.01,
          magnitudeMw: pPvMw * 4,
          color: "#f59e0b",
          reverse: false,
          points: [
            [-1.5, 21.8, 3.8],
            [3.6, 12.0, 3.8],
            [6.2, 3.8, 1.8],
            [8.0, 1.4, -1.6],
          ],
        },
        {
          id: "bess_bus",
          kind: "power",
          active: Math.abs(pBessNetMw) > 0.01,
          magnitudeMw: Math.abs(pBessNetMw) * 4,
          color: pBessNetMw >= 0 ? "#a855f7" : "#38bdf8",
          reverse: pBessNetMw < 0,
          points: [
            [8.4, 1.3, 2.2],
            [8.4, 1.3, 0.2],
            [8.4, 1.3, -1.6],
          ],
        },
        {
          id: "bus_to_hall",
          kind: "power",
          active: pItOptMw > 0.01,
          magnitudeMw: (pItOptMw + pElecLossMw) * 4,
          color: "#6366f1",
          reverse: false,
          points: [
            [7.2, 1.4, -2.2],
            [4.8, 1.4, -1.0],
            [3.3, 1.4, 0.0],
          ],
        },
        {
          id: "bus_to_office",
          kind: "power",
          active: pBuildingBaseMw > 0.01,
          magnitudeMw: pBuildingBaseMw * 3,
          color: "#eab308",
          reverse: false,
          points: [
            [7.4, 1.6, -2.0],
            [3.0, 3.8, -0.4],
            [2.6, 11.5, -0.2],
            [2.6, 19.6, -0.2],
          ],
        },
        {
          id: "bus_to_cooling",
          kind: "power",
          active: pCoolingMw > 0.005,
          magnitudeMw: pCoolingMw * 5,
          color: "#06b6d4",
          reverse: false,
          points: [
            [7.6, 1.3, -2.8],
            [3.3, 4.0, -2.0],
            [3.1, 14.0, -1.8],
            [-2.5, 21.8, -1.6],
          ],
        },
        {
          id: "coolant_supply",
          kind: "coolant",
          active: qCoolingMwTh > 0.01,
          magnitudeMw: qCoolingMwTh * 4,
          color: "#38bdf8",
          reverse: false,
          points: [
            [-4.2, 21.6, -1.6],
            [-4.2, 12.0, -3.5],
            [-4.2, 3.2, -3.2],
            [-1.5, 2.8, -2.7],
          ],
        },
        {
          id: "coolant_return",
          kind: "coolant",
          active: qCoolingMwTh > 0.01,
          magnitudeMw: qCoolingMwTh * 4,
          color: "#fb7185",
          reverse: false,
          points: [
            [2.8, 2.8, 2.7],
            [2.8, 3.2, -2.8],
            [2.4, 12.5, -3.2],
            [-1.8, 21.6, -1.6],
          ],
        },
        {
          id: "heat_recovery",
          kind: "coolant",
          active: qHeatReusedMwTh > 0.01,
          magnitudeMw: qHeatReusedMwTh * 6,
          color: "#f97316",
          reverse: false,
          points: [
            [3.1, 1.8, 1.2],
            [2.9, 5.2, 0.6],
            [2.6, 12.5, 0.5],
            [2.2, 18.8, 0.5],
          ],
        },
      ]
    : [
    {
      id: "pv_to_bus",
      kind: "power",
      active: pPvMw > 0.05,
      magnitudeMw: pPvMw,
      color: "#f59e0b",
      reverse: false,
      points: [
        [-4.5, 0.9, 11.2],
        [2.5, 0.9, 9.5],
        [8.5, 1.3, 3.2],
        [8.5, 1.3, -1.5],
      ],
    },
    {
      id: "wind_to_bus",
      kind: "power",
      active: cfg.wind_capacity_mw > 0.1 && pWindMw > 0.05,
      magnitudeMw: pWindMw,
      color: "#14b8a6",
      reverse: false,
      points: [
        [16.5, 1.1, -11.0],
        [13.0, 1.1, -7.2],
        [8.5, 1.3, -3.5],
      ],
    },
    {
      id: "grid_interconnect",
      kind: "power",
      active: pGridImportMw > 0.05 || pGridExportMw > 0.05,
      magnitudeMw: pGridImportMw >= pGridExportMw ? pGridImportMw : pGridExportMw,
      color: pGridExportMw > pGridImportMw ? "#10b981" : drActive ? "#f43f5e" : "#fb923c",
      reverse: pGridExportMw > pGridImportMw,
      points: [
        [19.5, 4.6, -2.5],
        [14.2, 3.5, -2.5],
        [9.8, 2.2, -2.5],
      ],
    },
    {
      id: "bess_bus",
      kind: "power",
      active: Math.abs(pBessNetMw) > 0.05,
      magnitudeMw: Math.abs(pBessNetMw),
      color: pBessNetMw >= 0 ? "#a855f7" : "#38bdf8",
      reverse: pBessNetMw < 0,
      points: [
        [12.5, 1.1, 5.2],
        [10.2, 1.1, 2.4],
        [8.5, 1.3, -1.2],
      ],
    },
    {
      id: "bus_to_hall",
      kind: "power",
      active: pItOptMw > 0.05,
      magnitudeMw: pItOptMw + pElecLossMw,
      color: "#6366f1",
      reverse: false,
      points: [
        [7.2, 1.4, -2.0],
        [3.6, 1.4, -0.8],
        [2.2, 1.4, 0.0],
      ],
    },
    {
      id: "bus_to_cooling",
      kind: "power",
      active: pCoolingMw > 0.05,
      magnitudeMw: pCoolingMw,
      color: "#06b6d4",
      reverse: false,
      points: [
        [8.0, 1.3, -3.8],
        [3.5, 1.3, -8.5],
        [-2.0, 1.3, -11.5],
      ],
    },
    {
      id: "coolant_supply",
      kind: "coolant",
      active: qCoolingMwTh > 0.1,
      magnitudeMw: qCoolingMwTh,
      color: "#38bdf8",
      reverse: false,
      points: [
        [-8.2, 1.2, -11.0],
        [-8.2, 1.2, -8.2],
        [-8.2, 3.4, -5.8],
        [-8.2, 3.4, 3.8],
      ],
    },
    {
      id: "coolant_return",
      kind: "coolant",
      active: qCoolingMwTh > 0.1,
      magnitudeMw: qCoolingMwTh,
      color: "#fb7185",
      reverse: false,
      points: [
        [-3.8, 3.4, 3.8],
        [-3.8, 3.4, -5.8],
        [-3.8, 1.4, -8.4],
        [-3.8, 1.4, -11.0],
      ],
    },
  ];

  return {
    stepIdx,
    timestamp,
    hourFloat,
    touTier,
    priceCnyKwh,
    drActive,
    tDbC,
    tWbC,
    pItRigidMw,
    pItOptMw,
    pCoolingMw,
    pElecLossMw,
    pTotalOptMw,
    qCoolingMwTh,
    qCoolingRt,
    coolingCop,
    pue,
    pPvMw,
    pWindMw,
    pBessNetMw,
    bessSocPct,
    tesSocPct,
    pGridImportMw,
    pGridExportMw,
    pCurtailMw,
    drTotalReductionMw,
    drItReductionMw,
    drCoolingCoreductionMw,
    drTesReductionMw,
    drBessReductionMw,
    isBuildingDistributed,
    buildingCount,
    pBuildingBaseMw,
    pTransformerLoadMw,
    pTransformerLimitMw,
    transformerUtilPct: Number(transformerUtilPct.toFixed(1)),
    qHeatReusedMwTh,
    instantEre,
    officeOccupancyFactor,
    sunElevationRad,
    sunPosition: [sunX, sunY, sunZ],
    daylightFactor,
    skyHex,
    fogHex,
    pvGlowIntensity,
    windRotorRpm,
    coolingFanRpm,
    coolantSupplyTempC,
    coolantReturnTempC,
    avgRackUtilPct: Number(avgRackUtilPct.toFixed(1)),
    maxRackTempC: Number(maxRackTempC.toFixed(1)),
    bessMode,
    racks,
    streams,
  };
}
