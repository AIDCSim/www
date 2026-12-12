import type { SimulationConfig, SimulationResult } from "../types/simulation";
import { HARDWARE_PROFILES, SeededRng, clamp, roundN } from "./presets";

export function simulateAiMicroTransients(
  config: SimulationConfig,
  durationSec = 300,
): SimulationResult["transients"] {
  const rng = new SeededRng(config.seed + 909);
  const hw = HARDWARE_PROFILES[config.gpu_arch];
  const activeIt = config.it_power_mw * config.onboarding_rate;
  const pTrainCap = activeIt * (config.pretrain_share + 0.5 * config.posttrain_share);
  const pOtherCap = activeIt - pTrainCap;

  const pItRaw = new Float64Array(durationSec);
  const pFacRaw = new Float64Array(durationSec);
  const pGridSmooth = new Float64Array(durationSec);
  const pBessBuf = new Float64Array(durationSec);

  const alphaTh = 1 / 18;
  const bessPcs = config.bess_power_mw;
  const tauSmooth = bessPcs > 0.1 ? 22 : 1;

  let pCoolInst = 0;
  let maxFac = -Infinity;
  let minFac = Infinity;
  let sumFac = 0;
  let maxRawRamp = 0;
  let maxSmoothRamp = 0;
  let maxBess = 0;

  for (let i = 0; i < durationSec; i++) {
    const phase = (i % 11) / 11;
    let bsp = phase < 0.78 ? 0.93 + rng.normal(0, 0.015) : 0.56 + rng.normal(0, 0.025);
    if (phase < 0.09) bsp += 0.06;
    bsp = clamp(bsp, 0.35, 1.03);
    if (i >= 145 && i < 168) {
      bsp = hw.idle_power_ratio + 0.08 + rng.normal(0, 0.015);
    }
    const other = clamp(0.72 + 0.03 * Math.sin((2 * Math.PI * i) / 90) + rng.normal(0, 0.012), 0.3, 0.95);
    const it = pTrainCap * bsp + pOtherCap * other;
    pItRaw[i] = it;

    const targetCool = it * 0.19;
    pCoolInst = i === 0 ? targetCool : (1 - alphaTh) * pCoolInst + alphaTh * targetCool;
    const fac = it + pCoolInst;
    pFacRaw[i] = fac;

    if (fac > maxFac) maxFac = fac;
    if (fac < minFac) minFac = fac;
    sumFac += fac;

    if (i === 0) {
      pGridSmooth[0] = fac;
    } else {
      const desired = pGridSmooth[i - 1] + (fac - pGridSmooth[i - 1]) / tauSmooth;
      const actualBess = clamp(fac - desired, -bessPcs, bessPcs);
      pBessBuf[i] = actualBess;
      pGridSmooth[i] = fac - actualBess;

      const rr = Math.abs(fac - pFacRaw[i - 1]);
      const sr = Math.abs(pGridSmooth[i] - pGridSmooth[i - 1]);
      if (rr > maxRawRamp) maxRawRamp = rr;
      if (sr > maxSmoothRamp) maxSmoothRamp = sr;
      if (Math.abs(actualBess) > maxBess) maxBess = Math.abs(actualBess);
    }
  }

  const meanFac = sumFac / durationSec;
  return {
    time_sec: Array.from({ length: durationSec }, (_, i) => i),
    p_it_raw_mw: Array.from(pItRaw, (v) => roundN(v, 3)),
    p_facility_raw_mw: Array.from(pFacRaw, (v) => roundN(v, 3)),
    p_grid_smoothed_mw: Array.from(pGridSmooth, (v) => roundN(v, 3)),
    p_bess_buffer_mw: Array.from(pBessBuf, (v) => roundN(v, 3)),
    metrics: {
      peak_to_trough_swing_mw: roundN(maxFac - minFac, 3),
      peak_to_trough_pct: roundN((100 * (maxFac - minFac)) / Math.max(meanFac, 0.1), 1),
      raw_max_ramp_mw_per_sec: roundN(maxRawRamp, 3),
      smoothed_max_ramp_mw_per_sec: roundN(maxSmoothRamp, 3),
      ramp_reduction_pct: roundN(100 * (1 - maxSmoothRamp / Math.max(maxRawRamp, 1e-6)), 1),
      bess_peak_buffer_mw: roundN(maxBess, 3),
    },
  };
}
