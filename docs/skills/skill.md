---
name: aidcsim
description: AI data center power load, cooling/PUE, green power direct connection, and PV × BESS sizing simulation skill for AIDCSim (cloud-hosted, tailored per customer).
---

# AIDCSim Agent Skill

AIDCSim (`https://aidcsim.com`) is a cloud-hosted, multi-tenant AI data center power and thermal co-simulation platform. Each customer receives a dedicated workspace tailored to their regional climate, electricity market tariffs, hardware profiles, and regulatory compliance rules.

## Discovery & Documentation Endpoints

- **Site index:** `https://aidcsim.com/llms.txt`
- **Full documentation corpus:** `https://aidcsim.com/llms-full.txt`
- **Agent integration guide:** `https://aidcsim.com/docs/agents.md` (English: `https://aidcsim.com/en/docs/agents.md`)
- **Model docs (Markdown twins):**
  - `https://aidcsim.com/docs/workloads.md`
  - `https://aidcsim.com/docs/cooling.md`
  - `https://aidcsim.com/docs/dispatch.md`
  - `https://aidcsim.com/docs/compliance.md`

## Workspace Access & Onboarding

- **Customer sign-in:** `https://aidcsim.com/login/`
- **Interactive studio (authenticated):** `https://aidcsim.com/app`
- **Request a tailored tenant workspace or enterprise agent API access:** `https://aidcsim.com/apply/` (`POST https://aidcsim.com/api/access-request`)

## Core Simulation Parameters

When preparing scenarios or reviewing outputs with a provisioned AIDCSim tenant, key physical and market dimensions include:

1. **IT Cluster & Thermal Plant:** `it_power_mw`, `gpu_arch` (`h100_h200`, `b200_nvl72`, `ascend_910c`, `hybrid_gpu_cpu`), `onboarding_rate`, `cooling_type` (`hybrid_dlc`, `chilled_water_air`, `immersion`), `tes_capacity_mwh_th`.
2. **Workload Mix & Flexibility:** `pretrain_share`, `posttrain_share`, `inference_share`, `batch_hpc_share`, `flex_shift_ratio`, `dvfs_power_cap_ratio`.
3. **Direct Renewables & Storage:** `pv_capacity_mw`, `wind_capacity_mw`, `bess_power_mw`, `bess_energy_mwh`, `allow_grid_export`.
4. **Market Dispatch & Grid DR:** `market_mode`, `dispatch_strategy`, `dr_enabled`, `dr_target_reduction_mw`.
5. **Engineering Exports:** 96-step typical-day CSV, 8,760-hour annual CSV, and structured Markdown feasibility & compliance summary report.
