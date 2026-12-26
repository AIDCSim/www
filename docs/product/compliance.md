---
title: No. 650 & Review
group: Optimization & Market
description: Automated regulatory verification for NDRC No. 650 / No. 688 green direct connection and GB/T 2589 energy review & carbon accounting.
order: 6
---

# No. 650 & Review

## Green power direct connection (NDRC No. 650 & No. 688)

China's National Development and Reform Commission and National Energy Administration issued **FaGaiNengYuan [2025] No. 650** (single-user green power direct connection) and **FaGaiNengYuan [2026] No. 688** (multi-user industrial park and compute cluster extension). Both establish strict **load-matched sizing ("以荷定源")** thresholds verified automatically on every 8,760-hour simulation run:

| Compliance Indicator | Threshold | How AIDCSim Computes It |
|---|---|---|
| Renewable self-use / total available generation | &ge; 60.0% | `(direct_to_load + stored_to_BESS) / total_renewable_MWh` |
| Renewable self-use / total facility electricity | &ge; 30.0% (2025) / &ge; 35.0% (2030) | `min(ren_self_use_MWh, facility_MWh) / facility_MWh` |
| Surplus grid export / total available generation | &le; 20.0% | `grid_export_MWh / total_renewable_MWh` (zero export toggle supported) |

## Energy review & standard coal conversion (GB/T 2589)

Large AI data centers undergo strict fixed-asset energy conservation review (节能审查) and synchronous carbon emission evaluation:

- **Annual weighted PUE** — Checked against the configurable design cap (default `<= 1.25`; benchmark `<= 1.20`), displaying summer peak and winter free-cooling minimum PUE.
- **Standard coal equivalent (`tce`)** — Computed under **GB/T 2589**:
  - **Equivalent value (当量值):** `0.1229 tce / MWh` — determines review authority (`>= 10,000 tce` triggers Provincial NDRC review; `< 10,000 tce` sits at Municipal NDRC level).
  - **Primary value (等价值):** `0.2980 tce / MWh` — reported alongside equivalent value for provincial carbon accounting.
- **Carbon accounting** — Evaluates gross indirect emissions (`0.5366 tCO2 / MWh` default Jiangsu grid factor), direct green-power carbon avoidance, and net carbon intensity.

## Open-source & academic foundation

Every equation and trace profile is benchmarked against public peer-reviewed frameworks:

- **SustainDC & Sustain-LC** (HPE Labs / ORNL) — Workload shifting envelopes, liquid cooling thermal coupling, and battery storage dynamics.
- **OpenG2G & ML.ENERGY** (University of Michigan) — GPU utilization-power curves, training vs. inference fingerprints, and power-capping bounds.
- **DataCenterGym** — Nonlinear heat-to-chiller PLR and ambient wet-bulb COP physics.
- **PyPSA / 24-7 CFE** (TU Berlin) — Hourly HiGHS LP capacity and dispatch optimization.
- **EPRI DCFlex & MIT SuperCloud / Microsoft Telemetry** — Grid demand flexibility valuation and 1Hz LLM AllReduce oscillation damping.
