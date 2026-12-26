import { OpenAPIHono, z } from "@hono/zod-openapi";
import type { MiddlewareHandler } from "hono";
import { type Operation, type XRungent, readCatalog } from "rungent/catalog";
import {
  ASSERTION_HEADER,
  AssertionError,
  type VerificationKeys,
  checkCall,
  importPublicKeys,
  verifyAssertion,
} from "rungent/delegation";
import { viewer } from "./auth";
import { type AppEnv, type Env, publicOrigin } from "./env";

export class HttpApiError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409 | 500;
  readonly code: string;

  constructor(status: 400 | 401 | 403 | 404 | 409 | 500, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function openApi() {
  return new OpenAPIHono<AppEnv>({
    defaultHook: (result) => {
      if (!result.success) throw result.error;
    },
  });
}

export function rungent(meta: XRungent) {
  return { "x-rungent": meta } as { "x-rungent": XRungent };
}

export const okJson = <T extends z.ZodType>(description: string, schema: T) => ({
  200: { description, content: { "application/json": { schema } } },
});

export const createdJson = <T extends z.ZodType>(description: string, schema: T) => ({
  201: { description, content: { "application/json": { schema } } },
});

export const jsonBody = <T extends z.ZodType>(schema: T) => ({
  body: { required: true, content: { "application/json": { schema } } },
});

type Doc = ReturnType<OpenAPIHono<AppEnv>["getOpenAPI31Document"]>;
type Entry = { op: Operation; pattern: RegExp };

let cachedCatalog: { doc: Doc; entries: Entry[] } | undefined;

export function catalogDocument(app: OpenAPIHono<AppEnv>): { doc: Doc; entries: Entry[] } {
  if (!cachedCatalog) {
    const rawDoc = app.getOpenAPI31Document({
      openapi: "3.1.0",
      info: {
        title: "AIDCSim",
        version: "0.6.0",
        description:
          "AI Data Center (0.1–200 MW) centralized campus and building-distributed simulation API: GPU workload, liquid/air cooling thermodynamics, ISO/IEC 30134-6 ERE waste-heat recovery, building 10kV transformer reuse, direct-connected PV/BIPV/wind/BESS/TES dispatch, power markets, and NDRC No. 650 / GB/T 2589 compliance.",
      },
    });
    // Keep only x-rungent annotated operations in the served catalog
    const paths: Record<string, Record<string, unknown>> = {};
    for (const [path, item] of Object.entries(rawDoc.paths ?? {})) {
      const kept: Record<string, unknown> = {};
      for (const [method, value] of Object.entries(item as Record<string, Record<string, unknown>>)) {
        if (!value || typeof value !== "object" || !value["x-rungent"]) continue;
        kept[method] = value;
      }
      if (Object.keys(kept).length > 0) paths[path] = kept;
    }
    const doc = { ...rawDoc, paths } as Doc;
    const ops = readCatalog(doc);
    const entries = ops.map((op) => ({
      op,
      pattern: new RegExp(
        `^${op.path.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, "[^/]+")}$`,
      ),
    }));
    cachedCatalog = { doc, entries };
  }
  return cachedCatalog;
}

export function operationFor(
  app: OpenAPIHono<AppEnv>,
  method: string,
  path: string,
): Entry | undefined {
  return catalogDocument(app).entries.find(
    (e) => e.op.method === method.toUpperCase() && e.pattern.test(path),
  );
}

let pinnedKeys: { jwk: string; keys: VerificationKeys } | undefined;

export async function rungentKeys(env: Env): Promise<VerificationKeys> {
  if (pinnedKeys?.jwk !== env.RUNGENT_SIGNING_KEY) {
    const parsed = JSON.parse(env.RUNGENT_SIGNING_KEY) as JsonWebKey & { kid: string; d?: string };
    const { d: _priv, ...pub } = parsed;
    pinnedKeys = {
      jwk: env.RUNGENT_SIGNING_KEY,
      keys: await importPublicKeys([pub]),
    };
  }
  return pinnedKeys.keys;
}

export function verifyDelegation(app: () => OpenAPIHono<AppEnv>): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    c.set("actor", "user");
    const assertion = c.req.header(ASSERTION_HEADER);
    if (!assertion) return next();

    const body =
      c.req.method === "GET" || c.req.method === "HEAD" ? "" : await c.req.raw.clone().text();
    try {
      const entry = operationFor(app(), c.req.method, c.req.path);
      if (!entry) {
        throw new AssertionError("operation", "no catalog operation serves this route");
      }
      const claims = await verifyAssertion(assertion, {
        keys: await rungentKeys(c.env),
        audience: publicOrigin(c.env, c.req.raw),
        request: { method: c.req.method, url: c.req.url, body },
        remember: async (jti, exp) => {
          const nowSec = Math.floor(Date.now() / 1000);
          await c.env.DB.prepare("DELETE FROM assertion_jti WHERE until < ?").bind(nowSec).run();
          const row = await c.env.DB.prepare(
            "INSERT INTO assertion_jti (jti, until) VALUES (?, ?) ON CONFLICT (jti) DO NOTHING RETURNING jti",
          )
            .bind(jti, exp)
            .first();
          return !!row;
        },
      });
      const v = await viewer(c);
      if (!v) {
        throw new AssertionError("subject", "authentication required");
      }
      checkCall(claims, {
        subject: v.username,
        tenant: v.tenantId,
        op: entry.op.name,
        approval: entry.op.approval,
      });
      c.set("assertion", claims);
    } catch (cause) {
      const code = cause instanceof AssertionError ? cause.code : "malformed";
      return c.json({ error: "rungent_assertion_invalid", code }, 401);
    }
    c.set("actor", "rungent");
    return next();
  };
}
