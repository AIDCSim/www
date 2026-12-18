import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";
import { hostFetch } from "./index";
import { rungentFor } from "./rungent";

export class RungentSession extends DurableObject<Env> {
  override async fetch(request: Request): Promise<Response> {
    const origin = this.env.PUBLIC_ORIGIN?.trim() || new URL(request.url).origin;
    const rg = await rungentFor(this.env, hostFetch(this.env), origin);
    return rg.fetch(request, this.ctx);
  }
}
