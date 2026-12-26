import type {
  SimulationConfig,
  SimulationResult,
  SizingOptimizationResult,
  SizingPoint,
} from "../types/simulation";
import { DAYS_IN_MONTH, generateChangzhouAnnual8760, generateTypicalDay96 } from "./climate";
import { type DispatchOutput, runCoupledDispatch } from "./dispatch";
import { buildDrWindowMask, buildPriceSeries } from "./market";
import { HARDWARE_PROFILES, normalizeConfig, roundN } from "./presets";
import { simulateAiMicroTransients } from "./transients";
import { generateItWorkloadProfile } from "./workload";

const ELECTRICITY_EQ_TCE_PER_MWH = 0.1229;
const ELECTRICITY_VAL_TCE_PER_MWH = 0.298;

const PV_CAPEX_CNY_PER_KW = 3200.0;
const WIND_CAPEX_CNY_PER_KW = 4600.0;
const BESS_CAPEX_CNY_PER_KWH = 850.0;
const TES_CAPEX_CNY_PER_KWH_TH = 260.0;
const HEAT_RECOVERY_CAPEX_CNY_PER_KW = 180.0;
const URBAN_TRANSFORMER_CAPEX_WAN_PER_KVA = 0.28;
const HEAT_CARBON_T_PER_MWH_TH = 0.216;

function sumArr(arr: Float64Array): number {
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s;
}

function maxArr(arr: Float64Array): number {
  let m = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > m) m = arr[i];
  }
  return m;
}

function minArr(arr: Float64Array): number {
  let m = Infinity;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] < m) m = arr[i];
  }
  return m;
}

function toRoundedList(arr: Float64Array, digits: number): number[] {
  const out: number[] = new Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = roundN(arr[i], digits);
  return out;
}

