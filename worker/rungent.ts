import {
  type HostFetch,
  type ModelEndpoint,
  type ModelSettings,
  type Rungent,
  SqlStore,
  createRungent,
} from "rungent";
import type { Identity } from "rungent/catalog";
import { importSigningKey } from "rungent/delegation";
import { type Knowledge, createKnowledge } from "rungent/knowledge";
import type { SqlDriver } from "rungent/sql";
import { d1Driver } from "rungent/sql/d1";
import { HARDWARE_PROFILES } from "../app/src/engine/presets";
import { resolveTenantWorkspace } from "../app/src/tenants/registry";
import { SITE_DOCS } from "./docs.generated";
import { type Env, publicOrigin } from "./env";

const SKILL_GUIDE = `# AIDCSim

AIDCSim is a cloud-hosted engineering co-simulation platform for **0.1–200 MW** AI data centers, covering both greenfield centralized campuses (\`centralized_campus\`) and urban building-distributed computing centers (\`building_distributed\`):
coupling 4-class GPU cluster workloads (including \`rtx_pro_6000d\`), liquid/air cooling thermodynamics and dynamic PUE / ISO/IEC 30134-6 ERE waste-heat recovery, existing 10kV building transformer headroom reuse, direct-connected PV/BIPV/wind/BESS/TES dispatch, Jiangsu TOU/Spot and urban commercial TOU markets, 1-Hz micro-transient ramp damping, and NDRC No. 650 / GB/T 2589 compliance.

Authenticate with a workspace Personal Access Token (\`aidcsim_pat_...\`, generated from the
**Connect** panel inside the \`/app\` assistant dock after signing in at \`/login/\`) as
\`Authorization: Bearer <token>\`. New organizations can request a tailored tenant workspace at
\`https://aidcsim.com/apply/\`. Full documentation bundle: \`https://aidcsim.com/llms-full.txt\`.`;

function buildInstructions(identity: Identity): string {
  const ws = resolveTenantWorkspace(identity.tenant);
  const presetLines = ws.presets.map(
    (p) =>
      `- ${p.id}: ${p.name_zh} / ${p.name_en} (IT ${p.config.it_power_mw} MW, GPU ${p.config.gpu_arch}, cooling ${p.config.cooling_type}, PV ${p.config.pv_capacity_mw} MWp, Wind ${p.config.wind_capacity_mw} MW, BESS ${p.config.bess_power_mw} MW / ${p.config.bess_energy_mwh} MWh, TES ${p.config.tes_capacity_mwh_th} MWh_th, strategy ${p.config.dispatch_strategy})`,
  );
  const hwLines = Object.values(HARDWARE_PROFILES).map(
    (h) =>
      `- ${h.id}: ${h.name_zh} (${h.server_peak_kw} kW/server, ${h.rack_density_kw} kW/rack, idle ${Math.round(h.idle_power_ratio * 100)}%)`,
  );

  return [
    `You are the AIDCSim engineering assistant inside the "${ws.titleZh}" (${ws.titleEn}) workspace for tenant "${ws.id}" (${ws.customerNameZh}).`,
    "",
    "WORKSPACE PRESETS (pass `preset_id` plus optional `config` overrides to `run_simulation`, `optimize_pv_bess_sizing`, `generate_feasibility_report`, or `save_scenario`):",
    ...presetLines,
    "",
    "GPU HARDWARE ARCHITECTURES (`gpu_arch`):",
    ...hwLines,
    "",
    "DOMAIN & REGULATORY FACTS:",
    "- NDRC / NEA No. 650 (发改能源〔2025〕650号文) green-power direct-connection compliance requires all three thresholds simultaneously: (1) renewable self-use of generation `self_use_of_gen_pct >= 60%`, (2) green share of total facility electricity `green_share_of_load_pct >= 30%` for 2025 (`>= 35%` for 2030), and (3) surplus grid export of generation `export_of_gen_pct <= 20%`.",
    "- GB/T 2589 energy conservation review ('两高' / 能评) converts annual facility electricity at `0.1229 tce/MWh` (equivalent coal, 当量值) and `0.298 tce/MWh` (primary value, 等价值). Equivalent consumption `< 10,000 tce` falls under municipal review; `>= 10,000 tce` requires provincial NDRC review.",
    "- Building-distributed mode (`site_topology: \"building_distributed\"`, 0.1–10 MW) models embedded AI rooms inside office/commercial towers sharing existing 10kV transformer headroom (`building_transformer_mw` minus daytime `building_base_load_mw`), `rtx_pro_6000d` edge clusters, `urban_commercial_tou` pricing, multi-building VPP aggregation (`building_count`), and ISO/IEC 30134-6 liquid waste-heat recovery (`heat_recovery_enabled`, reporting `annual_ere = (E_total - E_heat_reuse) / E_IT`).",
    "- Economic fields ending in `_wan_cny` are in units of 10,000 CNY (万元); `lcoe_cny_kwh` is net levelized electricity cost in CNY/kWh (元/kWh).",
    "- Studio views addressable via `/app?tab=<tab>`: `twin` (3D Digital Twin & Sankey), `typical` (15-min Typical Day), `annual` (8,760h Annual & Compliance), `dr` (Demand Response & 1Hz Transients), `sizing` (PV × BESS Optimizer), `research` (Equations & Policies).",
    "- CITATIONS: Every technical claim or formula taken from documentation or policy search hits must carry its `[n]` citation marker.",
  ].join("\n");
}

