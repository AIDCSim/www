---
title: AI Workloads
group: Physics & Models
description: Four-class AI cluster workload composition, nonlinear GPU power laws, cluster faults, and 1Hz AllReduce micro-transients.
order: 2
---

# AI Workloads

## Hardware power law

Modern AI servers exhibit high idle power floors (18%–28% of nameplate TDP across host CPUs, InfiniBand/RoCEv2 NICs, NVSwitch fabrics, and local NVMe) paired with super-linear GPU power draw at high tensor-core utilization. Grounded in ML.ENERGY and cluster telemetry, AIDCSim computes per-class IT electrical power as:

```text
P_k(t) = C_k * [r_idle + (1 - r_idle) * u_k(t)^alpha]
```

| Hardware Architecture | Peak / Server | Rack Density | Idle Floor | Exponent `alpha` | Max DVFS Cap | Liquid Capture |
|---|---:|---:|---:|---:|---:|---:|
| NVIDIA H100 / H200 SXM | 10.2 kW | 40.8 kW | 22% | 1.18 | 28% | 72% |
| NVIDIA B200 / GB200 NVL72 | 120.0 kW | 120.0 kW | 18% | 1.22 | 32% | 88% |
| Ascend 910B / 910C Pod | 11.5 kW | 46.0 kW | 20% | 1.15 | 25% | 75% |
| NVIDIA RTX PRO 6000D 8-GPU Edge | 5.4 kW | 21.6 kW | 19% | 1.12 | 30% | 68% |
| Hybrid GPU + General CPU | 6.8 kW | 24.0 kW | 28% | 1.08 | 20% | 45% |

## Four workload classes

1. **LLM Pre-training (`pretrain_share`)** — High sustained utilization (86%–94%) punctuated by periodic 6-hour checkpoint I/O drops (~20% dip) and optional multi-node NCCL fault recovery events. Flexible via checkpoint pause and DVFS capping.
2. **Post-training / SFT / RLHF (`posttrain_share`)** — Researcher-submitted batch runs with afternoon and evening peaks; up to 70% of dynamic draw is temporally shiftable within a 24-hour window.
3. **Online Inference / MaaS (`inference_share`)** — Strong diurnal traffic curve (09:00 ramp, 10:00–18:00 plateau, 20:00–22:30 consumer peak, 01:00–06:00 trough) and 14% weekend drop. Latency-SLA constrained; permits light dynamic-batching/DVFS headroom only.
4. **Offline Batch / Synthetic Data / HPC (`batch_hpc_share`)** — Fully elastic filler load designed to absorb midday PV peaks and valley electricity tariffs.

## 1Hz AllReduce & checkpoint transients

Bulk Synchronous Parallel (BSP) distributed training alternates between matrix-multiply compute plateaus near TDP and synchronized AllReduce communication stalls every 8–14 seconds, plus synchronous checkpoint flushes dropping megawatts within seconds.

AIDCSim includes a dedicated 1-second resolution (300-second window) simulator (`transients.py`) that models:

- Periodic BSP compute/AllReduce square-wave oscillations and synchronous checkpoint drops.
- First-order thermal inertia (~18 s time constant) on the cooling plant side.
- Active BESS/UPS PCS ramp-rate damping, quantifying peak-to-trough swing (MW), raw substation ramp rate (MW/s), and BESS-smoothed grid ramp reduction (%).