function computeAnnualEconomicsAndKpis(
  disp: DispatchOutput,
  months0To11: Int16Array,
  priceBuy: Float64Array,
  drMask: Uint8Array,
  config: SimulationConfig,
): SimulationResult["kpis"] {
  const n = disp.pItOpt.length;
  const totalItMwh = sumArr(disp.pItOpt);
  const totalFacMwh = sumArr(disp.pTotalOpt);
  const totalCoolingMwh = sumArr(disp.pCoolingOpt);
  const totalRenAvailMwh = sumArr(disp.pRenAvail);
  const totalPvMwh = sumArr(disp.pPvAvail);
  const totalWindMwh = sumArr(disp.pWindAvail);
  const totalRenSelfMwh = sumArr(disp.pRenSelfUse);
  const totalGridImportMwh = sumArr(disp.pGridImport);
  const totalGridExportMwh = sumArr(disp.pGridExport);
  const totalCurtailMwh = sumArr(disp.pCurtail);

  const annualPue = totalFacMwh / Math.max(totalItMwh, 1e-6);
  const peakPue = maxArr(disp.pueOpt);
  const minPue = minArr(disp.pueOpt);
  const avgCop = sumArr(disp.coolingCop) / Math.max(n, 1);

  const peakFacMw = maxArr(disp.pTotalOpt);
  const avgFacMw = totalFacMwh / Math.max(n, 1);
  const minFacMw = minArr(disp.pTotalOpt);
  const peakGridMw = maxArr(disp.pGridImport);
  const peakGridRigidMw = maxArr(disp.pTotalRigid);
  const loadFactorPct = (100.0 * avgFacMw) / Math.max(peakFacMw, 1e-6);

  let selfUseOfGenPct = 0;
  let exportOfGenPct = 0;
  let curtailPct = 0;
  if (totalRenAvailMwh > 1e-3) {
    selfUseOfGenPct = (100.0 * totalRenSelfMwh) / totalRenAvailMwh;
    exportOfGenPct = (100.0 * totalGridExportMwh) / totalRenAvailMwh;
    curtailPct = (100.0 * totalCurtailMwh) / totalRenAvailMwh;
  }

  const greenShareOfLoadPct =
    (100.0 * Math.min(totalRenSelfMwh, totalFacMwh)) / Math.max(totalFacMwh, 1e-6);

  const passSelfUse60 = totalRenAvailMwh > 1e-3 && selfUseOfGenPct >= 60.0;
  const passGreen30_2025 = greenShareOfLoadPct >= 30.0;
  const passGreen35_2030 = greenShareOfLoadPct >= 35.0;
  const passExport20 = exportOfGenPct <= 20.0 + 1e-6;
  const pass650Overall = passSelfUse60 && passGreen30_2025 && passExport20;

  const energyEqTce = totalFacMwh * ELECTRICITY_EQ_TCE_PER_MWH;
  const energyValTce = totalFacMwh * ELECTRICITY_VAL_TCE_PER_MWH;
  const reviewLevelZh =
    energyEqTce >= 10000.0
      ? "省级节能审查（江苏省发改委，≥1万tce）"
      : "市级节能审查（常州市发改委，<1万tce）";
  const reviewLevelEn =
    energyEqTce >= 10000.0
      ? "Provincial Review (Jiangsu NDRC, >=10k tce)"
      : "Municipal Review (Changzhou NDRC, <10k tce)";

  const grossCarbonT = totalFacMwh * config.grid_carbon_factor_t_mwh;
  const netCarbonT = totalGridImportMwh * config.grid_carbon_factor_t_mwh;
  const carbonAvoidedT = Math.max(grossCarbonT - netCarbonT, 0.0);
  const wueMap: Record<SimulationConfig["cooling_type"], number> = {
    hybrid_dlc: 0.45,
    chilled_water_air: 1.15,
    immersion: 0.22,
  };
  const wueLPerKwh = wueMap[config.cooling_type];

  let energyBillCny = 0;
  let exportRevCny = 0;
  let rigidEnergyBillCny = 0;
  let totalRigidMwh = 0;

  const monthPeakGrid = new Float64Array(12);
  const monthGridMwh = new Float64Array(12);
  const monthPeakRigid = new Float64Array(12);
  const monthRigidMwh = new Float64Array(12);

  let drCount = 0;
  let drEnergyMwh = 0;
  let drMaxReductionMw = 0;

  for (let i = 0; i < n; i++) {
    const gImp = disp.pGridImport[i];
    const gExp = disp.pGridExport[i];
    const rTot = disp.pTotalRigid[i];
    const p = priceBuy[i];

    energyBillCny += gImp * p * 1000.0;
    exportRevCny += gExp * config.feed_in_tariff_cny * 1000.0;
    rigidEnergyBillCny += rTot * p * 1000.0;
    totalRigidMwh += rTot;

    const m = months0To11[i];
    if (gImp > monthPeakGrid[m]) monthPeakGrid[m] = gImp;
    monthGridMwh[m] += gImp;
    if (rTot > monthPeakRigid[m]) monthPeakRigid[m] = rTot;
    monthRigidMwh[m] += rTot;

    if (drMask[i] === 1) {
      const red = disp.drTotalReduction[i];
      drCount++;
      drEnergyMwh += red;
      if (red > drMaxReductionMw) drMaxReductionMw = red;
    }
  }

  let demandBillCny = 0;
  let rigidDemandBillCny = 0;
  for (let m = 0; m < 12; m++) {
    const peakKw = monthPeakGrid[m] * 1000.0;
    const kwh = monthGridMwh[m] * 1000.0;
    const disc = peakKw > 0 && kwh / Math.max(peakKw, 1.0) >= 260.0 ? 0.9 : 1.0;
    demandBillCny += peakKw * config.demand_charge_cny_kw_month * disc;

    const rPeakKw = monthPeakRigid[m] * 1000.0;
    const rKwh = monthRigidMwh[m] * 1000.0;
    const rDisc = rPeakKw > 0 && rKwh / Math.max(rPeakKw, 1.0) >= 260.0 ? 0.9 : 1.0;
    rigidDemandBillCny += rPeakKw * config.demand_charge_cny_kw_month * rDisc;
  }

  const drAvgReductionMw = drCount > 0 ? drEnergyMwh / drCount : 0.0;
  const drEnergyRevCny = drEnergyMwh * config.dr_energy_subsidy_cny_kwh * 1000.0;
  const drCapRevCny = config.dr_enabled
    ? Math.min(drAvgReductionMw, config.dr_target_reduction_mw) *
      1000.0 *
      config.dr_capacity_subsidy_cny_kw_yr
    : 0.0;
  const drTotalRevCny = drEnergyRevCny + drCapRevCny;

  // Building-distributed transformer reuse, waste-heat recovery (ERE) & urban economics
  const isBuilding = config.site_topology === "building_distributed";
  const hw = HARDWARE_PROFILES[config.gpu_arch];
  const estRacks = Math.max(1, Math.round((config.it_power_mw * 1000.0) / hw.rack_density_kw));
  const perBuildingItKw = roundN((config.it_power_mw * 1000.0) / Math.max(config.building_count, 1), 1);
  const estMachineRoomAreaM2 = Math.max(24, Math.round(estRacks * 4.4 + 28 * config.building_count));

  let peakBuildingBaseMw = 0;
  let peakCombinedRigidMw = 0;
  let peakCombinedOptMw = 0;
  let txOverloadHoursRigid = 0;
  let txOverloadHoursOpt = 0;
  let totalHeatReusedMwhTh = 0;
  const txCap = config.building_transformer_mw;

  for (let i = 0; i < n; i++) {
    const bBase = disp.pBuildingBase[i];
    const combRigid = bBase + disp.pTotalRigid[i];
    const combOpt = disp.pTransformerLoad[i];
    if (bBase > peakBuildingBaseMw) peakBuildingBaseMw = bBase;
    if (combRigid > peakCombinedRigidMw) peakCombinedRigidMw = combRigid;
    if (combOpt > peakCombinedOptMw) peakCombinedOptMw = combOpt;
    if (isBuilding && combRigid > txCap + 1e-3) txOverloadHoursRigid++;
    if (isBuilding && combOpt > txCap + 1e-3) txOverloadHoursOpt++;
    totalHeatReusedMwhTh += disp.qHeatReused[i];
  }

  const strictAvoidedMw = Math.max(
    0,
    Math.min(peakCombinedRigidMw, txCap + config.it_power_mw * 1.4) - Math.max(peakCombinedOptMw, txCap),
  );
  const effectiveShavedMw =
    strictAvoidedMw > 0 ? strictAvoidedMw : Math.max(peakCombinedRigidMw - peakCombinedOptMw, 0);
  const avoidedExpansionKva = isBuilding ? Math.round((effectiveShavedMw / 0.85) * 1000.0) : 0;
  const avoidedExpansionCapexWanCny = roundN(avoidedExpansionKva * URBAN_TRANSFORMER_CAPEX_WAN_PER_KVA, 1);
  const passTransformerCap = !isBuilding || peakCombinedOptMw <= txCap + 1e-3;
  const txUtilPct = isBuilding ? roundN((100.0 * peakCombinedOptMw) / Math.max(txCap, 0.1), 1) : 0;
  const annualEre = roundN((totalFacMwh - totalHeatReusedMwhTh) / Math.max(totalItMwh, 1e-6), 4);
  const heatRecoveryRevCny =
    isBuilding && config.heat_recovery_enabled
      ? totalHeatReusedMwhTh * config.heating_fuel_price_cny_kwh_th * 1000.0
      : 0.0;
  const heatCarbonAvoidedT = roundN(totalHeatReusedMwhTh * HEAT_CARBON_T_PER_MWH_TH, 1);
  const inBuildingLatencyMs =
    config.building_count <= 1 ? 0.35 : roundN(0.45 + 0.12 * Math.min(config.building_count, 12), 2);

  const rigidTotalCostCny = rigidEnergyBillCny + rigidDemandBillCny;

  const capexCny =
    config.pv_capacity_mw * 1000.0 * PV_CAPEX_CNY_PER_KW +
    config.wind_capacity_mw * 1000.0 * WIND_CAPEX_CNY_PER_KW +
    config.bess_energy_mwh * 1000.0 * BESS_CAPEX_CNY_PER_KWH +
    config.tes_capacity_mwh_th * 1000.0 * TES_CAPEX_CNY_PER_KWH_TH +
    (isBuilding && config.heat_recovery_enabled
      ? config.it_power_mw * 1000.0 * HEAT_RECOVERY_CAPEX_CNY_PER_KW
      : 0.0);
  const omCnyYr = capexCny * 0.012;

  const netPowerCostCny =
    energyBillCny + demandBillCny - exportRevCny - drTotalRevCny - heatRecoveryRevCny + omCnyYr;
  const annualSavingsCny = rigidTotalCostCny - netPowerCostCny;
  const lcoeCnyKwh = netPowerCostCny / Math.max(totalFacMwh * 1000.0, 1.0);
  const rigidLcoeCnyKwh = rigidTotalCostCny / Math.max(totalRigidMwh * 1000.0, 1.0);

  const paybackYears =
    capexCny > 0 && annualSavingsCny > 1e4 ? capexCny / annualSavingsCny : null;

  let irrPct: number | null = null;
  if (capexCny > 0 && annualSavingsCny > 0) {
    let lo = -0.15;
    let hi = 0.8;
    for (let iter = 0; iter < 32; iter++) {
      const mid = 0.5 * (lo + hi);
      let npv = -capexCny;
      for (let yr = 1; yr <= 15; yr++) {
        npv += annualSavingsCny / Math.pow(1.0 + mid, yr);
      }
      if (npv > 0) lo = mid;
      else hi = mid;
    }
    irrPct = roundN(100.0 * 0.5 * (lo + hi), 1);
  }

  return {
    energy: {
      total_it_mwh: roundN(totalItMwh, 1),
      total_facility_mwh: roundN(totalFacMwh, 1),
      total_cooling_mwh: roundN(totalCoolingMwh, 1),
      total_pv_mwh: roundN(totalPvMwh, 1),
      total_wind_mwh: roundN(totalWindMwh, 1),
      total_ren_avail_mwh: roundN(totalRenAvailMwh, 1),
      total_ren_self_use_mwh: roundN(totalRenSelfMwh, 1),
      total_grid_import_mwh: roundN(totalGridImportMwh, 1),
      total_grid_export_mwh: roundN(totalGridExportMwh, 1),
      total_curtail_mwh: roundN(totalCurtailMwh, 1),
      peak_facility_mw: roundN(peakFacMw, 3),
      avg_facility_mw: roundN(avgFacMw, 3),
      min_facility_mw: roundN(minFacMw, 3),
      peak_grid_import_mw: roundN(peakGridMw, 3),
      peak_grid_rigid_mw: roundN(peakGridRigidMw, 3),
      peak_shaving_mw: roundN(Math.max(peakGridRigidMw - peakGridMw, 0.0), 3),
      load_factor_pct: roundN(loadFactorPct, 1),
    },
    efficiency: {
      annual_pue: roundN(annualPue, 4),
      peak_pue: roundN(peakPue, 4),
      min_pue: roundN(minPue, 4),
      pue_limit: config.pue_limit,
      pass_pue: annualPue <= config.pue_limit,
      avg_cop: roundN(avgCop, 2),
      wue_l_per_kwh: wueLPerKwh,
    },
    green_direct_650: {
      self_use_of_gen_pct: roundN(selfUseOfGenPct, 1),
      green_share_of_load_pct: roundN(greenShareOfLoadPct, 1),
      export_of_gen_pct: roundN(exportOfGenPct, 1),
      curtail_pct: roundN(curtailPct, 1),
      pass_self_use_60: passSelfUse60,
      pass_green_30_2025: passGreen30_2025,
      pass_green_35_2030: passGreen35_2030,
      pass_export_20: passExport20,
      pass_overall: pass650Overall,
    },
    dual_high_review: {
      energy_equivalent_tce: roundN(energyEqTce, 1),
      energy_primary_value_tce: roundN(energyValTce, 1),
      review_level_zh: reviewLevelZh,
      review_level_en: reviewLevelEn,
      gross_carbon_t: roundN(grossCarbonT, 1),
      net_carbon_t: roundN(netCarbonT, 1),
      carbon_avoided_t: roundN(carbonAvoidedT, 1),
      carbon_reduction_pct: roundN((100.0 * carbonAvoidedT) / Math.max(grossCarbonT, 1.0), 1),
    },
    economics: {
      energy_bill_wan_cny: roundN(energyBillCny / 1e4, 2),
      demand_bill_wan_cny: roundN(demandBillCny / 1e4, 2),
      export_rev_wan_cny: roundN(exportRevCny / 1e4, 2),
      dr_rev_wan_cny: roundN(drTotalRevCny / 1e4, 2),
      heat_rev_wan_cny: roundN(heatRecoveryRevCny / 1e4, 2),
      om_cost_wan_cny: roundN(omCnyYr / 1e4, 2),
      net_power_cost_wan_cny: roundN(netPowerCostCny / 1e4, 2),
      rigid_baseline_cost_wan_cny: roundN(rigidTotalCostCny / 1e4, 2),
      annual_savings_wan_cny: roundN(annualSavingsCny / 1e4, 2),
      lcoe_cny_kwh: roundN(lcoeCnyKwh, 4),
      rigid_lcoe_cny_kwh: roundN(rigidLcoeCnyKwh, 4),
      capex_wan_cny: roundN(capexCny / 1e4, 1),
      payback_years: paybackYears !== null ? roundN(paybackYears, 2) : null,
      irr_pct: irrPct,
    },
    demand_response: {
      dr_enabled: config.dr_enabled,
      target_mw: roundN(config.dr_target_reduction_mw, 2),
      avg_verified_mw: roundN(drAvgReductionMw, 2),
      max_verified_mw: roundN(drMaxReductionMw, 2),
      annual_dr_mwh: roundN(drEnergyMwh, 1),
      dr_energy_rev_wan_cny: roundN(drEnergyRevCny / 1e4, 2),
      dr_capacity_rev_wan_cny: roundN(drCapRevCny / 1e4, 2),
    },
    building_distributed: {
      enabled: isBuilding,
      building_count: config.building_count,
      per_building_it_kw: perBuildingItKw,
      est_machine_room_area_m2: estMachineRoomAreaM2,
      transformer_capacity_mw: roundN(txCap, 2),
      peak_building_base_mw: roundN(peakBuildingBaseMw, 3),
      peak_combined_rigid_mw: roundN(peakCombinedRigidMw, 3),
      peak_combined_opt_mw: roundN(peakCombinedOptMw, 3),
      transformer_overload_hours_rigid: txOverloadHoursRigid,
      transformer_overload_hours_opt: txOverloadHoursOpt,
      pass_transformer_cap: passTransformerCap,
      avoided_expansion_kva: avoidedExpansionKva,
      avoided_expansion_capex_wan_cny: avoidedExpansionCapexWanCny,
      transformer_utilization_pct: txUtilPct,
      annual_ere: annualEre,
      total_heat_reused_mwh_th: roundN(totalHeatReusedMwhTh, 1),
      heat_recovery_rev_wan_cny: roundN(heatRecoveryRevCny / 1e4, 2),
      heat_carbon_avoided_t: heatCarbonAvoidedT,
      in_building_latency_ms: inBuildingLatencyMs,
    },
  };
}