export function modelSettingsFor(env: Env): ModelSettings {
  const customJson = env.RUNGENT_MODELS?.trim();
  if (customJson) {
    return JSON.parse(customJson) as ModelSettings;
  }

  const tfKey = env.TOKENFACT_API_KEY?.trim();
  if (tfKey) {
    const baseURL = (env.TOKENFACT_BASE_URL?.trim() || "https://tf.saidc.cn/v1").replace(
      /\/+$/,
      "",
    );
    const chain: ModelEndpoint[] = [
      {
        id: "tokenfact:deepseek-chat",
        provider: "openai-compatible",
        baseURL,
        model: "deepseek-chat",
        apiKey: tfKey,
        temperature: 0.2,
      },
      {
        id: "tokenfact:qwen4-35b-a3b",
        provider: "openai-compatible",
        baseURL,
        model: "qwen4-35b-a3b",
        apiKey: tfKey,
        vision: true,
        temperature: 0.2,
        providerOptions: { "openai-compatible": { enable_thinking: false } },
        thinking: {
          on: { "openai-compatible": { enable_thinking: true } },
          off: { "openai-compatible": { enable_thinking: false } },
        },
      },
      {
        id: "tokenfact:kimi-k2.5",
        provider: "openai-compatible",
        baseURL,
        model: "kimi-k2.5",
        apiKey: tfKey,
      },
    ];
    return { chain, thinking: { default: "off", userSwitch: true } };
  }

  const dsKey = env.DASHSCOPE_API_KEY?.trim();
  if (dsKey) {
    return {
      chain: ["qwen3.7-flash", "deepseek-v4.1-flash"].map(
        (model): ModelEndpoint => ({
          id: `dashscope:${model}`,
          provider: "dashscope",
          model,
          apiKey: dsKey,
          vision: true,
          temperature: 0.2,
        }),
      ),
      thinking: { default: "off", userSwitch: true },
    };
  }

  return { chain: [] };
}

async function docsHash(): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(SITE_DOCS));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function indexDocsIfChanged(driver: SqlDriver, knowledge: Knowledge): Promise<void> {
  if (SITE_DOCS.length === 0) return;
  const hash = await docsHash();
  const rows = await driver.query<{ value: string }>(
    "SELECT value FROM site_meta WHERE key = 'docs_hash'",
  );
  if (rows[0]?.value === hash) return;
  await knowledge.migrate();
  await knowledge.ingest("docs", SITE_DOCS);
  const current = new Set(SITE_DOCS.map((d) => d.id));
  const stale = await driver.query<{ id: string }>(
    "SELECT id FROM rungent_knowledge_documents WHERE collection = 'docs'",
  );
  const gone = stale.map((r) => r.id).filter((id) => !current.has(id));
  if (gone.length > 0) await knowledge.remove("docs", gone);
  await driver.query(
    "INSERT INTO site_meta (key, value) VALUES ('docs_hash', $1) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    [hash],
  );
}

const INDEX_RETRY_MS = 10 * 60 * 1000;
let built:
  | {
      key: string;
      db: D1Database;
      rungent: Rungent;
      driver: SqlDriver;
      knowledge: Knowledge;
    }
  | undefined;
let indexed = false;
let indexRetryAt = 0;

async function ensureDocsIndexed(driver: SqlDriver, knowledge: Knowledge): Promise<void> {
  const now = Date.now();
  if (indexed || now < indexRetryAt) return;
  try {
    await indexDocsIfChanged(driver, knowledge);
    indexed = true;
  } catch (err) {
    indexRetryAt = now + INDEX_RETRY_MS;
    console.error("AIDCSim docs knowledge indexing deferred:", err);
  }
}

/**
 * Builds or reuses the isolate's Rungent runtime. Only a settled instance is cached across
 * requests so workerd never cancels a shared pending promise.
 */
export async function rungentFor(
  env: Env,
  hostFetch: HostFetch,
  requestOrigin?: string,
): Promise<Rungent> {
  const origin = requestOrigin ?? publicOrigin(env);
  const parsedJwk = JSON.parse(env.RUNGENT_SIGNING_KEY) as JsonWebKey & { kid: string };
  const cacheKey = `${origin}|${parsedJwk.kid}|${parsedJwk.x ?? ""}|${Boolean(env.TOKENFACT_API_KEY)}|${Boolean(env.DASHSCOPE_API_KEY)}`;
  if (built?.key === cacheKey && built.db === env.DB) {
    await ensureDocsIndexed(built.driver, built.knowledge);
    return built.rungent;
  }
  indexed = false;
  indexRetryAt = 0;

  const driver = d1Driver(env.DB);
  const knowledge = createKnowledge({ driver });
  const signingKey = await importSigningKey(parsedJwk);
  const instance = createRungent({
    name: "AIDCSim Assistant",
    url: origin,
    product: {
      name: "AIDCSim",
      summary:
        "Engineering co-simulation platform for 1–200 MW AI data centers: GPU load curves, liquid/air cooling PUE, direct-connected PV/wind/BESS/TES LP dispatch, Jiangsu power markets, 1-Hz transients, and NDRC No. 650 / GB/T 2589 compliance.",
    },
    host: {
      origin,
      openapi: "/api/openapi.json",
      fetch: hostFetch,
    },
    signingKey,
    secret: env.RUNGENT_SECRET,
    store: new SqlStore(driver),
    models: modelSettingsFor(env),
    sources: [knowledge.source({ collections: () => ["docs"] })],
    instructions: (identity) => buildInstructions(identity),
    skill: {
      name: "aidcsim",
      guide: SKILL_GUIDE,
      cli: { command: "rungent-cli", package: "@rungent/cli" },
    },
    limits: { maxSteps: 10, runTimeoutSeconds: 180, contextTokens: 32_000 },
  });

  await instance.migrate().catch(() => instance.migrate());
  await ensureDocsIndexed(driver, knowledge);
  built = { key: cacheKey, db: env.DB, rungent: instance, driver, knowledge };
  return instance;
}
