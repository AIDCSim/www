---
title: 概览
description: AIDCSim 全链路仿真智算中心的用电负荷与能源系统：AI 算力任务曲线驱动制冷冷量需求与动态 PUE，耦合直连光伏、风电、储能、江苏电力市场与电网需求响应。
eyebrow: 算力负荷 · 制冷热力 · 绿电直连 · 电力市场
headline: 仿真每一兆瓦——从 GPU 任务到电网协同。
lead: AIDCSim 是面向 0.1 MW 至 200 MW 智算中心的算电协同仿真平台，同时覆盖新建集中式园区与城市楼宇分布式算力中心。它将四类 AI 算力负荷曲线、液冷/风冷动态热力学、ISO/IEC 30134-6 余热回收（ERE）、既有楼宇变压器余量错峰复用、直连光伏/BIPV 储能、HiGHS 凸线性规划联合调度，以及发改能源〔2025〕650号与两高能评核验融于同一高速引擎。
figure: diagram
order: 1
---

# 概览

## 四层耦合架构

智算中心不是一条平直的刚性负荷线。同步大模型训练震荡、日内昼夜推理潮汐、室外湿球温度变化以及含午间谷的分时电价始终相互耦合。AIDCSim 将这四个物理与经济维度串联为完整闭环。

<div class="dims">
<div class="dim">

{{diagram:workload}}

<div>

### 任务负荷：AI 集群用电动态

覆盖预训练、后训练/RLHF、在线推理 MaaS 与离线批处理/科算四类任务的日内波形、硬件空载基荷、Checkpoint 跌落与故障重启，内置 H100/H200、GB200 NVL72、昇腾 910B/910C 功耗曲线。参见[算力负荷模型](workloads.md)。

</div>
</div>
<div class="dim">

{{diagram:cooling}}

<div>

### 制冷热力：冷量需求与动态 PUE

每一兆瓦 IT 用电与供配电损耗均转化为冷量需求，在冷板式液冷、冷冻水风冷或浸没液冷架构下，随室外湿球温度与部分负荷率在自然冷、混合冷与机械制冷间平滑切换，并联动水蓄冷罐（TES）。参见[制冷与动态 PUE](cooling.md)。

</div>
</div>
<div class="dim">

{{diagram:source}}

<div>

### 源储供电：以荷定源绿电匹配

基于全年 8,760 小时典型气象年（TMY）辐照与风资源仿真直连光伏、风电与磷酸铁锂储能（BESS）运行，并提供 49 组光伏 × 储能容量寻优扫描矩阵，精准定位满足合规红线的最低度电成本配置。参见[源网荷储与 LP](dispatch.md)。

</div>
</div>
<div class="dim">

{{diagram:market}}

<div>

### 市场与合规：分时/现货、DR 与 650号文

内置 HiGHS 凸线性规划求解器，在江苏分时电价（含午间光伏谷）或现货 LMP 机制下，联合优化柔性算力平移、GPU 功耗封顶（DVFS）、储能充放、水蓄冷与两部制最大需量，同时自动核验 650号文与 GB/T 2589 能评指标。参见[650号文与能评](compliance.md)。

</div>
</div>
</div>

## 系统组成

