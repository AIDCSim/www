---
title: Cooling & PUE
group: Physics & Models
description: Three-mode economizer thermodynamics, cold-plate liquid cooling, chilled-water thermal energy storage, and Changzhou 8,760-hour TMY weather.
order: 3
---

# Cooling & PUE

## Heat balance & electrical losses

Total facility heat rejection combines active IT power, transformer and HVDC/UPS part-load electrical conversion losses, and lighting/auxiliary loads:

```text
Q_cool(t)    = P_IT(t) + 0.85 * P_elec_loss(t) + P_misc
Q_chiller(t) = max(Q_cool(t) - Q_TES_discharge(t) + Q_TES_charge(t), 0)
P_cooling(t) = Q_chiller(t) / COP(T_wb(t), PLR(t)) + P_IT(t) * r_aux
PUE(t)       = (P_IT(t) + P_cooling(t) + P_elec_loss(t) + P_misc) / P_IT(t)
```

Thermal load is reported in both `MW_th` and Refrigeration Tons (`1 MW_th = 284.345 RT`) for direct alignment with HVAC mechanical schedules.

## Cooling architectures

| Architecture | Heat Rejection Path | Typical Annual PUE (Changzhou) | Est. WUE |
|---|---|---:|---:|
| Cold-plate DLC + Air (`hybrid_dlc`) | 72%–88% warm-water loop (32–38°C dry cooler / tower) + air trim chiller | 1.15 – 1.18 | 0.45 L/kWh |
| Chilled-water Air (`chilled_water_air`) | 12/18°C chilled water with 3-mode water-side economizer | 1.20 – 1.30 | 1.15 L/kWh |
| Immersion Liquid (`immersion`) | 40–50°C dielectric loop rejecting directly via dry coolers / adiabatic towers | 1.10 – 1.13 | 0.22 L/kWh |

## Changzhou climate & four canonical days

Wet-bulb temperature (`T_wb`) is derived via the Stull (2011) psychrometric formula from hourly dry-bulb temperature and relative humidity calibrated to Changzhou, Jiangsu (31.81°N, 119.97°E; ~1,085 PV equivalent full-load hours/year).

- **Summer Peak Heat (July)** — Extreme hot & humid conditions (`T_wb` up to 28°C) driving mechanical chillers to peak load and testing summer critical-peak tariffs.
- **Meiyu Overcast Rainy (June)** — Prolonged low irradiance (PV peaking ~25%) combined with high humidity (90%+ RH).
- **Spring Midday Valley (April)** — Clear skies paired with Jiangsu's 4-hour midday valley window (10:00–14:00) ideal for PV self-use, BESS charging, and elastic batch compute.
- **Winter Free Cooling (January)** — Cold ambient air enabling full water-side / dry-cooler free cooling (`PUE < 1.10`, high COP).

## Thermal energy storage (TES)

An optional chilled-water thermal storage tank (`tes_capacity_mwh_th`) decouples chiller electricity consumption from instantaneous IT heat load. The LP optimizer charges the TES tank during cheap valley or surplus-PV periods and discharges cold water during critical peaks and grid demand response events.
