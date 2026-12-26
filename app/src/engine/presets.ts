import type { GpuArch, HardwareProfile, ScenarioPreset, SimulationConfig } from "../types/simulation";

export const HARDWARE_PROFILES: Record<GpuArch, HardwareProfile> = {
  h100_h200: {
    id: "h100_h200",
    name_zh: "NVIDIA H100 / H200 SXM 液风混合集群",
    name_en: "NVIDIA H100 / H200 SXM Hybrid Cluster",
    server_peak_kw: 10.2,
    rack_density_kw: 40.8,
    idle_power_ratio: 0.22,
    dynamic_exponent: 1.18,
    dvfs_cap_max_reduction: 0.28,
    liquid_heat_capture_ratio: 0.72,
  },
  b200_nvl72: {
    id: "b200_nvl72",
    name_zh: "NVIDIA B200 / GB200 NVL72 全液冷集群",
    name_en: "NVIDIA B200 / GB200 NVL72 Liquid Cluster",
    server_peak_kw: 120.0,
    rack_density_kw: 120.0,
    idle_power_ratio: 0.18,
    dynamic_exponent: 1.22,
    dvfs_cap_max_reduction: 0.32,
    liquid_heat_capture_ratio: 0.88,
  },
  ascend_910c: {
    id: "ascend_910c",
    name_zh: "国产昇腾 910B/910C 智算集群",
    name_en: "Ascend 910B / 910C AI Cluster",
    server_peak_kw: 11.5,
    rack_density_kw: 46.0,
    idle_power_ratio: 0.2,
    dynamic_exponent: 1.15,
    dvfs_cap_max_reduction: 0.25,
    liquid_heat_capture_ratio: 0.75,
  },
  rtx_pro_6000d: {
    id: "rtx_pro_6000d",
    name_zh: "NVIDIA RTX PRO 6000D 8卡边缘训推集群",
    name_en: "NVIDIA RTX PRO 6000D 8-GPU Edge Cluster",
    server_peak_kw: 5.4,
    rack_density_kw: 21.6,
    idle_power_ratio: 0.19,
    dynamic_exponent: 1.12,
    dvfs_cap_max_reduction: 0.3,
    liquid_heat_capture_ratio: 0.68,
  },
  hybrid_gpu_cpu: {
    id: "hybrid_gpu_cpu",
    name_zh: "通用计算 + AI推理混合集群",
    name_en: "Hybrid General Compute + AI Inference",
    server_peak_kw: 6.8,
    rack_density_kw: 24.0,
    idle_power_ratio: 0.28,
    dynamic_exponent: 1.08,
    dvfs_cap_max_reduction: 0.2,
    liquid_heat_capture_ratio: 0.45,
  },
};

export const DEFAULT_CONFIG: SimulationConfig = {
  site_topology: "centralized_campus",
  building_count: 1,
  building_transformer_mw: 2.0,
  building_base_load_mw: 1.25,
  heat_recovery_enabled: false,
  heat_recovery_efficiency: 0.68,
  heating_fuel_price_cny_kwh_th: 0.42,
  it_power_mw: 7.5,
  gpu_arch: "h100_h200",
  onboarding_rate: 0.88,
  cooling_type: "hybrid_dlc",
  ups_efficiency: 0.965,
  pretrain_share: 0.35,
  posttrain_share: 0.2,
  inference_share: 0.3,
  batch_hpc_share: 0.15,
  enable_fault_events: true,
  flex_shift_ratio: 0.35,
  dvfs_power_cap_ratio: 0.15,
  seed: 42,
  pv_capacity_mw: 20.0,
  wind_capacity_mw: 0.0,
  bess_power_mw: 8.0,
  bess_energy_mwh: 24.0,
  bess_efficiency: 0.88,
  tes_capacity_mwh_th: 10.0,
  market_mode: "jiangsu_tou",
  dispatch_strategy: "joint_optimal_lp",
  base_flat_price_cny: 0.62,
  feed_in_tariff_cny: 0.32,
  demand_charge_cny_kw_month: 40.0,
  allow_grid_export: true,
  dr_enabled: true,
  dr_target_reduction_mw: 2.2,
  dr_energy_subsidy_cny_kwh: 2.8,
  dr_capacity_subsidy_cny_kw_yr: 45.0,
  dr_events_per_year: 24,
  typical_day: "summer_peak",
  pue_limit: 1.25,
  grid_carbon_factor_t_mwh: 0.5366,
};

