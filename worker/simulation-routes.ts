import { type OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { SearchHit } from "rungent/search";
import { HARDWARE_PROFILES, normalizeConfig } from "../app/src/engine/presets";
import { RESEARCH_CATALOG } from "../app/src/engine/research";
import {
  exportFeasibilityMarkdown,
  runFullSimulation,
  runPvBessSizingFrontier,
} from "../app/src/engine/simulator";
import { resolveTenantWorkspace } from "../app/src/tenants/registry";
import type { SimulationConfig, SimulationResult } from "../app/src/types/simulation";
import { identityOf, localeFromRequest, viewer } from "./auth";
import { HttpApiError, createdJson, jsonBody, okJson, rungent } from "./catalog";
import type { AppEnv, AuthViewer, Env } from "./env";

const SimulationConfigPatchSchema = z
  .object({
    site_topology: z
      .enum(["centralized_campus", "building_distributed"])
      .optional()
      .describe("Deployment topology: greenfield centralized campus or urban building-distributed AI room."),
    building_count: z
      .number()
      .int()
      .min(1)
      .max(30)
      .optional()
      .describe("Number of interconnected office/commercial buildings (building_distributed mode, 1–30)."),
    building_transformer_mw: z
      .number()
      .min(0.1)
      .max(100)
      .optional()
      .describe("Total existing 10kV building transformer capacity in MW shared with office base load."),
    building_base_load_mw: z
      .number()
      .min(0)
      .max(80)
      .optional()
      .describe("Peak daytime non-IT office/commercial/HVAC base load in MW."),
    heat_recovery_enabled: z
      .boolean()
      .optional()
      .describe("Enable liquid-cooling waste-heat recovery for building space heating and domestic hot water (ERE)."),
    heat_recovery_efficiency: z
      .number()
      .min(0)
      .max(0.85)
      .optional()
      .describe("Plate heat-exchanger waste-heat recovery efficiency (0–0.85)."),
    heating_fuel_price_cny_kwh_th: z
      .number()
      .min(0)
      .max(2.0)
      .optional()
      .describe("Displaced building heating energy price in CNY/kWh_th."),
    it_power_mw: z.number().min(0.1).max(200).optional().describe("Installed IT power capacity in MW (0.1–200 MW; supports 100 kW+ building nodes)."),
    gpu_arch: z
      .enum(["h100_h200", "b200_nvl72", "ascend_910c", "rtx_pro_6000d", "hybrid_gpu_cpu"])
      .optional()
      .describe("GPU cluster hardware architecture."),
    onboarding_rate: z.number().min(0.1).max(1.0).optional().describe("Server rack onboarding utilization ratio (0.1–1.0)."),
    cooling_type: z
      .enum(["hybrid_dlc", "chilled_water_air", "immersion"])
      .optional()
      .describe("Data center cooling system architecture."),
    ups_efficiency: z.number().min(0.88).max(0.995).optional().describe("UPS and power distribution chain efficiency."),
    pretrain_share: z.number().min(0).max(1).optional().describe("Workload share of large-model pretraining (0–1)."),
    posttrain_share: z.number().min(0).max(1).optional().describe("Workload share of post-training / SFT / RLHF (0–1)."),
    inference_share: z.number().min(0).max(1).optional().describe("Workload share of online MaaS inference (0–1)."),
    batch_hpc_share: z.number().min(0).max(1).optional().describe("Workload share of batch / synthetic data / HPC (0–1)."),
    enable_fault_events: z.boolean().optional().describe("Simulate periodic checkpoint drops and training fault restarts."),
    flex_shift_ratio: z.number().min(0).max(0.7).optional().describe("Temporal workload shift flexibility ratio (0–0.7)."),
    dvfs_power_cap_ratio: z.number().min(0).max(0.32).optional().describe("GPU DVFS power capping flexibility ratio (0–0.32)."),
    seed: z.number().int().min(1).max(999999).optional().describe("Deterministic random seed for weather and workload synthesis."),
    pv_capacity_mw: z.number().min(0).max(1000).optional().describe("Direct-connected solar PV installed capacity in MWp."),
    wind_capacity_mw: z.number().min(0).max(1000).optional().describe("Direct-connected wind installed capacity in MW."),
    bess_power_mw: z.number().min(0).max(500).optional().describe("Electrochemical BESS PCS power rating in MW."),
    bess_energy_mwh: z.number().min(0).max(2000).optional().describe("Electrochemical BESS energy storage capacity in MWh."),
    bess_efficiency: z.number().min(0.75).max(0.98).optional().describe("BESS round-trip charge/discharge efficiency."),
    tes_capacity_mwh_th: z.number().min(0).max(500).optional().describe("Chilled-water thermal energy storage (TES) capacity in MWh_th."),
    market_mode: z
      .enum(["jiangsu_tou", "jiangsu_spot", "urban_commercial_tou"])
      .optional()
      .describe("Electricity market settlement tariff mode."),
    dispatch_strategy: z
      .enum(["baseline", "tou_arbitrage", "green_tracking", "joint_optimal_lp"])
      .optional()
      .describe("Dispatch strategy (`joint_optimal_lp` runs convex LP co-optimization)."),
    base_flat_price_cny: z.number().min(0.1).max(3.0).optional().describe("Base flat industrial electricity price in CNY/kWh."),
    feed_in_tariff_cny: z.number().min(0).max(2.0).optional().describe("Surplus green power grid feed-in tariff in CNY/kWh."),
    demand_charge_cny_kw_month: z.number().min(0).max(120).optional().describe("Two-part tariff monthly maximum demand charge in CNY/kW·month."),
    allow_grid_export: z.boolean().optional().describe("Allow surplus direct-connected renewable generation to export to the grid."),
    dr_enabled: z.boolean().optional().describe("Enable grid peak-shaving demand response participation."),
    dr_target_reduction_mw: z.number().min(0).max(200).optional().describe("Contracted grid demand response load reduction target in MW."),
    dr_energy_subsidy_cny_kwh: z.number().min(0).max(20).optional().describe("Demand response energy subsidy in CNY/kWh."),
    dr_capacity_subsidy_cny_kw_yr: z.number().min(0).max(500).optional().describe("Demand response annual capacity subsidy in CNY/kW·yr."),
    dr_events_per_year: z.number().int().min(0).max(120).optional().describe("Expected grid demand response call events per year."),
    typical_day: z
      .enum(["summer_peak", "meiyu_cloudy", "spring_valley", "winter_free_cool"])
      .optional()
      .describe("Typical 24-hour climate day profile."),
    pue_limit: z.number().min(1.05).max(1.6).optional().describe("Regulatory annual PUE compliance ceiling."),
    grid_carbon_factor_t_mwh: z.number().min(0).max(1.5).optional().describe("Regional grid carbon emission factor in tCO2/MWh."),
  })
  .describe("Optional simulation parameter overrides merged onto the base preset or saved scenario.");

const SimulationInputSchema = z.object({
  preset_id: z
    .string()
    .optional()
    .describe("Base preset ID from list_presets; defaults to the workspace's primary preset."),
  scenario_id: z
    .string()
    .optional()
    .describe("Saved scenario ID from list_saved_scenarios to use as the base configuration."),
  config: SimulationConfigPatchSchema.optional(),
  include_typical_day_series: z
    .boolean()
    .optional()
    .describe("Include full 96-point 15-minute typical-day time-series arrays when true."),
});

const SizingInputSchema = z.object({
  preset_id: z
    .string()
    .optional()
    .describe("Base preset ID from list_presets; defaults to the workspace's primary preset."),
  scenario_id: z
    .string()
    .optional()
    .describe("Saved scenario ID from list_saved_scenarios to use as the base configuration."),
  config: SimulationConfigPatchSchema.optional(),
  grid_points: z
    .number()
    .int()
    .min(3)
    .max(9)
    .optional()
    .describe("Grid resolution along PV and BESS axes (3–9, default 7 -> 49 combinations)."),
});

const ReportInputSchema = z.object({
  preset_id: z
    .string()
    .optional()
    .describe("Base preset ID from list_presets; defaults to the workspace's primary preset."),
  scenario_id: z
    .string()
    .optional()
    .describe("Saved scenario ID from list_saved_scenarios to use as the base configuration."),
  config: SimulationConfigPatchSchema.optional(),
});

const SaveScenarioBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .describe("Human-readable scenario name, e.g. '常州 7.5MW 2030绿电35%达标方案'."),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .describe("Optional engineering notes or rationale for this scenario."),
  preset_id: z
    .string()
    .optional()
    .describe("Base preset ID from list_presets; defaults to the workspace's primary preset."),
  source_scenario_id: z
    .string()
    .optional()
    .describe("Optional existing saved scenario ID to clone and modify."),
  config: SimulationConfigPatchSchema.optional(),
});

const UpdateScenarioBodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional().describe("Updated scenario name."),
  notes: z.string().trim().max(500).optional().describe("Updated scenario notes."),
  config: SimulationConfigPatchSchema.optional().describe("Parameter overrides merged into the scenario's existing config."),
});

interface ScenarioRow {
  id: string;
  tenant_id: string;
  owner_username: string;
  name: string;
  notes: string;
  config_json: string;
  kpis_json: string;
  created_at: string;
  updated_at: string;
}

async function requireViewer(c: Context<AppEnv>): Promise<AuthViewer> {
  const v = await viewer(c);
  if (!v) throw new HttpApiError(401, "unauthorized", "Authentication required");
  return v;
}

async function resolveBaseConfig(
  env: Env,
  v: AuthViewer,
  opts: { preset_id?: string; scenario_id?: string; config?: Partial<SimulationConfig> },
): Promise<{ baseId: string; config: SimulationConfig }> {
  const ws = resolveTenantWorkspace(v.tenantId);
  let baseConfig: SimulationConfig = ws.presets[0].config;
  let baseId = ws.presets[0].id;

  if (opts.scenario_id) {
    const row = await env.DB.prepare(
      "SELECT id, config_json FROM saved_scenarios WHERE id = ? AND tenant_id = ?",
    )
      .bind(opts.scenario_id, v.tenantId)
      .first<{ id: string; config_json: string }>();
    if (!row) {
      throw new HttpApiError(404, "scenario_not_found", `Saved scenario '${opts.scenario_id}' not found.`);
    }
    baseConfig = JSON.parse(row.config_json) as SimulationConfig;
    baseId = row.id;
  } else if (opts.preset_id) {
    const found = ws.presets.find((p) => p.id === opts.preset_id);
    if (!found) {
      throw new HttpApiError(
        400,
        "unknown_preset",
        `Unknown preset_id '${opts.preset_id}'. Available presets: ${ws.presets.map((p) => p.id).join(", ")}`,
      );
    }
    baseConfig = found.config;
    baseId = found.id;
  }

  const merged = normalizeConfig({
    ...baseConfig,
    ...(opts.config ?? {}),
  } as SimulationConfig);

  return { baseId, config: merged };
}

