import { describe, expect, it } from "vitest";
import { computeTwinFrame, temperatureToThermalHex } from "../components/twin/twinPhysics";
import { DEFAULT_CONFIG, SCENARIO_PRESETS } from "../engine/presets";
import { runFullSimulation } from "../engine/simulator";

describe("3D Digital Twin physics mapper", () => {
  const sim = runFullSimulation(DEFAULT_CONFIG);

  it("maps 96 timestamps cleanly with realistic day/night solar arc", () => {
    const night = computeTwinFrame(sim, 4); // 01:00
    const noon = computeTwinFrame(sim, 48); // 12:00
    expect(night.timestamp).toBe("01:00");
    expect(noon.timestamp).toBe("12:00");
    expect(night.daylightFactor).toBe(0);
    expect(noon.daylightFactor).toBeGreaterThan(0.85);
    expect(noon.pPvMw).toBeGreaterThan(night.pPvMw);
    expect(noon.pvGlowIntensity).toBeGreaterThan(0.4);
  });

  it("generates 64 instanced racks with physical inlet < outlet temperatures", () => {
    const frame = computeTwinFrame(sim, 50);
    expect(frame.racks.length).toBe(64);
    for (const r of frame.racks) {
      expect(r.outletTempC).toBeGreaterThan(r.inletTempC);
      expect(r.powerKw).toBeGreaterThan(0);
      expect(r.thermalColorHex).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(frame.maxRackTempC).toBeGreaterThan(frame.coolantSupplyTempC);
  });

  it("produces perceptual blue-to-red thermal colors across 20C..50C", () => {
    const cold = temperatureToThermalHex(20);
    const hot = temperatureToThermalHex(50);
    expect(cold).toBe("#1e64f0");
    expect(hot).toBe("#ef4444");
  });

  it("computes power and coolant 3D flow streams matching live dispatch", () => {
    const noon = computeTwinFrame(sim, 48);
    const pvStream = noon.streams.find((s) => s.id === "pv_to_bus");
    const coolantSupply = noon.streams.find((s) => s.id === "coolant_supply");
    expect(pvStream?.active).toBe(true);
    expect(coolantSupply?.active).toBe(true);
    expect(noon.coolingFanRpm).toBeGreaterThanOrEqual(8);
  });

  it("maps building-distributed 3D tower frame with office diurnal load and winter heat recovery stream", () => {
    const towerPreset = SCENARIO_PRESETS.find((p) => p.id === "zhongguancun_dinghao_500kw")!;
    const bSim = runFullSimulation({ ...towerPreset.config, typical_day: "winter_free_cool" });
    const night = computeTwinFrame(bSim, 8); // 02:00
    const noon = computeTwinFrame(bSim, 48); // 12:00

    expect(noon.isBuildingDistributed).toBe(true);
    expect(noon.racks.length).toBe(32);
    expect(noon.pBuildingBaseMw).toBeGreaterThan(night.pBuildingBaseMw);
    expect(noon.officeOccupancyFactor).toBeGreaterThan(night.officeOccupancyFactor);
    expect(noon.instantEre).toBeLessThan(noon.pue);
    const heatStream = noon.streams.find((s) => s.id === "heat_recovery");
    expect(heatStream?.active).toBe(true);
    for (const r of noon.racks) {
      expect(r.outletTempC).toBeGreaterThan(r.inletTempC);
    }
  });
});
