import type * as echarts from "echarts";
import { useMemo } from "react";
import { useI18n } from "../i18n";
import type { SimulationConfig, SimulationResult, TypicalDayType } from "../types/simulation";
import { EChartBox } from "./EChartBox";

interface TypicalDayViewProps {
  config: SimulationConfig;
  data: SimulationResult["typical_day"];
  selectedDay: TypicalDayType;
  onSelectDay: (d: TypicalDayType) => void;
}

const DAY_TYPES: TypicalDayType[] = [
  "summer_peak",
  "meiyu_cloudy",
  "spring_valley",
  "winter_free_cool",
];

export function TypicalDayView({
  config,
  data,
  selectedDay,
  onSelectDay,
}: TypicalDayViewProps) {
  const { t } = useI18n();
  const isBuilding = config.site_topology === "building_distributed";

  // Chart 0 (Building-Distributed): Existing Transformer Headroom & Waste-Heat Recovery
  const buildingOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!isBuilding) return {};
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 52, right: 64, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: data.timestamps,
        boundaryGap: false,
        axisLabel: { fontSize: 11, interval: 7 },
      },
      yAxis: [
        { type: "value", name: "MW", nameTextStyle: { fontSize: 11 }, axisLabel: { fontSize: 11 } },
        {
          type: "value",
          name: "MW_th",
          nameTextStyle: { fontSize: 11 },
          axisLabel: { fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: t("typical.officeBase"),
          type: "line",
          stack: "tx",
          areaStyle: { opacity: 0.4 },
          symbol: "none",
          color: "#EAB308",
          data: data.p_building_base_mw,
        },
        {
          name: t("typical.gridImport"),
          type: "line",
          stack: "tx",
          areaStyle: { opacity: 0.45 },
          symbol: "none",
          color: "#4F46E5",
          data: data.p_grid_import_mw,
        },
        {
          name: t("typical.txLimit"),
          type: "line",
          symbol: "none",
          lineStyle: { type: "dashed", width: 2.2, color: "#E11D48" },
          data: data.timestamps.map(() => data.p_transformer_limit_mw),
        },
        {
          name: t("typical.heatReused"),
          type: "line",
          yAxisIndex: 1,
          symbol: "none",
          lineStyle: { width: 2.4, color: "#F97316" },
          data: data.q_heat_reused_mw_th,
        },
      ],
    };
  }, [data, isBuilding, t]);

  // Chart 1: IT Workload Decomposition + Rigid vs Flex Optimized IT Load
  const itOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
      },
      legend: {
        top: 0,
        textStyle: { fontSize: 11 },
      },
      grid: { left: 52, right: 24, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: data.timestamps,
        boundaryGap: false,
        axisLabel: { fontSize: 11, interval: 7 },
      },
      yAxis: {
        type: "value",
        name: "MW",
        nameTextStyle: { fontSize: 11 },
        axisLabel: { fontSize: 11 },
      },
      series: [
        {
          name: t("typical.pretrain"),
          type: "line",
          stack: "it",
          areaStyle: { opacity: 0.42 },
          lineStyle: { width: 1 },
          symbol: "none",
          color: "#4F46E5",
          data: data.p_pretrain_mw,
        },
        {
          name: t("typical.posttrain"),
          type: "line",
          stack: "it",
          areaStyle: { opacity: 0.42 },
          lineStyle: { width: 1 },
          symbol: "none",
          color: "#7C3AED",
          data: data.p_posttrain_mw,
        },
        {
          name: t("typical.inference"),
          type: "line",
          stack: "it",
          areaStyle: { opacity: 0.42 },
          lineStyle: { width: 1 },
          symbol: "none",
          color: "#0284C7",
          data: data.p_inference_mw,
        },
        {
          name: t("typical.batch"),
          type: "line",
          stack: "it",
          areaStyle: { opacity: 0.42 },
          lineStyle: { width: 1 },
          symbol: "none",
          color: "#10B981",
          data: data.p_batch_mw,
        },
        {
          name: t("typical.idleFloor"),
          type: "line",
          symbol: "none",
          lineStyle: { type: "dotted", width: 1.5, color: "#64748B" },
          data: data.p_idle_floor_mw,
        },
        {
          name: t("typical.itRigid"),
          type: "line",
          symbol: "none",
          lineStyle: { type: "dashed", width: 2, color: "#E11D48" },
          data: data.p_it_rigid_mw,
        },
        {
          name: t("typical.itOpt"),
          type: "line",
          symbol: "none",
          lineStyle: { width: 2.6, color: "#0F172A" },
          data: data.p_it_opt_mw,
        },
      ],
    }),
    [data, t],
  );

  // Chart 2: Total Facility Power + Cooling Thermal Demand + Dynamic PUE + Wet-Bulb Temp
  const coolingOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
      },
      legend: {
        top: 0,
        textStyle: { fontSize: 11 },
      },
      grid: { left: 52, right: 64, top: 44, bottom: 32 },
      xAxis: {
        type: "category",
        data: data.timestamps,
        boundaryGap: false,
        axisLabel: { fontSize: 11, interval: 7 },
      },
      yAxis: [
        {
          type: "value",
          name: "MW / MW_th",
          nameTextStyle: { fontSize: 11 },
          axisLabel: { fontSize: 11 },
        },
        {
          type: "value",
          name: "PUE",
          min: 1.0,
          max: 1.45,
          nameTextStyle: { fontSize: 11 },
          axisLabel: { fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: t("typical.itOpt"),
          type: "line",
          stack: "fac",
          areaStyle: { opacity: 0.35 },
          symbol: "none",
          color: "#4F46E5",
          data: data.p_it_opt_mw,
        },
        {
          name: t("typical.coolingPower"),
          type: "line",
          stack: "fac",
          areaStyle: { opacity: 0.45 },
          symbol: "none",
          color: "#06B6D4",
          data: data.p_cooling_mw,
        },
        {
          name: t("typical.elecLoss"),
          type: "line",
          stack: "fac",
          areaStyle: { opacity: 0.45 },
          symbol: "none",
          color: "#94A3B8",
          data: data.p_elec_loss_mw,
        },
        {
          name: t("typical.coolingThermal"),
          type: "line",
          symbol: "none",
          lineStyle: { type: "dashed", width: 2, color: "#0284C7" },
          data: data.q_cooling_mw_th,
        },
        {
          name: t("typical.pue"),
          type: "line",
          yAxisIndex: 1,
          symbol: "none",
          lineStyle: { width: 2.5, color: "#D97706" },
          data: data.pue,
        },
      ],
    }),
    [data, t],
  );

  // Chart 3: Source-Grid-Load-Storage Balance + Jiangsu Tariff + BESS/TES SoC
  const sourceOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
      },
      legend: {
        top: 0,
        textStyle: { fontSize: 11 },
      },
      grid: { left: 52, right: 64, top: 48, bottom: 32 },
      xAxis: {
        type: "category",
        data: data.timestamps,
        axisLabel: { fontSize: 11, interval: 7 },
      },
      yAxis: [
        {
          type: "value",
          name: "MW",
          nameTextStyle: { fontSize: 11 },
          axisLabel: { fontSize: 11 },
        },
        {
          type: "value",
          name: "¥/kWh | %",
          min: 0,
          nameTextStyle: { fontSize: 11 },
          axisLabel: { fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: t("typical.pvGen"),
          type: "bar",
          stack: "supply",
          barWidth: "75%",
          color: "#F59E0B",
          data: data.p_pv_mw,
        },
        {
          name: t("typical.windGen"),
          type: "bar",
          stack: "supply",
          color: "#14B8A6",
          data: data.p_wind_mw,
        },
        {
          name: t("typical.bessDis"),
          type: "bar",
          stack: "supply",
          color: "#8B5CF6",
          data: data.p_bess_dis_mw,
        },
        {
          name: t("typical.gridImport"),
          type: "bar",
          stack: "supply",
          color: "#94A3B8",
          data: data.p_grid_import_mw,
        },
        {
          name: t("typical.bessChg"),
          type: "bar",
          stack: "sink",
          color: "#C4B5FD",
          data: data.p_bess_chg_mw.map((v) => -v),
        },
        {
          name: t("typical.gridExport"),
          type: "bar",
          stack: "sink",
          color: "#34D399",
          data: data.p_grid_export_mw.map((v) => -v),
        },
        {
          name: t("typical.totalLoad"),
          type: "line",
          symbol: "none",
          lineStyle: { width: 2.5, color: "#0F172A" },
          data: data.p_total_opt_mw,
        },
        {
          name: t("typical.price"),
          type: "line",
          step: "end",
          yAxisIndex: 1,
          symbol: "none",
          lineStyle: { width: 2, color: "#E11D48" },
          data: data.price_cny_kwh,
        },
        {
          name: t("typical.bessSoc"),
          type: "line",
          yAxisIndex: 1,
          symbol: "none",
          lineStyle: { type: "dashed", width: 1.5, color: "#6D28D9" },
          data: data.bess_soc_pct.map((v) => Number((v / 50).toFixed(2))),
          tooltip: {
            valueFormatter: (val: any) => `${(Number(val) * 50).toFixed(1)}%`,
          },
        },
      ],
    }),
    [data, t],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <span className="text-xs font-semibold text-slate-700">
          {t("typical.daySelector")}
        </span>
        {DAY_TYPES.map((dt) => {
          const active = selectedDay === dt;
          return (
            <button
              key={dt}
              type="button"
              onClick={() => onSelectDay(dt)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t(`typical.${dt}`)}
            </button>
          );
        })}
      </div>

      {isBuilding && (
        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">
            {t("typical.chartBuildingTitle")}
          </h3>
          <EChartBox option={buildingOption} height={310} />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          {t("typical.chartItTitle")}
        </h3>
        <EChartBox option={itOption} height={320} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {t("typical.chartCoolingTitle")}
          </h3>
          <span className="rounded-md bg-cyan-50 px-2.5 py-0.5 text-xs font-medium tabular-nums text-cyan-800">
            {t("typical.wetBulb")}: {Math.min(...data.t_wb_c).toFixed(1)}–
            {Math.max(...data.t_wb_c).toFixed(1)} °C
          </span>
        </div>
        <EChartBox option={coolingOption} height={320} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          {t("typical.chartSourceTitle")}
        </h3>
        <EChartBox option={sourceOption} height={340} />
      </div>
    </div>
  );
}
