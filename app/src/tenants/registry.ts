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
    subtitleZh: "常州项目 · 两高论证 / 绿电直连 (650号文) / 算力柔性调度与江苏电力市场联合仿真",
    subtitleEn:
      "Changzhou Project · Energy Review / Green Direct (No. 650) / Flexible Computing & Jiangsu Market",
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
    subtitleZh: "通用多尺度 AI 算力负荷 · 制冷热力学 · 源网荷储协同与电力市场联合仿真",
    subtitleEn: "Multi-scale AI workload, cooling thermodynamics, renewable microgrid & market simulation",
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
