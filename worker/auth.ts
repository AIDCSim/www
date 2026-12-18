import type { Context } from "hono";
import type { Identity } from "rungent/catalog";
import type { AppEnv, AuthViewer, Env } from "./env";

export interface SessionPayload {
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

export interface CustomerAccount {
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

export interface ApiTokenItem {
  id: string;
  name: string;
  tokenPrefix: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export const SESSION_COOKIE = "aidcsim_session";
export const LOCALE_COOKIE = "aidcsim_lang";
export const PAT_PREFIX = "aidcsim_pat_";
export const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const DEFAULT_FALLBACK_SECRET = "aidcsim-edge-session-v1-4c9a2e71f8b60d3a5e9c1b7f2a4d8e60";

// Provisioned customer tenants (only salted PBKDF2-SHA256 hashes are stored in source).
export const PROVISIONED_CUSTOMERS: CustomerAccount[] = [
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

export function toBase64Url(bytes: Uint8Array): string {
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

export async function signJson<T>(payload: T, secret: string): Promise<string> {
  const data = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return `${data}.${toBase64Url(sig)}`;
}

export async function verifyJson<T>(token: string, secret: string): Promise<T | null> {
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

export async function verifyPbkdf2(password: string, saltB64: string, hashB64: string): Promise<boolean> {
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

export function parseCookies(cookieHeader: string | null | undefined): Record<string, string> {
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

export function buildCookie(name: string, value: string, maxAge: number, isHttps: boolean, httpOnly = true): string {
  const attrs = [`${name}=${value}`, "Path=/", "SameSite=Lax", `Max-Age=${maxAge}`];
  if (httpOnly) attrs.splice(2, 0, "HttpOnly");
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

export function getSecret(env: Env): string {
  return env.AUTH_SECRET && env.AUTH_SECRET.length >= 16 ? env.AUTH_SECRET : DEFAULT_FALLBACK_SECRET;
}

export function getAllCustomers(env: Env): CustomerAccount[] {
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

export async function sha256Hex(raw: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(raw)));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getSessionFromRequest(request: Request, env: Env): Promise<SessionPayload | null> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const payload = await verifyJson<SessionPayload>(token, getSecret(env));
  if (!payload || typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
}

async function viewerFromPat(token: string, env: Env): Promise<AuthViewer | null> {
  if (!token.startsWith(PAT_PREFIX) || token.length < PAT_PREFIX.length + 20) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT id, username, tenant_id, expires_at
     FROM api_tokens
     WHERE token_hash = ? AND revoked_at IS NULL`,
  )
    .bind(hash)
    .first<{ id: string; username: string; tenant_id: string; expires_at: string | null }>();
  if (!row) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return null;

  await env.DB.prepare("UPDATE api_tokens SET last_used_at = datetime('now') WHERE id = ?")
    .bind(row.id)
    .run()
    .catch(() => {});

  const customer = getAllCustomers(env).find((u) => u.username === row.username);
  if (!customer) {
    return {
      username: row.username,
      email: `${row.username}@aidcsim.com`,
      name: row.username,
      organization: row.tenant_id.toUpperCase(),
      tenantId: row.tenant_id,
      role: "customer",
      authMethod: "pat",
      tokenId: row.id,
    };
  }
  return {
    username: customer.username,
    email: customer.email,
    name: customer.name,
    organization: customer.organization,
    tenantId: customer.tenantId,
    role: customer.role,
    authMethod: "pat",
    tokenId: row.id,
  };
}

export async function resolveViewerFromRequest(request: Request, env: Env): Promise<AuthViewer | null> {
  const authHeader = request.headers.get("Authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return viewerFromPat(bearerToken, env);
    }
  }
  const session = await getSessionFromRequest(request, env);
  if (!session) return null;
  return {
    username: session.username,
    email: session.email,
    name: session.name,
    organization: session.organization,
    tenantId: session.tenantId,
    role: session.role,
    authMethod: "cookie",
  };
}

export async function viewer(c: Context<AppEnv>): Promise<AuthViewer | null> {
  const cached = c.get("viewer");
  if (cached !== undefined) return cached;
  const resolved = await resolveViewerFromRequest(c.req.raw, c.env);
  c.set("viewer", resolved);
  return resolved;
}

export function localeFromRequest(request: Request): "zh" | "en" {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const cookieLang = cookies[LOCALE_COOKIE];
  if (cookieLang === "en" || cookieLang === "zh") return cookieLang;
  const accept = request.headers.get("Accept-Language") ?? "";
  if (/^en\b/i.test(accept) && !/zh/i.test(accept)) return "en";
  return "zh";
}

export function identityOf(request: Request, v: AuthViewer): Identity {
  const locale = localeFromRequest(request);
  return {
    subject: v.username,
    tenant: v.tenantId,
    name: v.name,
    locale,
    scopes: v.role === "admin" ? ["rungent:admin"] : [],
  };
}

export async function createPatForViewer(
  env: Env,
  v: AuthViewer,
  name: string,
  expiresInDays: number | null,
): Promise<{ token: string; item: ApiTokenItem }> {
  const id = crypto.randomUUID();
  const rawSecret = toBase64Url(crypto.getRandomValues(new Uint8Array(28)));
  const token = `${PAT_PREFIX}${rawSecret}`;
  const tokenPrefix = token.slice(0, PAT_PREFIX.length + 8);
  const tokenHash = await sha256Hex(token);
  const createdAt = new Date().toISOString();
  const expiresAt =
    expiresInDays && expiresInDays > 0
      ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString()
      : null;

  await env.DB.prepare(
    `INSERT INTO api_tokens (id, username, tenant_id, name, token_prefix, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, v.username, v.tenantId, name, tokenPrefix, tokenHash, expiresAt, createdAt)
    .run();

  return {
    token,
    item: {
      id,
      name,
      tokenPrefix,
      expiresAt,
      lastUsedAt: null,
      createdAt,
    },
  };
}
