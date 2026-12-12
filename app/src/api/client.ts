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
