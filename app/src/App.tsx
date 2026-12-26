import {
  type DockConnectConfig,
  RungentDock,
  RungentProvider,
  SearchPalette,
} from "@rungent/react";
import { createClient } from "@rungent/react/client";
import "@rungent/react/styles.css";
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  Compass,
  Sliders,
} from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type AuthUser,
  type SavedScenarioSummary,
  createSavedScenario,
  deleteSavedScenario,
  downloadExport,
  fetchCurrentUser,
  fetchPresets,
  fetchResearch,
  fetchSavedScenario,
  fetchSavedScenarios,
  logoutUser,
  runSimulation,
  runSizingOptimization,
} from "./api/client";
import { AgentConnect } from "./components/AgentConnect";
import { AnnualComplianceView } from "./components/AnnualComplianceView";
import { DemandResponseView } from "./components/DemandResponseView";
import { Header } from "./components/Header";
import { KpiStrip } from "./components/KpiStrip";
import { ResearchMethodologyView } from "./components/ResearchMethodologyView";
import { SidebarControls } from "./components/SidebarControls";
import { SizingOptimizerView } from "./components/SizingOptimizerView";
import { TypicalDayView } from "./components/TypicalDayView";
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

const DigitalTwin3DView = lazy(() => import("./components/twin/DigitalTwin3DView"));

const rungentClient = createClient();

