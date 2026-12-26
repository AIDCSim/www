export type SiteTopology = "centralized_campus" | "building_distributed";
export type GpuArch = "h100_h200" | "b200_nvl72" | "ascend_910c" | "rtx_pro_6000d" | "hybrid_gpu_cpu";
export type CoolingType = "hybrid_dlc" | "chilled_water_air" | "immersion";
export type DispatchStrategy = "baseline" | "tou_arbitrage" | "green_tracking" | "joint_optimal_lp";
export type MarketMode = "jiangsu_tou" | "jiangsu_spot" | "urban_commercial_tou";
export type TypicalDayType = "summer_peak" | "meiyu_cloudy" | "spring_valley" | "winter_free_cool";

export interface SimulationConfig {
  site_topology: SiteTopology;
  building_count: number;
  building_transformer_mw: number;
  building_base_load_mw: number;
  heat_recovery_enabled: boolean;
  heat_recovery_efficiency: number;
  heating_fuel_price_cny_kwh_th: number;
  it_power_mw: number;
  gpu_arch: GpuArch;
  onboarding_rate: number;
  cooling_type: CoolingType;
  ups_efficiency: number;
  pretrain_share: number;
  posttrain_share: number;
  inference_share: number;
  batch_hpc_share: number;
  enable_fault_events: boolean;
  flex_shift_ratio: number;
  dvfs_power_cap_ratio: number;
  seed: number;
  pv_capacity_mw: number;
  wind_capacity_mw: number;
  bess_power_mw: number;
  bess_energy_mwh: number;
  bess_efficiency: number;
  tes_capacity_mwh_th: number;
  market_mode: MarketMode;
  dispatch_strategy: DispatchStrategy;
  base_flat_price_cny: number;
  feed_in_tariff_cny: number;
  demand_charge_cny_kw_month: number;
  allow_grid_export: boolean;
  dr_enabled: boolean;
  dr_target_reduction_mw: number;
  dr_energy_subsidy_cny_kwh: number;
  dr_capacity_subsidy_cny_kw_yr: number;
  dr_events_per_year: number;
  typical_day: TypicalDayType;
  pue_limit: number;
  grid_carbon_factor_t_mwh: number;
}

export interface ScenarioPreset {
  id: string;
  name_zh: string;
  name_en: string;
  subtitle_zh: string;
  subtitle_en: string;
  config: SimulationConfig;
}

export interface HardwareProfile {
  id: GpuArch;
  name_zh: string;
  name_en: string;
  server_peak_kw: number;
  rack_density_kw: number;
  idle_power_ratio: number;
  dynamic_exponent: number;
  dvfs_cap_max_reduction: number;
  liquid_heat_capture_ratio: number;
}