<ol class="planes" aria-label="AIDCSim 系统分层">
<li><b>输入与场景</b><ul><li>算力规模<small>0.1 – 200 MW（100 kW 楼宇 – GW 园区）</small></li><li>硬件架构<small>H200 · GB200 · 昇腾 · PRO 6000D · 混合</small></li><li>气象与市场<small>8,760h TMY · 分时 / 现货</small></li><li>源储配置<small>光伏 · 风电 · BESS · TES</small></li></ul></li>
<li><b>物理与优化核</b><ul class="bar"><li>算电热网耦合与 HiGHS 凸线性规划引擎<small>15 分钟典型日 · 全年 8,760h · 1Hz 秒级瞬态（~95 ms）</small></li></ul></li>
<li><b>合规与寻优</b><ul><li>650号文核验<small>自用 &ge;60% · 绿电 &ge;30/35% · 上网 &le;20%</small></li><li>GB/T 2589 能评<small>折标煤 tce 与 PUE 红线</small></li><li>源储容量前沿<small>49 组 LCOE 热力矩阵</small></li><li>电网 DR 分解<small>IT × PUE + 蓄冷 + 储能</small></li></ul></li>
<li><b>工程交付物</b><ul class="main"><li>交互式工作台<small>ECharts 15 分钟与全年视图</small></li><li>原始时序 CSV<small>96 点与 8,760 小时附表</small></li><li>可研论证摘要<small>Markdown 合规报告一键导出</small></li><li>REST API &amp; skill.md<small>支持 Agent 与脚本直接调用</small></li></ul></li>
</ol>

## 全链路闭环

任务分配引起用电负荷变化，负荷变化引起冷量需求与 PUE 变化，柔性调度与储能反向支撑电网需求响应与电力市场收益：

<ol class="rail" aria-label="算电协同闭环">
<li><b>任务分配</b><span>预训练、微调、推理、批处理</span></li>
<li><b>IT 负荷</b><span>非线性 GPU 功耗 + 空载基荷</span></li>
<li><b>制冷热力</b><span>MW_th 冷负荷与动态 COP</span></li>
<li><b>联合调度</b><span>HiGHS LP 柔算 + 储能 + 蓄冷</span></li>
<li><b>电网 DR</b><span>IT × PUE 联动削峰响应</span></li>
<li><b>申报合规</b><span>650号文与 GB/T 2589 核验</span></li>
</ol>

## 常州 7.5 MW 示范基准

默认常州 7.5 MW 智算中心配置（`20 MWp 直连光伏 + 8 MW / 24 MWh 储能 + 10 MWh_th 水蓄冷 + 联合 LP 调度`）对比刚性纯网购基准：

| 考核维度 | 刚性纯网购基准 | 绿电直连 + 柔算 LP | 监管参考标准 |
|---|---:|---:|---|
| 全年加权平均 PUE | 1.161 | **1.161**（夏峰 1.222 / 冬谷 1.095） | &le; 1.25 |
| 年综合能耗（当量值） | 6,214 tce | **6,200 tce**（等价值 15,035 tce） | 市级节能审查（&lt;1万 tce） |
| 650号文 · 自发自用率 | 0.0% | **85.1%** | &ge; 60.0% |
| 650号文 · 绿电占总用电 | 0.0% | **36.6%** | &ge; 30%（2025）/ &ge; 35%（2030） |
| 650号文 · 余电上网占比 | 0.0% | **14.9%** | &le; 20.0% |
| 综合度电成本 (LCOE) | 0.727 元/kWh | **0.405 元/kWh** | 年节约电费 1,632 万元 |

## 接下来

<ul class="tiles">
<li><a href="workloads.md"><b>算力负荷与秒级瞬态</b><span>四类 AI 任务的功耗曲线、空载基荷、Checkpoint 跌落与 1Hz AllReduce 震荡。</span></a></li>
<li><a href="cooling.md"><b>制冷热力与动态 PUE</b><span>冷板液冷、风冷冷冻水与浸没液冷的三模式 COP 与常州湿球气候模型。</span></a></li>
<li><a href="dispatch.md"><b>联合调度与容量寻优</b><span>HiGHS 凸线性规划、江苏分时/现货市场与 8,760h 光伏 × 储能矩阵扫描。</span></a></li>
<li><a href="building-distributed.md"><b>楼宇分布式算力</b><span>既有 10kV 变压器余量错峰复用、ISO/IEC 30134-6 余热回收（ERE）、BIPV 与多楼宇 VPP。</span></a></li>
<li><a href="agents.md"><b>Agent 接入与调用</b><span>通过 skill.md、llms.txt 与专属云端接口，将仿真引擎无缝接入 AI Agent 工作流。</span></a></li>
</ul>
