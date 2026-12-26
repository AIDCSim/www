---
title: Building-Distributed AI
group: Optimization & Market
description: Urban building-distributed AI computing simulation covering 10kV transformer headroom reuse, ISO/IEC 30134-6 ERE waste-heat recovery, rooftop/facade BIPV, and multi-tower VPP aggregation.
order: 5
---

# Building-Distributed AI

## Embedded urban computing topology

Alongside greenfield centralized campuses (`centralized_campus`, 1–200 MW), AIDCSim natively simulates **building-distributed AI computing centers (`building_distributed`, 0.1–10 MW)** embedded inside commercial office towers, R&D hubs, and urban mixed-use complexes. Each node places compact high-density racks (such as 8-GPU edge nodes like RTX PRO 6000D) inside a 50–300 m² podium or basement room to deliver ultra-low-latency (`<= 0.5 ms` in-building LAN) inference, fine-tuning, and strict data-in-building privacy compliance.

## Existing transformer headroom reuse

Commercial office buildings already operate 10kV transformers whose electrical demand peaks during weekday business hours (09:30–18:30) and drops to ~24% standby overnight. Rather than investing in costly urban substation expansion (typically ~2,800 CNY/kVA), AIDCSim co-dispatches flexible AI workloads, chilled-water TES, and fire-rated cabinet BESS inside the dynamic headroom envelope:

```text
P_building_base(t) + P_grid_import(t) <= S_transformer_cap
```

- Flexible post-training and batch jobs shift out of daytime office HVAC peaks into nighttime transformer headroom.
- Battery discharging and DVFS power capping prevent transient peak breaches during summer/winter HVAC surges.
- Nighttime BESS charging is automatically throttled below the remaining transformer headroom limit.

## Waste-heat recovery & ISO/IEC 30134-6 ERE

Warm-water liquid cooling (cold-plate DLC capturing ~68%–88% of server heat) supplies 35–48°C thermal energy that directly offsets building space heating in winter and year-round domestic hot water (pantry, gym, restrooms). AIDCSim tracks **Energy Reuse Effectiveness (ERE)** defined in ISO/IEC 30134-6:

```text
Q_reuse(t) = min(P_IT(t) * r_liquid * eta_hx, Q_space_heat(t) + Q_dhw(t))
ERE        = (E_total - E_heat_reuse) / E_IT
```

Because recovered thermal energy replaces commercial gas/district heating, ERE typically drops well below PUE (down to `0.75–1.05` in northern winters), generating direct thermal revenue credits and avoided heating CO2 emissions.

## BIPV, commercial TOU & multi-tower VPP

Urban towers combine rooftop tilted PV and south-facade BIPV spandrel bands with compact cabinet LFP storage under **`urban_commercial_tou`** tariffs (night valley 23:00–07:00, daytime commercial peak, and summer/winter critical peaks). When `building_count > 1`, AIDCSim models interconnected urban towers sharing a **3D fiber/VPP overlay**, aggregating distributed flexibility into city-level Virtual Power Plant (VPP) peak-shaving programs.

## Neutral benchmark scenarios

| Benchmark Profile | Scale & Nodes | Hardware & Thermal | Key Differentiator |
|---|---:|---|---|
| Grade-A Office Embedded AI Room | 500 kW · 1 tower (~130 m²) | RTX PRO 6000D · hybrid DLC + HX | Shares existing 2.0 MW transformer with heat recovery |
| CBD Multi-Tower Distributed Network | 3.0 MW · 6 towers | RTX PRO 6000D · BIPV + cabinet BESS | Urban VPP aggregation and sub-1.1 ms cross-tower LAN |
