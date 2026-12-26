import type * as echarts from "echarts";
import { CheckCircle2, XCircle } from "lucide-react";
import { useMemo } from "react";
import { useI18n } from "../i18n";
import type { SimulationResult } from "../types/simulation";
import { EChartBox } from "./EChartBox";

interface AnnualComplianceViewProps {
  sim: SimulationResult;
}

function Pill({ ok }: { ok: boolean }) {
  const { t } = useI18n();
  return ok ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <CheckCircle2 className="h-3 w-3" />
      {t("kpi.pass")}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
      <XCircle className="h-3 w-3" />
      {t("kpi.fail")}
    </span>
  );
}

export function AnnualComplianceView({ sim }: AnnualComplianceViewProps) {
  const { locale, t } = useI18n();
  const { kpis, monthly, ldc } = sim;
    const en = kpis.energy;
  const g = kpis.green_direct_650;
  const ef = kpis.efficiency;
  const dh = kpis.dual_high_review;
  const ec = kpis.economics;
  const bd = kpis.building_distributed;

  const annualSankeyOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pv = Math.max(en.total_pv_mwh, 0);
    const wind = Math.max(en.total_wind_mwh, 0);
    const gridIn = Math.max(en.total_grid_import_mwh, 0);
    const it = Math.max(en.total_it_mwh, 1);
    const cool = Math.max(en.total_cooling_mwh, 1);
    const elecLoss = Math.max(en.total_facility_mwh - en.total_it_mwh - en.total_cooling_mwh, 1);
    const gridOut = Math.max(en.total_grid_export_mwh, 0);
    const curt = Math.max(en.total_curtail_mwh, 0);

    const nPv = t("twin.sankeyPv");
    const nWind = t("twin.sankeyWind");
    const nGridIn = t("twin.sankeyGridIn");
    const nBus = t("twin.sankeyBus");
    const nIt = t("twin.sankeyIt");
    const nCool = t("twin.sankeyCool");
    const nLoss = t("twin.sankeyLoss");
    const nGridOut = t("twin.sankeyGridOut");
    const nCurt = t("twin.sankeyCurtail");

    const links: Array<{ source: string; target: string; value: number }> = [];
    if (pv > 1) links.push({ source: nPv, target: nBus, value: Math.round(pv) });
    if (wind > 1) links.push({ source: nWind, target: nBus, value: Math.round(wind) });
    if (gridIn > 1) links.push({ source: nGridIn, target: nBus, value: Math.round(gridIn) });
    links.push({ source: nBus, target: nIt, value: Math.round(it) });
    links.push({ source: nBus, target: nCool, value: Math.round(cool) });
    links.push({ source: nBus, target: nLoss, value: Math.round(elecLoss) });
    if (gridOut > 1) links.push({ source: nBus, target: nGridOut, value: Math.round(gridOut) });
    if (curt > 1) links.push({ source: nBus, target: nCurt, value: Math.round(curt) });

    const used = new Set<string>();
    for (const l of links) {
      used.add(l.source);
      used.add(l.target);
    }
    const colors: Record<string, string> = {
      [nPv]: "#F59E0B",
      [nWind]: "#14B8A6",
      [nGridIn]: "#64748B",
      [nBus]: "#0F172A",
      [nIt]: "#4F46E5",
      [nCool]: "#06B6D4",
      [nLoss]: "#94A3B8",
      [nGridOut]: "#10B981",
      [nCurt]: "#E11D48",
    };

    return {
      tooltip: {
        trigger: "item",
        formatter: (p: { name?: string; value?: number }) =>
          `${p.name ?? ""}: <b>${typeof p.value === "number" ? p.value.toLocaleString() : ""} MWh</b>`,
      },
      series: [
        {
          type: "sankey",
          left: 16,
          right: 118,
          top: 12,
          bottom: 12,
          nodeWidth: 16,
          nodeGap: 14,
          emphasis: { focus: "adjacency" },
          lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.45 },
          label: { fontSize: 11.5, color: "#1e293b" },
          data: Array.from(used).map((name) => ({
            name,
            itemStyle: { color: colors[name] ?? "#475569" },
          })),
          links,
        },
      ],
    };
  }, [en, t]);

  const monthlyOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 58, right: 64, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: monthly.map((m) => `${m.month}${t("annual.monthSuffix")}`),
      },
      yAxis: [
        { type: "value", name: "MWh", axisLabel: { fontSize: 11 } },
        {
          type: "value",
          name: "PUE / %",
          min: 1.0,
          max: 1.4,
          axisLabel: { fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: t("annual.renSelfUse"),
          type: "bar",
          stack: "m",
          color: "#10B981",
          data: monthly.map((m) => m.ren_self_use_mwh),
        },
        {
          name: t("annual.gridImportMwh"),
          type: "bar",
          stack: "m",
          color: "#64748B",
          data: monthly.map((m) => m.grid_import_mwh),
        },
        {
          name: t("annual.gridExportMwh"),
          type: "bar",
          stack: "m",
          color: "#F59E0B",
          data: monthly.map((m) => m.grid_export_mwh),
        },
        {
          name: t("annual.monthlyPue"),
          type: "line",
          yAxisIndex: 1,
          color: "#E11D48",
          lineStyle: { width: 2.5 },
          data: monthly.map((m) => m.pue),
        },
      ],
    }),
    [monthly, t],
  );

  const ldcOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: { trigger: "axis" },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 52, right: 24, top: 44, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Hours (0–8760)",
        nameLocation: "middle",
        nameGap: 24,
        data: ldc.hours,
        axisLabel: { fontSize: 11 },
      },
      yAxis: { type: "value", name: "MW", axisLabel: { fontSize: 11 } },
      series: [
        {
          name: t("annual.ldcRigid"),
          type: "line",
          symbol: "none",
          lineStyle: { type: "dashed", width: 2, color: "#E11D48" },
          data: ldc.facility_rigid_mw,
        },
        {
          name: t("annual.ldcOpt"),
          type: "line",
          symbol: "none",
          lineStyle: { width: 2.5, color: "#4F46E5" },
          data: ldc.facility_opt_mw,
        },
        {
          name: t("annual.ldcGrid"),
          type: "line",
          symbol: "none",
          areaStyle: { opacity: 0.25 },
          color: "#059669",
          lineStyle: { width: 2.5 },
          data: ldc.grid_import_mw,
        },
      ],
    }),
    [ldc, t],
  );

  return (
    <div className="space-y-4">
      {bd.enabled && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/35 p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {t("annual.buildingCardTitle")}
            </h3>
            <Pill ok={bd.pass_transformer_cap} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 tabular-nums">
            <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
              <div className="text-[11px] text-slate-500">{t("annual.txOverloadRow")}</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {bd.transformer_overload_hours_rigid}h → {bd.transformer_overload_hours_opt}h
              </div>
              <div className="text-[11px] text-slate-500">
                {bd.peak_combined_rigid_mw.toFixed(2)} → {bd.peak_combined_opt_mw.toFixed(2)} MW
              </div>
            </div>
            <div className="rounded-lg bg-white p-3 ring-1 ring-emerald-200/80">
              <div className="text-[11px] text-emerald-700">{t("annual.avoidedKvaRow")}</div>
              <div className="mt-1 text-base font-bold text-emerald-800">
                {bd.avoided_expansion_kva.toLocaleString()} kVA
              </div>
              <div className="text-[11px] text-emerald-700">
                {bd.avoided_expansion_capex_wan_cny.toLocaleString()} {t("annual.wanCny")}
              </div>
            </div>
            <div className="rounded-lg bg-white p-3 ring-1 ring-orange-200/80">
              <div className="text-[11px] text-orange-700">{t("annual.ereVsPueRow")}</div>
              <div className="mt-1 text-base font-bold text-orange-700">
                {bd.annual_ere.toFixed(3)} / {ef.annual_pue.toFixed(3)}
              </div>
              <div className="text-[11px] text-slate-500">ISO/IEC 30134-6</div>
            </div>
            <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
              <div className="text-[11px] text-slate-500">{t("annual.heatReuseRevRow")}</div>
              <div className="mt-1 text-base font-bold text-slate-900">
                +{bd.heat_recovery_rev_wan_cny.toLocaleString()} {t("annual.wanCny")}
              </div>
              <div className="text-[11px] text-slate-500">
                {bd.total_heat_reused_mwh_th.toLocaleString()} MWh_th
              </div>
            </div>
            <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
              <div className="text-[11px] text-slate-500">{t("annual.spaceLatencyRow")}</div>
              <div className="mt-1 text-base font-bold text-indigo-700">
                {bd.est_machine_room_area_m2} ㎡
              </div>
              <div className="text-[11px] text-slate-500">
                RTT ≤ {bd.in_building_latency_ms} ms · {bd.building_count} {t("controls.buildingUnit")}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Card 1: NDRC No. 650 Compliance */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {t("annual.compliance650Title")}
            </h3>
            <Pill ok={g.pass_overall} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">{t("annual.metric")}</th>
                  <th className="py-2 text-right font-medium">{t("annual.value")}</th>
                  <th className="py-2 text-right font-medium">{t("annual.threshold")}</th>
                  <th className="py-2 text-right font-medium">{t("annual.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                <tr>
                  <td className="py-2.5 text-slate-700">{t("annual.selfUseRow")}</td>
                  <td className="py-2.5 text-right font-semibold text-slate-900">
                    {g.self_use_of_gen_pct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right text-slate-500">&ge; 60.0%</td>
                  <td className="py-2.5 text-right">
                    <Pill ok={g.pass_self_use_60} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-slate-700">{t("annual.green2025Row")}</td>
                  <td className="py-2.5 text-right font-semibold text-emerald-700">
                    {g.green_share_of_load_pct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right text-slate-500">&ge; 30.0%</td>
                  <td className="py-2.5 text-right">
                    <Pill ok={g.pass_green_30_2025} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-slate-700">{t("annual.green2030Row")}</td>
                  <td className="py-2.5 text-right font-semibold text-emerald-700">
                    {g.green_share_of_load_pct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right text-slate-500">&ge; 35.0%</td>
                  <td className="py-2.5 text-right">
                    <Pill ok={g.pass_green_35_2030} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-slate-700">{t("annual.exportRow")}</td>
                  <td className="py-2.5 text-right font-semibold text-slate-900">
                    {g.export_of_gen_pct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right text-slate-500">&le; 20.0%</td>
                  <td className="py-2.5 text-right">
                    <Pill ok={g.pass_export_20} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Card 2: Dual-High Energy Review */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {t("annual.dualHighTitle")}
            </h3>
            <Pill ok={ef.pass_pue} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-slate-100 tabular-nums">
                <tr>
                  <td className="py-2 text-slate-700">{t("annual.pueRow")}</td>
                  <td className="py-2 text-right font-semibold text-slate-900">
                    {ef.annual_pue.toFixed(4)} ({ef.peak_pue.toFixed(3)} / {ef.min_pue.toFixed(3)})
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">{t("annual.eqCoalRow")}</td>
                  <td className="py-2 text-right font-semibold text-slate-900">
                    {dh.energy_equivalent_tce.toLocaleString()} tce
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">{t("annual.valCoalRow")}</td>
                  <td className="py-2 text-right font-semibold text-slate-900">
                    {dh.energy_primary_value_tce.toLocaleString()} tce
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">{t("annual.reviewTier")}</td>
                  <td className="py-2 text-right font-semibold text-indigo-700">
                    {locale === "zh" ? dh.review_level_zh : dh.review_level_en}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">{t("annual.carbonRow")}</td>
                  <td className="py-2 text-right font-semibold text-emerald-700">
                    {dh.net_carbon_t.toLocaleString()} tCO2 (-{dh.carbon_avoided_t.toLocaleString()} t / -{dh.carbon_reduction_pct}%)
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">{t("annual.wueRow")}</td>
                  <td className="py-2 text-right font-semibold text-slate-900">
                    {ef.wue_l_per_kwh.toFixed(2)} L/kWh · COP {ef.avg_cop.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Economics Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          {t("annual.economicsTitle")}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 tabular-nums">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{t("annual.energyBill")}</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {ec.energy_bill_wan_cny.toLocaleString()} {t("annual.wanCny")}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{t("annual.demandBill")}</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {ec.demand_bill_wan_cny.toLocaleString()} {t("annual.wanCny")}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">{t("annual.drRev")}</div>
            <div className="mt-1 text-base font-bold text-violet-700">
              +{ec.dr_rev_wan_cny.toLocaleString()} {t("annual.wanCny")}
            </div>
          </div>
          <div className="rounded-lg bg-emerald-50 p-3 ring-1 ring-emerald-200/70">
            <div className="text-[11px] text-emerald-700">{t("annual.annualSavings")}</div>
            <div className="mt-1 text-base font-bold text-emerald-800">
              {ec.annual_savings_wan_cny.toLocaleString()} {t("annual.wanCny")}
            </div>
          </div>
          <div className="rounded-lg bg-indigo-50 p-3 ring-1 ring-indigo-200/70">
            <div className="text-[11px] text-indigo-700">{t("annual.capexPayback")}</div>
            <div className="mt-1 text-sm font-bold text-indigo-900">
              {ec.capex_wan_cny.toLocaleString()}{t("annual.wanCny")} /{" "}
              {ec.payback_years !== null ? `${ec.payback_years}${t("annual.years")}` : t("kpi.na")} /{" "}
              {ec.irr_pct !== null ? `${ec.irr_pct}%` : t("kpi.na")}
            </div>
          </div>
        </div>
      </div>

      {/* Annual Full-Chain Energy Sankey */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {t("annual.sankeyTitle")}
          </h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {en.total_facility_mwh.toLocaleString()} MWh/yr
          </span>
        </div>
        <EChartBox option={annualSankeyOption} height={260} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">
            {t("annual.monthlyChartTitle")}
          </h3>
          <EChartBox option={monthlyOption} height={320} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">
            {t("annual.ldcChartTitle")}
          </h3>
          <EChartBox option={ldcOption} height={320} />
        </div>
      </div>
    </div>
  );
}
