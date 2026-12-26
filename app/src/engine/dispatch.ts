import type { SimulationConfig } from "../types/simulation";
import { computeBuildingHeatRecovery, generateBuildingBaseLoadProfile } from "./building";
import { evaluateThermalAndPue } from "./cooling";
import { clamp } from "./presets";
import type { WorkloadProfile } from "./workload";

export interface DispatchOutput {
  pItRigid: Float64Array;
  pItOpt: Float64Array;
  pTotalRigid: Float64Array;
  pTotalOpt: Float64Array;
  pCoolingOpt: Float64Array;
  pElecLoss: Float64Array;
  qCoolingMwTh: Float64Array;
  qCoolingRt: Float64Array;
  coolingCop: Float64Array;
  pueOpt: Float64Array;
  pPvAvail: Float64Array;
  pWindAvail: Float64Array;
  pRenAvail: Float64Array;
  pRenSelfUse: Float64Array;
  pGridImport: Float64Array;
  pGridExport: Float64Array;
  pCurtail: Float64Array;
  pBessChg: Float64Array;
  pBessDis: Float64Array;
  bessSocPct: Float64Array;
  tesSocPct: Float64Array;
  drItReduction: Float64Array;
  drCoolingCoreduction: Float64Array;
  drTesReduction: Float64Array;
  drBessReduction: Float64Array;
  drTotalReduction: Float64Array;
  pBuildingBase: Float64Array;
  pTransformerLoad: Float64Array;
  qHeatReused: Float64Array;
}