interface Annual8760Arrays {
  hour: number[];
  month: number[];
  tDbC: Float64Array;
  tWbC: Float64Array;
  priceCny: Float64Array;
  pItMw: Float64Array;
  pCoolingMw: Float64Array;
  pTotalMw: Float64Array;
  pue: Float64Array;
  pPvMw: Float64Array;
  pWindMw: Float64Array;
  pBessNetMw: Float64Array;
  pGridImportMw: Float64Array;
  pGridExportMw: Float64Array;
}

function runSimulationCore(rawConfig: SimulationConfig): {
  result: SimulationResult;
  annual8760: Annual8760Arrays;
} {
  const config = normalizeConfig(rawConfig);

  // 1. Typical Day (96 steps x 15-min)
  const dayWeather = generateTypicalDay96(config.typical_day, config.seed);
  const dayHours = dayWeather.hour;
  const dayWl = generateItWorkloadProfile(dayHours, config, 0.25, 0);
  const { prices: dayPrices, tiers: dayTiers } = buildPriceSeries(
    dayWeather.month,
    dayHours,
    config,
    dayWeather.pvCf,
    config.seed,
  );
  const dayDrMask = buildDrWindowMask(dayWeather.month, dayHours, config);
  const dayDisp = runCoupledDispatch(
    dayWl,
    dayWeather.tWbC,
    dayWeather.tDbC,
    dayWeather.pvCf,
    dayWeather.windCf,
    dayPrices,
    dayDrMask,
    config,
    0.25,
    dayHours,
  );

  const timestamps96: string[] = new Array(dayHours.length);
  const dayDrActive: boolean[] = new Array(dayHours.length);
  const dayBessNet: number[] = new Array(dayHours.length);
  for (let i = 0; i < dayHours.length; i++) {
    const h = Math.floor(dayHours[i]);
    const m = Math.round((dayHours[i] - h) * 60);
    timestamps96[i] = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    dayDrActive[i] = dayDrMask[i] === 1;
    dayBessNet[i] = roundN(dayDisp.pBessDis[i] - dayDisp.pBessChg[i], 3);
  }

  const typicalDayPayload: SimulationResult["typical_day"] = {
    day_type: config.typical_day,
    timestamps: timestamps96,
    tou_tiers: dayTiers,
    price_cny_kwh: toRoundedList(dayPrices, 4),
    dr_active: dayDrActive,
    t_db_c: toRoundedList(dayWeather.tDbC, 2),
    t_wb_c: toRoundedList(dayWeather.tWbC, 2),
    p_pretrain_mw: toRoundedList(dayWl.pPretrain, 3),
    p_posttrain_mw: toRoundedList(dayWl.pPosttrain, 3),
    p_inference_mw: toRoundedList(dayWl.pInference, 3),
    p_batch_mw: toRoundedList(dayWl.pBatch, 3),
    p_idle_floor_mw: toRoundedList(dayWl.pIdleFloor, 3),
    p_it_rigid_mw: toRoundedList(dayDisp.pItRigid, 3),
    p_it_opt_mw: toRoundedList(dayDisp.pItOpt, 3),
    p_total_rigid_mw: toRoundedList(dayDisp.pTotalRigid, 3),
    p_total_opt_mw: toRoundedList(dayDisp.pTotalOpt, 3),
    p_cooling_mw: toRoundedList(dayDisp.pCoolingOpt, 3),
    p_elec_loss_mw: toRoundedList(dayDisp.pElecLoss, 3),
    q_cooling_mw_th: toRoundedList(dayDisp.qCoolingMwTh, 3),
    q_cooling_rt: toRoundedList(dayDisp.qCoolingRt, 1),
    cooling_cop: toRoundedList(dayDisp.coolingCop, 2),
    pue: toRoundedList(dayDisp.pueOpt, 4),
    p_pv_mw: toRoundedList(dayDisp.pPvAvail, 3),
    p_wind_mw: toRoundedList(dayDisp.pWindAvail, 3),
    p_bess_net_mw: dayBessNet,
    p_bess_chg_mw: toRoundedList(dayDisp.pBessChg, 3),
    p_bess_dis_mw: toRoundedList(dayDisp.pBessDis, 3),
    bess_soc_pct: toRoundedList(dayDisp.bessSocPct, 1),
    tes_soc_pct: toRoundedList(dayDisp.tesSocPct, 1),
    p_grid_import_mw: toRoundedList(dayDisp.pGridImport, 3),
    p_grid_export_mw: toRoundedList(dayDisp.pGridExport, 3),
    p_curtail_mw: toRoundedList(dayDisp.pCurtail, 3),
    dr_it_reduction_mw: toRoundedList(dayDisp.drItReduction, 3),
    dr_cooling_coreduction_mw: toRoundedList(dayDisp.drCoolingCoreduction, 3),
    dr_tes_reduction_mw: toRoundedList(dayDisp.drTesReduction, 3),
    dr_bess_reduction_mw: toRoundedList(dayDisp.drBessReduction, 3),
    dr_total_reduction_mw: toRoundedList(dayDisp.drTotalReduction, 3),
    p_building_base_mw: toRoundedList(dayDisp.pBuildingBase, 3),
    p_transformer_load_mw: toRoundedList(dayDisp.pTransformerLoad, 3),
    p_transformer_limit_mw: roundN(config.building_transformer_mw, 2),
    q_heat_reused_mw_th: toRoundedList(dayDisp.qHeatReused, 3),
  };

  // 2. Annual 8,760h simulation
  const annWeather = generateChangzhouAnnual8760(config.seed);
  const annHours = new Float64Array(8760);
  const annMonths1To12 = new Int16Array(8760);
  const annHourOfDayF = new Float64Array(8760);
  for (let i = 0; i < 8760; i++) {
    annHours[i] = i;
    annMonths1To12[i] = annWeather.month[i] + 1;
    annHourOfDayF[i] = annWeather.hourOfDay[i];
  }
  const annWl = generateItWorkloadProfile(annHours, config, 1.0, 55);
  const { prices: annPrices } = buildPriceSeries(
    annMonths1To12,
    annHourOfDayF,
    config,
    annWeather.pvCf,
    config.seed,
  );
  const annDrMask = buildDrWindowMask(annMonths1To12, annHours, config);
  const annDisp = runCoupledDispatch(
    annWl,
    annWeather.tWbC,
    annWeather.tDbC,
    annWeather.pvCf,
    annWeather.windCf,
    annPrices,
    annDrMask,
    config,
    1.0,
    annHours,
  );

  const kpis = computeAnnualEconomicsAndKpis(
    annDisp,
    annWeather.month,
    annPrices,
    annDrMask,
    config,
  );

  // Monthly aggregation (12 months)
  const monthly: SimulationResult["monthly"] = [];
  for (let m = 0; m < 12; m++) {
    let mIt = 0;
    let mFac = 0;
    let mPv = 0;
    let mWind = 0;
    let mSelf = 0;
    let mGrid = 0;
    let mExp = 0;
    let mCurt = 0;
    let mCop = 0;
    let mTwb = 0;
    let count = 0;
    for (let i = 0; i < 8760; i++) {
      if (annWeather.month[i] !== m) continue;
      count++;
      mIt += annDisp.pItOpt[i];
      mFac += annDisp.pTotalOpt[i];
      mPv += annDisp.pPvAvail[i];
      mWind += annDisp.pWindAvail[i];
      mSelf += annDisp.pRenSelfUse[i];
      mGrid += annDisp.pGridImport[i];
      mExp += annDisp.pGridExport[i];
      mCurt += annDisp.pCurtail[i];
      mCop += annDisp.coolingCop[i];
      mTwb += annWeather.tWbC[i];
    }
    monthly.push({
      month: m + 1,
      days: DAYS_IN_MONTH[m],
      it_mwh: roundN(mIt, 1),
      facility_mwh: roundN(mFac, 1),
      pv_mwh: roundN(mPv, 1),
      wind_mwh: roundN(mWind, 1),
      ren_self_use_mwh: roundN(mSelf, 1),
      grid_import_mwh: roundN(mGrid, 1),
      grid_export_mwh: roundN(mExp, 1),
      curtail_mwh: roundN(mCurt, 1),
      pue: roundN(mFac / Math.max(mIt, 1e-6), 4),
      avg_cop: roundN(mCop / Math.max(count, 1), 2),
      avg_t_wb_c: roundN(mTwb / Math.max(count, 1), 1),
      green_share_pct: roundN((100.0 * Math.min(mSelf, mFac)) / Math.max(mFac, 1e-6), 1),
    });
  }

  // 8,760h Load Duration Curve (100 percentile points)
  const sortedRigid = Float64Array.from(annDisp.pTotalRigid).sort((a, b) => b - a);
  const sortedOpt = Float64Array.from(annDisp.pTotalOpt).sort((a, b) => b - a);
  const sortedGrid = Float64Array.from(annDisp.pGridImport).sort((a, b) => b - a);

  const ldcHours: number[] = [];
  const ldcRigid: number[] = [];
  const ldcOpt: number[] = [];
  const ldcGrid: number[] = [];
  for (let p = 0; p < 100; p++) {
    const idx = Math.floor((p * 8759) / 99);
    ldcHours.push(idx);
    ldcRigid.push(roundN(sortedRigid[idx], 3));
    ldcOpt.push(roundN(sortedOpt[idx], 3));
    ldcGrid.push(roundN(sortedGrid[idx], 3));
  }

  // 3. 1-Second AI Micro-Transients (300s)
  const transients = simulateAiMicroTransients(config, 300);

  const hw = HARDWARE_PROFILES[config.gpu_arch];
  const estServers = Math.round((config.it_power_mw * 1000.0) / hw.server_peak_kw);
  const estRacks = Math.round((config.it_power_mw * 1000.0) / hw.rack_density_kw);

  const result: SimulationResult = {
    config,
    cluster_summary: {
      hardware_name_zh: hw.name_zh,
      hardware_name_en: hw.name_en,
      est_servers: estServers,
      est_racks: estRacks,
      rack_density_kw: hw.rack_density_kw,
      idle_floor_mw: roundN(dayWl.pIdleFloor[0], 3),
    },
    kpis,
    typical_day: typicalDayPayload,
    monthly,
    ldc: {
      hours: ldcHours,
      facility_rigid_mw: ldcRigid,
      facility_opt_mw: ldcOpt,
      grid_import_mw: ldcGrid,
    },
    transients,
  };

  const pBessNetAnn = new Float64Array(8760);
  const hourList: number[] = new Array(8760);
  const monthList: number[] = new Array(8760);
  for (let i = 0; i < 8760; i++) {
    pBessNetAnn[i] = annDisp.pBessDis[i] - annDisp.pBessChg[i];
    hourList[i] = i;
    monthList[i] = annWeather.month[i] + 1;
  }

  return {
    result,
    annual8760: {
      hour: hourList,
      month: monthList,
      tDbC: annWeather.tDbC,
      tWbC: annWeather.tWbC,
      priceCny: annPrices,
      pItMw: annDisp.pItOpt,
      pCoolingMw: annDisp.pCoolingOpt,
      pTotalMw: annDisp.pTotalOpt,
      pue: annDisp.pueOpt,
      pPvMw: annDisp.pPvAvail,
      pWindMw: annDisp.pWindAvail,
      pBessNetMw: pBessNetAnn,
      pGridImportMw: annDisp.pGridImport,
      pGridExportMw: annDisp.pGridExport,
    },
  };
}

