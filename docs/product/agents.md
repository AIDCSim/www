---
title: Agent Integration (Rungent & MCP)
group: Agents & Integration
description: "Operate AIDCSim through the in-app Rungent assistant (⌘J), ⌘K search, Streamable HTTP MCP (/mcp), rungent-cli, skill.md, and Personal Access Tokens."
order: 7
---

# Agent Integration (Rungent & MCP)

## Agent-Native on Rungent

AIDCSim is built on [rungent](https://rungent.dev) over an annotated OpenAPI 3.1 catalog (`/api/openapi.json`). Every agent surface — the in-app assistant dock, the Streamable HTTP MCP server, `rungent-cli`, `/skill.md`, `/llms.txt`, and `⌘K` search — acts strictly as the signed-in customer account, carrying the user's own credential plus an Ed25519 `Rungent-Assertion` verified on every API call.

## Entry Points & Surfaces

| Surface | Path / Command | Purpose |
|---|---|---|
| In-App Assistant Dock | `/app` (`⌘J` / `Ctrl J`) | Context-aware engineering copilot with doc citations `[n]` and write approval cards |
| Federated Search | `/app` (`⌘K` / `Ctrl K`) | Instant search across saved scenarios, presets, GPU profiles, studio tabs, and docs |
| Streamable HTTP MCP | `https://aidcsim.com/mcp` | Connect Claude Code, Cursor, Codex, or custom MCP clients via Bearer PAT |
| Command-Line Interface | `npx @rungent/cli login https://aidcsim.com` | Run simulations, sweeps, and scenario management from terminal pipelines |
| Dynamic Agent Skill | `/skill.md` | Live skill specification (returns full tenant tool list when authenticated) |
| Concise & Full Corpus | `/llms.txt` · `/llms-full.txt` | Machine-readable site index and concatenated Markdown technical documentation |
| Assertion Public Keys | `/.well-known/rungent-keys.json` | Ed25519 public JWK set used to verify delegated `Rungent-Assertion` headers |

## Connecting External Agents (MCP & CLI)

1. Sign in to your workspace at `/en/login/` and open `/app`.
2. Open the assistant dock (`⌘J` / `Ctrl J`) and click **Connect** in the dock header.
3. Generate a Personal Access Token (`aidcsim_pat_...`) and connect your coding or research agent:

```bash
# Claude Code / Streamable HTTP MCP
claude mcp add --transport http aidcsim https://aidcsim.com/mcp \
  --header "Authorization: Bearer aidcsim_pat_<your_token>"

# Terminal CLI (@rungent/cli)
npx @rungent/cli login https://aidcsim.com
rungent-cli preset list
rungent-cli sim run --preset-id changzhou_7_5mw_green
rungent-cli sim sizing --grid-points 7
```

> Need a tailored enterprise workspace and tenant credentials? Submit your project scale and regional grid requirements via the [access application](/en/apply/).

## Hardware Sign-In & Zero-Plaintext PAT Custody (HushSign)

AIDCSim supports passwordless hardware root authentication and zero-plaintext agent credential custody via [HushSign](https://hushsign.com):

- **Sign in with HushSign (OIDC 1.0 + PKCE):** Click **Sign in with HushSign** on `/en/login/` to authenticate with Mac Touch ID / Passkey or iPhone QR Face ID against your provisioned customer workspace.
- **Secure Enclave PAT custody (`hs://`):** Store your `aidcsim_pat_...` token inside HushSign (`hs://aidcsim_pat`) so Claude Code, Cursor, and `@rungent/cli` invoke `/mcp` without keeping raw tokens in shell profiles or dotfiles.

## Exposed Operations Catalog

All operations execute within the caller's isolated tenant workspace. Mutating operations (`create`, `update`, `delete`) always require explicit user confirmation before execution:

| Operation | HTTP Route | Effect | CLI Command | Description |
|---|---|---|---|---|
| `whoami` | `GET /api/identity` | `read` | — | Resolve signed-in user, tenant workspace, and locale |
| `search_workspace` | `GET /api/search` | `read` | `search <q>` | Search saved scenarios, presets, hardware, views, and policies |
| `list_presets` | `GET /api/presets` | `read` | `preset list` | List workspace engineering presets and GPU hardware profiles |
| `get_research_catalog` | `GET /api/research` | `read` | `research list` | Read NDRC No. 650, GB/T 2589 rules, equations, and benchmarks |
| `run_simulation` | `POST /api/simulate` | `read` | `sim run` | Run coupled 15-min, 8,760h annual, and 1-Hz transient simulation |
| `optimize_pv_bess_sizing` | `POST /api/optimize-sizing` | `read` | `sim sizing` | Sweep PV × BESS frontier for lowest-LCOE No. 650 compliant sizing |
| `generate_feasibility_report` | `POST /api/export/report` | `read` | `sim report` | Generate Markdown feasibility, dual-high, and No. 650 compliance report |
| `list_saved_scenarios` | `GET /api/scenarios` | `read` | `scenario list` | List saved simulation scenarios and KPI highlights in the workspace |
| `get_saved_scenario` | `GET /api/scenarios/{scenario_id}` | `read` | `scenario get` | Inspect full configuration and KPIs of a saved scenario (by ID or name) |
| `save_scenario` | `POST /api/scenarios` | `create` | `scenario save` | Save a named simulation configuration and KPI snapshot (approval required) |
| `update_scenario` | `PATCH /api/scenarios/{scenario_id}` | `update` | `scenario update` | Update scenario metadata or parameters and recompute KPIs (approval required) |
| `delete_scenario` | `DELETE /api/scenarios/{scenario_id}` | `delete` | `scenario delete` | Delete a saved scenario from the workspace (high-risk approval required) |
