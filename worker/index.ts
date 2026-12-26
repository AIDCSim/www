import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { HostFetch } from "rungent";
import { ZodError } from "zod";
import {
  type ApiTokenItem,
  LOCALE_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_SEC,
  type SessionPayload,
  buildCookie,
  createPatForViewer,
  getAllCustomers,
  getSecret,
  getSessionFromRequest,
  parseCookies,
  signJson,
  toBase64Url,
  verifyJson,
  verifyPbkdf2,
  viewer,
} from "./auth";
import { HttpApiError, catalogDocument, openApi, verifyDelegation } from "./catalog";
import { type AppEnv, type Env, publicOrigin } from "./env";
import { rungentFor } from "./rungent";
import { registerSimulationRoutes } from "./simulation-routes";

const app = openApi();

const DOC_SLUGS = new Set(["workloads", "cooling", "dispatch", "building-distributed", "compliance", "agents"]);
const HUSHSIGN_OIDC_COOKIE = "aidcsim_hs_oidc";
const HUSHSIGN_OIDC_TTL_SEC = 600;

interface HushSignStatePayload {
  state: string;
  verifier: string;
  next: string;
  lang: "zh" | "en";
  exp: number;
}

function hushsignConfig(env: Env) {
  const issuer = (env.HUSHSIGN_ISSUER?.trim() || "https://hushsign.com").replace(/\/+$/, "");
  const clientId = env.HUSHSIGN_CLIENT_ID?.trim() || "aidcsim";
  return { issuer, clientId };
}

function sanitizeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/app";
  return next;
}

