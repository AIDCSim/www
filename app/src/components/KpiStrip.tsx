import {
  CheckCircle2,
  Coins,
  Cpu,
  Gauge,
  Leaf,
  Sun,
  XCircle,
  Zap,
} from "lucide-react";
import { useI18n } from "../i18n";
import type { SimulationResult } from "../types/simulation";

interface KpiStripProps {
  kpis: SimulationResult["kpis"];
}

function StatusBadge({ ok }: { ok: boolean }) {
  const { t } = useI18n();
  return ok ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <CheckCircle2 className="h-3 w-3" />
      {t("kpi.pass")}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200">
      <XCircle className="h-3 w-3" />
      {t("kpi.fail")}
    </span>
  );
}

export function KpiStrip({ kpis }: KpiStripProps) {
  const { locale, t } = useI18n();
  const {
    energy,
    efficiency,
    green_direct_650: g,
    dual_high_review: dh,
    economics: ec,
    demand_response: dr,
    building_distributed: bd,
  } = kpis;

  if (bd.enabled) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t("kpi.buildingSpace")}</span>
            <Cpu className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-xl font-bold text-slate-900">
              {bd.est_machine_room_area_m2} ㎡
            </span>
            <span className="text-xs font-medium text-slate-500">
              / {bd.building_count} {t("controls.buildingUnit")}
            </span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-slate-500">
            {t("kpi.buildingSpaceDetail", {
              kw: Math.round(bd.per_building_it_kw),
              lat: bd.in_building_latency_ms.toFixed(2),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t("kpi.ere")}</span>
            <StatusBadge ok={efficiency.pass_pue} />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-bold text-orange-600">
              {bd.annual_ere.toFixed(3)}
            </span>
            <span className="text-xs font-medium text-slate-500">
              PUE {efficiency.annual_pue.toFixed(3)}
            </span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-slate-500">
            {t("kpi.ereDetail", {
              mwh: bd.total_heat_reused_mwh_th.toLocaleString(),
              rev:
                locale === "zh"
                  ? bd.heat_recovery_rev_wan_cny.toFixed(1)
                  : Math.round(bd.heat_recovery_rev_wan_cny * 10).toLocaleString(),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t("kpi.txHeadroom")}</span>
            <StatusBadge ok={bd.pass_transformer_cap} />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-xl font-bold text-slate-900">
              {bd.transformer_utilization_pct.toFixed(1)}%
            </span>
            <span className="text-xs font-medium text-slate-500">
              ({bd.peak_combined_opt_mw.toFixed(2)}/{bd.transformer_capacity_mw.toFixed(1)} MW)
            </span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-emerald-700">
            {t("kpi.txDetail", {
              kva: bd.avoided_expansion_kva.toLocaleString(),
              capex:
                locale === "zh"
                  ? bd.avoided_expansion_capex_wan_cny.toFixed(0)
                  : Math.round(bd.avoided_expansion_capex_wan_cny * 10).toLocaleString(),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t("kpi.bipvSelfUse")}</span>
            <Leaf className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <Sun className="h-4 w-4 text-amber-500" />
            <span className="text-xl font-bold text-emerald-700">
              {g.self_use_of_gen_pct.toFixed(1)}%
            </span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-slate-500">
            {t("kpi.bipvDetail", {
              green: g.green_share_of_load_pct.toFixed(1),
              exp: g.export_of_gen_pct.toFixed(1),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t("kpi.lcoe")}</span>
            <Coins className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-xl font-bold text-slate-900">
              ¥{ec.lcoe_cny_kwh.toFixed(3)}
            </span>
            <span className="text-xs text-slate-500">/kWh</span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums font-medium text-emerald-700">
            {t("kpi.lcoeDetail", {
              base: `¥${ec.rigid_lcoe_cny_kwh.toFixed(3)}`,
              save: ec.annual_savings_wan_cny.toFixed(0),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t("kpi.vppDr")}</span>
            <Gauge className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <Zap className="h-4 w-4 text-violet-600" />
            <span className="text-xl font-bold text-slate-900">
              {dr.max_verified_mw.toFixed(2)} MW
            </span>
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-slate-500">
            {t("kpi.drDetail", {
              carbon: Math.round(dh.carbon_avoided_t + bd.heat_carbon_avoided_t).toLocaleString(),
              payback:
                ec.payback_years !== null ? `${ec.payback_years.toFixed(1)}y` : t("kpi.na"),
            })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t("kpi.peakLoad")}</span>
          <Cpu className="h-4 w-4 text-indigo-500" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
          <span className="text-xl font-bold text-slate-900">
            {energy.peak_facility_mw.toFixed(2)}
          </span>
          <span className="text-xs font-medium text-slate-500">
            / {energy.avg_facility_mw.toFixed(2)} MW
          </span>
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-slate-500">
          {t("kpi.loadFactor", {
            lf: energy.load_factor_pct.toFixed(1),
            shave: energy.peak_shaving_mw.toFixed(2),
          })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t("kpi.annualPue")}</span>
          <StatusBadge ok={efficiency.pass_pue} />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
          <span className="text-xl font-bold text-slate-900">
            {efficiency.annual_pue.toFixed(3)}
          </span>
          <span className="text-xs text-cyan-700 font-medium">
            COP {efficiency.avg_cop.toFixed(1)}
          </span>
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-slate-500">
          {t("kpi.pueDetail", {
            limit: efficiency.pue_limit.toFixed(2),
            tce: Math.round(dh.energy_equivalent_tce).toLocaleString(),
          })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t("kpi.selfUse650")}</span>
          <StatusBadge ok={g.pass_self_use_60 && g.pass_export_20} />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
          <Sun className="h-4 w-4 text-amber-500" />
          <span className="text-xl font-bold text-slate-900">
            {g.self_use_of_gen_pct.toFixed(1)}%
          </span>
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-slate-500">
          {t("kpi.selfUseDetail", { exp: g.export_of_gen_pct.toFixed(1) })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t("kpi.greenShare650")}</span>
          <StatusBadge ok={g.pass_green_30_2025} />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
          <Leaf className="h-4 w-4 text-emerald-600" />
          <span className="text-xl font-bold text-emerald-700">
            {g.green_share_of_load_pct.toFixed(1)}%
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {t("kpi.greenShareDetail")}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t("kpi.lcoe")}</span>
          <Coins className="h-4 w-4 text-amber-600" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
          <span className="text-xl font-bold text-slate-900">
            ¥{ec.lcoe_cny_kwh.toFixed(3)}
          </span>
          <span className="text-xs text-slate-500">/kWh</span>
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-emerald-700 font-medium">
          {t("kpi.lcoeDetail", {
            base: `¥${ec.rigid_lcoe_cny_kwh.toFixed(3)}`,
            save: ec.annual_savings_wan_cny.toFixed(0),
          })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t("kpi.drCapability")}</span>
          <Gauge className="h-4 w-4 text-violet-600" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
          <Zap className="h-4 w-4 text-violet-600" />
          <span className="text-xl font-bold text-slate-900">
            {dr.max_verified_mw.toFixed(2)} MW
          </span>
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-slate-500">
          {t("kpi.drDetail", {
            carbon: Math.round(dh.carbon_avoided_t).toLocaleString(),
            payback:
              ec.payback_years !== null
                ? `${ec.payback_years.toFixed(1)}y`
                : t("kpi.na"),
          })}
        </p>
      </div>
    </div>
  );
}
