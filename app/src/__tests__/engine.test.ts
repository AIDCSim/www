import { describe, expect, it } from "vitest";
import { classifyJiangsuTouPeriod } from "../engine/market";
import { DEFAULT_CONFIG, SCENARIO_PRESETS } from "../engine/presets";
import {
  exportAnnual8760Csv,
  exportFeasibilityMarkdown,
  exportTypicalDayCsv,
  runFullSimulation,
  runPvBessSizingFrontier,
} from "../engine/simulator";

describe("AIDCSim TypeScript physics & compliance engine", () => {
  it("classifies Jiangsu TOU midday solar valley and summer critical peak", () => {
    expect(classifyJiangsuTouPeriod(7, 12.0)).toBe("valley");
    expect(classifyJiangsuTouPeriod(7, 20.5)).toBe("critical_peak");
    expect(classifyJiangsuTouPeriod(4, 12.5)).toBe("valley");
    expect(classifyJiangsuTouPeriod(5, 11.0, true)).toBe("deep_valley");
  });

  it("enforces physical PUE ordering: immersion < hybrid_dlc < chilled_water_air", () => {
    const imm = runFullSimulation({ ...DEFAULT_CONFIG, cooling_type: "immersion" });
    const dlc = runFullSimulation({ ...DEFAULT_CONFIG, cooling_type: "hybrid_dlc" });
    const air = runFullSimulation({ ...DEFAULT_CONFIG, cooling_type: "chilled_water_air" });
    expect(imm.kpis.efficiency.annual_pue).toBeLessThan(dlc.kpis.efficiency.annual_pue);
    expect(dlc.kpis.efficiency.annual_pue).toBeLessThan(air.kpis.efficiency.annual_pue);
  });

  it("passes NDRC No. 650 green-direct rules on Changzhou 7.5 MW default preset", () => {
    const preset = SCENARIO_PRESETS[0];
    const res = runFullSimulation(preset.config);
    expect(res.kpis.green_direct_650.self_use_of_gen_pct).toBeGreaterThanOrEqual(60);
    expect(res.kpis.green_direct_650.green_share_of_load_pct).toBeGreaterThanOrEqual(30);
    expect(res.kpis.green_direct_650.export_of_gen_pct).toBeLessThanOrEqual(20);
    expect(res.kpis.green_direct_650.pass_overall).toBe(true);
    expect(res.kpis.efficiency.pass_pue).toBe(true);
  });

  it("scales energy and carbon monotonically from 7.5 MW to 30 MW", () => {
    const small = runFullSimulation({ ...DEFAULT_CONFIG, it_power_mw: 7.5 });
    const large = runFullSimulation({ ...DEFAULT_CONFIG, it_power_mw: 30.0 });
    expect(large.kpis.energy.total_it_mwh).toBeGreaterThan(small.kpis.energy.total_it_mwh * 3.5);
    expect(large.kpis.dual_high_review.energy_equivalent_tce).toBeGreaterThan(10000);
  });

  it("damps 1Hz AI micro-transient ramps when BESS PCS is present", () => {
    const res = runFullSimulation(DEFAULT_CONFIG);
    expect(res.transients.time_sec.length).toBe(300);
    expect(res.transients.metrics.ramp_reduction_pct).toBeGreaterThan(20);
    expect(res.transients.metrics.smoothed_max_ramp_mw_per_sec).toBeLessThan(
      res.transients.metrics.raw_max_ramp_mw_per_sec,
    );
  });

  it("sweeps PV x BESS sizing frontier and returns compliant recommendation", () => {
    const frontier = runPvBessSizingFrontier(DEFAULT_CONFIG, 5);
    expect(frontier.points.length).toBe(25);
    expect(frontier.recommended_2025).not.toBeNull();
    expect(frontier.recommended_2025?.pass_650_2025).toBe(true);
  });

  it("exports CSV and Markdown report cleanly without saidc references", () => {
    const dayCsv = exportTypicalDayCsv(DEFAULT_CONFIG);
    const annCsv = exportAnnual8760Csv(DEFAULT_CONFIG);
    const md = exportFeasibilityMarkdown(DEFAULT_CONFIG);
    expect(dayCsv.split("\n").length).toBeGreaterThan(96);
    expect(annCsv.split("\n").length).toBeGreaterThan(8760);
    expect(md).toContain("AIDCSim");
    expect(md.toLowerCase()).not.toContain("saidc");
  });

  it("simulates 500kW single-tower and 3MW 6-building distributed AI with ERE and transformer reuse", () => {
    const towerPreset = SCENARIO_PRESETS.find((p) => p.id === "zhongguancun_dinghao_500kw")!;
    const vppPreset = SCENARIO_PRESETS.find((p) => p.id === "cbd_cluster_3mw_vpp")!;
    expect(towerPreset).toBeDefined();
    expect(vppPreset).toBeDefined();

    const tower = runFullSimulation(towerPreset.config);
    const tb = tower.kpis.building_distributed;
    expect(tb.enabled).toBe(true);
    expect(tb.building_count).toBe(1);
    expect(tb.total_heat_reused_mwh_th).toBeGreaterThan(0);
    expect(tb.annual_ere).toBeLessThan(tower.kpis.efficiency.annual_pue);
    expect(tb.pass_transformer_cap).toBe(true);
    expect(tb.peak_combined_opt_mw).toBeLessThanOrEqual(towerPreset.config.building_transformer_mw);
    expect(tb.peak_combined_opt_mw).toBeLessThan(tb.peak_combined_rigid_mw);
    expect(tower.kpis.economics.heat_rev_wan_cny).toBeGreaterThan(0);

    const vpp = runFullSimulation(vppPreset.config);
    const vb = vpp.kpis.building_distributed;
    expect(vb.enabled).toBe(true);
    expect(vb.building_count).toBe(6);
    expect(vb.pass_transformer_cap).toBe(true);
    expect(vb.annual_ere).toBeLessThan(vpp.kpis.efficiency.annual_pue);
    expect(vb.peak_combined_opt_mw).toBeLessThan(vb.peak_combined_rigid_mw);
    expect(vb.in_building_latency_ms).toBeGreaterThan(tb.in_building_latency_ms);

    const frontier = runPvBessSizingFrontier(towerPreset.config, 7);
    expect(frontier.points.length).toBe(49);
    expect(new Set(frontier.pv_axis_mw).size).toBe(7);
    expect(new Set(frontier.bess_axis_mwh).size).toBe(7);

    const md = exportFeasibilityMarkdown(towerPreset.config);
    expect(md).toContain("ERE");
    expect(md).toContain("免增容");
    expect(md.toLowerCase()).not.toContain("saidc");
  });
});