function summarizeTypicalDay(td: SimulationResult["typical_day"]) {
  const maxOf = (arr: number[]) => Math.max(...arr);
  const minOf = (arr: number[]) => Math.min(...arr);
  return {
    day_type: td.day_type,
    steps: td.timestamps.length,
    peak_it_opt_mw: maxOf(td.p_it_opt_mw),
    peak_it_rigid_mw: maxOf(td.p_it_rigid_mw),
    peak_total_opt_mw: maxOf(td.p_total_opt_mw),
    peak_total_rigid_mw: maxOf(td.p_total_rigid_mw),
    peak_pv_mw: maxOf(td.p_pv_mw),
    peak_grid_import_mw: maxOf(td.p_grid_import_mw),
    peak_grid_export_mw: maxOf(td.p_grid_export_mw),
    min_pue: minOf(td.pue),
    max_pue: maxOf(td.pue),
    bess_soc_range_pct: [minOf(td.bess_soc_pct), maxOf(td.bess_soc_pct)],
    tes_soc_range_pct: [minOf(td.tes_soc_pct), maxOf(td.tes_soc_pct)],
    peak_dr_reduction_mw: maxOf(td.dr_total_reduction_mw),
  };
}

function formatScenarioItem(row: ScenarioRow) {
  const cfg = JSON.parse(row.config_json) as SimulationConfig;
  const kpis = JSON.parse(row.kpis_json) as SimulationResult["kpis"];
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    owner: row.owner_username,
    site_topology: cfg.site_topology ?? "centralized_campus",
    it_power_mw: cfg.it_power_mw,
    gpu_arch: cfg.gpu_arch,
    cooling_type: cfg.cooling_type,
    pv_capacity_mw: cfg.pv_capacity_mw,
    wind_capacity_mw: cfg.wind_capacity_mw,
    bess_power_mw: cfg.bess_power_mw,
    bess_energy_mwh: cfg.bess_energy_mwh,
    tes_capacity_mwh_th: cfg.tes_capacity_mwh_th,
    dispatch_strategy: cfg.dispatch_strategy,
    annual_pue: kpis.efficiency.annual_pue,
    self_use_of_gen_pct: kpis.green_direct_650.self_use_of_gen_pct,
    green_share_of_load_pct: kpis.green_direct_650.green_share_of_load_pct,
    export_of_gen_pct: kpis.green_direct_650.export_of_gen_pct,
    pass_650_overall: kpis.green_direct_650.pass_overall,
    pass_650_2030: kpis.green_direct_650.pass_overall && kpis.green_direct_650.pass_green_35_2030,
    lcoe_cny_kwh: kpis.economics.lcoe_cny_kwh,
    annual_savings_wan_cny: kpis.economics.annual_savings_wan_cny,
    energy_equivalent_tce: kpis.dual_high_review.energy_equivalent_tce,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function registerSimulationRoutes(app: OpenAPIHono<AppEnv>): void {
  // 1. Identity (whoami)
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/identity",
      summary: "Get signed-in workspace identity",
      responses: okJson("Authenticated user and tenant workspace identity", z.any()),
      ...rungent({ name: "whoami", role: "identity" }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      return c.json(identityOf(c.req.raw, v), 200);
    },
  );

  // 2. Workspace federated search (⌘K SearchPalette + Rungent search)
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/search",
      summary: "Search scenarios, presets, GPU architectures, views, and compliance rules",
      request: {
        query: z.object({
          q: z.string().min(1).describe("Search keyword across scenarios, presets, hardware, views, and policies."),
          limit: z.coerce.number().int().min(1).max(50).optional().describe("Maximum hits to return (default 12)."),
        }),
      },
      responses: okJson("Matching workspace search hits", z.any()),
      ...rungent({ name: "search_workspace", role: "search" }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const { q, limit = 12 } = c.req.valid("query");
      const lang = localeFromRequest(c.req.raw);
      const ws = resolveTenantWorkspace(v.tenantId);
      const terms = q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      const scoreText = (haystack: string): number => {
        const lower = haystack.toLowerCase();
        if (lower.includes(q.toLowerCase().trim())) return 10;
        let matched = 0;
        for (const term of terms) {
          if (lower.includes(term)) matched += 3;
        }
        return matched;
      };

      const candidates: Array<{ score: number; hit: SearchHit }> = [];

      // Saved scenarios in D1
      const { results: savedRows } = await c.env.DB.prepare(
        "SELECT id, tenant_id, owner_username, name, notes, config_json, kpis_json, created_at, updated_at FROM saved_scenarios WHERE tenant_id = ? ORDER BY updated_at DESC LIMIT 50",
      )
        .bind(v.tenantId)
        .all<ScenarioRow>();

      for (const row of savedRows) {
        const item = formatScenarioItem(row);
        const text = `${row.name} ${row.notes} ${item.it_power_mw}MW ${item.gpu_arch} ${item.cooling_type} PUE ${item.annual_pue}`;
        const s = scoreText(text);
        if (s > 0) {
          candidates.push({
            score: s + 2,
            hit: {
              type: "scenario",
              id: row.id,
              title: row.name,
              url: `/app?scenario=${encodeURIComponent(row.id)}`,
              excerpt: `IT ${item.it_power_mw} MW · PV ${item.pv_capacity_mw} MWp · BESS ${item.bess_energy_mwh} MWh · PUE ${item.annual_pue} · LCOE ¥${item.lcoe_cny_kwh}/kWh`,
            },
          });
        }
      }

      // Workspace presets
      for (const p of ws.presets) {
        const text = `${p.id} ${p.name_zh} ${p.name_en} ${p.subtitle_zh} ${p.subtitle_en} ${p.config.it_power_mw}MW`;
        const s = scoreText(text);
        if (s > 0) {
          candidates.push({
            score: s + 1,
            hit: {
              type: "preset",
              id: p.id,
              title: lang === "zh" ? p.name_zh : p.name_en,
              url: `/app?preset=${encodeURIComponent(p.id)}`,
              excerpt: lang === "zh" ? p.subtitle_zh : p.subtitle_en,
            },
          });
        }
      }

      // Workspace views / tabs
      const viewItems = [
        {
          id: "twin",
          zh: "3D 数字孪生园区与能流桑基图",
          en: "3D Digital Twin Campus & Energy Sankey",
          kw: "3d twin digital sankey rack thermal chiller bess tower 三维 数字孪生 机柜 热力图 桑基图 冷站 冷却塔",
        },
        {
          id: "typical",
          zh: "15分钟典型日负荷与源荷平衡",
          en: "15-Minute Typical Day Load & Dispatch",
          kw: "typical day 15min duck curve tou load pv bess tes 典型日 15分钟 鸭子曲线 分时电价 负荷曲线",
        },
        {
          id: "annual",
          zh: "全年 8760h 与两高 / 650号文合规核验",
          en: "Annual 8,760h & NDRC No. 650 / Dual-High Compliance",
          kw: "8760 annual 650 2589 tce pue ere green share self use building distributed 全年 两高 节能审查 650号文 绿电直连 标煤 楼宇 分布式 写字楼 余热 变压器 BIPV VPP PRO 6000D",
        },
        {
          id: "dr",
          zh: "电网需求响应与 1Hz 秒级瞬态平抑",
          en: "Grid Demand Response & 1Hz AI Micro-Transients",
          kw: "dr demand response 1hz transient allreduce checkpoint ramp 需求响应 秒级 瞬态 爬坡 削峰",
        },
        {
          id: "sizing",
          zh: "光伏 × 储能容量配比寻优矩阵",
          en: "PV × BESS Capacity Frontier Optimizer",
          kw: "sizing optimizer pv bess lcoe frontier capex payback 容量配比 寻优 光储 度电成本 投资回收期",
        },
        {
          id: "research",
          zh: "物理方程、政策红线与开源基准方法论",
          en: "Equations, Policy Rules & Open-Source Benchmarks",
          kw: "research equation formula benchmark highs energyplus ml.energy 方法论 公式 方程 开源基准",
        },
      ];
      for (const view of viewItems) {
        if (!ws.enabledTabs.includes(view.id as never)) continue;
        const s = scoreText(`${view.zh} ${view.en} ${view.kw}`);
        if (s > 0) {
          candidates.push({
            score: s,
            hit: {
              type: "view",
              id: view.id,
              title: lang === "zh" ? view.zh : view.en,
              url: `/app?tab=${view.id}`,
              excerpt: lang === "zh" ? `切换至「${view.zh}」仿真视图` : `Open ${view.en} studio tab`,
            },
          });
        }
      }

      // GPU Hardware profiles
      for (const hw of Object.values(HARDWARE_PROFILES)) {
        const s = scoreText(`${hw.id} ${hw.name_zh} ${hw.name_en} ${hw.rack_density_kw}kW`);
        if (s > 0) {
          candidates.push({
            score: s,
            hit: {
              type: "hardware",
              id: hw.id,
              title: lang === "zh" ? hw.name_zh : hw.name_en,
              url: "/app?tab=twin",
              excerpt: `${hw.server_peak_kw} kW/server · ${hw.rack_density_kw} kW/rack · idle ${Math.round(hw.idle_power_ratio * 100)}%`,
            },
          });
        }
      }

      // Policies & Benchmarks
      for (const pol of RESEARCH_CATALOG.policies) {
        const s = scoreText(`${pol.code} ${pol.title_zh} ${pol.title_en} ${pol.rules_zh} ${pol.rules_en}`);
        if (s > 0) {
          candidates.push({
            score: s,
            hit: {
              type: "policy",
              id: pol.code,
              title: `${pol.code} · ${lang === "zh" ? pol.title_zh : pol.title_en}`,
              url: "/app?tab=research",
              excerpt: lang === "zh" ? pol.rules_zh : pol.rules_en,
              content: `${pol.code}\n${pol.title_zh} (${pol.title_en})\n${pol.rules_zh}\n${pol.rules_en}`,
            },
          });
        }
      }

      candidates.sort((a, b) => b.score - a.score);
      return c.json({ hits: candidates.slice(0, limit).map((c) => c.hit) }, 200);
    },
  );

  // 3. List presets & hardware profiles
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/presets",
      summary: "List scenario presets and GPU hardware profiles",
      responses: okJson("Workspace scenario presets and hardware architectures", z.any()),
      ...rungent({
        name: "list_presets",
        description:
          "List engineering scenario presets (with baseline MW, PV, BESS, cooling, and market parameters) and GPU hardware architectures in this workspace.",
        cli: { command: "preset list" },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const ws = resolveTenantWorkspace(v.tenantId);
      return c.json(
        {
          workspace_id: ws.id,
          workspace_title_zh: ws.titleZh,
          workspace_title_en: ws.titleEn,
          presets: ws.presets,
          hardware_profiles: Object.values(HARDWARE_PROFILES),
        },
        200,
      );
    },
  );

  // 4. Research, policy & equation catalog
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/research",
      summary: "Read regulatory policy thresholds, equations, and open-source benchmarks",
      responses: okJson("Regulatory rules (NDRC No. 650, GB/T 2589), equations, and benchmarks", z.any()),
      ...rungent({
        name: "get_research_catalog",
        description:
          "Read NDRC No. 650 green-direct rules, GB/T 2589 dual-high energy review thresholds, thermodynamic and LP dispatch equations, and open-source benchmarks.",
        cli: { command: "research list" },
      }),
    }),
    async (c) => {
      await requireViewer(c);
      return c.json(RESEARCH_CATALOG, 200);
    },
  );

  // 5. Run coupled simulation (read-only compute)
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/simulate",
      summary: "Run coupled 15-min, 8,760h annual, and 1Hz transient AIDC simulation",
      request: jsonBody(SimulationInputSchema),
      responses: okJson("Simulation KPIs, compliance verdicts, monthly energy balance, and transient metrics", z.any()),
      ...rungent({
        name: "run_simulation",
        effect: "read",
        description:
          "Run coupled 15-minute typical-day, 8,760-hour annual NDRC No. 650 / GB/T 2589 compliance, and 1-Hz transient simulation for a preset, saved scenario, or custom parameter overrides.",
        cli: { command: "sim run" },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const body = c.req.valid("json");
      const { baseId, config } = await resolveBaseConfig(c.env, v, body);
      const sim = runFullSimulation(config);
      return c.json(
        {
          base_id: baseId,
          config: sim.config,
          cluster_summary: sim.cluster_summary,
          kpis: sim.kpis,
          typical_day_summary: summarizeTypicalDay(sim.typical_day),
          monthly: sim.monthly,
          transients_metrics: sim.transients.metrics,
          ...(body.include_typical_day_series ? { typical_day: sim.typical_day, ldc: sim.ldc } : {}),
        },
        200,
      );
    },
  );

  // 6. Optimize PV × BESS capacity frontier (read-only compute)
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/optimize-sizing",
      summary: "Optimize direct-connected PV and BESS capacities over 8,760 hours",
      request: jsonBody(SizingInputSchema),
      responses: okJson("Recommended 2025/2030 NDRC No. 650 compliant lowest-LCOE PV × BESS capacities", z.any()),
      ...rungent({
        name: "optimize_pv_bess_sizing",
        effect: "read",
        description:
          "Sweep direct-connected PV (MWp) and BESS (MWh) capacity combinations over 8,760 hours to find the lowest-LCOE sizing passing NDRC No. 650 (2025 >=30% and 2030 >=35% green share).",
        cli: { command: "sim sizing" },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const body = c.req.valid("json");
      const { baseId, config } = await resolveBaseConfig(c.env, v, body);
      const sweep = runPvBessSizingFrontier(config, body.grid_points ?? 7);
      const compliant2025 = sweep.points
        .filter((p) => p.pass_650_2025)
        .sort((a, b) => a.lcoe_cny_kwh - b.lcoe_cny_kwh);
      const compliant2030 = sweep.points
        .filter((p) => p.pass_650_2030)
        .sort((a, b) => a.lcoe_cny_kwh - b.lcoe_cny_kwh);
      return c.json(
        {
          base_id: baseId,
          it_power_mw: sweep.it_power_mw,
          wind_capacity_mw: sweep.wind_capacity_mw,
          pv_axis_mw: sweep.pv_axis_mw,
          bess_axis_mwh: sweep.bess_axis_mwh,
          total_evaluated_points: sweep.points.length,
          compliant_2025_count: compliant2025.length,
          compliant_2030_count: compliant2030.length,
          recommended_2025: sweep.recommended_2025,
          recommended_2030: sweep.recommended_2030,
          top_2030_candidates: compliant2030.slice(0, 5),
        },
        200,
      );
    },
  );

  // 7. Generate feasibility & compliance Markdown report (read-only compute)
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/export/report",
      summary: "Generate Markdown feasibility, dual-high review, and No. 650 compliance report",
      request: jsonBody(ReportInputSchema),
      responses: okJson("Markdown engineering feasibility report and KPI summary", z.any()),
      ...rungent({
        name: "generate_feasibility_report",
        effect: "read",
        description:
          "Generate a structured Markdown engineering feasibility, GB/T 2589 dual-high energy review, and NDRC No. 650 green-direct compliance report.",
        cli: { command: "sim report" },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const body = c.req.valid("json");
      const { baseId, config } = await resolveBaseConfig(c.env, v, body);
      const markdown = exportFeasibilityMarkdown(config);
      const sim = runFullSimulation(config);
      return c.json(
        {
          base_id: baseId,
          it_power_mw: config.it_power_mw,
          kpis: sim.kpis,
          markdown,
        },
        200,
      );
    },
  );

  // 8. List saved scenarios
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/scenarios",
      summary: "List saved simulation scenarios in this workspace",
      responses: okJson("Saved simulation scenarios with KPI highlights", z.any()),
      ...rungent({
        name: "list_saved_scenarios",
        description:
          "List saved AIDC simulation scenarios and their PUE, NDRC No. 650 compliance, and LCOE metrics in this workspace.",
        cli: { command: "scenario list" },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const { results } = await c.env.DB.prepare(
        "SELECT id, tenant_id, owner_username, name, notes, config_json, kpis_json, created_at, updated_at FROM saved_scenarios WHERE tenant_id = ? ORDER BY updated_at DESC LIMIT 100",
      )
        .bind(v.tenantId)
        .all<ScenarioRow>();
      return c.json({ items: results.map(formatScenarioItem) }, 200);
    },
  );

  // 9. Get one saved scenario
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/scenarios/{scenario_id}",
      summary: "Get a saved simulation scenario by ID or name",
      request: {
        params: z.object({
          scenario_id: z.string().min(1).describe("Saved scenario ID or name."),
        }),
      },
      responses: okJson("Saved scenario configuration and full KPI summary", z.any()),
      ...rungent({
        name: "get_saved_scenario",
        description: "Get the full simulation configuration and KPI breakdown of a saved scenario.",
        resolve: { scenario_id: { op: "list_saved_scenarios" } },
        cli: { command: "scenario get", args: ["scenario_id"] },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const { scenario_id } = c.req.valid("param");
      const row = await c.env.DB.prepare(
        "SELECT id, tenant_id, owner_username, name, notes, config_json, kpis_json, created_at, updated_at FROM saved_scenarios WHERE id = ? AND tenant_id = ?",
      )
        .bind(scenario_id, v.tenantId)
        .first<ScenarioRow>();
      if (!row) {
        throw new HttpApiError(404, "scenario_not_found", `Saved scenario '${scenario_id}' not found.`);
      }
      return c.json(
        {
          ...formatScenarioItem(row),
          config: JSON.parse(row.config_json) as SimulationConfig,
          kpis: JSON.parse(row.kpis_json) as SimulationResult["kpis"],
        },
        200,
      );
    },
  );

  // 10. Save a new simulation scenario (write: effect=create, user confirmation required)
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/scenarios",
      summary: "Save a named simulation scenario to the workspace",
      request: jsonBody(SaveScenarioBodySchema),
      responses: createdJson("Saved simulation scenario record", z.any()),
      ...rungent({
        name: "save_scenario",
        description:
          "Save a named AIDC simulation scenario configuration and computed KPI snapshot to the workspace.",
        effect: "create",
        surfaces: ["agent", "mcp", "cli"],
        confirmation: {
          title: "Save simulation scenario {name}?",
          fields: [
            { key: "name", label: "Scenario name" },
            { key: "preset_id", label: "Base preset" },
            { key: "notes", label: "Notes" },
          ],
        },
        open: "/app?scenario={id}",
        cli: { command: "scenario save" },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const body = c.req.valid("json");
      const { config } = await resolveBaseConfig(c.env, v, {
        preset_id: body.preset_id,
        scenario_id: body.source_scenario_id,
        config: body.config,
      });
      const sim = runFullSimulation(config);
      const id = `scn_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      const now = new Date().toISOString();
      const notes = body.notes ?? "";

      await c.env.DB.prepare(
        `INSERT INTO saved_scenarios (id, tenant_id, owner_username, name, notes, config_json, kpis_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          id,
          v.tenantId,
          v.username,
          body.name,
          notes,
          JSON.stringify(sim.config),
          JSON.stringify(sim.kpis),
          now,
          now,
        )
        .run();

      const row: ScenarioRow = {
        id,
        tenant_id: v.tenantId,
        owner_username: v.username,
        name: body.name,
        notes,
        config_json: JSON.stringify(sim.config),
        kpis_json: JSON.stringify(sim.kpis),
        created_at: now,
        updated_at: now,
      };
      return c.json(
        {
          ...formatScenarioItem(row),
          config: sim.config,
          kpis: sim.kpis,
        },
        201,
      );
    },
  );

  // 11. Update a saved scenario (write: effect=update, user confirmation required)
  app.openapi(
    createRoute({
      method: "patch",
      path: "/api/scenarios/{scenario_id}",
      summary: "Update a saved simulation scenario",
      request: {
        params: z.object({
          scenario_id: z.string().min(1).describe("Saved scenario ID or name."),
        }),
        ...jsonBody(UpdateScenarioBodySchema),
      },
      responses: okJson("Updated scenario record", z.any()),
      ...rungent({
        name: "update_scenario",
        description:
          "Update the name, engineering notes, or simulation parameters of an existing saved scenario and recompute its KPIs.",
        effect: "update",
        surfaces: ["agent", "mcp", "cli"],
        resolve: { scenario_id: { op: "list_saved_scenarios" } },
        confirmation: {
          title: "Update saved scenario {resource_name}?",
          lookup: { path: "/api/scenarios/{scenario_id}", labelPath: "name" },
          fields: [
            { key: "name", label: "New name" },
            { key: "notes", label: "Notes" },
          ],
        },
        open: "/app?scenario={id}",
        cli: { command: "scenario update", args: ["scenario_id"] },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const { scenario_id } = c.req.valid("param");
      const body = c.req.valid("json");
      const existing = await c.env.DB.prepare(
        "SELECT id, tenant_id, owner_username, name, notes, config_json, kpis_json, created_at, updated_at FROM saved_scenarios WHERE id = ? AND tenant_id = ?",
      )
        .bind(scenario_id, v.tenantId)
        .first<ScenarioRow>();
      if (!existing) {
        throw new HttpApiError(404, "scenario_not_found", `Saved scenario '${scenario_id}' not found.`);
      }

      const prevConfig = JSON.parse(existing.config_json) as SimulationConfig;
      const nextConfig = body.config
        ? normalizeConfig({ ...prevConfig, ...body.config } as SimulationConfig)
        : prevConfig;
      const nextKpis = body.config
        ? runFullSimulation(nextConfig).kpis
        : (JSON.parse(existing.kpis_json) as SimulationResult["kpis"]);
      const nextName = body.name ?? existing.name;
      const nextNotes = body.notes ?? existing.notes;
      const now = new Date().toISOString();

      await c.env.DB.prepare(
        "UPDATE saved_scenarios SET name = ?, notes = ?, config_json = ?, kpis_json = ?, updated_at = ? WHERE id = ? AND tenant_id = ?",
      )
        .bind(
          nextName,
          nextNotes,
          JSON.stringify(nextConfig),
          JSON.stringify(nextKpis),
          now,
          scenario_id,
          v.tenantId,
        )
        .run();

      const updated: ScenarioRow = {
        ...existing,
        name: nextName,
        notes: nextNotes,
        config_json: JSON.stringify(nextConfig),
        kpis_json: JSON.stringify(nextKpis),
        updated_at: now,
      };
      return c.json(
        {
          ...formatScenarioItem(updated),
          config: nextConfig,
          kpis: nextKpis,
        },
        200,
      );
    },
  );

  // 12. Delete a saved scenario (write: effect=delete, high-risk confirmation required)
  app.openapi(
    createRoute({
      method: "delete",
      path: "/api/scenarios/{scenario_id}",
      summary: "Delete a saved simulation scenario",
      request: {
        params: z.object({
          scenario_id: z.string().min(1).describe("Saved scenario ID or name."),
        }),
      },
      responses: okJson("Deleted scenario confirmation", z.any()),
      ...rungent({
        name: "delete_scenario",
        description: "Permanently delete a saved simulation scenario from this workspace.",
        effect: "delete",
        surfaces: ["agent", "mcp", "cli"],
        resolve: { scenario_id: { op: "list_saved_scenarios" } },
        confirmation: {
          title: "Delete saved scenario {resource_name}?",
          lookup: { path: "/api/scenarios/{scenario_id}", labelPath: "name" },
          risk: "high",
        },
        cli: { command: "scenario delete", args: ["scenario_id"] },
      }),
    }),
    async (c) => {
      const v = await requireViewer(c);
      const { scenario_id } = c.req.valid("param");
      const existing = await c.env.DB.prepare(
        "SELECT id, name FROM saved_scenarios WHERE id = ? AND tenant_id = ?",
      )
        .bind(scenario_id, v.tenantId)
        .first<{ id: string; name: string }>();
      if (!existing) {
        throw new HttpApiError(404, "scenario_not_found", `Saved scenario '${scenario_id}' not found.`);
      }
      await c.env.DB.prepare("DELETE FROM saved_scenarios WHERE id = ? AND tenant_id = ?")
        .bind(scenario_id, v.tenantId)
        .run();
      return c.json({ ok: true, deleted_id: existing.id, name: existing.name }, 200);
    },
  );
}
