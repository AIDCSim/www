import type { SimulationConfig } from "../types/simulation";
import { HARDWARE_PROFILES, clamp } from "./presets";

/**
 * Generates commercial office tower non-IT electrical base load (lighting, elevators,
 * plug loads, and weather-sensitive building HVAC) for transformer headroom co-dispatch.
 */
export function generateBuildingBaseLoadProfile(
  hours: Float64Array,
  tDbC: Float64Array,
  config: SimulationConfig,
): Float64Array {
  const n = hours.length;
  const out = new Float64Array(n);
  if (config.site_topology !== "building_distributed" || config.building_base_load_mw <= 0) {
    return out;
  }

  const isAnnual = n > 96;
  for (let i = 0; i < n; i++) {
    const h = hours[i];
    const hm = ((h % 24) + 24) % 24;
    const dayIdx = Math.floor(h / 24);
    const isWeekend = isAnnual && dayIdx % 7 >= 5;

    // Smooth commercial office occupancy bell: ramp at 08:15, plateau 09:30-18:30, taper 19:30-21:30
    const morningRamp = 1 / (1 + Math.exp(-1.9 * (hm - 8.25)));
    const eveningDrop = 1 / (1 + Math.exp(1.4 * (hm - 19.75)));
    const lunchDip = -0.05 * Math.exp(-0.5 * ((hm - 12.6) / 0.8) ** 2);
    const occCore = clamp(morningRamp * eveningDrop + lunchDip, 0, 1);
    const occScale = isWeekend ? 0.64 : 1.0;

    // Weather-sensitive commercial HVAC adjustment
    const tDb = tDbC[i] ?? 18;
    const summerHvac = 0.14 * clamp((tDb - 24) / 12, 0, 1);
    const winterHvac = 0.1 * clamp((8 - tDb) / 12, 0, 1);
    const hvacAdj = (summerHvac + winterHvac) * (0.35 + 0.65 * occCore);

    const pu = clamp(0.24 + 0.62 * occCore * occScale + hvacAdj, 0.22, 1.0);
    out[i] = config.building_base_load_mw * pu;
  }
  return out;
}

/**
 * Computes warm-water liquid cooling waste heat recovered for building space heating
 * and year-round domestic hot water (ISO/IEC 30134-6 ERE).
 */
export function computeBuildingHeatRecovery(
  pItOpt: Float64Array,
  tDbC: Float64Array,
  hours: Float64Array,
  config: SimulationConfig,
): Float64Array {
  const n = pItOpt.length;
  const out = new Float64Array(n);
  if (config.site_topology !== "building_distributed" || !config.heat_recovery_enabled) {
    return out;
  }

  const hw = HARDWARE_PROFILES[config.gpu_arch];
  const spaceScale = Math.max(config.building_base_load_mw * 0.85, config.it_power_mw * 1.1);
  const dhwScale = Math.max(config.building_base_load_mw, config.it_power_mw);

  for (let i = 0; i < n; i++) {
    const hm = ((hours[i] % 24) + 24) % 24;
    const tDb = tDbC[i] ?? 18;
    const qAvail = pItOpt[i] * hw.liquid_heat_capture_ratio * config.heat_recovery_efficiency;

    // Winter / shoulder-season space heating demand
    const coldFrac = clamp((15 - tDb) / 17, 0, 1);
    const inBuildHrs = hm >= 7.0 && hm < 21.0 ? 1.0 : 0.48;
    const qSpaceDemand = coldFrac * inBuildHrs * spaceScale;

    // Year-round podium domestic hot water (pantry, gym, restrooms)
    const dhwFrac = hm >= 6.5 && hm < 22.5 ? 0.14 : 0.04;
    const qDhwDemand = dhwFrac * dhwScale;

    out[i] = Math.min(qAvail, qSpaceDemand + qDhwDemand);
  }
  return out;
}