export function App() {
  const { locale, t } = useI18n();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [workspace, setWorkspace] = useState<TenantWorkspace>(() =>
    resolveTenantWorkspace("saidc"),
  );
  const [presets, setPresets] = useState<ScenarioPreset[]>([]);
  const [hardwareProfiles, setHardwareProfiles] = useState<HardwareProfile[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenarioSummary[]>([]);
  const [activeScenario, setActiveScenario] = useState<{ id: string; name: string } | null>(null);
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

  const refreshSavedScenarios = useCallback(async () => {
    const list = await fetchSavedScenarios();
    setSavedScenarios(list);
    return list;
  }, []);

  const loadSavedScenarioById = useCallback(
    async (id: string) => {
      const detail = await fetchSavedScenario(id);
      if (!detail) return false;
      setActiveScenario({ id: detail.id, name: detail.name });
      setActivePresetId(null);
      setConfig(detail.config);
      setSizingResult(null);
      void refreshSavedScenarios();
      return true;
    },
    [refreshSavedScenarios],
  );

  const applyAppRouteParams = useCallback(
    async (search: string, availablePresets: ScenarioPreset[], ws: TenantWorkspace) => {
      const params = new URLSearchParams(search);
      const tabParam = params.get("tab") as WorkspaceTab | null;
      if (tabParam && ws.enabledTabs.includes(tabParam)) {
        setActiveTab(tabParam);
      }
      const scnParam = params.get("scenario");
      if (scnParam) {
        const loaded = await loadSavedScenarioById(scnParam);
        if (loaded) return true;
      }
      const presetParam = params.get("preset");
      if (presetParam) {
        const matched = availablePresets.find((p) => p.id === presetParam);
        if (matched) {
          setActiveScenario(null);
          setActivePresetId(matched.id);
          setConfig(matched.config);
          setSizingResult(null);
          return true;
        }
      }
      return false;
    },
    [loadSavedScenarioById],
  );

  // Resolve authenticated tenant workspace, presets, saved scenarios & research catalog on boot
  useEffect(() => {
    let active = true;
    void fetchCurrentUser().then(async (u) => {
      if (!active) return;
      if (!u) {
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/app")) {
          window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
      }
      const ws = resolveTenantWorkspace(u?.tenantId);
      setUser(u);
      setWorkspace(ws);
      setActiveTab(ws.defaultTab);
      const [data] = await Promise.all([fetchPresets(ws.id), refreshSavedScenarios()]);
      if (!active) return;
      setPresets(data.presets);
      setHardwareProfiles(data.hardware_profiles);

      const appliedFromUrl =
        typeof window !== "undefined" && window.location.search
          ? await applyAppRouteParams(window.location.search, data.presets, ws)
          : false;

      if (!appliedFromUrl && data.presets.length > 0) {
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
  }, [applyAppRouteParams, refreshSavedScenarios]);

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
    setActiveScenario(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (preset: ScenarioPreset) => {
    setActiveScenario(null);
    setActivePresetId(preset.id);
    setConfig(preset.config);
    setSizingResult(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/app?preset=${encodeURIComponent(preset.id)}`);
    }
  };

  const handleSelectSavedScenario = (id: string) => {
    void loadSavedScenarioById(id).then((ok) => {
      if (ok && typeof window !== "undefined") {
        window.history.replaceState(null, "", `/app?scenario=${encodeURIComponent(id)}`);
      }
    });
  };

  const handleSaveScenario = async (name: string, notes: string) => {
    const created = await createSavedScenario({ name, notes, config });
    setActiveScenario({ id: created.id, name: created.name });
    setActivePresetId(null);
    await refreshSavedScenarios();
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/app?scenario=${encodeURIComponent(created.id)}`);
    }
  };

  const handleDeleteSavedScenario = async (id: string) => {
    await deleteSavedScenario(id);
    if (activeScenario?.id === id) {
      setActiveScenario(null);
    }
    await refreshSavedScenarios();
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

  // Live Rungent screen context (read via ref when a run starts)
  const latestStateRef = useRef({
    activeTab,
    activePresetId,
    activeScenario,
    config,
    simResult,
    workspace,
  });
  latestStateRef.current = {
    activeTab,
    activePresetId,
    activeScenario,
    config,
    simResult,
    workspace,
  };

  const getPageContext = useCallback(() => {
    const s = latestStateRef.current;
    const items = [
      {
        description: "The studio page and tab currently open on screen",
        value: `${window.location.pathname}${window.location.search} (tab: ${s.activeTab})`,
      },
    ];
    if (s.activeScenario) {
      items.push({
        description: "Saved scenario currently open on screen",
        value: JSON.stringify({ scenario_id: s.activeScenario.id, name: s.activeScenario.name }),
      });
    } else if (s.activePresetId) {
      items.push({
        description: "Engineering preset currently open on screen",
        value: s.activePresetId,
      });
    }
    items.push({
      description: "Active simulation parameters on screen",
      value: JSON.stringify({
        site_topology: s.config.site_topology,
        building_count: s.config.building_count,
        building_transformer_mw: s.config.building_transformer_mw,
        building_base_load_mw: s.config.building_base_load_mw,
        heat_recovery_enabled: s.config.heat_recovery_enabled,
        it_power_mw: s.config.it_power_mw,
        gpu_arch: s.config.gpu_arch,
        cooling_type: s.config.cooling_type,
        pv_capacity_mw: s.config.pv_capacity_mw,
        wind_capacity_mw: s.config.wind_capacity_mw,
        bess_power_mw: s.config.bess_power_mw,
        bess_energy_mwh: s.config.bess_energy_mwh,
        tes_capacity_mwh_th: s.config.tes_capacity_mwh_th,
        dispatch_strategy: s.config.dispatch_strategy,
        market_mode: s.config.market_mode,
        dr_enabled: s.config.dr_enabled,
        dr_target_reduction_mw: s.config.dr_target_reduction_mw,
        typical_day: s.config.typical_day,
      }),
    });
    if (s.simResult) {
      const k = s.simResult.kpis;
      items.push({
        description: "Latest simulated KPI summary on screen",
        value: JSON.stringify({
          annual_pue: k.efficiency.annual_pue,
          pass_pue: k.efficiency.pass_pue,
          self_use_of_gen_pct: k.green_direct_650.self_use_of_gen_pct,
          green_share_of_load_pct: k.green_direct_650.green_share_of_load_pct,
          export_of_gen_pct: k.green_direct_650.export_of_gen_pct,
          pass_650_2025: k.green_direct_650.pass_overall,
          pass_650_2030:
            k.green_direct_650.pass_overall && k.green_direct_650.pass_green_35_2030,
          energy_equivalent_tce: k.dual_high_review.energy_equivalent_tce,
          lcoe_cny_kwh: k.economics.lcoe_cny_kwh,
          annual_savings_wan_cny: k.economics.annual_savings_wan_cny,
          annual_ere: k.building_distributed.annual_ere,
          avoided_expansion_kva: k.building_distributed.avoided_expansion_kva,
        }),
      });
    }
    return items;
  }, []);

  const handleRungentOpen = useCallback(
    (path: string) => {
      try {
        const url = new URL(path, window.location.origin);
        if (url.pathname === "/app" || url.pathname === "/app/") {
          window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
          void applyAppRouteParams(url.search, presets, workspace);
          return;
        }
        window.open(url.toString(), "_blank", "noopener,noreferrer");
      } catch {
        window.location.href = path;
      }
    },
    [applyAppRouteParams, presets, workspace],
  );

  const suggestions = useCallback(
    () => [
      t("assistant.sug1"),
      t("assistant.sug2"),
      t("assistant.sug3"),
      t("assistant.sug4"),
    ],
    [t],
  );

  const connectConfig = useMemo<DockConnectConfig>(
    () => ({
      cliCommand: "rungent-cli",
      renderTokenSection: (props) => <AgentConnect {...props} />,
    }),
    [],
  );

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
    <RungentProvider
      client={rungentClient}
      locale={locale === "zh" ? "zh-CN" : "en"}
      strings={{ assistant: t("assistant.name") }}
      theme="light"
      context={getPageContext}
      onOpen={handleRungentOpen}
      suggestions={suggestions}
      storageScope={user ? `${user.tenantId}:${user.username}` : undefined}
    >
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <SearchPalette />
        <Header
          workspace={workspace}
          presets={presets}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          savedScenarios={savedScenarios}
          activeScenarioId={activeScenario?.id ?? null}
          onSelectSavedScenario={handleSelectSavedScenario}
          onSaveScenario={handleSaveScenario}
          onDeleteSavedScenario={handleDeleteSavedScenario}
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
                config={config}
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
        <RungentDock connect={connectConfig} />
      </div>
    </RungentProvider>
  );
}
