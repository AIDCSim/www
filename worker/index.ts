/// <reference types="@cloudflare/workers-types" />

export interface Env {
  ASSETS: Fetcher;
  AUTH_SECRET?: string;
  AUTH_USERS_JSON?: string;
}

interface SessionPayload {
  sub: string;
  name: string;
  role: string;
  iat: number;
  exp: number;
}

interface StoredUser {
  email: string;
  name: string;
  role: string;
  salt: string;
  hash: string;
}

const SESSION_COOKIE = "aidcsim_session";
const USERS_COOKIE = "aidcsim_users";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const DEFAULT_FALLBACK_SECRET = "aidcsim-edge-session-v1-4c9a2e71f8b60d3a5e9c1b7f2a4d8e60";

const BUILTIN_USERS: Array<{ email: string; password: string; name: string; role: string }> = [
  { email: "demo@aidcsim.com", password: "aidcsim2026", name: "演示工程师", role: "demo" },
  { email: "admin@aidcsim.com", password: "aidcsim2026", name: "管理员", role: "admin" },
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

async function hashPassword(password: string, saltB64?: string): Promise<{ salt: string; hash: string }> {
  const saltBytes = saltB64 ? fromBase64Url(saltB64) ?? crypto.getRandomValues(new Uint8Array(16)) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return {
    salt: toBase64Url(saltBytes),
    hash: toBase64Url(new Uint8Array(bits)),
  };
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

function getStaticUsers(env: Env): Array<{ email: string; password: string; name: string; role: string }> {
  const list = [...BUILTIN_USERS];
  if (env.AUTH_USERS_JSON) {
    try {
      const parsed = JSON.parse(env.AUTH_USERS_JSON) as Array<{
        email: string;
        password: string;
        name?: string;
        role?: string;
      }>;
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          if (u?.email && u?.password) {
            list.push({
              email: u.email.trim().toLowerCase(),
              password: String(u.password),
              name: u.name || u.email.split("@")[0],
              role: u.role || "member",
            });
          }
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

async function getRegisteredUsers(request: Request, env: Env): Promise<StoredUser[]> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const token = cookies[USERS_COOKIE];
  if (!token) return [];
  const list = await verifyJson<StoredUser[]>(token, getSecret(env));
  return Array.isArray(list) ? list : [];
}

function sanitizeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/app";
  return next;
}

const DOC_SLUGS = new Set(["workloads", "cooling", "dispatch", "compliance", "self-host"]);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const isHttps = url.protocol === "https:";
    const secret = getSecret(env);

    // 1. Legacy URL redirects (/zh/* -> /* and old top-level doc slugs -> /docs/*)
    if (pathname === "/zh" || pathname === "/zh/") {
      return Response.redirect(new URL("/", url), 301);
    }
    if (pathname.startsWith("/zh/")) {
      const rest = pathname.slice(3);
      return Response.redirect(new URL(rest || "/", url), 301);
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
        user: { email: session.sub, name: session.name, role: session.role },
      });
    }

    if (pathname === "/api/auth/logout" && request.method === "POST") {
      const headers = new Headers();
      headers.append("Set-Cookie", buildCookie(SESSION_COOKIE, "", 0, isHttps));
      return jsonResponse({ ok: true }, 200, headers);
    }

    if (pathname === "/api/auth/login" && request.method === "POST") {
      let body: { email?: string; password?: string };
      try {
        body = (await request.json()) as { email?: string; password?: string };
      } catch {
        return jsonResponse(
          { error: "invalid_json", message_zh: "请求格式错误", message_en: "Invalid request payload" },
          400,
        );
      }

      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      if (!email || !password) {
        return jsonResponse(
          {
            error: "missing_credentials",
            message_zh: "请输入邮箱和密码",
            message_en: "Please enter both email and password",
          },
          400,
        );
      }

      let matched: { email: string; name: string; role: string } | null = null;
      for (const u of getStaticUsers(env)) {
        if (u.email === email && u.password === password) {
          matched = { email: u.email, name: u.name, role: u.role };
          break;
        }
      }

      if (!matched) {
        const regUsers = await getRegisteredUsers(request, env);
        const found = regUsers.find((u) => u.email === email);
        if (found) {
          const check = await hashPassword(password, found.salt);
          const a = fromBase64Url(check.hash);
          const b = fromBase64Url(found.hash);
          if (a && b && timingSafeEqual(a, b)) {
            matched = { email: found.email, name: found.name, role: found.role };
          }
        }
      }

      if (!matched) {
        return jsonResponse(
          {
            error: "invalid_credentials",
            message_zh: "邮箱或密码不正确，请核对后重试（也可使用下方演示账号一键登录）",
            message_en: "Invalid email or password. You can also use the demo account below.",
          },
          401,
        );
      }

      const now = Math.floor(Date.now() / 1000);
      const sessionToken = await signJson<SessionPayload>(
        { sub: matched.email, name: matched.name, role: matched.role, iat: now, exp: now + SESSION_TTL_SEC },
        secret,
      );
      const headers = new Headers();
      headers.append("Set-Cookie", buildCookie(SESSION_COOKIE, sessionToken, SESSION_TTL_SEC, isHttps));
      return jsonResponse({ user: matched }, 200, headers);
    }

    if (pathname === "/api/auth/register" && request.method === "POST") {
      let body: { email?: string; name?: string; password?: string };
      try {
        body = (await request.json()) as { email?: string; name?: string; password?: string };
      } catch {
        return jsonResponse(
          { error: "invalid_json", message_zh: "请求格式错误", message_en: "Invalid request payload" },
          400,
        );
      }

      const email = String(body.email ?? "").trim().toLowerCase();
      const name = String(body.name ?? "").trim() || email.split("@")[0];
      const password = String(body.password ?? "");

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse(
          {
            error: "invalid_email",
            message_zh: "请输入有效的邮箱地址",
            message_en: "Please enter a valid email address",
          },
          400,
        );
      }
      if (password.length < 6) {
        return jsonResponse(
          {
            error: "weak_password",
            message_zh: "密码长度至少需要 6 位",
            message_en: "Password must be at least 6 characters",
          },
          400,
        );
      }

      const staticUsers = getStaticUsers(env);
      const regUsers = await getRegisteredUsers(request, env);
      if (staticUsers.some((u) => u.email === email) || regUsers.some((u) => u.email === email)) {
        return jsonResponse(
          {
            error: "email_exists",
            message_zh: "该邮箱已注册，请直接登录",
            message_en: "This email is already registered. Please sign in.",
          },
          409,
        );
      }

      const { salt, hash } = await hashPassword(password);
      const nextUsers = [...regUsers.slice(-14), { email, name, role: "member", salt, hash }];
      const usersToken = await signJson<StoredUser[]>(nextUsers, secret);
      const now = Math.floor(Date.now() / 1000);
      const sessionToken = await signJson<SessionPayload>(
        { sub: email, name, role: "member", iat: now, exp: now + SESSION_TTL_SEC },
        secret,
      );

      const headers = new Headers();
      headers.append("Set-Cookie", buildCookie(USERS_COOKIE, usersToken, 60 * 60 * 24 * 90, isHttps));
      headers.append("Set-Cookie", buildCookie(SESSION_COOKIE, sessionToken, SESSION_TTL_SEC, isHttps));
      return jsonResponse({ user: { email, name, role: "member" } }, 201, headers);
    }

    // 3. Login pages: redirect straight to /app if already signed in
    if (pathname === "/login" || pathname === "/login/" || pathname === "/en/login" || pathname === "/en/login/") {
      const session = await getSession(request, env);
      if (session) {
        const nextPath = sanitizeNext(url.searchParams.get("next"));
        return Response.redirect(new URL(nextPath, url), 302);
      }
      const target = pathname.startsWith("/en/") ? "/en/login/index.html" : "/login/index.html";
      const res = await env.ASSETS.fetch(new Request(new URL(target, url), request));
      const headers = new Headers(res.headers);
      headers.set("Cache-Control", "no-store");
      return new Response(res.body, { status: res.status, headers });
    }

    // 4. Protected simulator routes (/app and /app/*)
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
        const res = await env.ASSETS.fetch(new Request(new URL("/app/index.html", url), request));
        const headers = new Headers(res.headers);
        headers.set("Cache-Control", "private, no-store");
        return new Response(res.body, { status: res.status, headers });
      }

      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && !isStaticAsset) {
        const fallback = await env.ASSETS.fetch(new Request(new URL("/app/index.html", url), request));
        const headers = new Headers(fallback.headers);
        headers.set("Cache-Control", "private, no-store");
        return new Response(fallback.body, { status: fallback.status, headers });
      }
      return assetRes;
    }

    // 5. All other static pages & assets
    return env.ASSETS.fetch(request);
  },
};
