import type { SimulationConfig } from "../types/simulation";
import { SeededRng, clamp, roundN } from "./presets";

const TOU_MULTIPLIERS: Record<string, number> = {
  deep_valley: 0.32,
  valley: 0.4,
  flat: 1.0,
  peak: 1.75,
  critical_peak: 2.1,
};

export function classifyJiangsuTouPeriod(month: number, hourFloat: number, isHoliday = false): string {
  const h = ((hourFloat % 24) + 24) % 24;
  if (isHoliday && h >= 10 && h < 14) return "deep_valley";

  if (month === 1 || month === 2 || month === 6 || month === 7 || month === 8 || month === 12) {
    if ((month === 7 || month === 8) && ((h >= 14 && h < 15) || (h >= 19.5 && h < 21.5))) return "critical_peak";
    if ((month === 12 || month === 1) && h >= 18 && h < 20) return "critical_peak";
    if (h >= 14 && h < 22) return "peak";
    if ((h >= 0 && h < 6) || (h >= 11 && h < 13)) return "valley";
    return "flat";
  }

  if (h >= 15 && h < 22) return "peak";
  if ((h >= 2 && h < 6) || (h >= 10 && h < 14)) return "valley";
  return "flat";
}

export function classifyUrbanCommercialTouPeriod(month: number, hourFloat: number): string {
  const h = ((hourFloat % 24) + 24) % 24;
  if (h >= 23 || h < 7) return "valley";
  if ((month === 7 || month === 8) && ((h >= 11 && h < 13) || (h >= 19 && h < 21))) {
    return "critical_peak";
  }
  if ((month === 12 || month === 1) && h >= 18 && h < 20) {
    return "critical_peak";
  }
  if ((h >= 10 && h < 12) || (h >= 14 && h < 21)) {
    return "peak";
  }
  return "flat";
}

export function buildPriceSeries(
  months1To12: Int16Array,
  hours: Float64Array,
  config: SimulationConfig,
  pvCf: Float64Array,
  seed = 42,
): { prices: Float64Array; tiers: string[] } {
  const n = hours.length;
  const prices = new Float64Array(n);
  const tiers: string[] = new Array(n);
  const isAnnual = n === 8760;
  const rng = new SeededRng(seed + 777);

  for (let i = 0; i < n; i++) {
    const m = months1To12[i];
    const h = hours[i];
    const day = (i / 24) | 0;
    const isHol = isAnnual && ((day >= 28 && day < 35) || (day >= 120 && day < 125) || (day >= 273 && day < 280));
    const tier =
      config.market_mode === "urban_commercial_tou"
        ? classifyUrbanCommercialTouPeriod(m, h)
        : classifyJiangsuTouPeriod(m, h, isHol);
    tiers[i] = tier;
    const touPrice = config.base_flat_price_cny * TOU_MULTIPLIERS[tier];

    if (config.market_mode === "jiangsu_tou" || config.market_mode === "urban_commercial_tou") {
      prices[i] = roundN(touPrice, 4);
    } else {
      const hm = h % 24;
      const solarDepress = -0.34 * clamp(pvCf[i], 0, 1);
      const eveningRamp = 0.55 * Math.exp(-0.5 * ((hm - 19.5) / 1.6) ** 2);
      const summerAdder = m === 7 || m === 8 ? 0.16 : 0;
      prices[i] = roundN(
        clamp(0.58 * touPrice + 0.42 * config.base_flat_price_cny + solarDepress + eveningRamp + summerAdder + rng.normal(0, 0.035), 0.06, 1.65),
        4,
      );
    }
  }
  return { prices, tiers };
}

export function buildDrWindowMask(months1To12: Int16Array, hours: Float64Array, config: SimulationConfig): Uint8Array {
  const n = hours.length;
  const mask = new Uint8Array(n);
  if (!config.dr_enabled || config.dr_target_reduction_mw <= 0) return mask;

  if (n === 96) {
    const m = months1To12[0];
    for (let i = 0; i < n; i++) {
      const hm = hours[i] % 24;
      if (m === 6 || m === 7 || m === 8) {
        if ((hm >= 14 && hm < 15.5) || (hm >= 19.5 && hm < 21.5)) mask[i] = 1;
      } else if (m === 12 || m === 1 || m === 2) {
        if (hm >= 18 && hm < 20) mask[i] = 1;
      } else if (hm >= 18.5 && hm < 20.5) {
        mask[i] = 1;
      }
    }
    return mask;
  }

  const nSummer = Math.max(1, Math.floor(config.dr_events_per_year * 0.7));
  const nWinter = Math.max(0, config.dr_events_per_year - nSummer);
  const selectedDays = new Set<number>();
  for (let k = 0; k < nSummer; k++) {
    selectedDays.add(Math.round(185 + (k * 55) / Math.max(nSummer - 1, 1)));
  }
  for (let k = 0; k < nWinter; k++) {
    selectedDays.add(Math.round(5 + (k * 35) / Math.max(nWinter - 1, 1)));
  }

  for (let i = 0; i < n; i++) {
    const d = (i / 24) | 0;
    if (!selectedDays.has(d)) continue;
    const hm = hours[i] % 24;
    if ((d >= 185 && d <= 240 && ((hm >= 14 && hm < 15.5) || (hm >= 19.5 && hm < 21.5))) || (d < 100 && hm >= 18 && hm < 20)) {
      mask[i] = 1;
    }
  }
  return mask;
}
