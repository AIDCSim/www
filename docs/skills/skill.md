---
name: aidcsim
description: Run AI data center power load, cooling/PUE, green power direct connection (NDRC No. 650), and PV × BESS sizing simulations via the AIDCSim REST API.
---

# AIDCSim Agent Skill

Use the AIDCSim web studio (`https://aidcsim.com/app`, login at `https://aidcsim.com/login/`) or a self-hosted HTTP API instance (`http://localhost:8000`) to simulate AI computing center energy systems from 1 MW to 200 MW IT capacity.

## Quick Calls

1. **List presets and GPU hardware profiles:** `GET /api/presets`
2. **Run full coupled simulation (15-min HiGHS LP + 8,760h annual + 1Hz transients):**
   `POST /api/simulate` with JSON `SimulationConfig` (`it_power_mw`, `gpu_arch`, `cooling_type`, `pv_capacity_mw`, `wind_capacity_mw`, `bess_power_mw`, `bess_energy_mwh`, `tes_capacity_mwh_th`, `market_mode`, `dispatch_strategy`, `dr_enabled`).
3. **Run 2D PV × BESS sizing sweep for NDRC No. 650 compliance:**
   `POST /api/optimize-sizing` with `{"config": {...}, "grid_points": 7}` -> inspect `recommended_2025` and `recommended_2030`.
4. **Export engineering artifacts:**
   - `POST /api/export/csv?scope=annual_8760` (8,760-hour hourly CSV)
   - `POST /api/export/csv?scope=typical_day` (96-step 15-min CSV)
   - `POST /api/export/report` (Markdown feasibility & compliance summary)
