---
title: Overview
description: "AIDCSim models AI data centers end to end: GPU workload load curves drive cooling heat rejection and dynamic PUE, matched against direct PV, wind, BESS, electricity markets, and grid demand response."
eyebrow: Compute · Thermal · Green Direct Power · Electricity Market
headline: Simulate every megawatt from GPU workloads to the grid.
lead: AIDCSim is an engineering simulation platform for AI computing centers from 0.1 MW to 200 MW—covering both greenfield centralized campuses and urban building-distributed AI rooms. It couples four-class GPU workload curves, liquid and air cooling thermodynamics, ISO/IEC 30134-6 waste-heat recovery (ERE), existing building transformer headroom reuse, direct-connected PV/BIPV and BESS, HiGHS convex linear programming dispatch, and NDRC No. 650 compliance in one fast model.
figure: diagram
order: 1
---

# Overview

## Four coupled layers

An AI data center is not a flat electrical load. Synchronized LLM training runs, diurnal inference traffic, ambient wet-bulb temperatures, and time-of-use electricity tariffs interact continuously. AIDCSim joins all four physical and economic layers in one closed loop.

<div class="dims">
<div class="dim">

{{diagram:workload}}

<div>

### Workloads: IT power dynamics

Pre-training, post-training/RLHF, online inference, and elastic batch/HPC jobs follow distinct diurnal shapes, idle floors, checkpoint dips, and fault-recovery transients across H100/H200, GB200 NVL72, and Ascend clusters. See [AI Workloads](workloads.md).

</div>
</div>
<div class="dim">

{{diagram:cooling}}

<div>

### Thermal plant: cooling & dynamic PUE

Every megawatt of IT load and UPS loss becomes heat rejected through cold-plate DLC, chilled-water air, or immersion loops. Nonlinear COP curves transition smoothly across free cooling, economizer, and mechanical chiller modes, coupled with chilled-water thermal storage (TES). See [Cooling & PUE](cooling.md).

</div>
</div>
<div class="dim">

{{diagram:source}}

<div>

### Source & storage: load-matched green supply

Direct-connected solar PV, wind, and LFP battery storage (BESS) are simulated over 8,760 hours of typical meteorological year (TMY) irradiance and wind profiles, with a 49-point PV × BESS capacity frontier identifying the lowest-LCOE compliant configuration. See [Dispatch & LP](dispatch.md).

</div>
</div>
<div class="dim">

{{diagram:market}}

<div>

### Market & compliance: TOU, Spot, DR & No. 650

A HiGHS convex linear program co-optimizes temporal workload shifting, GPU DVFS power capping, BESS, TES, and two-part industrial demand charges under Jiangsu TOU (including midday solar valleys) or Spot LMP pricing—while verifying NDRC No. 650 and GB/T 2589 energy review thresholds. See [No. 650 & Review](compliance.md).

</div>
</div>
</div>

## System architecture

<ol class="planes" aria-label="AIDCSim architecture layers">
<li><b>Inputs & presets</b><ul><li>IT scale<small>0.1 – 200 MW (100 kW tower – GW campus)</small></li><li>GPU hardware<small>H200 · GB200 · Ascend · PRO 6000D · Hybrid</small></li><li>Weather & market<small>8,760h TMY · TOU / Spot</small></li><li>Source sizing<small>PV · Wind · BESS · TES</small></li></ul></li>
<li><b>Simulation core</b><ul class="bar"><li>Coupled physics &amp; HiGHS Convex LP engine<small>15-min typical day · 8,760h annual · 1Hz AllReduce transients (~95 ms)</small></li></ul></li>
<li><b>Verification &amp; sizing</b><ul><li>NDRC No. 650 checks<small>&ge;60% self-use · &ge;30/35% green · &le;20% export</small></li><li>GB/T 2589 review<small>tce coal equivalent &amp; PUE cap</small></li><li>PV × BESS frontier<small>49-scenario LCOE heatmap</small></li><li>Grid DR waterfall<small>IT × PUE + TES + BESS</small></li></ul></li>
<li><b>Deliverables</b><ul class="main"><li>Interactive charts<small>ECharts 15-min &amp; annual studio</small></li><li>Raw time-series CSV<small>96-step &amp; 8,760-hour tables</small></li><li>Feasibility report<small>Markdown compliance brief</small></li><li>REST API &amp; skill.md<small>Agent-callable JSON endpoints</small></li></ul></li>
</ol>

## Closed-loop energy flow

Task allocation drives electrical load, electrical load drives cooling demand, and flexible scheduling reverses the chain to support grid stability and market economics:

<ol class="rail" aria-label="Coupled energy chain">
<li><b>Task mix</b><span>Pre-train, SFT, MaaS, batch</span></li>
<li><b>IT load</b><span>Nonlinear GPU power + idle</span></li>
<li><b>Thermal</b><span>MW_th &amp; wet-bulb COP</span></li>
<li><b>Co-dispatch</b><span>HiGHS LP flex + BESS + TES</span></li>
<li><b>Grid DR</b><span>PUE-amplified peak shaving</span></li>
<li><b>Compliance</b><span>No. 650 &amp; GB/T 2589</span></li>
</ol>

## Benchmark 7.5 MW scenario

Default Changzhou 7.5 MW AI center (`20 MWp PV + 8 MW / 24 MWh BESS + 10 MWh_th TES + joint LP dispatch`) compared against a rigid grid-only baseline:

| Indicator | Rigid Baseline | Green Direct + Flex LP | Regulatory Target |
|---|---:|---:|---|
| Annual weighted PUE | 1.161 | **1.161** (Peak 1.222 / Min 1.095) | &le; 1.25 |
| Annual energy (equivalent) | 6,214 tce | **6,200 tce** (15,035 tce primary) | Municipal review (&lt;10k tce) |
| No. 650 self-use of generation | 0.0% | **85.1%** | &ge; 60.0% |
| No. 650 green share of total load | 0.0% | **36.6%** | &ge; 30% (2025) / &ge; 35% (2030) |
| No. 650 grid export ratio | 0.0% | **14.9%** | &le; 20.0% |
| Blended LCOE | 0.727 CNY/kWh | **0.405 CNY/kWh** | Saves 16.32M CNY/yr |

## Where to go next

<ul class="tiles">
<li><a href="workloads.md"><b>AI Workloads &amp; Transients</b><span>How 4-class AI jobs, idle floors, checkpoint drops, and 1Hz AllReduce swings shape IT power.</span></a></li>
<li><a href="cooling.md"><b>Cooling &amp; Dynamic PUE</b><span>Cold-plate DLC, air chilled water, immersion COP curves, and wet-bulb economizer transitions.</span></a></li>
<li><a href="dispatch.md"><b>Dispatch &amp; Sizing Frontier</b><span>HiGHS convex LP formulation, Jiangsu TOU/Spot pricing, and 8,760h PV × BESS optimization.</span></a></li>
<li><a href="building-distributed.md"><b>Building-Distributed AI</b><span>10kV transformer headroom reuse, ISO/IEC 30134-6 ERE heat recovery, BIPV, and multi-tower VPP.</span></a></li>
<li><a href="agents.md"><b>Agent Integration</b><span>Connect AI coding and enterprise agents directly via skill.md, llms.txt, and provisioned tenant APIs.</span></a></li>
</ul>
