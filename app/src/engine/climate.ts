import type { TypicalDayType } from "../types/simulation";
import { SeededRng, clamp } from "./presets";

export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTHLY_MEAN_TEMP_C = [3.8, 5.9, 10.6, 16.4, 21.6, 25.4, 29.1, 28.6, 24.1, 18.6, 12.5, 6.2];
const MONTHLY_DIURNAL_AMP_C = [4.0, 4.3, 4.8, 5.2, 5.1, 4.2, 4.6, 4.5, 4.4, 4.8, 4.5, 4.1];
const MONTHLY_MEAN_RH = [74, 74, 73, 73, 74, 82, 81, 80, 78, 74, 74, 72];
const MONTHLY_CLEARNESS = [0.54, 0.56, 0.58, 0.62, 0.64, 0.48, 0.66, 0.68, 0.62, 0.6, 0.57, 0.55];

export function stullWetBulbC(t: number, rhPct: number): number {
  const rh = clamp(rhPct, 5, 99);
  return (
    t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(t + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035
  );
}

function periodicInterp(x: number, xs: number[], ys: number[]): number {
  const n = xs.length;
  for (let i = 0; i < n; i++) {
    const x0 = xs[i];
    const x1 = i + 1 < n ? xs[i + 1] : xs[0] + 1;
    const xx = x < xs[0] ? x + 1 : x;
    if (xx >= x0 && xx <= x1) {
      const t = (xx - x0) / (x1 - x0);
      const y0 = ys[i];
      const y1 = ys[(i + 1) % n];
      return y0 + t * (y1 - y0);
    }
  }
  return ys[0];
}

export interface AnnualWeather {
  month: Int16Array; // 0..11
  hourOfDay: Int16Array; // 0..23
  tDbC: Float64Array;
  tWbC: Float64Array;
  pvCf: Float64Array;
  windCf: Float64Array;
}

export function generateChangzhouAnnual8760(seed = 42): AnnualWeather {
  const rng = new SeededRng(seed);
  const monthOfDay = new Int16Array(365);
  let idx = 0;
  for (let m = 0; m < 12; m++) {
    for (let d = 0; d < DAYS_IN_MONTH[m]; d++) monthOfDay[idx++] = m;
  }

  const monthCenters = Array.from({ length: 12 }, (_, m) => (m + 0.5) / 12);
  const synopticT = new Float64Array(365);
  const cloudNoise = new Float64Array(365);
  for (let d = 1; d < 365; d++) {
    synopticT[d] = clamp(0.72 * synopticT[d - 1] + rng.normal(0, 1.8), -6.5, 6.5);
    cloudNoise[d] = 0.55 * cloudNoise[d - 1] + rng.normal(0, 0.16);
  }

  const month = new Int16Array(8760);
  const hourOfDay = new Int16Array(8760);
  const tDbC = new Float64Array(8760);
  const tWbC = new Float64Array(8760);
  const pvCf = new Float64Array(8760);
  const windCf = new Float64Array(8760);

  const latRad = (31.81 * Math.PI) / 180;
  let pvSum = 0;
  let windSum = 0;
  let windAr = 0;

  for (let h = 0; h < 8760; h++) {
    const d = (h / 24) | 0;
    const hr = h % 24;
    month[h] = monthOfDay[d];
    hourOfDay[h] = hr;

    const df = (d + 0.5) / 365;
    const tMean = periodicInterp(df, monthCenters, MONTHLY_MEAN_TEMP_C);
    const tAmp = periodicInterp(df, monthCenters, MONTHLY_DIURNAL_AMP_C);
    const rhBase = periodicInterp(df, monthCenters, MONTHLY_MEAN_RH);
    const clrBase = periodicInterp(df, monthCenters, MONTHLY_CLEARNESS);

    const tDb = tMean + synopticT[d] - tAmp * Math.cos((2 * Math.PI * (hr - 2.5)) / 24) + rng.normal(0, 0.35);
    const rh = clamp(rhBase + 10 * Math.cos((2 * Math.PI * (hr - 2.5)) / 24) + rng.normal(0, 2.5), 30, 98);
    tDbC[h] = tDb;
    tWbC[h] = stullWetBulbC(tDb, rh);

    const decl = ((23.45 * Math.sin((2 * Math.PI * (284 + d + 1)) / 365)) * Math.PI) / 180;
    const ha = (15 * (hr + 0.5 - 12) * Math.PI) / 180;
    const sinAlt = Math.max(Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(ha), 0);

    const dailyClr = clamp(clrBase + cloudNoise[d], 0.14, 0.92);
    const jitter = clamp(1 + rng.normal(0, 0.06), 0.72, 1.15);
    const tilt = 1.08 + 0.1 * Math.cos((2 * Math.PI * (d - 10)) / 365);
    const rawPv = Math.pow(sinAlt, 1.08) * dailyClr * jitter * tilt;
    const tCell = tDb + 26 * clamp(rawPv, 0, 1);
    const pv = clamp(rawPv * (1 - 0.0038 * Math.max(tCell - 25, 0)), 0, 0.88);
    pvCf[h] = pv;
    pvSum += pv;

    windAr = 0.93 * windAr + rng.normal(0, 0.055);
    const wSeason = 0.25 + 0.06 * Math.cos((2 * Math.PI * (d - 35)) / 365);
    const wDiurn = 0.035 * Math.cos((2 * Math.PI * (hr - 20)) / 24);
    const w = clamp(wSeason + wDiurn + windAr, 0.02, 0.92);
    windCf[h] = w;
    windSum += w;
  }

  const pvScale = pvSum > 0 ? 1085 / pvSum : 1;
  const windScale = windSum > 0 ? 2150 / windSum : 1;
  for (let h = 0; h < 8760; h++) {
    pvCf[h] = clamp(pvCf[h] * pvScale, 0, 0.9);
    windCf[h] = clamp(windCf[h] * windScale, 0.01, 0.95);
  }
  return { month, hourOfDay, tDbC, tWbC, pvCf, windCf };
}

export interface TypicalDayWeather {
  month: Int16Array; // 1..12
  hour: Float64Array;
  tDbC: Float64Array;
  tWbC: Float64Array;
  pvCf: Float64Array;
  windCf: Float64Array;
}

export function generateTypicalDay96(dayType: TypicalDayType, seed = 42): TypicalDayWeather {
  const dayOffset = { summer_peak: 11, meiyu_cloudy: 29, spring_valley: 47, winter_free_cool: 73 }[dayType];
  const rng = new SeededRng(seed + dayOffset * 131);

  const params = {
    summer_peak: { m: 7, tMean: 33.4, tAmp: 5.2, rh: 74, peakPv: 0.82, wind: 0.18, sr: 5.2, ss: 19.0 },
    meiyu_cloudy: { m: 6, tMean: 24.5, tAmp: 2.2, rh: 91, peakPv: 0.25, wind: 0.22, sr: 5.2, ss: 19.0 },
    spring_valley: { m: 4, tMean: 17.5, tAmp: 5.8, rh: 66, peakPv: 0.86, wind: 0.28, sr: 5.8, ss: 18.4 },
    winter_free_cool: { m: 1, tMean: 2.8, tAmp: 4.4, rh: 68, peakPv: 0.62, wind: 0.34, sr: 6.8, ss: 17.2 },
  }[dayType];

  const month = new Int16Array(96);
  const hour = new Float64Array(96);
  const tDbC = new Float64Array(96);
  const tWbC = new Float64Array(96);
  const pvCf = new Float64Array(96);
  const windCf = new Float64Array(96);

  for (let i = 0; i < 96; i++) {
    const h = i * 0.25;
    month[i] = params.m;
    hour[i] = h;
    const tDb = params.tMean - params.tAmp * Math.cos((2 * Math.PI * (h - 2.5)) / 24) + rng.normal(0, 0.15);
    const rh = clamp(params.rh + 9 * Math.cos((2 * Math.PI * (h - 2.5)) / 24) + rng.normal(0, 1.0), 35, 98);
    tDbC[i] = tDb;
    tWbC[i] = stullWetBulbC(tDb, rh);

    const daylight = clamp((h - params.sr) / (params.ss - params.sr), 0, 1);
    const bell = h >= params.sr && h <= params.ss ? Math.pow(Math.sin(Math.PI * daylight), 1.15) : 0;
    let cloud = 1 + rng.normal(0, 0.02);
    if (dayType === "meiyu_cloudy") {
      cloud = clamp(0.85 + 0.25 * Math.sin(i * 0.35) + rng.normal(0, 0.08), 0.35, 1.15);
    } else if (dayType === "summer_peak") {
      cloud = 1 - 0.18 * Math.exp(-0.5 * ((h - 13.75) / 0.45) ** 2) + rng.normal(0, 0.02);
    }
    pvCf[i] = clamp(bell * params.peakPv * cloud, 0, 0.9);
    windCf[i] = clamp(params.wind + 0.09 * Math.cos((2 * Math.PI * (h - 21)) / 24) + rng.normal(0, 0.02), 0.04, 0.85);
  }
  return { month, hour, tDbC, tWbC, pvCf, windCf };
}