export function runFullSimulation(rawConfig: SimulationConfig): SimulationResult {
  return runSimulationCore(rawConfig).result;
}

export function runPvBessSizingFrontier(
  rawConfig: SimulationConfig,
  gridPoints = 7,
): SizingOptimizationResult {
  const base = normalizeConfig(rawConfig);
  const gp = Math.max(3, Math.min(11, Math.round(gridPoints)));
  const isSubMw = base.site_topology === "building_distributed" || base.it_power_mw < 2.0;
  const digits = isSubMw ? 2 : 1;
  const pvMin = isSubMw
    ? roundN(base.it_power_mw * 0.15, digits)
    : roundN(base.it_power_mw * 0.5, digits);
  const pvMax = isSubMw
    ? Math.max(roundN(base.it_power_mw * 2.5, digits), roundN(pvMin + 0.3, digits))
    : Math.max(roundN(base.it_power_mw * 5.0, digits), pvMin + 1.0);
  const bessMin = 0.0;
  const bessMax = isSubMw
    ? Math.max(roundN(base.it_power_mw * 4.0, digits), 0.6)
    : Math.max(roundN(base.it_power_mw * 5.0, digits), 1.0);

  const pvAxis: number[] = [];
  const bessAxis: number[] = [];
  for (let i = 0; i < gp; i++) {
    pvAxis.push(roundN(pvMin + ((pvMax - pvMin) * i) / (gp - 1), digits));
    bessAxis.push(roundN(bessMin + ((bessMax - bessMin) * i) / (gp - 1), digits));
  }

  const annWeather = generateChangzhouAnnual8760(base.seed);
  const annHours = new Float64Array(8760);
  const annMonths1To12 = new Int16Array(8760);
  const annHourOfDayF = new Float64Array(8760);
  for (let i = 0; i < 8760; i++) {
    annHours[i] = i;
    annMonths1To12[i] = annWeather.month[i] + 1;
    annHourOfDayF[i] = annWeather.hourOfDay[i];
  }
  const annWl = generateItWorkloadProfile(annHours, base, 1.0, 55);
  const { prices: annPrices } = buildPriceSeries(
    annMonths1To12,
    annHourOfDayF,
    base,
    annWeather.pvCf,
    base.seed,
  );
  const annDrMask = buildDrWindowMask(annMonths1To12, annHours, base);

  const points: SizingPoint[] = [];
  let best2025: SizingPoint | null = null;
  let best2030: SizingPoint | null = null;

  for (const pvMw of pvAxis) {
    for (const bessMwh of bessAxis) {
      const bessMw = bessMwh > 0 ? roundN(bessMwh / 2.5, 2) : 0.0;
      const cfg: SimulationConfig = {
        ...base,
        pv_capacity_mw: pvMw,
        bess_energy_mwh: bessMwh,
        bess_power_mw: bessMw,
        dispatch_strategy:
          base.dispatch_strategy === "baseline" ? "green_tracking" : base.dispatch_strategy,
      };
      const disp = runCoupledDispatch(
        annWl,
        annWeather.tWbC,
        annWeather.tDbC,
        annWeather.pvCf,
        annWeather.windCf,
        annPrices,
        annDrMask,
        cfg,
        1.0,
        annHours,
      );
      const kpis = computeAnnualEconomicsAndKpis(
        disp,
        annWeather.month,
        annPrices,
        annDrMask,
        cfg,
      );
      const g = kpis.green_direct_650;
      const e = kpis.economics;
      const pt: SizingPoint = {
        pv_mw: pvMw,
        bess_mwh: bessMwh,
        bess_mw: bessMw,
        lcoe_cny_kwh: e.lcoe_cny_kwh,
        annual_savings_wan_cny: e.annual_savings_wan_cny,
        capex_wan_cny: e.capex_wan_cny,
        payback_years: e.payback_years,
        self_use_of_gen_pct: g.self_use_of_gen_pct,
        green_share_of_load_pct: g.green_share_of_load_pct,
        export_of_gen_pct: g.export_of_gen_pct,
        pass_650_2025: g.pass_overall,
        pass_650_2030: g.pass_overall && g.pass_green_35_2030,
      };
      points.push(pt);

      if (pt.pass_650_2025 && (best2025 === null || pt.lcoe_cny_kwh < best2025.lcoe_cny_kwh)) {
        best2025 = pt;
      }
      if (pt.pass_650_2030 && (best2030 === null || pt.lcoe_cny_kwh < best2030.lcoe_cny_kwh)) {
        best2030 = pt;
      }
    }
  }

  return {
    it_power_mw: base.it_power_mw,
    wind_capacity_mw: base.wind_capacity_mw,
    pv_axis_mw: pvAxis,
    bess_axis_mwh: bessAxis,
    points,
    recommended_2025: best2025,
    recommended_2030: best2030,
  };
}

