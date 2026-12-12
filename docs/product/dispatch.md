---
title: Dispatch & LP
group: Optimization & Market
description: HiGHS convex linear programming co-dispatch, Jiangsu TOU & Spot LMP market rules, Demand Response decomposition, and 8,760h PV × BESS sizing.
order: 4
---

# Dispatch & LP

## HiGHS convex linear program

When `dispatch_strategy = "joint_optimal_lp"` is selected, AIDCSim formulates a 12-variable-per-timestep sparse convex Linear Program solved in ~20 ms via `scipy.optimize.linprog` (HiGHS):

```text
minimize   sum_t [ c_buy(t) * P_buy(t) - c_exp * P_exp(t) - c_DR(t) * dP_DR(t) ] * dt
         + c_demand * max_t P_buy(t)
         + c_wear * (P_bess_chg + P_bess_dis) + c_shift + c_dvfs

subject to:
  1. AC power balance at PCC with linearized thermal multiplier m(t)
  2. BESS energy state continuity (10%–95% SoC, round-trip efficiency)
  3. Chilled-water TES energy continuity (0%–100% SoC, 94% thermal efficiency)
  4. Daily compute work conservation: sum(P_shift_down) == sum(P_shift_up)
  5. Grid export cap <= 20% of available renewable generation (NDRC No. 650)
```

Three additional strategies (`baseline`, `tou_arbitrage`, `green_tracking`) enable side-by-side comparison against rigid operation and rule-based heuristics.

## Jiangsu electricity market modes

- **Jiangsu Industrial TOU (`jiangsu_tou`)** — Implements Jiangsu's updated seasonal structure (SuFaGaiJiaGeFa [2025] No. 426):
  - **Summer / Winter (Jan, Feb, Jun–Aug, Dec):** Peak 14:00–22:00 (+75%), Critical Peak (+20% over peak in Jul–Aug 14–15h & 19:30–21:30, Dec–Jan 18–20h), Valley 00:00–06:00 and **11:00–13:00 midday solar valley** (-60%).
  - **Spring / Autumn (Mar–May, Sep–Nov):** Peak 15:00–22:00, Valley 02:00–06:00 and **10:00–14:00 4-hour midday valley**.
  - **Major Holiday Deep Valley:** 10:00–14:00 (-20% below valley).
  - **Two-part Max Demand Charge:** Monthly peak grid import (kW) × demand tariff, with Jiangsu's 10% discount when monthly utilization exceeds 260 kWh/kVA.
- **Jiangsu Spot Market (`jiangsu_spot`)** — Simulates duck-curve LMP volatility with deep midday solar depressions (0.06–0.18 CNY/kWh) and steep evening ramp spikes (up to 1.65 CNY/kWh).

## Grid demand response decomposition

During grid peak-shaving invitations, AIDCSim decomposes total verified substation load reduction into four measurable components:

1. **IT Flex Reduction** — Temporal shifting of batch/post-training jobs + GPU DVFS power capping.
2. **Cooling Co-Reduction (PUE Multiplier)** — Automatic reduction in chiller/CDU load caused by lower IT heat output.
3. **TES Cold Discharge** — Serving residual cooling demand from chilled-water storage instead of electric chillers.
4. **BESS Peak Discharge** — Direct megawatt injection at the point of common coupling.

## PV × BESS capacity sizing frontier

The `/api/optimize-sizing` endpoint sweeps a 2D grid (default 7 × 7 = 49 full-year 8,760-hour runs, completing in ~1.6 seconds) over direct PV capacity (MWp) and BESS energy (MWh). It plots blended LCOE and green-share heatmaps, highlights every configuration passing NDRC No. 650 (both 2025 ≥30% and 2030 ≥35% tiers), and surfaces one-click optimal sizing recommendations.
