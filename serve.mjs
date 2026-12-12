// Local preview of dist/ + multi-tenant auth & application API parity on http://localhost:4321.
import { createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const dist = join(import.meta.dirname, "dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".json": "application/json; charset=utf-8",
};
const port = Number(process.env.PORT ?? 4321);
const SECRET = process.env.AUTH_SECRET || "aidcsim-edge-session-v1-4c9a2e71f8b60d3a5e9c1b7f2a4d8e60";
const SESSION_COOKIE = "aidcsim_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7;
const PROVISIONED_CUSTOMERS = [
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
const DOC_SLUGS = new Set(["workloads", "cooling", "dispatch", "compliance", "agents"]);

function signJson(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyJson(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = createHmac("sha256", SECRET).update(data).digest();
  const actual = Buffer.from(sig, "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function verifyPbkdf2(password, saltB64, hashB64) {
  const salt = Buffer.from(saltB64, "base64url");
  const expected = Buffer.from(hashB64, "base64url");
  const derived = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    out[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return out;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        resolve(null);
      }
    });
  });
}

function getSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const p = verifyJson(cookies[SESSION_COOKIE]);
  if (!p || typeof p.exp !== "number" || p.exp < Math.floor(Date.now() / 1000)) return null;
  return p;
}

function sendJson(res, status, data, cookies = []) {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (cookies.length) headers["set-cookie"] = cookies;
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function serveFile(res, filePath, extraHeaders = {}) {
  const found = filePath.startsWith(dist) && existsSync(filePath) && !statSync(filePath).isDirectory();
  const target = found ? filePath : join(dist, "404.html");
  res.writeHead(found ? 200 : 404, {
    "content-type": types[extname(found ? target : ".html")] ?? "application/octet-stream",
    ...extraHeaders,
  });
  res.end(readFileSync(target));
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const { pathname } = url;

  if (pathname === "/zh" || pathname === "/zh/") {
    res.writeHead(301, { location: "/" });
    return res.end();
  }
  if (pathname.startsWith("/zh/")) {
    res.writeHead(301, { location: pathname.slice(3) || "/" });
    return res.end();
  }
  if (pathname === "/self-host" || pathname === "/self-host/" || pathname === "/docs/self-host" || pathname === "/docs/self-host/") {
    res.writeHead(301, { location: "/docs/agents/" });
    return res.end();
  }
  const bareSlug = pathname.replace(/^\/|\/$/g, "");
  if (DOC_SLUGS.has(bareSlug)) {
    res.writeHead(301, { location: `/docs/${bareSlug}/` });
    return res.end();
  }

  if (pathname === "/api/auth/me" && req.method === "GET") {
    const s = getSession(req);
    if (!s) return sendJson(res, 401, { error: "unauthorized" });
    return sendJson(res, 200, {
      user: {
        username: s.username,
        email: s.email,
        name: s.name,
        organization: s.organization,
        tenantId: s.tenantId,
        role: s.role,
      },
    });
  }

  if (pathname === "/api/auth/logout" && req.method === "POST") {
    return sendJson(res, 200, { ok: true }, [`${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`]);
  }

  if (pathname === "/api/auth/login" && req.method === "POST") {
    const body = await readJsonBody(req);
    const identifier = String(body?.account ?? body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    const matched = PROVISIONED_CUSTOMERS.find(
      (c) => c.aliases.includes(identifier) && verifyPbkdf2(password, c.salt, c.hash),
    );
    if (!matched) {
      return sendJson(res, 401, {
        error: "invalid_credentials",
        message_zh: "账号或密码不正确。如尚未开通专属工作台，请先提交开通申请。",
        message_en: "Invalid account or password.",
      });
    }
    const now = Math.floor(Date.now() / 1000);
    const token = signJson({
      sub: matched.username,
      username: matched.username,
      email: matched.email,
      name: matched.name,
      organization: matched.organization,
      tenantId: matched.tenantId,
      role: matched.role,
      iat: now,
      exp: now + SESSION_TTL_SEC,
    });
    return sendJson(
      res,
      200,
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
      [`${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}`],
    );
  }

  if (pathname === "/api/access-request" && req.method === "POST") {
    const body = await readJsonBody(req);
    const name = String(body?.name ?? "").trim();
    const organization = String(body?.organization ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const phone = String(body?.phone ?? "").trim();
    const scaleMw = String(body?.scale_mw ?? "").trim();
    if (!name || !organization || !phone) {
      return sendJson(res, 400, {
        error: "missing_fields",
        message_zh: "请完整填写联系人姓名、企业/机构名称与联系方式",
        message_en: "Missing required fields",
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendJson(res, 400, {
        error: "invalid_email",
        message_zh: "请输入有效的工作邮箱地址",
        message_en: "Invalid email",
      });
    }
    if (!scaleMw) {
      return sendJson(res, 400, {
        error: "missing_scale",
        message_zh: "请选择规划算力规模",
        message_en: "Missing scale",
      });
    }
    const requestId = `REQ-LOCAL-${randomBytes(3).toString("hex").toUpperCase()}`;
    return sendJson(res, 201, {
      ok: true,
      requestId,
      message_zh: `申请已提交（编号 ${requestId}）。我们将在 1 个工作日内联系您完成专属模型与界面定制，并通过邮箱发放独立登录账号。`,
      message_en: `Application received (${requestId}).`,
    });
  }

  if (pathname === "/login" || pathname === "/login/" || pathname === "/en/login" || pathname === "/en/login/") {
    if (getSession(req)) {
      const next = url.searchParams.get("next");
      res.writeHead(302, { location: next && next.startsWith("/") && !next.startsWith("//") ? next : "/app" });
      return res.end();
    }
    const target = pathname.startsWith("/en/") ? join(dist, "en/login/index.html") : join(dist, "login/index.html");
    return serveFile(res, target, { "cache-control": "no-store" });
  }

  if (pathname === "/app" || pathname.startsWith("/app/")) {
    const isAsset = /\.(js|css|svg|png|jpg|jpeg|webp|woff2|ico|json|map)$/i.test(pathname);
    if (!getSession(req)) {
      if (isAsset) return sendJson(res, 401, { error: "unauthorized" });
      res.writeHead(302, { location: `/login?next=${encodeURIComponent(pathname + url.search)}` });
      return res.end();
    }
    if (pathname === "/app" || pathname === "/app/") {
      return serveFile(res, join(dist, "app/index.html"), { "cache-control": "private, no-store" });
    }
    const file = join(dist, normalize(decodeURIComponent(pathname)));
    if (file.startsWith(dist) && existsSync(file) && !statSync(file).isDirectory()) {
      return serveFile(res, file);
    }
    return serveFile(res, join(dist, "app/index.html"), { "cache-control": "private, no-store" });
  }

  let file = join(dist, normalize(decodeURIComponent(pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  return serveFile(res, file);
}).listen(port, () => console.log(`http://localhost:${port}`));
