/// <reference types="@cloudflare/workers-types" />
import type { AssertionClaims } from "rungent/delegation";

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  RUNGENT?: DurableObjectNamespace;
  PUBLIC_ORIGIN?: string;
  AUTH_SECRET?: string;
  AUTH_USERS_JSON?: string;
  HUSHSIGN_ISSUER?: string;
  HUSHSIGN_CLIENT_ID?: string;
  APPLICATION_WEBHOOK_URL?: string;
  RUNGENT_SIGNING_KEY: string;
  RUNGENT_SECRET: string;
  TOKENFACT_BASE_URL?: string;
  TOKENFACT_API_KEY?: string;
  DASHSCOPE_API_KEY?: string;
  RUNGENT_MODELS?: string;
}

export interface AuthViewer {
  username: string;
  email: string;
  name: string;
  organization: string;
  tenantId: string;
  role: string;
  authMethod: "cookie" | "pat";
  tokenId?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    viewer?: AuthViewer | null;
    actor?: "user" | "rungent";
    assertion?: AssertionClaims;
  };
};

export function publicOrigin(env: Env, request?: Request): string {
  const configured = env.PUBLIC_ORIGIN?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (request) return new URL(request.url).origin;
  return "https://aidcsim.com";
}