export function normalizeConfig(raw: SimulationConfig): SimulationConfig {
  const merged: SimulationConfig = {
    ...DEFAULT_CONFIG,
    ...raw,
    it_power_mw: clamp(raw.it_power_mw ?? DEFAULT_CONFIG.it_power_mw, 0.1, 200),
    building_count: Math.max(1, Math.min(30, Math.round(raw.building_count ?? DEFAULT_CONFIG.building_count))),
    building_transformer_mw: Math.max(0.1, raw.building_transformer_mw ?? DEFAULT_CONFIG.building_transformer_mw),
    building_base_load_mw: Math.max(0, raw.building_base_load_mw ?? DEFAULT_CONFIG.building_base_load_mw),
    heat_recovery_efficiency: clamp(raw.heat_recovery_efficiency ?? DEFAULT_CONFIG.heat_recovery_efficiency, 0, 0.85),
    heating_fuel_price_cny_kwh_th: Math.max(0, raw.heating_fuel_price_cny_kwh_th ?? DEFAULT_CONFIG.heating_fuel_price_cny_kwh_th),
  };
  const sum = merged.pretrain_share + merged.posttrain_share + merged.inference_share + merged.batch_hpc_share;
  if (sum <= 1e-6) {
    return { ...merged, pretrain_share: 0.35, posttrain_share: 0.2, inference_share: 0.3, batch_hpc_share: 0.15 };
  }
  return {
    ...merged,
    pretrain_share: merged.pretrain_share / sum,
    posttrain_share: merged.posttrain_share / sum,
    inference_share: merged.inference_share / sum,
    batch_hpc_share: merged.batch_hpc_share / sum,
  };
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "changzhou_7_5mw_green",
    name_zh: "常州 7.5MW 智算 · 绿电直连协同",
    name_en: "Changzhou 7.5MW AI · Green Direct Co-Dispatch",
    subtitle_zh: "7.5MW IT + 20MWp光伏 + 8MW/24MWh储能 + 10MWh蓄冷 + 算力柔性LP优化",
    subtitle_en: "7.5MW IT + 20MWp PV + 8MW/24MWh BESS + 10MWh TES + Joint LP Flex",
    config: { ...DEFAULT_CONFIG },
  },
  {
    id: "changzhou_7_5mw_rigid",
    name_zh: "常州 7.5MW · 刚性纯网购基准",
    name_en: "Changzhou 7.5MW · Rigid Grid-Only Baseline",
    subtitle_zh: "无光伏储能、无算力柔性调度，用于两高与经济性对比基准",
    subtitle_en: "No PV/BESS, rigid computing schedule for baseline comparison",
    config: {
      ...DEFAULT_CONFIG,
      pv_capacity_mw: 0,
      wind_capacity_mw: 0,
      bess_power_mw: 0,
      bess_energy_mwh: 0,
      tes_capacity_mwh_th: 0,
      dispatch_strategy: "baseline",
      dr_enabled: false,
      dr_target_reduction_mw: 0,
    },
  },
  {
    id: "regional_30mw_hybrid",
    name_zh: "30MW 区域智算枢纽 · 风光储算",
    name_en: "30MW Regional Hub · Wind+PV+BESS+Flex",
    subtitle_zh: "30MW IT B200液冷 + 48MWp光伏 + 24MW风电 + 24MW/72MWh储能",
    subtitle_en: "30MW B200 DLC + 48MWp PV + 24MW Wind + 24MW/72MWh BESS",
    config: {
      ...DEFAULT_CONFIG,
      it_power_mw: 30.0,
      gpu_arch: "b200_nvl72",
      onboarding_rate: 0.9,
      pretrain_share: 0.4,
      posttrain_share: 0.2,
      inference_share: 0.25,
      batch_hpc_share: 0.15,
      pv_capacity_mw: 48.0,
      wind_capacity_mw: 24.0,
      bess_power_mw: 24.0,
      bess_energy_mwh: 72.0,
      tes_capacity_mwh_th: 45.0,
      dr_target_reduction_mw: 9.0,
    },
  },
  {
    id: "hyperscale_100mw_spot",
    name_zh: "100MW 超大规模训练基地 · 现货+DR",
    name_en: "100MW Hyperscale AI · Spot Market + DR",
    subtitle_zh: "100MW IT 浸没液冷 + 140MWp光伏 + 90MW风电 + 80MW/240MWh储能 + 现货市场",
    subtitle_en: "100MW Immersion + 140MWp PV + 90MW Wind + 80MW/240MWh BESS + Spot",
    config: {
      ...DEFAULT_CONFIG,
      it_power_mw: 100.0,
      gpu_arch: "b200_nvl72",
      onboarding_rate: 0.92,
      cooling_type: "immersion",
      pretrain_share: 0.5,
      posttrain_share: 0.18,
      inference_share: 0.2,
      batch_hpc_share: 0.12,
      pv_capacity_mw: 140.0,
      wind_capacity_mw: 90.0,
      bess_power_mw: 80.0,
      bess_energy_mwh: 240.0,
      tes_capacity_mwh_th: 120.0,
      market_mode: "jiangsu_spot",
      dr_target_reduction_mw: 30.0,
      typical_day: "spring_valley",
    },
  },
  {
    id: "zhongguancun_dinghao_500kw",
    name_zh: "中关村鼎好 500kW 楼宇分布式智算中心 · PRO 6000D",
    name_en: "Zhongguancun Tower 500kW Building Distributed AI · PRO 6000D",
    subtitle_zh: "500kW (约23柜/130㎡嵌入式机房) + 既有2.0MW楼宇变配电错峰复用 + 液冷余热供暖 + 不出楼低时延训推",
    subtitle_en: "500kW (~23 racks / 130m² room) + 2.0MW building transformer reuse + DLC waste-heat recovery + <0.5ms LAN inference",
    config: {
      ...DEFAULT_CONFIG,
      site_topology: "building_distributed",
      it_power_mw: 0.5,
      building_count: 1,
      gpu_arch: "rtx_pro_6000d",
      onboarding_rate: 0.9,
      cooling_type: "hybrid_dlc",
      pretrain_share: 0.05,
      posttrain_share: 0.25,
      inference_share: 0.55,
      batch_hpc_share: 0.15,
      flex_shift_ratio: 0.45,
      dvfs_power_cap_ratio: 0.2,
      building_transformer_mw: 2.0,
      building_base_load_mw: 1.25,
      heat_recovery_enabled: true,
      heat_recovery_efficiency: 0.68,
      heating_fuel_price_cny_kwh_th: 0.42,
      pv_capacity_mw: 0.25,
      wind_capacity_mw: 0,
      bess_power_mw: 0.4,
      bess_energy_mwh: 1.2,
      tes_capacity_mwh_th: 0.8,
      market_mode: "urban_commercial_tou",
      dispatch_strategy: "joint_optimal_lp",
      base_flat_price_cny: 0.78,
      demand_charge_cny_kw_month: 42.0,
      allow_grid_export: false,
      dr_enabled: true,
      dr_target_reduction_mw: 0.25,
      pue_limit: 1.25,
      typical_day: "winter_free_cool",
    },
  },
  {
    id: "cbd_cluster_3mw_vpp",
    name_zh: "核心商圈多楼宇 3MW 分布式算力网 · 6栋聚合VPP",
    name_en: "Metro CBD 6-Building 3MW Distributed AI Network · VPP",
    subtitle_zh: "6栋写字楼×500kW 算力互联 + 1.8MWp BIPV + 2.4MW/7.2MWh楼宇储柜 + 城市虚拟电厂聚合削峰",
    subtitle_en: "6 office towers × 500kW interconnected AI + 1.8MWp BIPV + 2.4MW/7.2MWh cabinet BESS + urban VPP peak shaving",
    config: {
      ...DEFAULT_CONFIG,
      site_topology: "building_distributed",
      it_power_mw: 3.0,
      building_count: 6,
      gpu_arch: "rtx_pro_6000d",
      onboarding_rate: 0.88,
      cooling_type: "hybrid_dlc",
      pretrain_share: 0.05,
      posttrain_share: 0.25,
      inference_share: 0.5,
      batch_hpc_share: 0.2,
      flex_shift_ratio: 0.45,
      dvfs_power_cap_ratio: 0.2,
      building_transformer_mw: 12.0,
      building_base_load_mw: 7.5,
      heat_recovery_enabled: true,
      heat_recovery_efficiency: 0.65,
      heating_fuel_price_cny_kwh_th: 0.42,
      pv_capacity_mw: 1.8,
      wind_capacity_mw: 0,
      bess_power_mw: 2.4,
      bess_energy_mwh: 7.2,
      tes_capacity_mwh_th: 4.5,
      market_mode: "urban_commercial_tou",
      dispatch_strategy: "joint_optimal_lp",
      base_flat_price_cny: 0.78,
      demand_charge_cny_kw_month: 42.0,
      allow_grid_export: false,
      dr_enabled: true,
      dr_target_reduction_mw: 1.2,
      pue_limit: 1.25,
      typical_day: "summer_peak",
    },
  },
];

/** Deterministic Mulberry32 PRNG + Box-Muller normal sampler */
export class SeededRng {
  private state: number;
  private spare: number | null = null;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  normal(mean = 0, std = 1): number {
    if (this.spare !== null) {
      const v = this.spare;
      this.spare = null;
      return mean + std * v;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    const z0 = mag * Math.cos(2.0 * Math.PI * v);
    this.spare = mag * Math.sin(2.0 * Math.PI * v);
    return mean + std * z0;
  }
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const roundN = (v: number, d: number): number => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};
