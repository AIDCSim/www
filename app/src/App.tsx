import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Sliders,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { useI18n } from "./i18n";
import type {
  HardwareProfile,
  ResearchCatalog,
  ScenarioPreset,
  SimulationConfig,
  SimulationResult,
  SizingOptimizationResult,
  SizingPoint,
} from "./types/simulation";

type ActiveTab = "typical" | "annual" | "dr" | "sizing" | "research";

const DEFAULT_CONFIG: SimulationConfig = {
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

export function App() {
  const { t } = useI18n();
  const [presets, setPresets] = useState<ScenarioPreset[]>([]);
  const [hardwareProfiles, setHardwareProfiles] = useState<HardwareProfile[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    "changzhou_7_5mw_green",
  );
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [sizingResult, setSizingResult] =
    useState<SizingOptimizationResult | null>(null);
  const [researchCatalog, setResearchCatalog] =
    useState<ResearchCatalog | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("typical");
  const [loading, setLoading] = useState(false);
  const [sizingLoading, setSizingLoading] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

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

  // Load auth session, presets & research catalog once on boot
  useEffect(() => {
    void fetchCurrentUser().then((u) => {
      if (u) {
        setUser(u);
      } else if (typeof window !== "undefined" && window.location.pathname.startsWith("/app")) {
        // Redirect if session cookie expired while browsing
        window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      }
    });
    fetchPresets()
      .then((data) => {
        setPresets(data.presets);
        setHardwareProfiles(data.hardware_profiles);
        if (data.presets.length > 0) {
          setActivePresetId(data.presets[0].id);
          setConfig(data.presets[0].config);
        }
      })
      .catch(() => {
        // Fallback to default config
      });
    fetchResearch()
      .then(setResearchCatalog)
      .catch(() => {});
  }, []);

  // Debounced auto-simulation on config updates
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void executeSimulation(config);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [config, executeSimulation]);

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

  const tabs: Array<{ id: ActiveTab; label: string; icon: typeof Activity }> = [
    { id: "typical", label: t("tabs.typical"), icon: Activity },
    { id: "annual", label: t("tabs.annual"), icon: BarChart3 },
    { id: "dr", label: t("tabs.dr"), icon: Sliders },
    { id: "sizing", label: t("tabs.sizing"), icon: Compass },
    { id: "research", label: t("tabs.research"), icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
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

          {/* Tabs */}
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

          {simResult && activeTab === "typical" && (
            <TypicalDayView
              data={simResult.typical_day}
              selectedDay={config.typical_day}
              onSelectDay={(d) => handlePatchConfig({ typical_day: d })}
            />
          )}

          {simResult && activeTab === "annual" && (
            <AnnualComplianceView sim={simResult} />
          )}

          {simResult && activeTab === "dr" && (
            <DemandResponseView sim={simResult} />
          )}

          {activeTab === "sizing" && (
            <SizingOptimizerView
              config={config}
              result={sizingResult}
              loading={sizingLoading}
              onRunSweep={() => void handleRunSizing()}
              onApplyPoint={handleApplySizingPoint}
            />
          )}

          {activeTab === "research" && (
            <ResearchMethodologyView catalog={researchCatalog} />
          )}
        </main>
      </div>
    </div>
  );
}
