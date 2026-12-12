import type { SimulationConfig } from "../types/simulation";
import { HARDWARE_PROFILES, SeededRng, clamp } from "./presets";

function gpuUtilToPowerPu(util: number, idleRatio: number, exp: number): number {
  const u = clamp(util, 0, 1);
  return idleRatio + (1 - idleRatio) * Math.pow(u, exp);
}

export interface WorkloadProfile {
  pItRigid: Float64Array;
  pPretrain: Float64Array;
  pPosttrain: Float64Array;
  pInference: Float64Array;
  pBatch: Float64Array;
  pIdleFloor: Float64Array;
  maxShiftDown: Float64Array;
  maxShiftUp: Float64Array;
  maxDvfsCurtail: Float64Array;
}

export function generateItWorkloadProfile(
  hours: Float64Array,
  config: SimulationConfig,
  dtHours: number,
  seedOffset = 0,
): WorkloadProfile {
  const n = hours.length;
  const rng = new SeededRng(config.seed + 101 + seedOffset);
  const hw = HARDWARE_PROFILES[config.gpu_arch];

  const ratedActive = config.it_power_mw * config.onboarding_rate;
  const capPre = ratedActive * config.pretrain_share;
  const capPost = ratedActive * config.posttrain_share;
  const capInf = ratedActive * config.inference_share;
  const capBatch = ratedActive * config.batch_hpc_share;

  const faultMask = new Float64Array(n);
  if (config.enable_fault_events) {
    if (n === 96) {
      for (let i = 0; i < n; i++) {
        const hm = hours[i] % 24;
        if (hm >= 8.25 && hm < 9.0) faultMask[i] = 0.32;
      }
    } else {
      const count = Math.min(18, Math.floor(n / 24));
      for (let f = 0; f < count; f++) {
        const s = 24 + Math.floor(rng.next() * (n - 28));
        const dur = 1 + Math.floor(rng.next() * 3);
        const drop = 0.22 + rng.next() * 0.2;
        for (let k = s; k < Math.min(n, s + dur); k++) faultMask[k] = drop;
      }
    }
  }

  const pItRigid = new Float64Array(n);
  const pPretrain = new Float64Array(n);
  const pPosttrain = new Float64Array(n);
  const pInference = new Float64Array(n);
  const pBatch = new Float64Array(n);
  const pIdleFloor = new Float64Array(n);
  const maxShiftDown = new Float64Array(n);
  const maxShiftUp = new Float64Array(n);
  const maxDvfsCurtail = new Float64Array(n);

  const idleRatio = hw.idle_power_ratio;
  const exp = hw.dynamic_exponent;
  const standbyMw = config.it_power_mw * (1 - config.onboarding_rate) * 0.03;
  const idleFloorVal = ratedActive * idleRatio + standbyMw;
  const effDvfs = Math.min(config.dvfs_power_cap_ratio, hw.dvfs_cap_max_reduction);

  let postAr = 0;
  for (let i = 0; i < n; i++) {
    const h = hours[i];
    const hm = h % 24;
    const dayIdx = Math.floor(h / 24);
    const isWeekend = dayIdx % 7 >= 5;
    const seasonalBiz = n > 96 ? 1 + 0.05 * Math.sin((2 * Math.PI * (dayIdx - 45)) / 365) : 1;

    // 1) Pre-training
    const preBase = 0.89 + 0.03 * Math.sin((2 * Math.PI * h) / 72) + rng.normal(0, 0.018);
    const ckptPhase = (h + 1.5) % 6;
    const ckptDip = ckptPhase < Math.max(0.3, dtHours) ? -0.2 : 0;
    const preUtil = clamp(clamp(preBase + ckptDip, 0.25, 0.98) * (1 - faultMask[i]), 0.15, 0.98);

    // 2) Post-training
    postAr = 0.78 * postAr + rng.normal(0, 0.055);
    const postWave =
      0.58 +
      0.22 * Math.exp(-0.5 * ((hm - 14.5) / 4.2) ** 2) +
      0.14 * Math.exp(-0.5 * ((hm - 21.0) / 2.6) ** 2) -
      (isWeekend ? 0.1 : 0);
    const postUtil = clamp((postWave + postAr) * seasonalBiz, 0.12, 0.96);

    // 3) Online inference
    const infDiurnal =
      0.24 +
      (0.48 / (1 + Math.exp(-1.4 * (hm - 8.6)))) * (1 / (1 + Math.exp(0.9 * (hm - 22.8)))) +
      0.14 * Math.exp(-0.5 * ((hm - 11.0) / 2.0) ** 2) +
      0.16 * Math.exp(-0.5 * ((hm - 15.5) / 2.2) ** 2) +
      0.19 * Math.exp(-0.5 * ((hm - 20.75) / 1.6) ** 2);
    const infUtil = clamp(infDiurnal * (isWeekend ? 0.86 : 1) * seasonalBiz + rng.normal(0, 0.02), 0.14, 0.96);

    // 4) Batch / HPC
    const batchWave = 0.68 + 0.12 * Math.cos((2 * Math.PI * (hm - 3.0)) / 24) + rng.normal(0, 0.035);
    const batchUtil = clamp(batchWave * seasonalBiz, 0.2, 0.95);

    const pPre = capPre * gpuUtilToPowerPu(preUtil, idleRatio, exp);
    const pPost = capPost * gpuUtilToPowerPu(postUtil, idleRatio, exp);
    const pInf = capInf * gpuUtilToPowerPu(infUtil, idleRatio, exp);
    const pBat = capBatch * gpuUtilToPowerPu(batchUtil, idleRatio, exp);
    const pTot = pPre + pPost + pInf + pBat + standbyMw;

    pPretrain[i] = pPre;
    pPosttrain[i] = pPost;
    pInference[i] = pInf;
    pBatch[i] = pBat;
    pIdleFloor[i] = idleFloorVal;
    pItRigid[i] = pTot;

    const dynPre = Math.max(pPre - capPre * idleRatio, 0);
    const dynPost = Math.max(pPost - capPost * idleRatio, 0);
    const dynInf = Math.max(pInf - capInf * idleRatio, 0);
    const dynBat = Math.max(pBat - capBatch * idleRatio, 0);

    const rawShift = (1.0 * dynBat + 0.7 * dynPost + 0.25 * dynPre) * (config.flex_shift_ratio / 0.5);
    maxShiftDown[i] = Math.max(Math.min(rawShift, (pTot - idleFloorVal) * config.flex_shift_ratio), 0);
    maxShiftUp[i] = Math.max(ratedActive * 0.96 - pTot, 0);
    maxDvfsCurtail[i] = Math.max(effDvfs * (dynPre + dynPost + dynBat + 0.35 * dynInf), 0);
  }

  return {
    pItRigid,
    pPretrain,
    pPosttrain,
    pInference,
    pBatch,
    pIdleFloor,
    maxShiftDown,
    maxShiftUp,
    maxDvfsCurtail,
  };
}
