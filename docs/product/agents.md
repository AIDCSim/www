---
title: Agent Integration
group: Agents & Integration
description: Connect AI coding, research, and enterprise agents to AIDCSim via skill.md, llms.txt, Markdown doc twins, and provisioned tenant tooling.
order: 6
---

# Agent Integration

## Cloud-Hosted & Agent-Native

AIDCSim runs as a fully managed cloud platform delivering tailored customer workspaces with zero local setup. Every model specification, policy threshold, and workflow entry point is published in clean, machine-readable formats built specifically for AI agents.

## Machine-Readable Entry Points

AI agents can inspect AIDCSim directly from `aidcsim.com` without scraping rendered HTML:

| Endpoint | Purpose |
|---|---|
| `/skill.md` | Standard agent skill file summarizing simulation parameters and workflows |
| `/llms.txt` | Concise site index linking all Chinese and English technical docs |
| `/llms-full.txt` | Full concatenated Markdown corpus for single-shot context loading |
| `/en/docs/<slug>.md` | Plain Markdown twin for every English doc page (Chinese at `/docs/<slug>.md`) |
| `/releases.md` | Chronological engine release notes, newest first |

## Tenant Workspaces & Agent Tooling

Provisioned enterprise customers can connect their tailored AIDCSim tenant directly into automated agent pipelines:

1. **Tenant-scoped authentication**: Each customer account and API credential automatically binds to that tenant's regional weather, tariff schedule, hardware profiles, and compliance rules.
2. **Programmatic multi-scenario simulation**: Drive 15-minute typical-day dispatch, 8,760-hour annual energy accounting, and 1Hz AI burst transient modeling from structured JSON inputs.
3. **Capacity frontier & policy verification**: Run multi-point PV × BESS capacity sweeps and verify green-power self-use, renewable load share, and export limits automatically.
4. **Structured engineering artifacts**: Generate 96-step or 8,760-step CSV datasets and Markdown feasibility summaries ready for downstream reporting workflows.

> To enable dedicated API tokens or MCP tool access for your enterprise agents, note your integration requirements in the [access application](/en/apply/).

## Typical Agent Workflows

- **Automated sensitivity sweeps**: Agents iterate across IT capacities, cooling topologies, and tariff regimes to assemble PUE, LCOE, and payback matrices.
- **Feasibility & energy-review drafting**: Agents combine simulation KPIs with `/en/docs/compliance.md` definitions to draft structured review narratives.
- **Continuous design regression**: Whenever rack onboarding schedules, renewable capacities, or electricity tariffs shift, agents re-run 8,760h checks and report compliance deltas.