export function exportTypicalDayCsv(rawConfig: SimulationConfig): string {
  const sim = runFullSimulation(rawConfig);
  const td = sim.typical_day;
  const rows: string[] = [
    [
      "timestamp",
      "tou_tier",
      "price_cny_kwh",
      "dr_active",
      "t_db_c",
      "t_wb_c",
      "p_pretrain_mw",
      "p_posttrain_mw",
      "p_inference_mw",
      "p_batch_mw",
      "p_it_rigid_mw",
      "p_it_opt_mw",
      "p_cooling_mw",
      "q_cooling_mw_th",
      "q_cooling_rt",
      "cooling_cop",
      "p_total_rigid_mw",
      "p_total_opt_mw",
      "pue",
      "p_pv_mw",
      "p_wind_mw",
      "p_bess_net_mw",
      "bess_soc_pct",
      "tes_soc_pct",
      "p_grid_import_mw",
      "p_grid_export_mw",
      "dr_total_reduction_mw",
    ].join(","),
  ];

  for (let i = 0; i < td.timestamps.length; i++) {
    rows.push(
      [
        td.timestamps[i],
        td.tou_tiers[i],
        td.price_cny_kwh[i],
        td.dr_active[i] ? 1 : 0,
        td.t_db_c[i],
        td.t_wb_c[i],
        td.p_pretrain_mw[i],
        td.p_posttrain_mw[i],
        td.p_inference_mw[i],
        td.p_batch_mw[i],
        td.p_it_rigid_mw[i],
        td.p_it_opt_mw[i],
        td.p_cooling_mw[i],
        td.q_cooling_mw_th[i],
        td.q_cooling_rt[i],
        td.cooling_cop[i],
        td.p_total_rigid_mw[i],
        td.p_total_opt_mw[i],
        td.pue[i],
        td.p_pv_mw[i],
        td.p_wind_mw[i],
        td.p_bess_net_mw[i],
        td.bess_soc_pct[i],
        td.tes_soc_pct[i],
        td.p_grid_import_mw[i],
        td.p_grid_export_mw[i],
        td.dr_total_reduction_mw[i],
      ].join(","),
    );
  }
  return rows.join("\n") + "\n";
}

