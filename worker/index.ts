/// <reference types="@cloudflare/workers-types" />

export interface Env {
  ASSETS: Fetcher;
  AUTH_SECRET?: string;
  AUTH_USERS_JSON?: string;
  APPLICATION_WEBHOOK_URL?: string;
}

interface SessionPayload {
  sub: string;
  username: string;
  email: string;
  name: string;
  organization: string;
  tenantId: string;
  role: string;
  iat: number;
  exp: number;
}

interface CustomerAccount {
  username: string;
  aliases: string[];
  email: string;
  name: string;
  organization: string;
  tenantId: string;
  role: string;
  salt?: string;
  hash?: string;
  password?: string; // only used when provided via Cloudflare Secret AUTH_USERS_JSON
}

const SESSION_COOKIE = "aidcsim_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const DEFAULT_FALLBACK_SECRET = "aidcsim-edge-session-v1-4c9a2e71f8b60d3a5e9c1b7f2a4d8e60";

// Provisioned customer tenants (only salted PBKDF2-SHA256 hashes are stored in source).
const PROVISIONED_CUSTOMERS: CustomerAccount[] = [
  {
    username: "saidc",
    aliases: ["saidc", "saidc@s-aidc.com", "saidc@aidcsim.com"],
    email: "saidc@aidcsim.com",
    name: "SAIDC 工程团队",
    organization: "SAIDC",
    tenantId: "saidc",
    role: "customer",
    salt: "idPtEXXvrQjmpR_SyyCsaA",
    hash: "vmknYv6BHaxDj2PccovbjDo0ugPryhyNs3HJmFIKh-M",
  },
];

const enc = new TextEncoder();
const dec = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (str.length % 4)) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signJson<T>(payload: T, secret: string): Promise<string> {
  const data = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return `${data}.${toBase64Url(sig)}`;
}

async function verifyJson<T>(token: string, secret: string): Promise<T | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sigStr] = parts;
  const sig = fromBase64Url(sigStr);
  if (!sig) return null;
  const key = await importHmacKey(secret);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  if (!timingSafeEqual(sig, expected)) return null;
  const raw = fromBase64Url(data);
  if (!raw) return null;
  try {
    return JSON.parse(dec.decode(raw)) as T;
  } catch {
    return null;
  }
}

async function verifyPbkdf2(password: string, saltB64: string, hashB64: string): Promise<boolean> {
  const saltBytes = fromBase64Url(saltB64);
  const expected = fromBase64Url(hashB64);
  if (!saltBytes || !expected) return false;
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return timingSafeEqual(new Uint8Array(bits), expected);
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function buildCookie(name: string, value: string, maxAge: number, isHttps: boolean): string {
  const attrs = [`${name}=${value}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAge}`];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Headers): Response {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}

function getSecret(env: Env): string {
  return env.AUTH_SECRET && env.AUTH_SECRET.length >= 16 ? env.AUTH_SECRET : DEFAULT_FALLBACK_SECRET;
}

function getAllCustomers(env: Env): CustomerAccount[] {
  const list: CustomerAccount[] = [...PROVISIONED_CUSTOMERS];
  if (env.AUTH_USERS_JSON) {
    try {
      const parsed = JSON.parse(env.AUTH_USERS_JSON) as Array<Partial<CustomerAccount>>;
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          const username = String(u.username ?? u.email ?? "").trim().toLowerCase();
          if (!username) continue;
          const email = String(u.email ?? `${username}@aidcsim.com`).trim().toLowerCase();
          list.push({
            username,
            aliases: [username, email, ...(Array.isArray(u.aliases) ? u.aliases.map((a) => a.toLowerCase()) : [])],
            email,
            name: String(u.name ?? username),
            organization: String(u.organization ?? username.toUpperCase()),
            tenantId: String(u.tenantId ?? "generic"),
            role: String(u.role ?? "customer"),
            salt: u.salt,
            hash: u.hash,
            password: u.password,
          });
        }
      }
    } catch {
      // ignore malformed env override
    }
  }
  return list;
}

