import { ChevronDown, ChevronRight, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import { DEFAULT_CONFIG } from "../engine/presets";
import { useI18n } from "../i18n";
import type {
  CoolingType,
  DispatchStrategy,
  GpuArch,
  HardwareProfile,
  MarketMode,
  SimulationConfig,
  SimulationResult,
  SiteTopology,
} from "../types/simulation";

interface SidebarControlsProps {
  config: SimulationConfig;
  hardwareProfiles: HardwareProfile[];
  clusterSummary?: SimulationResult["cluster_summary"];
  onChange: (patch: Partial<SimulationConfig>) => void;
  onRunNow: () => void;
  loading: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  displayValue?: string;
  onChange: (v: number) => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  unit = "",
  displayValue,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold tabular-nums text-slate-900">
          {displayValue ?? `${value}${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer rounded-lg bg-slate-200"
      />
    </div>
  );
}

const QUICK_SCALES_CAMPUS = [7.5, 15, 30, 60, 100];
const QUICK_SCALES_BUILDING = [0.2, 0.5, 1.0, 2.0, 5.0];

export function SidebarControls({
  config,
  hardwareProfiles,
  clusterSummary,
  onChange,
  onRunNow,
  loading,
  mobileOpen,
  onCloseMobile,
}: SidebarControlsProps) {
  const { locale, t } = useI18n();
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({
    it: true,
    wl: true,
    src: true,
    mkt: true,
  });

  const toggle = (k: string) => setOpenSec((s) => ({ ...s, [k]: !s[k] }));

  // Normalize workload display shares
  const wlSum =
    config.pretrain_share +
    config.posttrain_share +
    config.inference_share +
    config.batch_hpc_share;
  const pct = (v: number) => Math.round((v / Math.max(wlSum, 1e-6)) * 100);

  const handleScaleChange = (newMw: number) => {
    const ratio = newMw / Math.max(config.it_power_mw, 0.1);
    const isB = config.site_topology === "building_distributed";
    const d = isB ? 2 : 1;
    onChange({
      it_power_mw: newMw,
      pv_capacity_mw: Number((config.pv_capacity_mw * ratio).toFixed(d)),
      wind_capacity_mw: Number((config.wind_capacity_mw * ratio).toFixed(d)),
      bess_power_mw: Number((config.bess_power_mw * ratio).toFixed(d)),
      bess_energy_mwh: Number((config.bess_energy_mwh * ratio).toFixed(d)),
      tes_capacity_mwh_th: Number((config.tes_capacity_mwh_th * ratio).toFixed(d)),
      dr_target_reduction_mw: Number((config.dr_target_reduction_mw * ratio).toFixed(d)),
      ...(isB
        ? {
            building_transformer_mw: Number((config.building_transformer_mw * ratio).toFixed(2)),
            building_base_load_mw: Number((config.building_base_load_mw * ratio).toFixed(2)),
          }
        : {}),
    });
  };

  const handleTopologyChange = (nextTopo: SiteTopology) => {
    if (nextTopo === config.site_topology) return;
    if (nextTopo === "building_distributed") {
      onChange(
        config.it_power_mw >= 5
          ? {
              site_topology: "building_distributed",
              it_power_mw: 0.5,
              gpu_arch: "rtx_pro_6000d",
              building_count: 1,
              building_transformer_mw: 2.0,
              building_base_load_mw: 1.25,
              heat_recovery_enabled: true,
              heat_recovery_efficiency: 0.68,
              pv_capacity_mw: 0.25,
              wind_capacity_mw: 0,
              bess_power_mw: 0.4,
              bess_energy_mwh: 1.2,
              tes_capacity_mwh_th: 0.8,
              market_mode: "urban_commercial_tou",
              base_flat_price_cny: 0.78,
              allow_grid_export: false,
              dr_target_reduction_mw: 0.25,
              pretrain_share: 0.05,
              posttrain_share: 0.25,
              inference_share: 0.55,
              batch_hpc_share: 0.15,
            }
          : { site_topology: "building_distributed" },
      );
    } else {
      onChange(config.it_power_mw < 1 ? { ...DEFAULT_CONFIG } : { site_topology: "centralized_campus" });
    }
  };

  const isBuilding = config.site_topology === "building_distributed";
  const quickScales = isBuilding ? QUICK_SCALES_BUILDING : QUICK_SCALES_CAMPUS;
  const formatPower = (mw: number) => (mw < 1 ? `${Math.round(mw * 1000)} kW` : `${mw.toFixed(1)} MW`);

  const panelContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 lg:hidden">
        <span className="text-sm font-semibold text-slate-900">
          {t("app.toggleSidebar")}
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
        {/* Section 1: IT & Thermal */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => toggle("it")}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800"
          >
            <span>{t("controls.sectionIt")}</span>
            {openSec.it ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
          {openSec.it && (
            <div className="space-y-3 border-t border-slate-200/80 bg-white px-3 py-3 rounded-b-xl">
              {/* Topology Switch */}
              <div className="space-y-1">
                <span className="block text-xs text-slate-600">{t("controls.topologyLabel")}</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  {(["centralized_campus", "building_distributed"] as SiteTopology[]).map((topo) => (
                    <button
                      key={topo}
                      type="button"
                      onClick={() => handleTopologyChange(topo)}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
                        config.site_topology === topo
                          ? "bg-slate-900 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {t(topo === "building_distributed" ? "controls.topoBuilding" : "controls.topoCampus")}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                label={t("controls.itPower")}
                value={config.it_power_mw}
                min={isBuilding ? 0.1 : 1}
                max={isBuilding ? 10 : 200}
                step={isBuilding ? 0.05 : 0.5}
                displayValue={formatPower(config.it_power_mw)}
                onChange={(v) => onChange({ it_power_mw: v })}
              />
              <div className="flex flex-wrap gap-1.5">
                {quickScales.map((mw) => (
                  <button
                    key={mw}
                    type="button"
                    onClick={() => handleScaleChange(mw)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums transition ${
                      Math.abs(config.it_power_mw - mw) < (isBuilding ? 0.02 : 0.05)
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {mw < 1 ? `${Math.round(mw * 1000)} kW` : `${mw} MW`}
                  </button>
                ))}
              </div>

              {isBuilding && (
                <div className="space-y-2.5 rounded-lg border border-amber-200/80 bg-amber-50/40 p-2.5">
                  <div className="text-[11px] font-semibold text-amber-900">
                    {t("controls.buildingSectionTitle")}
                  </div>
                  <SliderRow
                    label={t("controls.buildingCount")}
                    value={config.building_count}
                    min={1}
                    max={20}
                    step={1}
                    displayValue={`${config.building_count} ${t("controls.buildingUnit")}`}
                    onChange={(v) => onChange({ building_count: v })}
                  />
                  <SliderRow
                    label={t("controls.buildingTransformer")}
                    value={config.building_transformer_mw}
                    min={Math.max(0.4, Number((config.it_power_mw * 1.2).toFixed(2)))}
                    max={Math.max(6, Math.ceil(config.it_power_mw * 6))}
                    step={0.1}
                    displayValue={`${config.building_transformer_mw.toFixed(1)} MW`}
                    onChange={(v) => onChange({ building_transformer_mw: v })}
                  />
                  <SliderRow
                    label={t("controls.buildingBaseLoad")}
                    value={config.building_base_load_mw}
                    min={0}
                    max={Math.max(4, Math.ceil(config.building_transformer_mw * 0.95))}
                    step={0.05}
                    displayValue={`${config.building_base_load_mw.toFixed(2)} MW`}
                    onChange={(v) => onChange({ building_base_load_mw: v })}
                  />
                  <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={config.heat_recovery_enabled}
                      onChange={(e) => onChange({ heat_recovery_enabled: e.target.checked })}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-orange-600"
                    />
                    <span>{t("controls.heatRecoveryEnabled")}</span>
                  </label>
                  {config.heat_recovery_enabled && (
                    <SliderRow
                      label={t("controls.heatRecoveryEff")}
                      value={Math.round(config.heat_recovery_efficiency * 100)}
                      min={20}
                      max={85}
                      step={1}
                      unit="%"
                      onChange={(v) => onChange({ heat_recovery_efficiency: v / 100 })}
                    />
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs text-slate-600">
                  {t("controls.gpuArch")}
                </label>
                <select
                  value={config.gpu_arch}
                  onChange={(e) => onChange({ gpu_arch: e.target.value as GpuArch })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  {hardwareProfiles.map((hw) => (
                    <option key={hw.id} value={hw.id}>
                      {locale === "zh" ? hw.name_zh : hw.name_en}
                    </option>
                  ))}
                </select>
              </div>

              <SliderRow
                label={t("controls.onboardingRate")}
                value={Math.round(config.onboarding_rate * 100)}
                min={25}
                max={100}
                step={1}
                unit="%"
                onChange={(v) => onChange({ onboarding_rate: v / 100 })}
              />

              <div className="space-y-1">
                <label className="block text-xs text-slate-600">
                  {t("controls.coolingType")}
                </label>
                <select
                  value={config.cooling_type}
                  onChange={(e) =>
                    onChange({ cooling_type: e.target.value as CoolingType })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="hybrid_dlc">{t("controls.coolingHybrid")}</option>
                  <option value="chilled_water_air">{t("controls.coolingAir")}</option>
                  <option value="immersion">{t("controls.coolingImmersion")}</option>
                </select>
              </div>

              <SliderRow
                label={t("controls.tesCapacity")}
                value={config.tes_capacity_mwh_th}
                min={0}
                max={isBuilding ? Math.max(4, Math.ceil(config.it_power_mw * 4)) : Math.max(40, Math.round(config.it_power_mw * 3))}
                step={isBuilding ? 0.1 : 1}
                displayValue={`${config.tes_capacity_mwh_th.toFixed(isBuilding ? 1 : 0)} MWh_th`}
                onChange={(v) => onChange({ tes_capacity_mwh_th: v })}
              />

              {clusterSummary && (
                <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-600">
                  {t("controls.clusterSummary", {
                    racks: clusterSummary.est_racks,
                    servers: clusterSummary.est_servers,
                    density: clusterSummary.rack_density_kw,
                    idle: clusterSummary.idle_floor_mw,
                  })}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Section 2: Workload Mix & Flexibility */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => toggle("wl")}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800"
          >
            <span>{t("controls.sectionWorkload")}</span>
            {openSec.wl ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
          {openSec.wl && (
            <div className="space-y-2.5 border-t border-slate-200/80 bg-white px-3 py-3 rounded-b-xl">
              <SliderRow
                label={t("controls.pretrain")}
                value={Math.round(config.pretrain_share * 100)}
                min={0}
                max={100}
                step={5}
                displayValue={`${pct(config.pretrain_share)}%`}
                onChange={(v) => onChange({ pretrain_share: v / 100 })}
              />
              <SliderRow
                label={t("controls.posttrain")}
                value={Math.round(config.posttrain_share * 100)}
                min={0}
                max={100}
                step={5}
                displayValue={`${pct(config.posttrain_share)}%`}
                onChange={(v) => onChange({ posttrain_share: v / 100 })}
              />
              <SliderRow
                label={t("controls.inference")}
                value={Math.round(config.inference_share * 100)}
                min={0}
                max={100}
                step={5}
                displayValue={`${pct(config.inference_share)}%`}
                onChange={(v) => onChange({ inference_share: v / 100 })}
              />
              <SliderRow
                label={t("controls.batchHpc")}
                value={Math.round(config.batch_hpc_share * 100)}
                min={0}
                max={100}
                step={5}
                displayValue={`${pct(config.batch_hpc_share)}%`}
                onChange={(v) => onChange({ batch_hpc_share: v / 100 })}
              />
              <div className="h-px bg-slate-100" />
              <SliderRow
                label={t("controls.flexShift")}
                value={Math.round(config.flex_shift_ratio * 100)}
                min={0}
                max={75}
                step={5}
                unit="%"
                onChange={(v) => onChange({ flex_shift_ratio: v / 100 })}
              />
              <SliderRow
                label={t("controls.dvfsCap")}
                value={Math.round(config.dvfs_power_cap_ratio * 100)}
                min={0}
                max={30}
                step={1}
                unit="%"
                onChange={(v) => onChange({ dvfs_power_cap_ratio: v / 100 })}
              />
              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={config.enable_fault_events}
                  onChange={(e) =>
                    onChange({ enable_fault_events: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
                />
                <span>{t("controls.faultEvents")}</span>
              </label>
            </div>
          )}
        </section>

        {/* Section 3: Source & BESS */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => toggle("src")}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800"
          >
            <span>{t("controls.sectionSource")}</span>
            {openSec.src ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
          {openSec.src && (
            <div className="space-y-2.5 border-t border-slate-200/80 bg-white px-3 py-3 rounded-b-xl">
              <SliderRow
                label={t("controls.pvCapacity")}
                value={config.pv_capacity_mw}
                min={0}
                max={isBuilding ? Math.max(2, Math.ceil(config.it_power_mw * 3)) : Math.max(50, Math.round(config.it_power_mw * 5))}
                step={isBuilding ? 0.05 : 0.5}
                displayValue={`${config.pv_capacity_mw.toFixed(isBuilding ? 2 : 1)} MWp`}
                onChange={(v) => onChange({ pv_capacity_mw: v })}
              />
              <SliderRow
                label={t("controls.windCapacity")}
                value={config.wind_capacity_mw}
                min={0}
                max={isBuilding ? Math.max(2, Math.ceil(config.it_power_mw * 2)) : Math.max(30, Math.round(config.it_power_mw * 3))}
                step={isBuilding ? 0.05 : 0.5}
                displayValue={`${config.wind_capacity_mw.toFixed(isBuilding ? 2 : 1)} MW`}
                onChange={(v) => onChange({ wind_capacity_mw: v })}
              />
              <SliderRow
                label={t("controls.bessPower")}
                value={config.bess_power_mw}
                min={0}
                max={isBuilding ? Math.max(2, Math.ceil(config.it_power_mw * 2)) : Math.max(20, Math.round(config.it_power_mw * 2))}
                step={isBuilding ? 0.05 : 0.5}
                displayValue={`${config.bess_power_mw.toFixed(isBuilding ? 2 : 1)} MW`}
                onChange={(v) => onChange({ bess_power_mw: v })}
              />
              <SliderRow
                label={t("controls.bessEnergy")}
                value={config.bess_energy_mwh}
                min={0}
                max={isBuilding ? Math.max(6, Math.ceil(config.it_power_mw * 6)) : Math.max(60, Math.round(config.it_power_mw * 6))}
                step={isBuilding ? 0.1 : 1}
                displayValue={`${config.bess_energy_mwh.toFixed(isBuilding ? 1 : 0)} MWh`}
                onChange={(v) => onChange({ bess_energy_mwh: v })}
              />
              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={config.allow_grid_export}
                  onChange={(e) =>
                    onChange({ allow_grid_export: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
                />
                <span>{t("controls.allowExport")}</span>
              </label>
            </div>
          )}
        </section>

        {/* Section 4: Market & DR */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => toggle("mkt")}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800"
          >
            <span>{t("controls.sectionMarket")}</span>
            {openSec.mkt ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
          {openSec.mkt && (
            <div className="space-y-2.5 border-t border-slate-200/80 bg-white px-3 py-3 rounded-b-xl">
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">
                  {t("controls.marketMode")}
                </label>
                <select
                  value={config.market_mode}
                  onChange={(e) =>
                    onChange({ market_mode: e.target.value as MarketMode })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="jiangsu_tou">{t("controls.marketTou")}</option>
                  <option value="jiangsu_spot">{t("controls.marketSpot")}</option>
                  <option value="urban_commercial_tou">{t("controls.marketUrbanTou")}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-slate-600">
                  {t("controls.dispatchStrategy")}
                </label>
                <select
                  value={config.dispatch_strategy}
                  onChange={(e) =>
                    onChange({
                      dispatch_strategy: e.target.value as DispatchStrategy,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="joint_optimal_lp">{t("controls.stratLp")}</option>
                  <option value="green_tracking">{t("controls.stratGreen")}</option>
                  <option value="tou_arbitrage">{t("controls.stratTou")}</option>
                  <option value="baseline">{t("controls.stratBaseline")}</option>
                </select>
              </div>

              <SliderRow
                label={t("controls.flatPrice")}
                value={config.base_flat_price_cny}
                min={0.35}
                max={0.95}
                step={0.01}
                displayValue={`¥${config.base_flat_price_cny.toFixed(2)}`}
                onChange={(v) => onChange({ base_flat_price_cny: v })}
              />
              <SliderRow
                label={t("controls.demandCharge")}
                value={config.demand_charge_cny_kw_month}
                min={0}
                max={60}
                step={1}
                displayValue={`¥${config.demand_charge_cny_kw_month.toFixed(0)}`}
                onChange={(v) => onChange({ demand_charge_cny_kw_month: v })}
              />

              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={config.dr_enabled}
                  onChange={(e) => onChange({ dr_enabled: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
                />
                <span>{t("controls.drEnabled")}</span>
              </label>

              {config.dr_enabled && (
                <>
                  <SliderRow
                    label={t("controls.drTarget")}
                    value={config.dr_target_reduction_mw}
                    min={isBuilding ? 0.05 : 0.5}
                    max={isBuilding ? Math.max(1, Number((config.it_power_mw * 1.2).toFixed(1))) : Math.max(10, Math.round(config.it_power_mw * 0.6))}
                    step={isBuilding ? 0.05 : 0.5}
                    displayValue={`${config.dr_target_reduction_mw.toFixed(isBuilding ? 2 : 1)} MW`}
                    onChange={(v) => onChange({ dr_target_reduction_mw: v })}
                  />
                  <SliderRow
                    label={t("controls.drSubsidy")}
                    value={config.dr_energy_subsidy_cny_kwh}
                    min={0.5}
                    max={6.0}
                    step={0.1}
                    displayValue={`¥${config.dr_energy_subsidy_cny_kwh.toFixed(1)}`}
                    onChange={(v) => onChange({ dr_energy_subsidy_cny_kwh: v })}
                  />
                </>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="border-t border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <button
          type="button"
          onClick={onRunNow}
          disabled={loading}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? t("app.simulating") : t("controls.runNow")}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[332px] shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-[92px] h-[calc(100vh-92px)]">{panelContent}</div>
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-[320px] max-w-[88vw] shadow-2xl">{panelContent}</div>
          <div
            className="flex-1 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
        </div>
      )}
    </>
  );
}