export function exportAnnual8760Csv(rawConfig: SimulationConfig): string {
  const { annual8760: ann } = runSimulationCore(rawConfig);
  const rows: string[] = [
    [
      "hour_of_year",
      "month",
      "t_db_c",
      "t_wb_c",
      "price_cny_kwh",
      "p_it_mw",
      "p_cooling_mw",
      "p_total_mw",
      "pue",
      "p_pv_mw",
      "p_wind_mw",
      "p_bess_net_mw",
      "p_grid_import_mw",
      "p_grid_export_mw",
    ].join(","),
  ];

  for (let i = 0; i < 8760; i++) {
    rows.push(
      [
        ann.hour[i],
        ann.month[i],
        roundN(ann.tDbC[i], 2),
        roundN(ann.tWbC[i], 2),
        roundN(ann.priceCny[i], 4),
        roundN(ann.pItMw[i], 3),
        roundN(ann.pCoolingMw[i], 3),
        roundN(ann.pTotalMw[i], 3),
        roundN(ann.pue[i], 4),
        roundN(ann.pPvMw[i], 3),
        roundN(ann.pWindMw[i], 3),
        roundN(ann.pBessNetMw[i], 3),
        roundN(ann.pGridImportMw[i], 3),
        roundN(ann.pGridExportMw[i], 3),
      ].join(","),
    );
  }
  return rows.join("\n") + "\n";
}

