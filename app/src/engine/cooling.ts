import type { CoolingType, SimulationConfig } from "../types/simulation";
import { HARDWARE_PROFILES, clamp } from "./presets";

export const MW_TH_TO_RT = 284.345;

function electricalLossMw(pIt: number, ratedIt: number, nomEff: number): number {
  const lr = clamp(pIt / Math.max(ratedIt, 0.1), 0.05, 1.15);
  const eff = clamp(nomEff - 0.018 * (lr - 0.72) ** 2 - 0.004 / Math.max(lr, 0.15), 0.88, 0.985);
  return pIt * (1 / eff - 1);
}

export function computeCoolingCopPoint(
  tWb: number,
  tDb: number,
  plr: number,
  coolingType: CoolingType,
  liquidShare: number,
): { cop: number; auxRatio: number } {
  const plrC = clamp(plr, 0.15, 1.05);
  const plrFactor = 1 - 0.22 * (plrC - 0.75) ** 2;

  if (coolingType === "immersion") {
    const copRaw = 21 - 0.38 * Math.max(tWb - 2, 0) - 0.1 * Math.max(tDb - 28, 0);
    return { cop: clamp(copRaw * plrFactor, 8.5, 24), auxRatio: 0.018 };
  }

  const chillerAir = (5.4 - 0.08 * Math.max(tWb - 10, 0)) * plrFactor;
  const freeAir = clamp(14.5 - 0.35 * Math.max(tWb, 0), 9, 17);
  const econAir = clamp((15 - tWb) / 9, 0, 1);
  const copAir = 1 / (econAir / freeAir + (1 - econAir) / Math.max(chillerAir, 2.8));

  if (coolingType === "chilled_water_air") {
    return { cop: clamp(copAir, 2.9, 15), auxRatio: 0.055 + 0.015 * Math.pow(plrC, 1.5) };
  }

  const copLiqFree = clamp(16.5 - 0.3 * Math.max(tWb - 4, 0), 9, 18);
  const trimFrac = clamp((tWb - 21) / 7, 0, 0.55);
  const copLiq = 1 / ((1 - trimFrac) / copLiqFree + trimFrac / 5.0);
  const effCop = 1 / (liquidShare / copLiq + (1 - liquidShare) / copAir);
  return { cop: clamp(effCop, 4.0, 17.5), auxRatio: 0.032 + 0.01 * Math.pow(plrC, 1.3) };
}

export interface ThermalResult {
  qCoolingMwTh: Float64Array;
  qCoolingRt: Float64Array;
  coolingCop: Float64Array;
  pCoolingMw: Float64Array;
  pElecLossMw: Float64Array;
  pTotalMw: Float64Array;
  pue: Float64Array;
}

export function evaluateThermalAndPue(
  pIt: Float64Array,
  tWb: Float64Array,
  tDb: Float64Array,
  config: SimulationConfig,
  tesNetDis?: Float64Array,
  qHeatReused?: Float64Array,
): ThermalResult {
  const n = pIt.length;
  const hw = HARDWARE_PROFILES[config.gpu_arch];
  const pMisc = config.it_power_mw * 0.008;

  const qCoolingMwTh = new Float64Array(n);
  const qCoolingRt = new Float64Array(n);
  const coolingCop = new Float64Array(n);
  const pCoolingMw = new Float64Array(n);
  const pElecLossMw = new Float64Array(n);
  const pTotalMw = new Float64Array(n);
  const pue = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const it = pIt[i];
    const eLoss = electricalLossMw(it, config.it_power_mw, config.ups_efficiency);
    const qHeat = it + 0.85 * eLoss + pMisc;
    const qAfterTes = tesNetDis ? Math.max(qHeat - tesNetDis[i], 0) : qHeat;
    const qChiller = qHeatReused ? Math.max(qAfterTes - 0.35 * qHeatReused[i], 0) : qAfterTes;
    const plr = qChiller / Math.max(config.it_power_mw * 1.08, 0.1);
    const { cop, auxRatio } = computeCoolingCopPoint(
      tWb[i],
      tDb[i],
      plr,
      config.cooling_type,
      hw.liquid_heat_capture_ratio,
    );
    const pCool = qChiller / cop + it * auxRatio;
    const pTot = it + pCool + eLoss + pMisc;

    qCoolingMwTh[i] = qHeat;
    qCoolingRt[i] = qHeat * MW_TH_TO_RT;
    coolingCop[i] = cop;
    pCoolingMw[i] = pCool;
    pElecLossMw[i] = eLoss + pMisc;
    pTotalMw[i] = pTot;
    pue[i] = pTot / Math.max(it, 0.05);
  }

  return { qCoolingMwTh, qCoolingRt, coolingCop, pCoolingMw, pElecLossMw, pTotalMw, pue };
}
