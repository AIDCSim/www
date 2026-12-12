---
title: Self-Host & API
group: Operations
description: Run AIDCSim in Docker, integrate the FastAPI JSON endpoints, export 8,760-hour CSV tables, or connect AI coding agents via skill.md.
order: 6
---

# Self-Host & API

## Run with Docker

AIDCSim ships as a single self-contained image bundling the Python/FastAPI scientific engine and the compiled React/ECharts studio:

```bash
git clone https://github.com/AIDCSim/aidcsim.git
cd aidcsim
docker build -t aidcsim:local .
docker run --rm -p 8000:8000 aidcsim:local
```

Open `http://localhost:8000` for the interactive workstation and `http://localhost:8000/docs` for the OpenAPI explorer.

## REST API endpoints

Every simulation, sizing sweep, and report export in the web app calls clean, stateless JSON endpoints:

| Method & Path | Purpose |
|---|---|
| `GET /health` | Liveness and readiness check |
| `GET /api/presets` | Returns the 4 canonical presets (7.5 MW – 100 MW) and GPU hardware profiles |
| `POST /api/simulate` | Runs 15-min LP typical day + 8,760h annual + 1Hz transients (~95 ms) |
| `POST /api/optimize-sizing` | Sweeps 2D PV × BESS capacity matrix and returns No. 650 optimal sizing |
| `POST /api/export/csv?scope=typical_day\|annual_8760` | Downloads 96-row or 8,760-row CSV curves |
| `POST /api/export/report` | Downloads a Markdown feasibility & compliance summary report |
| `GET /api/research` | Returns structured open-source benchmarks, equations, and policy citations |

Example programmatic simulation for a 15 MW liquid-cooled cluster:

```bash
curl -sS -X POST https://app.aidcsim.com/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"it_power_mw": 15.0, "pv_capacity_mw": 40.0, "bess_power_mw": 15.0, "bess_energy_mwh": 45.0}' \
  | jq '.kpis.green_direct_650, .kpis.economics'
```

## Agent integration

Coding and research agents can read `/llms.txt`, `/llms-full.txt`, and `/skill.md` directly from `aidcsim.com` to discover every endpoint, parameter boundary, and policy threshold without scraping HTML.