export interface SimulationResult {
  config: SimulationConfig;
  cluster_summary: {
    hardware_name_zh: string;
    hardware_name_en: string;
    est_servers: number;
    est_racks: number;
    rack_density_kw: number;
    idle_floor_mw: number;
  };
  kpis: {
    energy: {
      total_it_mwh: number;
      total_facility_mwh: number;
      total_cooling_mwh: number;
      total_pv_mwh: number;
      total_wind_mwh: number;
      total_ren_avail_mwh: number;
      total_ren_self_use_mwh: number;
      total_grid_import_mwh: number;
      total_grid_export_mwh: number;
      total_curtail_mwh: number;
      peak_facility_mw: number;
      avg_facility_mw: number;
      min_facility_mw: number;
      peak_grid_import_mw: number;
      peak_grid_rigid_mw: number;
      peak_shaving_mw: number;
      load_factor_pct: number;
    };
    efficiency: {
      annual_pue: number;
      peak_pue: number;
      min_pue: number;
      pue_limit: number;
      pass_pue: boolean;
      avg_cop: number;
      wue_l_per_kwh: number;
    };
    green_direct_650: {
      self_use_of_gen_pct: number;
      green_share_of_load_pct: number;
      export_of_gen_pct: number;
      curtail_pct: number;
      pass_self_use_60: boolean;
      pass_green_30_2025: boolean;
      pass_green_35_2030: boolean;
      pass_export_20: boolean;
      pass_overall: boolean;
    };
    dual_high_review: {
      energy_equivalent_tce: number;
      energy_primary_value_tce: number;
      review_level_zh: string;
      review_level_en: string;
      gross_carbon_t: number;
      net_carbon_t: number;
      carbon_avoided_t: number;
      carbon_reduction_pct: number;
    };
    economics: {
      energy_bill_wan_cny: number;
      demand_bill_wan_cny: number;
      export_rev_wan_cny: number;
      dr_rev_wan_cny: number;
      heat_rev_wan_cny: number;
      om_cost_wan_cny: number;
      net_power_cost_wan_cny: number;
      rigid_baseline_cost_wan_cny: number;
      annual_savings_wan_cny: number;
      lcoe_cny_kwh: number;
      rigid_lcoe_cny_kwh: number;
      capex_wan_cny: number;
      payback_years: number | null;
      irr_pct: number | null;
    };
    demand_response: {
      dr_enabled: boolean;
      target_mw: number;
      avg_verified_mw: number;
      max_verified_mw: number;
      annual_dr_mwh: number;
      dr_energy_rev_wan_cny: number;
      dr_capacity_rev_wan_cny: number;
    };
    building_distributed: {
      enabled: boolean;
      building_count: number;
      per_building_it_kw: number;
      est_machine_room_area_m2: number;
      transformer_capacity_mw: number;
      peak_building_base_mw: number;
      peak_combined_rigid_mw: number;
      peak_combined_opt_mw: number;
      transformer_overload_hours_rigid: number;
      transformer_overload_hours_opt: number;
      pass_transformer_cap: boolean;
      avoided_expansion_kva: number;
      avoided_expansion_capex_wan_cny: number;
      transformer_utilization_pct: number;
      annual_ere: number;
      total_heat_reused_mwh_th: number;
      heat_recovery_rev_wan_cny: number;
      heat_carbon_avoided_t: number;
      in_building_latency_ms: number;
    };
  };
  typical_day: {
    day_type: TypicalDayType;
    timestamps: string[];
    tou_tiers: string[];
    price_cny_kwh: number[];
    dr_active: boolean[];
    t_db_c: number[];
    t_wb_c: number[];
    p_pretrain_mw: number[];
    p_posttrain_mw: number[];
    p_inference_mw: number[];
    p_batch_mw: number[];
    p_idle_floor_mw: number[];
    p_it_rigid_mw: number[];
    p_it_opt_mw: number[];
    p_total_rigid_mw: number[];
    p_total_opt_mw: number[];
    p_cooling_mw: number[];
    p_elec_loss_mw: number[];
    q_cooling_mw_th: number[];
    q_cooling_rt: number[];
    cooling_cop: number[];
    pue: number[];
    p_pv_mw: number[];
    p_wind_mw: number[];
    p_bess_net_mw: number[];
    p_bess_chg_mw: number[];
    p_bess_dis_mw: number[];
    bess_soc_pct: number[];
    tes_soc_pct: number[];
    p_grid_import_mw: number[];
    p_grid_export_mw: number[];
    p_curtail_mw: number[];
    dr_it_reduction_mw: number[];
    dr_cooling_coreduction_mw: number[];
    dr_tes_reduction_mw: number[];
    dr_bess_reduction_mw: number[];
    dr_total_reduction_mw: number[];
    p_building_base_mw: number[];
    p_transformer_load_mw: number[];
    p_transformer_limit_mw: number;
    q_heat_reused_mw_th: number[];
  };
  monthly: Array<{
    month: number;
    days: number;
    it_mwh: number;
    facility_mwh: number;
    pv_mwh: number;
    wind_mwh: number;
    ren_self_use_mwh: number;
    grid_import_mwh: number;
    grid_export_mwh: number;
    curtail_mwh: number;
    pue: number;
    avg_cop: number;
    avg_t_wb_c: number;
    green_share_pct: number;
  }>;
  ldc: {
    hours: number[];
    facility_rigid_mw: number[];
    facility_opt_mw: number[];
    grid_import_mw: number[];
  };
  transients: {
    time_sec: number[];
    p_it_raw_mw: number[];
    p_facility_raw_mw: number[];
    p_grid_smoothed_mw: number[];
    p_bess_buffer_mw: number[];
    metrics: {
      peak_to_trough_swing_mw: number;
      peak_to_trough_pct: number;
      raw_max_ramp_mw_per_sec: number;
      smoothed_max_ramp_mw_per_sec: number;
      ramp_reduction_pct: number;
      bess_peak_buffer_mw: number;
    };
  };
}

export interface SizingPoint {
  pv_mw: number;
  bess_mwh: number;
  bess_mw: number;
  lcoe_cny_kwh: number;
  annual_savings_wan_cny: number;
  capex_wan_cny: number;
  payback_years: number | null;
  self_use_of_gen_pct: number;
  green_share_of_load_pct: number;
  export_of_gen_pct: number;
  pass_650_2025: boolean;
  pass_650_2030: boolean;
}

export interface SizingOptimizationResult {
  it_power_mw: number;
  wind_capacity_mw: number;
  pv_axis_mw: number[];
  bess_axis_mwh: number[];
  points: SizingPoint[];
  recommended_2025: SizingPoint | null;
  recommended_2030: SizingPoint | null;
}

export interface ResearchCatalog {
  open_source_benchmarks: Array<{
    name: string;
    org: string;
    focus_zh: string;
    focus_en: string;
    adopted_zh: string;
    adopted_en: string;
    url: string;
  }>;
  policies: Array<{
    code: string;
    title_zh: string;
    title_en: string;
    rules_zh: string;
    rules_en: string;
  }>;
  equations: Array<{
    name_zh: string;
    name_en: string;
    formula: string;
    desc_zh: string;
    desc_en: string;
  }>;
}