function generateRequestId(): string {
  const now = new Date();
  const ymd = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}`;
  const rnd = crypto.getRandomValues(new Uint8Array(3));
  const hex = Array.from(rnd, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `REQ-${ymd}-${hex}`;
}

// Canonicalize www.aidcsim.com -> aidcsim.com so cookie and assertion origin always match
app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === "www.aidcsim.com") {
    url.hostname = "aidcsim.com";
    return Response.redirect(url.toString(), 301);
  }
  c.header("Cache-Control", c.req.path.startsWith("/api/") ? "no-store" : "");
  return next();
});

// Verify Rungent-Assertion on every /api/* request carrying it
app.use("/api/*", verifyDelegation(() => app));

// Register all x-rungent OpenAPI 3.1 operations
registerSimulationRoutes(app);

// OpenAPI 3.1 catalog (behind user authentication: cookie or PAT)
app.get("/api/openapi.json", async (c) => {
  const v = await viewer(c);
  if (!v) {
    return c.json({ error: "Authentication required", code: "unauthorized" }, 401);
  }
  c.header("Cache-Control", "private, no-store");
  return c.json(catalogDocument(app).doc, 200);
});

// Health probe
app.get("/api/health", (c) => c.json({ ok: true, service: "aidcsim-www" }, 200));

// Auth endpoints (unannotated: invisible to Rungent tools)
app.get("/api/auth/me", async (c) => {
  const v = await viewer(c);
  if (!v) return c.json({ error: "unauthorized" }, 401);
  return c.json({
    user: {
      username: v.username,
      email: v.email,
      name: v.name,
      organization: v.organization,
      tenantId: v.tenantId,
      role: v.role,
    },
  });
});

app.post("/api/auth/logout", (c) => {
  const isHttps = new URL(c.req.url).protocol === "https:";
  c.header("Set-Cookie", buildCookie(SESSION_COOKIE, "", 0, isHttps));
  return c.json({ ok: true });
});

app.post("/api/auth/locale", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { locale?: string };
  const lang = body.locale === "en" ? "en" : "zh";
  const isHttps = new URL(c.req.url).protocol === "https:";
  c.header("Set-Cookie", buildCookie(LOCALE_COOKIE, lang, SESSION_TTL_SEC * 8, isHttps, false));
  return c.json({ ok: true, locale: lang });
});

app.post("/api/auth/login", async (c) => {
  let body: { account?: string; email?: string; password?: string };
  try {
    body = (await c.req.json()) as { account?: string; email?: string; password?: string };
  } catch {
    return c.json(
      { error: "invalid_json", message_zh: "请求格式错误", message_en: "Invalid request payload" },
      400,
    );
  }

  const identifier = String(body.account ?? body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!identifier || !password) {
    return c.json(
      {
        error: "missing_credentials",
        message_zh: "请输入客户账号与密码",
        message_en: "Please enter both account ID and password",
      },
      400,
    );
  }

  let matched = null;
  for (const customer of getAllCustomers(c.env)) {
    if (!customer.aliases.includes(identifier)) continue;
    if (customer.salt && customer.hash) {
      if (await verifyPbkdf2(password, customer.salt, customer.hash)) {
        matched = customer;
        break;
      }
    } else if (customer.password && customer.password === password) {
      matched = customer;
      break;
    }
  }

  if (!matched) {
    return c.json(
      {
        error: "invalid_credentials",
        message_zh: "账号或密码不正确。如尚未开通专属工作台，请先提交开通申请。",
        message_en:
          "Invalid account or password. Apply for a tailored workspace if you do not have an account yet.",
      },
      401,
    );
  }

  const now = Math.floor(Date.now() / 1000);
  const sessionToken = await signJson<SessionPayload>(
    {
      sub: matched.username,
      username: matched.username,
      email: matched.email,
      name: matched.name,
      organization: matched.organization,
      tenantId: matched.tenantId,
      role: matched.role,
      iat: now,
      exp: now + SESSION_TTL_SEC,
    },
    getSecret(c.env),
  );
  const isHttps = new URL(c.req.url).protocol === "https:";
  c.header("Set-Cookie", buildCookie(SESSION_COOKIE, sessionToken, SESSION_TTL_SEC, isHttps));
  return c.json({
    user: {
      username: matched.username,
      email: matched.email,
      name: matched.name,
      organization: matched.organization,
      tenantId: matched.tenantId,
      role: matched.role,
    },
  });
});

// Standard OpenID Connect Core 1.0 + PKCE (S256) hardware root sign-in via HushSign
app.get("/api/auth/hushsign/start", async (c) => {
  const reqUrl = new URL(c.req.url);
  const isHttps = reqUrl.protocol === "https:";
  const lang: "zh" | "en" = reqUrl.searchParams.get("lang") === "en" ? "en" : "zh";
  const next = sanitizeNext(reqUrl.searchParams.get("next"));
  const origin = publicOrigin(c.env, c.req.raw);
  const { issuer, clientId } = hushsignConfig(c.env);

  const state = toBase64Url(crypto.getRandomValues(new Uint8Array(24)));
  const verifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challengeDigest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  const challenge = toBase64Url(challengeDigest);

  const signedState = await signJson<HushSignStatePayload>(
    {
      state,
      verifier,
      next,
      lang,
      exp: Math.floor(Date.now() / 1000) + HUSHSIGN_OIDC_TTL_SEC,
    },
    getSecret(c.env),
  );

  c.header("Set-Cookie", buildCookie(HUSHSIGN_OIDC_COOKIE, signedState, HUSHSIGN_OIDC_TTL_SEC, isHttps));

  const authUrl = new URL(`${issuer}/oauth/authorize`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", `${origin}/api/auth/hushsign/callback`);
  authUrl.searchParams.set("scope", "openid profile email hardware_key");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  return c.redirect(authUrl.toString(), 302);
});

app.get("/api/auth/hushsign/callback", async (c) => {
  const reqUrl = new URL(c.req.url);
  const isHttps = reqUrl.protocol === "https:";
  const cookies = parseCookies(c.req.header("Cookie"));
  const rawStateCookie = cookies[HUSHSIGN_OIDC_COOKIE];
  c.header("Set-Cookie", buildCookie(HUSHSIGN_OIDC_COOKIE, "", 0, isHttps), { append: true });

  const statePayload = rawStateCookie
    ? await verifyJson<HushSignStatePayload>(rawStateCookie, getSecret(c.env))
    : null;
  const loginBase = statePayload?.lang === "en" ? "/en/login/" : "/login/";

  if (
    !statePayload ||
    statePayload.exp < Math.floor(Date.now() / 1000) ||
    reqUrl.searchParams.get("error") ||
    !reqUrl.searchParams.get("code") ||
    reqUrl.searchParams.get("state") !== statePayload.state
  ) {
    return c.redirect(`${loginBase}?error=hushsign_failed`, 302);
  }

  const origin = publicOrigin(c.env, c.req.raw);
  const { issuer, clientId } = hushsignConfig(c.env);
  const code = reqUrl.searchParams.get("code")!;

  try {
    const tokenRes = await fetch(`${issuer}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        code,
        redirect_uri: `${origin}/api/auth/hushsign/callback`,
        code_verifier: statePayload.verifier,
      }).toString(),
    });
    if (!tokenRes.ok) {
      return c.redirect(`${loginBase}?error=hushsign_failed`, 302);
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return c.redirect(`${loginBase}?error=hushsign_failed`, 302);
    }

    const userRes = await fetch(`${issuer}/oauth/userinfo`, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}`, Accept: "application/json" },
    });
    if (!userRes.ok) {
      return c.redirect(`${loginBase}?error=hushsign_failed`, 302);
    }
    const userInfo = (await userRes.json()) as {
      sub?: string;
      preferred_username?: string;
      email?: string;
      name?: string;
    };

    const candidates = [
      userInfo.preferred_username,
      userInfo.email,
      userInfo.email?.includes("@") ? userInfo.email.split("@")[0] : undefined,
      userInfo.sub,
    ]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim().toLowerCase());

    const matched = getAllCustomers(c.env).find((cust) =>
      candidates.some((cand) => cust.aliases.includes(cand)),
    );
    if (!matched) {
      return c.redirect(`${loginBase}?error=hushsign_unprovisioned`, 302);
    }

    const now = Math.floor(Date.now() / 1000);
    const sessionToken = await signJson<SessionPayload>(
      {
        sub: matched.username,
        username: matched.username,
        email: matched.email,
        name: matched.name,
        organization: matched.organization,
        tenantId: matched.tenantId,
        role: matched.role,
        iat: now,
        exp: now + SESSION_TTL_SEC,
      },
      getSecret(c.env),
    );
    c.header("Set-Cookie", buildCookie(SESSION_COOKIE, sessionToken, SESSION_TTL_SEC, isHttps), {
      append: true,
    });
    return c.redirect(sanitizeNext(statePayload.next), 302);
  } catch {
    return c.redirect(`${loginBase}?error=hushsign_failed`, 302);
  }
});

// Personal Access Token (PAT) management — requires browser cookie session (unannotated: agents cannot mint tokens)
app.get("/api/tokens", async (c) => {
  const v = await viewer(c);
  if (!v || v.authMethod !== "cookie") {
    return c.json({ error: "Browser session required to manage Personal Access Tokens" }, 401);
  }
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, token_prefix AS tokenPrefix, expires_at AS expiresAt, last_used_at AS lastUsedAt, created_at AS createdAt
     FROM api_tokens
     WHERE username = ? AND revoked_at IS NULL
     ORDER BY created_at DESC`,
  )
    .bind(v.username)
    .all<ApiTokenItem>();
  return c.json({ tokens: results });
});

