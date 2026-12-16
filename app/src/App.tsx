import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  Compass,
  Sliders,
} from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import {
  type AuthUser,
  downloadExport,
  fetchCurrentUser,
  fetchPresets,
  fetchResearch,
  logoutUser,
  runSimulation,
  runSizingOptimization,
} from "./api/client";
import { AnnualComplianceView } from "./components/AnnualComplianceView";
import { DemandResponseView } from "./components/DemandResponseView";
import { Header } from "./components/Header";
import { KpiStrip } from "./components/KpiStrip";
import { ResearchMethodologyView } from "./components/ResearchMethodologyView";
import { SidebarControls } from "./components/SidebarControls";
import { SizingOptimizerView } from "./components/SizingOptimizerView";
import { TypicalDayView } from "./components/TypicalDayView";

const DigitalTwin3DView = lazy(() => import("./components/twin/DigitalTwin3DView"));
import { DEFAULT_CONFIG } from "./engine/presets";
import { useI18n } from "./i18n";
import {
  type TenantWorkspace,
  type WorkspaceTab,
  resolveTenantWorkspace,
} from "./tenants/registry";
import type {
  HardwareProfile,
  ResearchCatalog,
  ScenarioPreset,
  SimulationConfig,
  SimulationResult,
  SizingOptimizationResult,
  SizingPoint,
} from "./types/simulation";

