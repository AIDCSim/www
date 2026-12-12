import type * as echarts from "echarts";
import { useMemo } from "react";
import { useI18n } from "../i18n";
import type { SimulationResult } from "../types/simulation";
import { EChartBox } from "./EChartBox";

interface DemandResponseViewProps {
  sim: SimulationResult;
}

export function DemandResponseView({ sim }: DemandResponseViewProps) {
  const { t } = useI18n();
  const td = sim.typical_day;
  const dr = sim.kpis.demand_response;
  const tr = sim.transients;

  const drOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 52, right: 24, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: td.timestamps,
        axisLabel: { fontSize: 11, interval: 7 },
      },
      yAxis: { type: "value", name: "MW", axisLabel: { fontSize: 11 } },
      series: [
        {
          name: t("dr.itFlex"),
          type: "bar",
          stack: "dr",
          color: "#4F46E5",
          data: td.dr_it_reduction_mw,
        },
        {
          name: t("dr.coolingCo"),
          type: "bar",
          stack: "dr",
          color: "#06B6D4",
          data: td.dr_cooling_coreduction_mw,
        },
        {
          name: t("dr.tesRelease"),
          type: "bar",
          stack: "dr",
          color: "#0284C7",
          data: td.dr_tes_reduction_mw,
        },
        {
          name: t("dr.bessPeak"),
          type: "bar",
          stack: "dr",
          color: "#8B5CF6",
          data: td.dr_bess_reduction_mw,
        },
        {
          name: t("dr.drTargetLine"),
          type: "line",
          step: "end",
          symbol: "none",
          lineStyle: { width: 2.2, type: "dashed", color: "#E11D48" },
          data: td.dr_active.map((active) => (active ? dr.target_mw : 0)),
        },
      ],
    }),
    [td, dr.target_mw, t],
  );

  const transientOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 52, right: 56, top: 44, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Seconds (1Hz, 5-min window)",
        nameLocation: "middle",
        nameGap: 24,
        data: tr.time_sec.map((s) => `${s}s`),
        axisLabel: { fontSize: 11, interval: 29 },
      },
      yAxis: [
        { type: "value", name: "MW", axisLabel: { fontSize: 11 } },
        {
          type: "value",
          name: "BESS (MW)",
          axisLabel: { fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: t("dr.rawIt"),
          type: "line",
          symbol: "none",
          lineStyle: { width: 1.3, color: "#94A3B8" },
          data: tr.p_it_raw_mw,
        },
        {
          name: t("dr.rawFacility"),
          type: "line",
          symbol: "none",
          lineStyle: { width: 2, color: "#E11D48" },
          data: tr.p_facility_raw_mw,
        },
        {
          name: t("dr.smoothedGrid"),
          type: "line",
          symbol: "none",
          lineStyle: { width: 2.6, color: "#059669" },
          data: tr.p_grid_smoothed_mw,
        },
        {
          name: t("dr.bessAbsorb"),
          type: "bar",
          yAxisIndex: 1,
          itemStyle: { color: "rgba(139, 92, 246, 0.35)" },
          data: tr.p_bess_buffer_mw,
        },
      ],
    }),
    [tr, t],
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs text-slate-500">{t("dr.avgVerified")}</div>
          <div className="mt-1 text-xl font-bold text-indigo-700">
            {dr.avg_verified_mw.toFixed(2)} MW
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs text-slate-500">{t("dr.maxVerified")}</div>
          <div className="mt-1 text-xl font-bold text-violet-700">
            {dr.max_verified_mw.toFixed(2)} MW
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs text-slate-500">{t("dr.annualDrMwh")}</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {dr.annual_dr_mwh.toLocaleString()} MWh
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs text-slate-500">{t("dr.annualDrRev")}</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">
            {sim.kpis.economics.dr_rev_wan_cny.toLocaleString()} {t("annual.wanCny")}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          {t("dr.drChartTitle")}
        </h3>
        <EChartBox option={drOption} height={330} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {t("dr.transientTitle")}
          </h3>
          <div className="flex flex-wrap gap-2 text-xs tabular-nums">
            <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
              {t("dr.swingMw")}: {tr.metrics.peak_to_trough_swing_mw} MW ({tr.metrics.peak_to_trough_pct}%)
            </span>
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
              {t("dr.smoothRamp")}: {tr.metrics.smoothed_max_ramp_mw_per_sec} MW/s (-{tr.metrics.ramp_reduction_pct}%)
            </span>
          </div>
        </div>
        <EChartBox option={transientOption} height={330} />
      </div>
    </div>
  );
}
