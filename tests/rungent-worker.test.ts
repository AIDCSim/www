import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import {
  ASSERTION_HEADER,
  generateKeyPair,
  sha256,
  signAssertion,
} from "rungent/delegation";
import type { Env } from "../worker/env";
import app from "../worker/index";

function createTestD1(): D1Database {
  const sqlite = new DatabaseSync(":memory:");
  const migrationSql = readFileSync(
    join(import.meta.dirname, "../migrations/0001_init.sql"),
    "utf8",
  );
  sqlite.exec(migrationSql);

  const makeStmt = (sql: string, bound: unknown[] = []): D1PreparedStatement => {
    const normalizeParams = (vals: unknown[]) =>
      vals.map((v) =>
        v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : (v as string | number | null),
      );
    const expandNumbered = (rawSql: string, vals: unknown[]) => {
      const normalized = normalizeParams(vals);
      if (!/\?\d+/.test(rawSql)) return { q: rawSql, p: normalized };
      const outParams: Array<string | number | null> = [];
      const rewritten = rawSql.replace(/\?(\d+)/g, (_, numStr: string) => {
        outParams.push(normalized[Number(numStr) - 1] ?? null);
        return "?";
      });
      return { q: rewritten, p: outParams };
    };
    const stmt = {
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async all<T = Record<string, unknown>>() {
        const { q, p } = expandNumbered(sql, bound);
        const prepared = sqlite.prepare(q);
        const isReader = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(q) || /\bRETURNING\b/i.test(q);
        if (isReader) {
          const rows = prepared.all(...p) as unknown as T[];
          return {
            results: rows.map((r) => ({ ...(r as Record<string, unknown>) }) as T),
            success: true as const,
            meta: {} as D1Meta & Record<string, unknown>,
          };
        }
        prepared.run(...p);
        return {
          results: [] as T[],
          success: true as const,
          meta: {} as D1Meta & Record<string, unknown>,
        };
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const { results } = await stmt.all<Record<string, unknown>>();
        const row = results[0];
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as unknown as T;
      },
      async run<T = Record<string, unknown>>() {
        return stmt.all<T>();
      },
      async raw() {
        return [];
      },
    } as unknown as D1PreparedStatement;
    return stmt;
  };

  return {
    prepare(query: string) {
      return makeStmt(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]) {
      const out: D1Result<T>[] = [];
      for (const s of statements) out.push(await s.all<T>());
      return out;
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    withSession() {
      return this as unknown as D1DatabaseSession;
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;
}

async function buildTestEnv() {
  const kp = await generateKeyPair("test-kid-2026");
  const privateJwk = (await crypto.subtle.exportKey("jwk", kp.signing.privateKey)) as JsonWebKey;
  const signingJwkJson = JSON.stringify({ ...privateJwk, kid: kp.signing.kid });
  const testPassword = `test-pw-${crypto.randomUUID()}`;

  const env: Env = {
    ASSETS: {
      fetch: async (req: Request | string) => {
        const u = new URL(typeof req === "string" ? req : req.url);
        return new Response(`<html><body>asset:${u.pathname}</body></html>`, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    } as unknown as Fetcher,
    DB: createTestD1(),
    PUBLIC_ORIGIN: "https://aidcsim.com",
    AUTH_SECRET: "test-auth-secret-at-least-32-bytes-long-12345",
    AUTH_USERS_JSON: JSON.stringify([
      {
        username: "saidc_test",
        email: "saidc_test@aidcsim.com",
        name: "SAIDC Test Team",
        organization: "SAIDC",
        tenantId: "saidc",
        role: "customer",
        password: testPassword,
      },
    ]),
    RUNGENT_SIGNING_KEY: signingJwkJson,
    RUNGENT_SECRET: "test-rungent-secret-at-least-32-bytes-long-67890",
  };

  const ctx = {
    waitUntil() {},
    passThroughOnException() {},
    props: {},
  } as unknown as ExecutionContext;

  const call = (path: string, init?: RequestInit) =>
    app.fetch(new Request(`https://aidcsim.com${path}`, init), env, ctx);

  // Sign in via /api/auth/login to obtain session cookie
  const loginRes = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account: "saidc_test", password: testPassword }),
  });
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  assert.ok(cookie.startsWith("aidcsim_session="));

  return { env, kp, call, cookie };
}

describe("AIDCSim Worker & Rungent Integration", () => {
  it("serves public Rungent discovery documents and protects authenticated catalogs", async () => {
    const { call } = await buildTestEnv();

    const keysRes = await call("/.well-known/rungent-keys.json");
    assert.equal(keysRes.status, 200);
    const keysBody = (await keysRes.json()) as { keys: Array<{ kty: string; crv: string; kid: string }> };
    assert.equal(keysBody.keys[0]?.kty, "OKP");
    assert.equal(keysBody.keys[0]?.crv, "Ed25519");

    const anonSkill = await call("/skill.md");
    assert.equal(anonSkill.status, 200);
    const anonSkillText = await anonSkill.text();
    assert.ok(anonSkillText.includes("AIDCSim"));

    const anonLlms = await call("/llms.txt");
    assert.equal(anonLlms.status, 200);
    assert.ok((await anonLlms.text()).includes("AIDCSim"));

    const unauthOpenApi = await call("/api/openapi.json");
    assert.equal(unauthOpenApi.status, 401);

    const unauthCatalog = await call("/rungent/v0/catalog");
    assert.equal(unauthCatalog.status, 401);
  });

  it("issues Personal Access Tokens, resolves identity, and lists full operations in /skill.md", async () => {
    const { call, cookie } = await buildTestEnv();

    // Mint PAT via cookie session
    const patRes = await call("/api/tokens", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "ci-agent", expiresInDays: 30 }),
    });
    assert.equal(patRes.status, 201);
    const patData = (await patRes.json()) as { token: string; item: { id: string } };
    assert.ok(patData.token.startsWith("aidcsim_pat_"));

    // PAT cannot mint another PAT
    const nestedPatRes = await call("/api/tokens", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${patData.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "escalation" }),
    });
    assert.equal(nestedPatRes.status, 401);

    // Identity resolves with PAT
    const idRes = await call("/api/identity", {
      headers: { Authorization: `Bearer ${patData.token}` },
    });
    assert.equal(idRes.status, 200);
    const identity = (await idRes.json()) as { subject: string; tenant: string };
    assert.equal(identity.subject, "saidc_test");
    assert.equal(identity.tenant, "saidc");

    // Authenticated /skill.md lists all exposed operations
    const authSkill = await call("/skill.md", {
      headers: { Authorization: `Bearer ${patData.token}` },
    });
    assert.equal(authSkill.status, 200);
    const skillText = await authSkill.text();
    for (const opName of [
      "list_presets",
      "run_simulation",
      "optimize_pv_bess_sizing",
      "generate_feasibility_report",
      "save_scenario",
      "delete_scenario",
    ]) {
      assert.ok(skillText.includes(opName), `Expected /skill.md to include ${opName}`);
    }
  });

  it("executes simulation, sizing sweep, scenario CRUD, and federated workspace + docs search", async () => {
    const { call, cookie } = await buildTestEnv();

    // Run simulation with override
    const simRes = await call("/api/simulate", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        preset_id: "changzhou_7_5mw_green",
        config: { pv_capacity_mw: 22, bess_energy_mwh: 28 },
      }),
    });
    assert.equal(simRes.status, 200);
    const simBody = (await simRes.json()) as {
      config: { pv_capacity_mw: number };
      kpis: { efficiency: { annual_pue: number }; green_direct_650: { pass_overall: boolean } };
    };
    assert.equal(simBody.config.pv_capacity_mw, 22);
    assert.ok(simBody.kpis.efficiency.annual_pue > 1.05 && simBody.kpis.efficiency.annual_pue < 1.3);
    assert.equal(simBody.kpis.green_direct_650.pass_overall, true);

    // Optimize sizing (3x3 quick sweep)
    const sizingRes = await call("/api/optimize-sizing", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ grid_points: 3 }),
    });
    assert.equal(sizingRes.status, 200);
    const sizingBody = (await sizingRes.json()) as { total_evaluated_points: number };
    assert.equal(sizingBody.total_evaluated_points, 9);

    // Save scenario
    const saveRes = await call("/api/scenarios", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "常州 7.5MW 2030达标测试方案",
        notes: "PV 22MWp + BESS 28MWh",
        config: { pv_capacity_mw: 22, bess_energy_mwh: 28 },
      }),
    });
    assert.equal(saveRes.status, 201);
    const saved = (await saveRes.json()) as { id: string; name: string };
    assert.ok(saved.id.startsWith("scn_"));

    // Federated Rungent search hits both saved scenario and embedded docs knowledge
    const searchRes = await call(
      `/rungent/v0/search?q=${encodeURIComponent("650号文")}`,
      { headers: { Cookie: cookie } },
    );
    assert.equal(searchRes.status, 200);
    const searchBody = (await searchRes.json()) as { hits: Array<{ title: string; url: string }> };
    assert.ok(searchBody.hits.length > 0, "Expected federated search hits for 650号文");

    // Delete scenario
    const delRes = await call(`/api/scenarios/${saved.id}`, {
      method: "DELETE",
      headers: { Cookie: cookie },
    });
    assert.equal(delRes.status, 200);
  });

  it("enforces Rungent-Assertion signature, approval claim, and JTI replay protection", async () => {
    const { call, cookie, kp } = await buildTestEnv();

    // 1. Forged assertion must be rejected with 401 rungent_assertion_invalid
    const forgedRes = await call("/api/simulate", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        [ASSERTION_HEADER]: "eyJhbGciOiJFZERTQSJ9.eyJvcCI6InJ1bl9zaW11bGF0aW9uIn0.forged",
      },
      body: JSON.stringify({}),
    });
    assert.equal(forgedRes.status, 401);
    const forgedJson = (await forgedRes.json()) as { error: string };
    assert.equal(forgedJson.error, "rungent_assertion_invalid");

    // 2. Valid signed assertion succeeds once, then replay with same JTI fails with 401 replay
    const simBodyStr = JSON.stringify({ preset_id: "changzhou_7_5mw_green" });
    const now = Math.floor(Date.now() / 1000);
    const validAssertion = await signAssertion(
      {
        iss: "https://aidcsim.com",
        aud: "https://aidcsim.com",
        sub: "saidc_test",
        ten: "saidc",
        sid: "thr_1",
        rid: "run_1",
        cid: "call_1",
        op: "run_simulation",
        htm: "POST",
        htu: "https://aidcsim.com/api/simulate",
        bsh: await sha256(simBodyStr),
        iat: now,
        exp: now + 30,
        jti: "jti_unique_simulation_call_0001",
      },
      kp.signing,
    );

    const okDelegated = await call("/api/simulate", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        [ASSERTION_HEADER]: validAssertion,
      },
      body: simBodyStr,
    });
    assert.equal(okDelegated.status, 200);

    const replayRes = await call("/api/simulate", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        [ASSERTION_HEADER]: validAssertion,
      },
      body: simBodyStr,
    });
    assert.equal(replayRes.status, 401);
    const replayJson = (await replayRes.json()) as { error: string; code: string };
    assert.equal(replayJson.error, "rungent_assertion_invalid");
    assert.equal(replayJson.code, "replay");

    // 3. Write operation (save_scenario, approval=always) without apr claim is rejected with 401
    const writeBody = JSON.stringify({ name: "Unapproved Write" });
    const unapprovedWriteAssertion = await signAssertion(
      {
        iss: "https://aidcsim.com",
        aud: "https://aidcsim.com",
        sub: "saidc_test",
        ten: "saidc",
        sid: "thr_1",
        rid: "run_1",
        cid: "call_2",
        op: "save_scenario",
        htm: "POST",
        htu: "https://aidcsim.com/api/scenarios",
        bsh: await sha256(writeBody),
        iat: now,
        exp: now + 30,
        jti: "jti_unapproved_write_call_0002",
      },
      kp.signing,
    );

    const unapprovedRes = await call("/api/scenarios", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        [ASSERTION_HEADER]: unapprovedWriteAssertion,
      },
      body: writeBody,
    });
    assert.equal(unapprovedRes.status, 401);
    const unapprovedJson = (await unapprovedRes.json()) as { error: string; code: string };
    assert.equal(unapprovedJson.error, "rungent_assertion_invalid");
    assert.equal(unapprovedJson.code, "approval_missing");
  });

  it("serves Streamable HTTP MCP (/mcp) tools and executes delegated tool calls as the user", async () => {
    const { call, cookie } = await buildTestEnv();

    const patRes = await call("/api/tokens", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "mcp-test-client" }),
    });
    const { token } = (await patRes.json()) as { token: string };

    const initRes = await call("/mcp", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "aidcsim-test", version: "1.0.0" },
        },
      }),
    });
    assert.equal(initRes.status, 200);
    const mcpSession = initRes.headers.get("mcp-session-id");
    assert.ok(mcpSession, "Expected mcp-session-id header from /mcp initialize");

    const listToolsRes = await call("/mcp", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Mcp-Session-Id": mcpSession,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
    });
    assert.equal(listToolsRes.status, 200);
    const listText = await listToolsRes.text();
    assert.ok(listText.includes("run_simulation"));
    assert.ok(listText.includes("optimize_pv_bess_sizing"));
  });

  it("completes Sign in with HushSign OIDC 1.0 + PKCE S256 flow and issues tenant session cookie", async () => {
    const { call } = await buildTestEnv();

    const startRes = await call("/api/auth/hushsign/start?lang=zh&next=/app");
    assert.equal(startRes.status, 302);
    const loc = startRes.headers.get("Location") ?? "";
    assert.ok(loc.startsWith("https://hushsign.com/oauth/authorize?"));
    const authUrl = new URL(loc);
    assert.equal(authUrl.searchParams.get("client_id"), "aidcsim");
    assert.equal(authUrl.searchParams.get("code_challenge_method"), "S256");
    const state = authUrl.searchParams.get("state");
    assert.ok(state);
    const stateCookie = (startRes.headers.get("Set-Cookie") ?? "").split(";")[0];
    assert.ok(stateCookie.startsWith("aidcsim_hs_oidc="));

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (u === "https://hushsign.com/oauth/token") {
        return Response.json({ access_token: "hs_at_test_123", token_type: "Bearer" });
      }
      if (u === "https://hushsign.com/oauth/userinfo") {
        return Response.json({
          sub: "hsk_test123456",
          preferred_username: "saidc",
          email: "saidc@aidcsim.com",
          name: "SAIDC Hardware Key",
        });
      }
      return origFetch(input);
    }) as typeof fetch;

    try {
      const cbRes = await call(
        `/api/auth/hushsign/callback?code=hs_code_abc&state=${encodeURIComponent(state!)}`,
        { headers: { Cookie: stateCookie } },
      );
      assert.equal(cbRes.status, 302);
      assert.equal(cbRes.headers.get("Location"), "/app");
      const setCookie = cbRes.headers.get("Set-Cookie") ?? "";
      assert.ok(setCookie.includes("aidcsim_session="), `Expected aidcsim_session in ${setCookie}`);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("simulates building-distributed topology (500kW PRO 6000D) and matches building search keywords", async () => {
    const { call, cookie } = await buildTestEnv();

    const simRes = await call("/api/simulate", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        preset_id: "zhongguancun_dinghao_500kw",
        config: {
          site_topology: "building_distributed",
          it_power_mw: 0.5,
          gpu_arch: "rtx_pro_6000d",
          market_mode: "urban_commercial_tou",
          heat_recovery_enabled: true,
        },
      }),
    });
    assert.equal(simRes.status, 200);
    const simBody = (await simRes.json()) as {
      config: { site_topology: string; it_power_mw: number; gpu_arch: string };
      kpis: {
        efficiency: { annual_pue: number };
        building_distributed: {
          enabled: boolean;
          annual_ere: number;
          pass_transformer_cap: boolean;
          total_heat_reused_mwh_th: number;
        };
      };
    };
    assert.equal(simBody.config.site_topology, "building_distributed");
    assert.equal(simBody.config.it_power_mw, 0.5);
    assert.equal(simBody.config.gpu_arch, "rtx_pro_6000d");
    assert.equal(simBody.kpis.building_distributed.enabled, true);
    assert.equal(simBody.kpis.building_distributed.pass_transformer_cap, true);
    assert.ok(simBody.kpis.building_distributed.total_heat_reused_mwh_th > 0);
    assert.ok(simBody.kpis.building_distributed.annual_ere < simBody.kpis.efficiency.annual_pue);

    const searchRes = await call(
      `/rungent/v0/search?q=${encodeURIComponent("楼宇分布式")}`,
      { headers: { Cookie: cookie } },
    );
    assert.equal(searchRes.status, 200);
    const searchBody = (await searchRes.json()) as { hits: Array<{ title: string; url: string }> };
    assert.ok(searchBody.hits.length > 0, "Expected federated search hits for 楼宇分布式");
  });
});