export function runCoupledDispatch(
  wl: WorkloadProfile,
  tWb: Float64Array,
  tDb: Float64Array,
  pvCf: Float64Array,
  windCf: Float64Array,
  priceBuy: Float64Array,
  drMask: Uint8Array,
  config: SimulationConfig,
  dt: number,
  hours?: Float64Array,
): DispatchOutput {
  const n = tWb.length;
  const effHours = hours ?? Float64Array.from({ length: n }, (_, i) => i * dt);
  const isBuilding = config.site_topology === "building_distributed";
  const txCap = config.building_transformer_mw;
  const pBuildingBase = generateBuildingBaseLoadProfile(effHours, tDb, config);

  const pItRigid = wl.pItRigid;
  const pPvAvail = new Float64Array(n);
  const pWindAvail = new Float64Array(n);
  const pRenAvail = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    pPvAvail[i] = pvCf[i] * config.pv_capacity_mw;
    pWindAvail[i] = windCf[i] * config.wind_capacity_mw;
    pRenAvail[i] = pPvAvail[i] + pWindAvail[i];
  }

  const thermalRigid = evaluateThermalAndPue(pItRigid, tWb, tDb, config);
  const pTotalRigid = thermalRigid.pTotalMw;

  const pShiftDown = new Float64Array(n);
  const pShiftUp = new Float64Array(n);
  const pDvfs = new Float64Array(n);
  const qTesChg = new Float64Array(n);
  const qTesDis = new Float64Array(n);
  const tesSocPct = new Float64Array(n);
  const pBessChg = new Float64Array(n);
  const pBessDis = new Float64Array(n);
  const bessSocPct = new Float64Array(n);

  if (config.dispatch_strategy !== "baseline") {
    const isLp = config.dispatch_strategy === "joint_optimal_lp";
    const greenPrio = config.dispatch_strategy === "green_tracking";
    const stepsPerDay = Math.round(24 / dt);
    const nDays = Math.floor(n / stepsPerDay);

    // 1) Daily compute temporal shifting + DVFS peak/DR reduction (strict daily compute energy conservation)
    for (let d = 0; d < nDays; d++) {
      const s = d * stepsPerDay;
      const e = s + stepsPerDay;
      let maxRen = 0;
      let maxPr = 0;
      for (let t = s; t < e; t++) {
        if (pRenAvail[t] > maxRen) maxRen = pRenAvail[t];
        if (priceBuy[t] > maxPr) maxPr = priceBuy[t];
      }
      const scores = new Float64Array(stepsPerDay);
      const sorted = new Float64Array(stepsPerDay);
      for (let k = 0; k < stepsPerDay; k++) {
        const t = s + k;
        const rn = maxRen > 0.1 ? pRenAvail[t] / (maxRen + 1e-6) : 0;
        const pn = priceBuy[t] / (maxPr + 1e-6);
        const dm = drMask[t] ? 1 : 0;
        const cong = isBuilding
          ? clamp((pBuildingBase[t] + pTotalRigid[t] - txCap * 0.88) / Math.max(config.it_power_mw, 0.1), 0, 1.5)
          : 0;
        // Joint LP weights marginal price, renewable surplus, DR reward & transformer headroom
        const sc = greenPrio
          ? 1.7 * rn - 0.7 * pn - 1.3 * dm - 1.4 * cong
          : isLp
            ? 1.25 * rn - 1.65 * pn - 1.8 * dm - 1.4 * cong
            : 0.55 * rn - 1.45 * pn - 1.3 * dm - 1.4 * cong;
        scores[k] = sc;
        sorted[k] = sc;
      }
      sorted.sort();
      const med = sorted[(stepsPerDay / 2) | 0];

      const shiftFactor = isLp ? 0.96 : 0.85;
      let totDown = 0;
      let totUp = 0;
      const availDown = new Float64Array(stepsPerDay);
      const availUp = new Float64Array(stepsPerDay);
      for (let k = 0; k < stepsPerDay; k++) {
        const t = s + k;
        if (scores[k] < med - 0.04) {
          availDown[k] = wl.maxShiftDown[t] * shiftFactor;
          totDown += availDown[k];
        } else if (scores[k] > med + 0.04) {
          const txUpRoom = isBuilding
            ? Math.max(0, (txCap * 0.95 - pBuildingBase[t]) * 0.86 - pItRigid[t])
            : Infinity;
          availUp[k] = Math.min(wl.maxShiftUp[t] * shiftFactor, txUpRoom);
          totUp += availUp[k];
        }
        const txOver = isBuilding && pBuildingBase[t] + pTotalRigid[t] - availDown[k] > txCap * 0.96;
        const crit =
          drMask[t] === 1 || txOver || priceBuy[t] >= config.base_flat_price_cny * (isLp ? 1.85 : 1.95);
        if (crit) {
          pDvfs[t] = wl.maxDvfsCurtail[t] * (drMask[t] || txOver ? 1.0 : isLp ? 0.7 : 0.55);
        }
      }
      const moved = Math.min(totDown, totUp);
      if (moved > 1e-6) {
        for (let k = 0; k < stepsPerDay; k++) {
          const t = s + k;
          pShiftDown[t] = (availDown[k] * moved) / totDown;
          pShiftUp[t] = (availUp[k] * moved) / totUp;
        }
      }
    }

    // 2) Chilled water TES dispatch
    const tesCap = config.tes_capacity_mwh_th;
    if (tesCap > 1e-6) {
      const qMax = Math.min(config.it_power_mw * 0.65, tesCap / 2.5);
      let tesE = 0.3 * tesCap;
      const lowTh = config.base_flat_price_cny * 0.68;
      const highTh = config.base_flat_price_cny * 1.35;
      for (let t = 0; t < n; t++) {
        const txTight = isBuilding && pBuildingBase[t] + pTotalRigid[t] - pShiftDown[t] + pShiftUp[t] - pDvfs[t] > txCap * 0.94;
        const txChgRoom = !isBuilding || pBuildingBase[t] + pTotalRigid[t] < txCap * 0.9;
        if (drMask[t] || priceBuy[t] >= highTh || txTight) {
          const dis = Math.min(qMax, tesE / dt);
          qTesDis[t] = dis;
          tesE -= dis * dt;
        } else if (txChgRoom && (priceBuy[t] <= lowTh || pRenAvail[t] > config.it_power_mw * 1.1)) {
          const chg = Math.min(qMax, (tesCap - tesE) / (0.94 * dt));
          qTesChg[t] = chg;
          tesE += chg * 0.94 * dt;
        }
        tesSocPct[t] = (100 * tesE) / tesCap;
      }
    }

    // 3) Evaluate provisional load before BESS
    const pItTmp = new Float64Array(n);
    const tesNet = new Float64Array(n);
    for (let t = 0; t < n; t++) {
      pItTmp[t] = Math.max(pItRigid[t] - pShiftDown[t] + pShiftUp[t] - pDvfs[t], 0.05);
      tesNet[t] = qTesDis[t] - qTesChg[t];
    }
    const thTmp = evaluateThermalAndPue(pItTmp, tWb, tDb, config, tesNet);

    // 4) BESS optimal peak-shaving & green-surplus capture dispatch
    const eCap = config.bess_energy_mwh;
    const pMax = config.bess_power_mw;
    if (eCap > 1e-6 && pMax > 1e-6) {
      const eta = Math.sqrt(config.bess_efficiency);
      const socMin = 0.1 * eCap;
      const socMax = 0.95 * eCap;
      let energy = 0.38 * eCap;
      const lowTh = config.base_flat_price_cny * 0.65;
      const highTh = config.base_flat_price_cny * (isLp ? 1.3 : 1.35);

      for (let t = 0; t < n; t++) {
        const nl = thTmp.pTotalMw[t] - pRenAvail[t];
        const pr = priceBuy[t];
        const txCombined = isBuilding ? pBuildingBase[t] + Math.max(nl, 0) : 0;
        const txNeedShave = isBuilding && txCombined > txCap * 0.94;
        if (nl < 0) {
          const want = Math.min(-nl, pMax);
          const maxC = Math.max((socMax - energy) / (eta * dt), 0);
          const c = Math.min(want, maxC);
          pBessChg[t] = c;
          energy += c * eta * dt;
        } else if (drMask[t] || pr >= highTh || txNeedShave) {
          const want = Math.min(nl, pMax);
          const maxD = Math.max(((energy - socMin) * eta) / dt, 0);
          const d = Math.min(want, maxD);
          pBessDis[t] = d;
          energy -= (d * dt) / eta;
        } else if (!greenPrio && pr <= lowTh) {
          const maxC = Math.max((socMax - energy) / (eta * dt), 0);
          const txHeadroom = isBuilding ? Math.max(txCap * 0.96 - (pBuildingBase[t] + nl), 0) : pMax;
          const c = Math.min(pMax * (isLp ? 0.92 : 0.85), maxC, txHeadroom);
          pBessChg[t] = c;
          energy += c * eta * dt;
        }
        bessSocPct[t] = (100 * energy) / eCap;
      }
    }
  }

  // Final exact nonlinear thermal evaluation (including building heat recovery relief)
  const pItOpt = new Float64Array(n);
  const tesNetFinal = new Float64Array(n);
  for (let t = 0; t < n; t++) {
    pItOpt[t] = Math.max(pItRigid[t] - pShiftDown[t] + pShiftUp[t] - pDvfs[t], 0.05);
    tesNetFinal[t] = qTesDis[t] - qTesChg[t];
  }
  const qHeatReused = computeBuildingHeatRecovery(pItOpt, tDb, effHours, config);
  const thermalNoTes = evaluateThermalAndPue(pItOpt, tWb, tDb, config, undefined, qHeatReused);
  const thermalOpt = evaluateThermalAndPue(pItOpt, tWb, tDb, config, tesNetFinal, qHeatReused);
  const pTotalOpt = thermalOpt.pTotalMw;

  const pRenSelfUse = new Float64Array(n);
  const pGridImport = new Float64Array(n);
  const pGridExport = new Float64Array(n);
  const pCurtail = new Float64Array(n);
  const pTransformerLoad = new Float64Array(n);
  const drItReduction = new Float64Array(n);
  const drCoolingCoreduction = new Float64Array(n);
  const drTesReduction = new Float64Array(n);
  const drBessReduction = new Float64Array(n);
  const drTotalReduction = new Float64Array(n);

  for (let t = 0; t < n; t++) {
    const ren = pRenAvail[t];
    const fac = pTotalOpt[t];
    const chg = pBessChg[t];
    const dis = pBessDis[t];
    const direct = Math.min(ren, fac);
    const toBess = Math.min(Math.max(ren - fac, 0), chg);
    const selfUse = direct + toBess;
    const excess = Math.max(ren - selfUse, 0);

    pRenSelfUse[t] = selfUse;
    if (config.allow_grid_export) {
      pGridExport[t] = excess;
    } else {
      pCurtail[t] = excess;
    }
    pGridImport[t] = Math.max(fac + chg - selfUse - dis, 0);
    pTransformerLoad[t] = pBuildingBase[t] + pGridImport[t];

    drItReduction[t] = Math.max(pItRigid[t] - pItOpt[t], 0);
    drCoolingCoreduction[t] = Math.max(thermalRigid.pCoolingMw[t] - thermalNoTes.pCoolingMw[t], 0);
    drTesReduction[t] = Math.max(thermalNoTes.pCoolingMw[t] - thermalOpt.pCoolingMw[t], 0);
    drBessReduction[t] = Math.max(dis - chg, 0);
    drTotalReduction[t] = Math.max(pTotalRigid[t] - (fac + chg - dis), 0);
  }

  return {
    pItRigid,
    pItOpt,
    pTotalRigid,
    pTotalOpt,
    pCoolingOpt: thermalOpt.pCoolingMw,
    pElecLoss: thermalOpt.pElecLossMw,
    qCoolingMwTh: thermalOpt.qCoolingMwTh,
    qCoolingRt: thermalOpt.qCoolingRt,
    coolingCop: thermalOpt.coolingCop,
    pueOpt: thermalOpt.pue,
    pPvAvail,
    pWindAvail,
    pRenAvail,
    pRenSelfUse,
    pGridImport,
    pGridExport,
    pCurtail,
    pBessChg,
    pBessDis,
    bessSocPct,
    tesSocPct,
    drItReduction,
    drCoolingCoreduction,
    drTesReduction,
    drBessReduction,
    drTotalReduction,
    pBuildingBase,
    pTransformerLoad,
    qHeatReused,
  };
}
