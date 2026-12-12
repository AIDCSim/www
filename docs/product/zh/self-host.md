---
title: 自托管与 API
group: 运维与集成
description: 使用 Docker 一键自托管 AIDCSim、调用 FastAPI JSON 接口、导出 8,760h CSV 附表或通过 skill.md 接入编码 Agent。
order: 6
---

# 自托管与 API

## Docker 一键部署

AIDCSim 打包为单容器镜像，同时托管 Python/FastAPI 仿真引擎与编译后的 React/ECharts 交互式工作台：

```bash
git clone https://github.com/AIDCSim/aidcsim.git
cd aidcsim
docker build -t aidcsim:local .
docker run --rm -p 8000:8000 aidcsim:local
```

启动后访问 `http://localhost:8000` 即可打开仿真工作台，访问 `http://localhost:8000/docs` 查看交互式 OpenAPI 文档。

## REST API 接口

Web 工作台的所有仿真、容量寻优与报告导出均由无状态 JSON 接口驱动：

| 方法与路径 | 用途 |
|---|---|
| `GET /health` | 存活与就绪探针 |
| `GET /api/presets` | 获取 4 组预设场景（7.5 MW – 100 MW）与 GPU 硬件参数 |
| `POST /api/simulate` | 执行 15 分钟 LP 典型日 + 8,760h 全年 + 1Hz 秒级瞬态仿真（~95 ms） |
| `POST /api/optimize-sizing` | 执行 2D 光伏 × 储能容量矩阵扫描并返回 650号文推荐配置 |
| `POST /api/export/csv?scope=typical_day\|annual_8760` | 导出 96 行或 8,760 行原始负荷 CSV 附表 |
| `POST /api/export/report` | 导出 Markdown 格式能评与绿电直连论证摘要报告 |
| `GET /api/research` | 获取开源基准、核心方程与政策依据清单 |

脚本调用示例（测算 15 MW 液冷智算中心）：

```bash
curl -sS -X POST https://app.aidcsim.com/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"it_power_mw": 15.0, "pv_capacity_mw": 40.0, "bess_power_mw": 15.0, "bess_energy_mwh": 45.0}' \
  | jq '.kpis.green_direct_650, .kpis.economics'
```

## Agent 接入

编码与科研 Agent 可直接读取 `aidcsim.com` 上的 `/llms.txt`、`/llms-full.txt` 与 `/skill.md`，无需抓取 HTML 即可掌握全部接口参数与合规红线。
