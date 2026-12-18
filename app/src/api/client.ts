import { HARDWARE_PROFILES } from "../engine/presets";
import { RESEARCH_CATALOG } from "../engine/research";
import {
  exportAnnual8760Csv,
  exportFeasibilityMarkdown,
  exportTypicalDayCsv,
  runFullSimulation,
  runPvBessSizingFrontier,
} from "../engine/simulator";
import { resolveTenantWorkspace } from "../tenants/registry";
import type {
  HardwareProfile,
  ResearchCatalog,
  ScenarioPreset,
  SimulationConfig,
  SimulationResult,
  SizingOptimizationResult,
} from "../types/simulation";

export interface AuthUser {
  username: string;
  email: string;
  name: string;
  organization: string;
  tenantId: string;
  role: string;
}

export interface SavedScenarioSummary {
  id: string;
  name: string;
  notes: string;
  owner: string;
  it_power_mw: number;
  gpu_arch: string;
  cooling_type: string;
  pv_capacity_mw: number;
  wind_capacity_mw: number;
  bess_power_mw: number;
  bess_energy_mwh: number;
  tes_capacity_mwh_th: number;
  dispatch_strategy: string;
  annual_pue: number;
  self_use_of_gen_pct: number;
  green_share_of_load_pct: number;
  export_of_gen_pct: number;
  pass_650_overall: boolean;
  pass_650_2030: boolean;
  lcoe_cny_kwh: number;
  annual_savings_wan_cny: number;
  energy_equivalent_tce: number;
  created_at: string;
  updated_at: string;
}

export interface SavedScenarioDetail extends SavedScenarioSummary {
  config: SimulationConfig;
  kpis: SimulationResult["kpis"];
}

export interface ApiTokenItem {
  id: string;
  name: string;
  tokenPrefix: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (res.status === 401) return null;
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: AuthUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  });
}

export async function fetchPresets(tenantId?: string | null): Promise<{
  presets: ScenarioPreset[];
  hardware_profiles: HardwareProfile[];
}> {
  const workspace = resolveTenantWorkspace(tenantId);
  return {
    presets: workspace.presets,
    hardware_profiles: Object.values(HARDWARE_PROFILES),
  };
}

export async function fetchSavedScenarios(): Promise<SavedScenarioSummary[]> {
  try {
    const res = await fetch("/api/scenarios", { credentials: "same-origin" });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: SavedScenarioSummary[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function fetchSavedScenario(id: string): Promise<SavedScenarioDetail | null> {
  try {
    const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
      credentials: "same-origin",
    });
    if (!res.ok) return null;
    return (await res.json()) as SavedScenarioDetail;
  } catch {
    return null;
  }
}

export async function createSavedScenario(payload: {
  name: string;
  notes?: string;
  config: SimulationConfig;
}): Promise<SavedScenarioDetail> {
  const res = await fetch("/api/scenarios", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || "Failed to save scenario");
  }
  return (await res.json()) as SavedScenarioDetail;
}

export async function deleteSavedScenario(id: string): Promise<void> {
  const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok) {
    throw new Error("Failed to delete scenario");
  }
}

export async function fetchApiTokens(): Promise<ApiTokenItem[]> {
  const res = await fetch("/api/tokens", { credentials: "same-origin" });
  if (!res.ok) return [];
  const data = (await res.json()) as { tokens?: ApiTokenItem[] };
  return Array.isArray(data.tokens) ? data.tokens : [];
}

export async function createApiToken(payload: {
  name: string;
  expiresInDays: number | null;
}): Promise<{ token: string; item: ApiTokenItem }> {
  const res = await fetch("/api/tokens", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || "Failed to create token");
  }
  return (await res.json()) as { token: string; item: ApiTokenItem };
}

export async function revokeApiToken(id: string): Promise<void> {
  const res = await fetch(`/api/tokens/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok) {
    throw new Error("Failed to revoke token");
  }
}

export async function runSimulation(config: SimulationConfig): Promise<SimulationResult> {
  return runFullSimulation(config);
}

export async function runSizingOptimization(
  config: SimulationConfig,
  gridPoints = 7,
): Promise<SizingOptimizationResult> {
  await new Promise((resolve) => window.setTimeout(resolve, 16));
  return runPvBessSizingFrontier(config, gridPoints);
}

export async function fetchResearch(): Promise<ResearchCatalog> {
  return RESEARCH_CATALOG;
}

export async function downloadExport(
  config: SimulationConfig,
  kind: "typical_day" | "annual_8760" | "report",
): Promise<void> {
  let content: string;
  let mime: string;
  let ext: string;
  if (kind === "report") {
    content = exportFeasibilityMarkdown(config);
    mime = "text/markdown;charset=utf-8";
    ext = "md";
  } else if (kind === "annual_8760") {
    content = exportAnnual8760Csv(config);
    mime = "text/csv;charset=utf-8";
    ext = "csv";
  } else {
    content = exportTypicalDayCsv(config);
    mime = "text/csv;charset=utf-8";
    ext = "csv";
  }

  const blob = new Blob([content], { type: mime });
  const filename = `aidcsim-${config.it_power_mw.toFixed(1)}mw-${kind}.${ext}`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}