app.post("/api/tokens", async (c) => {
  const v = await viewer(c);
  if (!v || v.authMethod !== "cookie") {
    return c.json({ error: "Browser session required to create Personal Access Tokens" }, 401);
  }
  const body = (await c.req.json().catch(() => ({}))) as {
    name?: string;
    expiresInDays?: number | null;
  };
  const name = String(body.name ?? "").trim();
  if (!name || name.length > 60) {
    return c.json({ error: "Token name must be 1–60 characters" }, 400);
  }
  const days =
    body.expiresInDays === null || body.expiresInDays === undefined
      ? null
      : Math.max(1, Math.min(3650, Math.round(Number(body.expiresInDays))));
  const created = await createPatForViewer(c.env, v, name, days);
  return c.json(created, 201);
});

app.delete("/api/tokens/:id", async (c) => {
  const v = await viewer(c);
  if (!v || v.authMethod !== "cookie") {
    return c.json({ error: "Browser session required to revoke Personal Access Tokens" }, 401);
  }
  const id = c.req.param("id");
  await c.env.DB.prepare(
    "UPDATE api_tokens SET revoked_at = datetime('now') WHERE id = ? AND username = ?",
  )
    .bind(id, v.username)
    .run();
  return c.json({ ok: true });
});

// Enterprise Access Application Form endpoint
app.post("/api/access-request", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json(
      { error: "invalid_json", message_zh: "申请表单格式错误", message_en: "Invalid form payload" },
      400,
    );
  }

  const name = String(body.name ?? "").trim();
  const organization = String(body.organization ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const phone = String(body.phone ?? "").trim();
  const scaleMw = String(body.scale_mw ?? "").trim();
  const region = String(body.region ?? "").trim();
  const notes = String(body.notes ?? "").trim().slice(0, 2000);

  if (!name || !organization || !phone) {
    return c.json(
      {
        error: "missing_fields",
        message_zh: "请完整填写联系人姓名、企业/机构名称与联系方式",
        message_en: "Please complete contact name, organization, and phone/contact details.",
      },
      400,
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json(
      {
        error: "invalid_email",
        message_zh: "请输入有效的工作邮箱地址",
        message_en: "Please enter a valid work email address.",
      },
      400,
    );
  }
  if (!scaleMw) {
    return c.json(
      {
        error: "missing_scale",
        message_zh: "请选择规划算力规模",
        message_en: "Please select your target IT power scale.",
      },
      400,
    );
  }

  const requestId = generateRequestId();
  const record = {
    requestId,
    submittedAt: new Date().toISOString(),
    name,
    organization,
    email,
    phone,
    scale_mw: scaleMw,
    region,
    notes,
  };
  console.log("[AIDCSIM_ACCESS_REQUEST]", JSON.stringify(record));

  if (c.env.APPLICATION_WEBHOOK_URL) {
    try {
      await fetch(c.env.APPLICATION_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
    } catch (err) {
      console.error("[AIDCSIM_WEBHOOK_ERROR]", String(err));
    }
  }

  return c.json(
    {
      ok: true,
      requestId,
      message_zh: `申请已提交（编号 ${requestId}）。我们将在 1 个工作日内联系您完成专属模型与界面定制，并通过邮箱发放独立登录账号。`,
      message_en: `Application received (${requestId}). Our engineering team will reach out within 1 business day to configure your tailored workspace and issue credentials.`,
    },
    201,
  );
});

app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

// In-process host fetch for Rungent delegated API calls
const hostContext = {
  waitUntil() {},
  passThroughOnException() {},
  props: {},
} as unknown as ExecutionContext;
export const hostFetch = (env: Env): HostFetch => (request) => app.fetch(request, env, hostContext);

// Route Rungent assistant & MCP sessions through Durable Object pool (full CPU allowance + persistent MCP session state)
const SESSION_OBJECTS = 8;
const toSession = async (c: Context<AppEnv>) => {
  if (!c.env.RUNGENT) {
    const origin = publicOrigin(c.env, c.req.raw);
    const rg = await rungentFor(c.env, hostFetch(c.env), origin);
    return rg.fetch(c.req.raw, c.executionCtx);
  }
  const credential = c.req.header("authorization") ?? c.req.header("cookie") ?? "anonymous";
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(credential)),
  );
  const stub = c.env.RUNGENT.get(c.env.RUNGENT.idFromName(`rungent-${digest[0] % SESSION_OBJECTS}`));
  return stub.fetch(c.req.raw);
};

