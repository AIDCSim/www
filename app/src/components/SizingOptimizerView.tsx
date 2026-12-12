import type * as echarts from "echarts";
import { CheckCircle2, Play, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { useI18n } from "../i18n";
import type {
  SimulationConfig,
  SizingOptimizationResult,
  SizingPoint,
} from "../types/simulation";
import { EChartBox } from "./EChartBox";

interface SizingOptimizerViewProps {
  config: SimulationConfig;
  result: SizingOptimizationResult | null;
  loading: boolean;
  onRunSweep: () => void;
  onApplyPoint: (pt: SizingPoint) => void;
}

export function SizingOptimizerView({
  config,
  result,
  loading,
  onRunSweep,
  onApplyPoint,
}: SizingOptimizerViewProps) {
  const { t } = useI18n();

  const lcoeHeatmap = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result) return {};
    const pvIdx = new Map(result.pv_axis_mw.map((v, i) => [v, i]));
    const bessIdx = new Map(result.bess_axis_mwh.map((v, i) => [v, i]));
    const data = result.points.map((pt) => ({
      value: [pvIdx.get(pt.pv_mw) ?? 0, bessIdx.get(pt.bess_mwh) ?? 0, pt.lcoe_cny_kwh],
      pass650: pt.pass_650_2025,
      pass2030: pt.pass_650_2030,
      green: pt.green_share_of_load_pct,
      selfUse: pt.self_use_of_gen_pct,
      exp: pt.export_of_gen_pct,
    }));
    const vals = result.points.map((p) => p.lcoe_cny_kwh);
    return {
      tooltip: {
        position: "top",
        formatter: (params: any) => {
          const d = params.data;
          const pv = result.pv_axis_mw[d.value[0]];
          const bess = result.bess_axis_mwh[d.value[1]];
          return `PV ${pv} MWp · BESS ${bess} MWh<br/>LCOE: <b>¥${d.value[2].toFixed(3)}/kWh</b><br/>Green: ${d.green}% · Self-use: ${d.selfUse}% · Export: ${d.exp}%<br/>No.650: ${d.pass650 ? "PASS" : "FAIL"}`;
        },
      },
      grid: { left: 66, right: 24, top: 34, bottom: 58 },
      xAxis: {
        type: "category",
        name: t("sizing.pvAxis"),
        nameLocation: "middle",
        nameGap: 32,
        data: result.pv_axis_mw.map((v) => `${v}`),
      },
      yAxis: {
        type: "category",
        name: t("sizing.bessAxis"),
        data: result.bess_axis_mwh.map((v) => `${v}`),
      },
      visualMap: {
        min: Math.min(...vals),
        max: Math.max(...vals),
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        inRange: { color: ["#059669", "#34D399", "#FDE68A", "#FB923C", "#F43F5E"] },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            formatter: (params: any) =>
              `${params.data.value[2].toFixed(3)}${params.data.pass650 ? " ★" : ""}`,
          },
        },
      ],
    };
  }, [result, t]);

  const greenHeatmap = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result) return {};
    const pvIdx = new Map(result.pv_axis_mw.map((v, i) => [v, i]));
    const bessIdx = new Map(result.bess_axis_mwh.map((v, i) => [v, i]));
    const data = result.points.map((pt) => ({
      value: [pvIdx.get(pt.pv_mw) ?? 0, bessIdx.get(pt.bess_mwh) ?? 0, pt.green_share_of_load_pct],
      pass650: pt.pass_650_2025,
    }));
    return {
      tooltip: {
        position: "top",
        formatter: (params: any) => {
          const d = params.data;
          const pv = result.pv_axis_mw[d.value[0]];
          const bess = result.bess_axis_mwh[d.value[1]];
          return `PV ${pv} MWp · BESS ${bess} MWh<br/>Green Share: <b>${d.value[2]}%</b>`;
        },
      },
      grid: { left: 66, right: 24, top: 34, bottom: 58 },
      xAxis: {
        type: "category",
        name: t("sizing.pvAxis"),
        nameLocation: "middle",
        nameGap: 32,
        data: result.pv_axis_mw.map((v) => `${v}`),
      },
      yAxis: {
        type: "category",
        name: t("sizing.bessAxis"),
        data: result.bess_axis_mwh.map((v) => `${v}`),
      },
      visualMap: {
        min: 0,
        max: 60,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        inRange: { color: ["#F1F5F9", "#BAE6FD", "#6EE7B7", "#10B981", "#047857"] },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            formatter: (params: any) =>
              `${params.data.value[2].toFixed(1)}%${params.data.pass650 ? " ★" : ""}`,
          },
        },
      ],
    };
  }, [result, t]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="max-w-3xl">
          <h3 className="text-sm font-semibold text-slate-900">{t("sizing.title")}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {t("sizing.subtitle", {
              it: config.it_power_mw.toFixed(1),
              wind: config.wind_capacity_mw.toFixed(1),
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={onRunSweep}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
        >
          <Play className="h-3.5 w-3.5" />
          {loading ? t("sizing.running") : t("sizing.runSweep")}
        </button>
      </div>

      {result && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[
              { label: t("sizing.rec2025"), pt: result.recommended_2025 },
              { label: t("sizing.rec2030"), pt: result.recommended_2030 },
            ].map(({ label, pt }) => (
              <div
                key={label}
                className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  <span>{label}</span>
                </div>
                {pt ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 text-xs tabular-nums text-slate-700">
                      <div className="text-base font-bold text-slate-900">
                        PV {pt.pv_mw} MWp + BESS {pt.bess_mw} MW / {pt.bess_mwh} MWh
                      </div>
                      <div>
                        LCOE ¥{pt.lcoe_cny_kwh.toFixed(3)}/kWh · Green {pt.green_share_of_load_pct}% ·
                        Self-use {pt.self_use_of_gen_pct}% · Export {pt.export_of_gen_pct}%
                      </div>
                      <div className="text-emerald-700 font-medium">
                        Savings {pt.annual_savings_wan_cny.toLocaleString()} {t("annual.wanCny")}/yr ·
                        Payback {pt.payback_years ?? "—"} {t("annual.years")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyPoint(pt)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t("sizing.applyConfig")}
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">{t("sizing.noFeasible")}</p>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h4 className="mb-2 text-sm font-semibold text-slate-900">
                {t("sizing.heatmapLcoe")}
              </h4>
              <EChartBox option={lcoeHeatmap} height={360} />
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h4 className="mb-2 text-sm font-semibold text-slate-900">
                {t("sizing.heatmapGreen")}
              </h4>
              <EChartBox option={greenHeatmap} height={360} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