export function exportFeasibilityMarkdown(rawConfig: SimulationConfig): string {
  const config = normalizeConfig(rawConfig);
  const sim = runFullSimulation(config);
  const k = sim.kpis;
  const cs = sim.cluster_summary;
  const en = k.energy;
  const ef = k.efficiency;
  const g = k.green_direct_650;
  const dh = k.dual_high_review;
  const ec = k.economics;
  const dr = k.demand_response;

  const badge = (ok: boolean): string => (ok ? "通过 (PASS)" : "未达标 (FAIL)");
  const fmt = (v: number, digits = 1): string =>
    v.toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  if (config.site_topology === "building_distributed") {
    const bd = k.building_distributed;
    const itLabel =
      config.it_power_mw < 1
        ? `${Math.round(config.it_power_mw * 1000)} kW`
        : `${config.it_power_mw.toFixed(2)} MW`;
    return [
      `# 楼宇分布式智算中心（${bd.building_count}栋 · IT ${itLabel}）配电复用、余热回收与算电协同论证报告`,
      "",
      "## 一、楼宇空间集约与硬件边界",
      `- **拓扑模式**：楼宇分布式算力中心（\`${bd.building_count}\` 栋楼宇节点，单栋平均 IT \`${bd.per_building_it_kw} kW\`）`,
      `- **IT 装机规模**：${itLabel}（上架率 ${(config.onboarding_rate * 100).toFixed(0)}%，估算机柜约 ${cs.est_racks} 架 / 服务器约 ${cs.est_servers} 台，估算机房占地约 **${bd.est_machine_room_area_m2} ㎡**）`,
      `- **硬件架构**：${cs.hardware_name_zh}（单机柜功率密度 ${cs.rack_density_kw} kW，空载基荷 ${cs.idle_floor_mw} MW）`,
      `- **内网低时延指标**：预计楼内/楼群互联 RTT **≤ ${bd.in_building_latency_ms} ms**（数据不出楼局域直连）`,
      `- **制冷与余热系统**：\`${config.cooling_type}\`，水蓄冷罐 \`${config.tes_capacity_mwh_th.toFixed(2)} MWh_th\`，余热回收 ${config.heat_recovery_enabled ? `已启用（换热效率 ${(config.heat_recovery_efficiency * 100).toFixed(0)}%）` : "未启用"}`,
      `- **BIPV 与楼宇储能**：光伏 \`${config.pv_capacity_mw.toFixed(2)} MWp\` + 储能 \`${config.bess_power_mw.toFixed(2)} MW / ${config.bess_energy_mwh.toFixed(2)} MWh\``,
      "",
      "## 二、既有楼宇变配电免增容校核",
      "| 校核指标 | 仿真结果 | 工程红线 / 参考 | 结论 |",
      "| :--- | ---: | :--- | :--- |",
      `| 既有变压器总容量 | **${bd.transformer_capacity_mw.toFixed(2)} MW** | 既有配电室 | — |`,
      `| 办公与空调峰值底荷 | **${bd.peak_building_base_mw.toFixed(3)} MW** | 工作日昼间峰 | — |`,
      `| 刚性叠加最大需量 | ${bd.peak_combined_rigid_mw.toFixed(3)} MW（超容 ${bd.transformer_overload_hours_rigid} h） | ≤ ${bd.transformer_capacity_mw.toFixed(2)} MW | — |`,
      `| 协同优化最大需量 | **${bd.peak_combined_opt_mw.toFixed(3)} MW**（超容 ${bd.transformer_overload_hours_opt} h，负载率 ${bd.transformer_utilization_pct}%） | ≤ ${bd.transformer_capacity_mw.toFixed(2)} MW | ${badge(bd.pass_transformer_cap)} |`,
      `| 释放/免增容配电容量 | **${bd.avoided_expansion_kva.toLocaleString("en-US")} kVA** | 按 2,800 元/kVA 估算 | 节省增容投资约 **${fmt(bd.avoided_expansion_capex_wan_cny, 1)} 万元** |`,
      "",
      "## 三、ISO/IEC 30134-6 余热回收与 ERE 核算",
      "| 能效指标 | 仿真结果 | 说明 |",
      "| :--- | ---: | :--- |",
      `| 年加权平均 PUE | **${ef.annual_pue.toFixed(4)}** (峰 ${ef.peak_pue.toFixed(3)} / 谷 ${ef.min_pue.toFixed(3)}) | 红线 ≤ ${ef.pue_limit.toFixed(2)}（${badge(ef.pass_pue)}） |`,
      `| 年综合能量再利用效率 ERE | **${bd.annual_ere.toFixed(4)}** | \`(E_total - E_heat_reuse) / E_IT\` |`,
      `| 年回收并网供暖/热水热量 | **${fmt(bd.total_heat_reused_mwh_th, 1)} MWh_th** | 替代热价 ${config.heating_fuel_price_cny_kwh_th.toFixed(2)} 元/kWh_th |`,
      `| 余热替代年收益 / 减碳量 | **${fmt(bd.heat_recovery_rev_wan_cny, 2)} 万元/年** | 减少供暖碳排放 **${fmt(bd.heat_carbon_avoided_t, 1)} tCO2** |`,
      "",
      "## 四、BIPV 光储与城市 VPP 经济性",
      `- **全站年总用电量**：${fmt(en.total_facility_mwh, 1)} MWh（IT ${fmt(en.total_it_mwh, 1)} MWh，制冷 ${fmt(en.total_cooling_mwh, 1)} MWh），综合能耗当量值 ${fmt(dh.energy_equivalent_tce, 1)} tce`,
      `- **BIPV 绿电消纳**：自发自用率 **${g.self_use_of_gen_pct.toFixed(1)}%**，绿电占算力总用电 **${g.green_share_of_load_pct.toFixed(1)}%**，余电上网 **${g.export_of_gen_pct.toFixed(1)}%**`,
      `- **综合度电成本 (LCOE)**：${ec.lcoe_cny_kwh.toFixed(4)} 元/kWh（对比刚性纯网购基准 ${ec.rigid_lcoe_cny_kwh.toFixed(4)} 元/kWh，含余热收益抵扣 ${fmt(ec.heat_rev_wan_cny, 2)} 万元/年）`,
      `- **年度净节约电费与收益**：**${fmt(ec.annual_savings_wan_cny, 2)} 万元/年**（估算源储及余热改造 CAPEX ${fmt(ec.capex_wan_cny, 1)} 万元，静态回收期 ${ec.payback_years !== null ? ec.payback_years : "N/A"} 年）`,
      `- **城市 VPP 聚合削峰能力**：目标 ${dr.target_mw.toFixed(2)} MW，实测平均 ${dr.avg_verified_mw.toFixed(2)} MW / 最大 ${dr.max_verified_mw.toFixed(2)} MW，年需求响应收益 ${fmt(ec.dr_rev_wan_cny, 2)} 万元`,
      "",
      "---",
      "*本报告由 AIDCSim 算电协同仿真平台（aidcsim.com）自动生成，模型依据 ISO/IEC 30134-6、SustainDC、OpenG2G/ML.ENERGY 与楼宇配电复用工程规范构建。*",
    ].join("\n");
  }

  return [
    `# 常州智算中心（IT ${config.it_power_mw.toFixed(1)} MW）用电负荷仿真与绿电直连论证摘要报告`,
    "",
    "## 一、项目配置与硬件边界",
    `- **IT 装机功率**：${config.it_power_mw.toFixed(2)} MW（上架率 ${(config.onboarding_rate * 100).toFixed(0)}%，估算机柜约 ${cs.est_racks} 架 / 服务器约 ${cs.est_servers} 台）`,
    `- **硬件架构**：${cs.hardware_name_zh}（单机柜功率密度 ${cs.rack_density_kw} kW，空载基荷 ${cs.idle_floor_mw} MW）`,
    `- **制冷系统**：\`${config.cooling_type}\`，配水蓄冷罐 \`${config.tes_capacity_mwh_th.toFixed(1)} MWh_th\``,
    `- **任务分配结构**：预训练 ${(config.pretrain_share * 100).toFixed(0)}% / 后训练微调 ${(config.posttrain_share * 100).toFixed(0)}% / 在线推理 ${(config.inference_share * 100).toFixed(0)}% / 批处理与科算 ${(config.batch_hpc_share * 100).toFixed(0)}%`,
    `- **电源与储能配置**：直连光伏 \`${config.pv_capacity_mw.toFixed(1)} MWp\` + 直连风电 \`${config.wind_capacity_mw.toFixed(1)} MW\` + 储能 \`${config.bess_power_mw.toFixed(1)} MW / ${config.bess_energy_mwh.toFixed(1)} MWh\``,
    `- **电力市场与调度**：模式 \`${config.market_mode}\`，调度策略 \`${config.dispatch_strategy}\``,
    "",
    "## 二、全年运行负荷特性（8760h 仿真结果）",
    `- **全站年总用电量**：${fmt(en.total_facility_mwh, 1)} MWh（其中 IT 用电 ${fmt(en.total_it_mwh, 1)} MWh，制冷用电 ${fmt(en.total_cooling_mwh, 1)} MWh）`,
    `- **负荷峰谷特征**：峰值总功率 ${en.peak_facility_mw.toFixed(3)} MW / 平均功率 ${en.avg_facility_mw.toFixed(3)} MW / 谷值功率 ${en.min_facility_mw.toFixed(3)} MW（年负荷率 ${en.load_factor_pct.toFixed(1)}%）`,
    `- **电网侧需量削减**：刚性最大需量 ${en.peak_grid_rigid_mw.toFixed(3)} MW → 协同优化后最大下网需量 ${en.peak_grid_import_mw.toFixed(3)} MW（削峰 ${en.peak_shaving_mw.toFixed(3)} MW）`,
    "",
    "## 三、两高论证与江苏节能审查核心指标（GB/T 2589）",
    "| 指标项 | 仿真结果 | 监管参考标准 | 判定 |",
    "| :--- | ---: | :--- | :--- |",
    `| 年加权平均 PUE | **${ef.annual_pue.toFixed(4)}** (峰 ${ef.peak_pue.toFixed(3)} / 谷 ${ef.min_pue.toFixed(3)}) | ≤ ${ef.pue_limit.toFixed(2)} | ${badge(ef.pass_pue)} |`,
    `| 全年综合能耗（当量值） | **${fmt(dh.energy_equivalent_tce, 1)} tce** | 0.1229 kgce/kWh | ${dh.review_level_zh} |`,
    `| 全年综合能耗（等价值） | **${fmt(dh.energy_primary_value_tce, 1)} tce** | 0.2980 kgce/kWh | 同步纳入碳排放评价 |`,
    `| 间接碳排放（直连减碳后） | **${fmt(dh.net_carbon_t, 1)} tCO2**（年减碳 ${fmt(dh.carbon_avoided_t, 1)} tCO2） | 减碳率 ${dh.carbon_reduction_pct.toFixed(1)}% | 江苏电网因子 ${config.grid_carbon_factor_t_mwh} |`,
    `| 估算水利用效率 WUE | **${ef.wue_l_per_kwh.toFixed(2)} L/kWh** | 液冷/混合低水耗 | 参考 |`,
    "",
    "## 四、发改能源〔2025〕650号 绿电直连合规核验",
    "| 核心合规指标 | 仿真结果 | 650号文硬性红线 | 结论 |",
    "| :--- | ---: | :--- | :--- |",
    `| 新能源自发自用电量 / 总可用发电量 | **${g.self_use_of_gen_pct.toFixed(1)}%** | ≥ 60.0% | ${badge(g.pass_self_use_60)} |`,
    `| 新能源自发自用电量 / 项目总用电量 | **${g.green_share_of_load_pct.toFixed(1)}%** | ≥ 30.0%（2030年 ≥ 35.0%） | 2025: ${badge(g.pass_green_30_2025)} / 2030: ${badge(g.pass_green_35_2030)} |`,
    `| 余电上网电量 / 总可用发电量 | **${g.export_of_gen_pct.toFixed(1)}%** | ≤ 20.0% | ${badge(g.pass_export_20)} |`,
    "",
    "## 五、电力市场经济性与电网需求响应支撑",
    `- **综合用能度电成本 (LCOE)**：${ec.lcoe_cny_kwh.toFixed(4)} 元/kWh（对比刚性纯网购基准 ${ec.rigid_lcoe_cny_kwh.toFixed(4)} 元/kWh）`,
    `- **年度净购电与运维成本**：${fmt(ec.net_power_cost_wan_cny, 2)} 万元/年（电度 ${fmt(ec.energy_bill_wan_cny, 2)} 万 + 需量 ${fmt(ec.demand_bill_wan_cny, 2)} 万 - 上网 ${fmt(ec.export_rev_wan_cny, 2)} 万 - 需求响应 ${fmt(ec.dr_rev_wan_cny, 2)} 万 + 运维 ${fmt(ec.om_cost_wan_cny, 2)} 万）`,
    `- **相比刚性基准年节约电费**：**${fmt(ec.annual_savings_wan_cny, 2)} 万元/年**`,
    `- **源储侧估算总投资 (CAPEX)**：${fmt(ec.capex_wan_cny, 1)} 万元，静态回收期 **${ec.payback_years !== null ? ec.payback_years : "N/A"} 年**，15年 IRR 约 **${ec.irr_pct !== null ? ec.irr_pct : "N/A"}%**`,
    `- **电网需求响应支撑能力**：目标 ${dr.target_mw.toFixed(2)} MW，实测平均可调 ${dr.avg_verified_mw.toFixed(2)} MW（最大 ${dr.max_verified_mw.toFixed(2)} MW），年需求响应收益 ${fmt(ec.dr_rev_wan_cny, 2)} 万元`,
    "",
    "---",
    "*本报告由 AIDCSim 算电协同仿真平台（aidcsim.com）自动生成，模型依据 SustainDC、OpenG2G/ML.ENERGY、ASHRAE TC 9.9 与国家/江苏省 2025-2026 绿电直连及分时电价政策构建。*",
  ].join("\n");
}