app.all("/rungent/*", toSession);
app.all("/mcp", toSession);

const serveRungentDoc = async (c: Context<AppEnv>) => {
  const origin = publicOrigin(c.env, c.req.raw);
  const rg = await rungentFor(c.env, hostFetch(c.env), origin);
  return rg.fetch(c.req.raw, c.executionCtx);
};
for (const path of [
  "/skill.md",
  "/llms.txt",
  "/.well-known/rungent-keys.json",
  "/.well-known/oauth-protected-resource/*",
  "/.well-known/oauth-protected-resource",
]) {
  app.all(path, serveRungentDoc);
}

// Legacy URL redirects, login redirect, /app auth gate, and static assets
app.all("*", async (c) => {
  const request = c.req.raw;
  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === "/zh" || pathname === "/zh/") {
    return Response.redirect(new URL("/", url).toString(), 301);
  }
  if (pathname.startsWith("/zh/")) {
    return Response.redirect(new URL(pathname.slice(3) || "/", url).toString(), 301);
  }
  if (
    pathname === "/self-host" ||
    pathname === "/self-host/" ||
    pathname === "/docs/self-host" ||
    pathname === "/docs/self-host/"
  ) {
    return Response.redirect(new URL("/docs/agents/", url).toString(), 301);
  }
  if (pathname === "/en/docs/self-host" || pathname === "/en/docs/self-host/") {
    return Response.redirect(new URL("/en/docs/agents/", url).toString(), 301);
  }
  const bareSlug = pathname.replace(/^\/|\/$/g, "");
  if (DOC_SLUGS.has(bareSlug)) {
    return Response.redirect(new URL(`/docs/${bareSlug}/`, url).toString(), 301);
  }

  // Login pages: redirect straight to /app if already signed in
  if (
    pathname === "/login" ||
    pathname === "/login/" ||
    pathname === "/en/login" ||
    pathname === "/en/login/"
  ) {
    const session = await getSessionFromRequest(request, c.env);
    if (session) {
      const nextPath = sanitizeNext(url.searchParams.get("next"));
      return Response.redirect(new URL(nextPath, url).toString(), 302);
    }
    const target = pathname.startsWith("/en/") ? "/en/login/" : "/login/";
    const res = await c.env.ASSETS.fetch(new Request(new URL(target, url), request));
    const headers = new Headers(res.headers);
    headers.set("Cache-Control", "no-store");
    return new Response(res.body, { status: res.status, headers });
  }

  // Protected multi-tenant simulator routes (/app and /app/*)
  if (pathname === "/app" || pathname.startsWith("/app/")) {
    const session = await getSessionFromRequest(request, c.env);
    const isStaticAsset = /\.(js|css|svg|png|jpg|jpeg|webp|woff2|ico|json|map)$/i.test(pathname);
    if (!session) {
      if (isStaticAsset) {
        return c.json({ error: "unauthorized" }, 401);
      }
      const referer = request.headers.get("Referer") || "";
      const loginBase = referer.includes("/en/") ? "/en/login" : "/login";
      const redirectUrl = new URL(loginBase, url);
      redirectUrl.searchParams.set("next", pathname + url.search);
      return Response.redirect(redirectUrl.toString(), 302);
    }

    if (pathname === "/app" || pathname === "/app/") {
      const res = await c.env.ASSETS.fetch(new Request(new URL("/app/", url), request));
      const headers = new Headers(res.headers);
      headers.set("Cache-Control", "private, no-store");
      return new Response(res.body, { status: res.status, headers });
    }

    const assetRes = await c.env.ASSETS.fetch(request);
    if (assetRes.status === 404 && !isStaticAsset) {
      const fallback = await c.env.ASSETS.fetch(new Request(new URL("/app/", url), request));
      const headers = new Headers(fallback.headers);
      headers.set("Cache-Control", "private, no-store");
      return new Response(fallback.body, { status: fallback.status, headers });
    }
    return assetRes;
  }

  return c.env.ASSETS.fetch(request);
});

app.onError((err, c) => {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const field = String(first?.path[first.path.length - 1] ?? "input");
    return c.json(
      {
        error: `${field}: ${first?.message ?? "Invalid input"}`,
        code: `invalid_${field}`,
        issues: err.issues,
      },
      400,
    );
  }
  if (err instanceof HttpApiError) {
    return c.json({ error: err.message, code: err.code }, err.status);
  }
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }
  console.error("[AIDCSIM_WORKER_ERROR]", err);
  return c.json({ error: "Internal server error" }, 500);
});

// Pre-build and validate the OpenAPI 3.1 + x-rungent catalog at module startup
catalogDocument(app);

export default app;
