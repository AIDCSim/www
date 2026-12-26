import { DEFAULT_CONFIG, SCENARIO_PRESETS } from "../engine/presets";
import type { ScenarioPreset } from "../types/simulation";

export type WorkspaceTab = "twin" | "typical" | "annual" | "dr" | "sizing" | "research";

export interface TenantWorkspace {
  id: string;
  customerNameZh: string;
  customerNameEn: string;
  badgeZh: string;
  badgeEn: string;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  enabledTabs: WorkspaceTab[];
  defaultTab: WorkspaceTab;
  presets: ScenarioPreset[];
}

const GENERIC_PRESETS: ScenarioPreset[] = [
  {
    id: "generic_10mw_inference",
    name_zh: "10MW 智算推理中心 · 液冷微网",
    name_en: "10MW AI Inference · DLC Microgrid",
    subtitle_zh: "通用 10 MW 推理与微调混合园区，配置冷板液冷、直连光伏与储能削峰",
    subtitle_en: "General 10 MW inference + SFT campus with DLC, direct PV, and BESS peak shaving",
    config: {
      ...DEFAULT_CONFIG,
      it_power_mw: 10.0,
      pretrain_share: 0.15,
      posttrain_share: 0.25,
      inference_share: 0.45,
      batch_hpc_share: 0.15,
      pv_capacity_mw: 24.0,
      bess_power_mw: 10.0,
      bess_energy_mwh: 30.0,
      tes_capacity_mwh_th: 12.0,
      dr_target_reduction_mw: 2.8,
    },
  },
  {
    id: "generic_50mw_training",
    name_zh: "50MW 大模型训练基地 · 风光储算",
    name_en: "50MW LLM Training Campus · Hybrid RE",
    subtitle_zh: "大型高密训练集群，高预训练占比配风光储联合调度与 1Hz 瞬态缓冲",
    subtitle_en: "High-density LLM training campus with hybrid wind/PV/BESS dispatch and 1Hz ramp damping",
    config: {
      ...DEFAULT_CONFIG,
      it_power_mw: 50.0,
      gpu_arch: "b200_nvl72",
      cooling_type: "immersion",
      pretrain_share: 0.55,
      posttrain_share: 0.2,
      inference_share: 0.15,
      batch_hpc_share: 0.1,
      pv_capacity_mw: 75.0,
      wind_capacity_mw: 40.0,
      bess_power_mw: 40.0,
      bess_energy_mwh: 120.0,
      tes_capacity_mwh_th: 50.0,
      dr_target_reduction_mw: 12.0,
    },
  },
  {
    id: "generic_building_500kw_edge",
    name_zh: "甲级写字楼 500kW 嵌入式算力机房 · 配电复用+余热",
    name_en: "Grade-A Office 500kW Embedded AI Room · Transformer Reuse + Heat Recovery",
    subtitle_zh: "0.5MW 边缘训推嵌入式机房，错峰复用既有 2.0MW 写字楼变配电余量并回收液冷余热供暖",
    subtitle_en: "0.5MW embedded AI room sharing existing 2.0MW office transformer headroom with DLC waste-heat recovery",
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
    id: "generic_cbd_3mw_vpp",
    name_zh: "CBD 多楼宇 3MW 分布式智算微网 · 6栋协同VPP",
    name_en: "CBD 6-Tower 3MW Distributed AI Microgrid · BIPV + VPP",
    subtitle_zh: "6 栋商业楼宇分布式算力互联，协同 BIPV 光伏、楼宇储柜、余热回收与城市 VPP 削峰",
    subtitle_en: "6 commercial towers with interconnected AI rooms, BIPV, cabinet BESS, heat recovery, and urban VPP",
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

export const TENANT_WORKSPACES: Record<string, TenantWorkspace> = {
  saidc: {
    id: "saidc",
    customerNameZh: "SAIDC",
    customerNameEn: "SAIDC",
    badgeZh: "SAIDC · 常州项目定制工作台",
    badgeEn: "SAIDC · Changzhou Custom Workspace",
    titleZh: "AIDC 算电协同与负荷仿真平台",
    titleEn: "AIDC Power & Green-Direct Simulator",
    subtitleZh: "常州集中式园区 & 楼宇分布式智算中心 · 配电复用 / 余热 ERE / 绿电直连 (650号文) 与电力市场联合仿真",
    subtitleEn:
      "Centralized Campuses & Building-Distributed AI · Transformer Reuse / ERE / Green Direct (No. 650) & Market Co-Simulation",
    enabledTabs: ["twin", "typical", "annual", "dr", "sizing", "research"],
    defaultTab: "twin",
    presets: SCENARIO_PRESETS,
  },
  generic: {
    id: "generic",
    customerNameZh: "AIDCSim Enterprise",
    customerNameEn: "AIDCSim Enterprise",
    badgeZh: "标准企业工作台",
    badgeEn: "Standard Enterprise Workspace",
    titleZh: "AIDCSim 算电协同仿真工作台",
    titleEn: "AIDCSim Power & Thermal Studio",
    subtitleZh: "集中式智算园区与楼宇分布式算力中心 · 算力负荷 · 液冷热力与余热 ERE · 源网荷储与电力市场协同仿真",
    subtitleEn: "Centralized campuses & building-distributed AI · workloads, cooling/ERE, BIPV/BESS microgrid & market simulation",
    enabledTabs: ["twin", "typical", "annual", "dr", "sizing", "research"],
    defaultTab: "twin",
    presets: GENERIC_PRESETS,
  },
};

export function resolveTenantWorkspace(tenantId?: string | null): TenantWorkspace {
  if (tenantId && TENANT_WORKSPACES[tenantId]) {
    return TENANT_WORKSPACES[tenantId];
  }
  return TENANT_WORKSPACES.generic;
}