async function getSession(request: Request, env: Env): Promise<SessionPayload | null> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const payload = await verifyJson<SessionPayload>(token, getSecret(env));
  if (!payload || typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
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

const DOC_SLUGS = new Set(["workloads", "cooling", "dispatch", "compliance", "agents"]);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const isHttps = url.protocol === "https:";
    const secret = getSecret(env);

    // 1. Legacy URL redirects
    if (pathname === "/zh" || pathname === "/zh/") {
      return Response.redirect(new URL("/", url), 301);
    }
    if (pathname.startsWith("/zh/")) {
      return Response.redirect(new URL(pathname.slice(3) || "/", url), 301);
    }
    if (pathname === "/self-host" || pathname === "/self-host/" || pathname === "/docs/self-host" || pathname === "/docs/self-host/") {
      return Response.redirect(new URL("/docs/agents/", url), 301);
    }
    if (pathname === "/en/docs/self-host" || pathname === "/en/docs/self-host/") {
      return Response.redirect(new URL("/en/docs/agents/", url), 301);
    }
    const bareSlug = pathname.replace(/^\/|\/$/g, "");
    if (DOC_SLUGS.has(bareSlug)) {
      return Response.redirect(new URL(`/docs/${bareSlug}/`, url), 301);
    }

    // 2. Auth API endpoints
    if (pathname === "/api/auth/me" && request.method === "GET") {
      const session = await getSession(request, env);
      if (!session) return jsonResponse({ error: "unauthorized" }, 401);
      return jsonResponse({
        user: {
          username: session.username,
          email: session.email,
          name: session.name,
          organization: session.organization,
          tenantId: session.tenantId,
          role: session.role,
        },
      });
    }

    if (pathname === "/api/auth/logout" && request.method === "POST") {
      const headers = new Headers();
      headers.append("Set-Cookie", buildCookie(SESSION_COOKIE, "", 0, isHttps));
      return jsonResponse({ ok: true }, 200, headers);
    }

    if (pathname === "/api/auth/login" && request.method === "POST") {
      let body: { account?: string; email?: string; password?: string };
      try {
        body = (await request.json()) as { account?: string; email?: string; password?: string };
      } catch {
        return jsonResponse(
          { error: "invalid_json", message_zh: "请求格式错误", message_en: "Invalid request payload" },
          400,
        );
      }

      const identifier = String(body.account ?? body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      if (!identifier || !password) {
        return jsonResponse(
          {
            error: "missing_credentials",
            message_zh: "请输入客户账号与密码",
            message_en: "Please enter both account ID and password",
          },
          400,
        );
      }

      let matched: CustomerAccount | null = null;
      for (const customer of getAllCustomers(env)) {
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
        return jsonResponse(
          {
            error: "invalid_credentials",
            message_zh: "账号或密码不正确。如尚未开通专属工作台，请先提交开通申请。",
            message_en: "Invalid account or password. Apply for a tailored workspace if you do not have an account yet.",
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
        secret,
      );
      const headers = new Headers();
      headers.append("Set-Cookie", buildCookie(SESSION_COOKIE, sessionToken, SESSION_TTL_SEC, isHttps));
      return jsonResponse(
        {
          user: {
            username: matched.username,
            email: matched.email,
            name: matched.name,
            organization: matched.organization,
            tenantId: matched.tenantId,
            role: matched.role,
          },
        },
        200,
        headers,
      );
    }

    // 3. Enterprise Access Application Form endpoint
    if (pathname === "/api/access-request" && request.method === "POST") {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse(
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
        return jsonResponse(
          {
            error: "missing_fields",
            message_zh: "请完整填写联系人姓名、企业/机构名称与联系方式",
            message_en: "Please complete contact name, organization, and phone/contact details.",
          },
          400,
        );
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse(
          {
            error: "invalid_email",
            message_zh: "请输入有效的工作邮箱地址",
            message_en: "Please enter a valid work email address.",
          },
          400,
        );
      }
      if (!scaleMw) {
        return jsonResponse(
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

      if (env.APPLICATION_WEBHOOK_URL) {
        try {
          await fetch(env.APPLICATION_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(record),
          });
        } catch (err) {
          console.error("[AIDCSIM_WEBHOOK_ERROR]", String(err));
        }
      }

      return jsonResponse(
        {
          ok: true,
          requestId,
          message_zh: `申请已提交（编号 ${requestId}）。我们将在 1 个工作日内联系您完成专属模型与界面定制，并通过邮箱发放独立登录账号。`,
          message_en: `Application received (${requestId}). Our engineering team will reach out within 1 business day to configure your tailored workspace and issue credentials.`,
        },
        201,
      );
    }

    // 4. Login pages: redirect straight to /app if already signed in
    if (pathname === "/login" || pathname === "/login/" || pathname === "/en/login" || pathname === "/en/login/") {
      const session = await getSession(request, env);
      if (session) {
        const nextPath = sanitizeNext(url.searchParams.get("next"));
        return Response.redirect(new URL(nextPath, url), 302);
      }
      const target = pathname.startsWith("/en/") ? "/en/login/" : "/login/";
      const res = await env.ASSETS.fetch(new Request(new URL(target, url), request));
      const headers = new Headers(res.headers);
      headers.set("Cache-Control", "no-store");
      return new Response(res.body, { status: res.status, headers });
    }

    // 5. Protected multi-tenant simulator routes (/app and /app/*)
    if (pathname === "/app" || pathname.startsWith("/app/")) {
      const session = await getSession(request, env);
      const isStaticAsset = /\.(js|css|svg|png|jpg|jpeg|webp|woff2|ico|json|map)$/i.test(pathname);
      if (!session) {
        if (isStaticAsset) {
          return jsonResponse({ error: "unauthorized" }, 401);
        }
        const referer = request.headers.get("Referer") || "";
        const loginBase = referer.includes("/en/") ? "/en/login" : "/login";
        const redirectUrl = new URL(loginBase, url);
        redirectUrl.searchParams.set("next", pathname + url.search);
        return Response.redirect(redirectUrl, 302);
      }

      if (pathname === "/app" || pathname === "/app/") {
        const res = await env.ASSETS.fetch(new Request(new URL("/app/", url), request));
        const headers = new Headers(res.headers);
        headers.set("Cache-Control", "private, no-store");
        return new Response(res.body, { status: res.status, headers });
      }

      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && !isStaticAsset) {
        const fallback = await env.ASSETS.fetch(new Request(new URL("/app/", url), request));
        const headers = new Headers(fallback.headers);
        headers.set("Cache-Control", "private, no-store");
        return new Response(fallback.body, { status: fallback.status, headers });
      }
      return assetRes;
    }

    // 6. All other static pages & assets
    return env.ASSETS.fetch(request);
  },
};