export function App() {
  const { locale, t } = useI18n();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [workspace, setWorkspace] = useState<TenantWorkspace>(() => resolveTenantWorkspace("saidc"));
  const [presets, setPresets] = useState<ScenarioPreset[]>([]);
  const [hardwareProfiles, setHardwareProfiles] = useState<HardwareProfile[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [sizingResult, setSizingResult] = useState<SizingOptimizationResult | null>(null);
  const [researchCatalog, setResearchCatalog] = useState<ResearchCatalog | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("twin");
  const [loading, setLoading] = useState(false);
  const [sizingLoading, setSizingLoading] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const reqIdRef = useRef(0);

  const executeSimulation = useCallback(async (cfg: SimulationConfig) => {
    const id = ++reqIdRef.current;
    setLoading(true);
    setErrorMsg(null);
    const t0 = performance.now();
    try {
      const res = await runSimulation(cfg);
      if (id === reqIdRef.current) {
        setSimResult(res);
        setLatencyMs(performance.now() - t0);
      }
    } catch {
      if (id === reqIdRef.current) {
        setErrorMsg("app.errorBanner");
      }
    } finally {
      if (id === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // Resolve authenticated tenant workspace, presets & research catalog on boot
  useEffect(() => {
    let active = true;
    void fetchCurrentUser().then(async (u) => {
      if (!active) return;
      if (!u) {
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/app")) {
          window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
      }
      const ws = resolveTenantWorkspace(u?.tenantId);
      setUser(u);
      setWorkspace(ws);
      setActiveTab(ws.defaultTab);
      const data = await fetchPresets(ws.id);
      if (!active) return;
      setPresets(data.presets);
      setHardwareProfiles(data.hardware_profiles);
      if (data.presets.length > 0) {
        setActivePresetId(data.presets[0].id);
        setConfig(data.presets[0].config);
      }
      setAuthReady(true);
    });
    fetchResearch()
      .then((cat) => {
        if (active) setResearchCatalog(cat);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Keep browser tab title aligned with the active customer workspace
  useEffect(() => {
    if (!authReady) return;
    document.title =
      locale === "zh"
        ? `${workspace.titleZh} · ${workspace.customerNameZh}`
        : `${workspace.titleEn} · ${workspace.customerNameEn}`;
  }, [authReady, locale, workspace]);

  // Debounced auto-simulation on config updates
  useEffect(() => {
    if (!authReady) return;
    const timer = window.setTimeout(() => {
      void executeSimulation(config);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [authReady, config, executeSimulation]);

  const handlePatchConfig = (patch: Partial<SimulationConfig>) => {
    setActivePresetId(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (preset: ScenarioPreset) => {
    setActivePresetId(preset.id);
    setConfig(preset.config);
    setSizingResult(null);
  };

  const handleRunSizing = async () => {
    setSizingLoading(true);
    setErrorMsg(null);
    try {
      const res = await runSizingOptimization(config, 7);
      setSizingResult(res);
    } catch {
      setErrorMsg("app.errorBanner");
    } finally {
      setSizingLoading(false);
    }
  };

  const handleApplySizingPoint = (pt: SizingPoint) => {
    handlePatchConfig({
      pv_capacity_mw: pt.pv_mw,
      bess_energy_mwh: pt.bess_mwh,
      bess_power_mw: pt.bess_mw,
      dispatch_strategy:
        config.dispatch_strategy === "baseline"
          ? "joint_optimal_lp"
          : config.dispatch_strategy,
    });
    setActiveTab("typical");
  };

  const handleExport = (kind: "typical_day" | "annual_8760" | "report") => {
    void downloadExport(config, kind).catch(() => setErrorMsg("app.errorBanner"));
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } finally {
      window.location.href = "/";
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        {t("app.loadingWorkspace")}
      </div>
    );
  }

  const allTabs: Array<{ id: WorkspaceTab; label: string; icon: typeof Activity }> = [
    { id: "twin", label: t("tabs.twin"), icon: Box },
    { id: "typical", label: t("tabs.typical"), icon: Activity },
    { id: "annual", label: t("tabs.annual"), icon: BarChart3 },
    { id: "dr", label: t("tabs.dr"), icon: Sliders },
    { id: "sizing", label: t("tabs.sizing"), icon: Compass },
    { id: "research", label: t("tabs.research"), icon: BookOpen },
  ];
  const tabs = allTabs.filter((tab) => workspace.enabledTabs.includes(tab.id));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        workspace={workspace}
        presets={presets}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        config={config}
        loading={loading}
        latencyMs={latencyMs}
        onExport={handleExport}
        onToggleSidebar={() => setMobileSidebarOpen((v) => !v)}
        user={user}
        onLogout={() => void handleLogout()}
      />

      <div className="flex min-h-[calc(100vh-92px)]">
        <SidebarControls
          config={config}
          hardwareProfiles={hardwareProfiles}
          clusterSummary={simResult?.cluster_summary}
          onChange={handlePatchConfig}
          onRunNow={() => void executeSimulation(config)}
          loading={loading}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="min-w-0 flex-1 space-y-4 p-4 lg:p-5">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
              {t(errorMsg)}
            </div>
          )}

          {simResult && <KpiStrip kpis={simResult.kpis} />}

          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 pb-2">
            {tabs.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {simResult && activeTab === "twin" && (
            <Suspense
              fallback={
                <div className="flex h-[540px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-950 text-sm text-slate-300">
                  {t("twin.loading3d")}
                </div>
              }
            >
              <DigitalTwin3DView
                sim={simResult}
                selectedDay={config.typical_day}
                onSelectDay={(d) => handlePatchConfig({ typical_day: d })}
              />
            </Suspense>
          )}

          {simResult && activeTab === "typical" && (
            <TypicalDayView
              data={simResult.typical_day}
              selectedDay={config.typical_day}
              onSelectDay={(d) => handlePatchConfig({ typical_day: d })}
            />
          )}

          {simResult && activeTab === "annual" && <AnnualComplianceView sim={simResult} />}

          {simResult && activeTab === "dr" && <DemandResponseView sim={simResult} />}

          {activeTab === "sizing" && (
            <SizingOptimizerView
              config={config}
              result={sizingResult}
              loading={sizingLoading}
              onRunSweep={() => void handleRunSizing()}
              onApplyPoint={handleApplySizingPoint}
            />
          )}

          {activeTab === "research" && <ResearchMethodologyView catalog={researchCatalog} />}
        </main>
      </div>
    </div>
  );
}
