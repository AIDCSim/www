// Animated vector coupling diagram for AIDCSim:
// Shows the closed physical & economic loop connecting
// Workload -> Thermal/PUE -> Source/Storage -> Grid/Market DR.

const labels = {
  en: {
    allTitle:
      "AIDCSim coupled architecture: AI workloads drive IT power and cooling heat rejection, matched by direct renewables, storage, and flexible grid demand response.",
    workloadTitle: "Workload layer: 4-class AI compute load curves and flexible scheduling.",
    coolingTitle: "Thermal layer: dynamic liquid/air cooling COP, TES, and real-time PUE.",
    sourceTitle: "Source & storage layer: direct PV, wind, and LFP BESS energy matching.",
    marketTitle: "Market & grid layer: TOU/Spot pricing, HiGHS LP dispatch, and DR peak shaving.",
    nWorkload: "AI Workloads",
    sWorkload: "Pre-train · Infer · Flex",
    nCooling: "Thermal & PUE",
    sCooling: "DLC · COP(Twb) · TES",
    nSource: "Green Source & BESS",
    sSource: "Direct PV · Wind · LFP Storage",
    nMarket: "Grid & Market",
    sMarket: "TOU / Spot · DR · No.650",
    fHeat: "MW_e → MW_th",
    fPower: "Source-Load",
    fPrice: "Tariff & DR Signals",
    fFlex: "HiGHS LP Co-Dispatch",
  },
  zh: {
    allTitle:
      "AIDCSim 算电热网耦合架构：AI 任务分配驱动 IT 负荷与制冷冷量需求，由直连绿电、储能与柔性调度反向支撑电网需求响应。",
    workloadTitle: "任务负荷层：四类 AI 算力负荷曲线与时移/封顶柔性调度。",
    coolingTitle: "制冷热力层：液冷/风冷动态 COP、水蓄冷与实时 PUE。",
    sourceTitle: "源储供电层：直连光伏、风电与电化学储能就地消纳匹配。",
    marketTitle: "市场与电网层：分时/现货电价、HiGHS LP 联合优化与电网需求响应。",
    nWorkload: "AI 算力负荷",
    sWorkload: "预训练 · 推理 · 柔性调度",
    nCooling: "制冷与动态 PUE",
    sCooling: "液冷 · COP(湿球) · 蓄冷",
    nSource: "直连绿电与储能",
    sSource: "光伏 · 风电 · 磷酸铁锂 BESS",
    nMarket: "电力市场与电网",
    sMarket: "分时/现货 · DR · 650号文",
    fHeat: "电耗 → 冷量",
    fPower: "源荷储平衡",
    fPrice: "电价与需求响应信号",
    fFlex: "HiGHS LP 联合优化",
  },
};

export function diagramTitle(lang, focus) {
  const t = labels[lang] ?? labels.en;
  return t[`${focus}Title`] ?? t.allTitle;
}

export function diagramFigure(lang, focus = "all") {
  const t = labels[lang] ?? labels.en;
  const title = diagramTitle(lang, focus);

  if (focus !== "all") {
    const icon = {
      workload: `
        <rect x="14" y="18" width="92" height="64" rx="10" class="diag-card diag-hi-indigo"/>
        <path d="M24 60h12l7-24 10 32 8-20 6 12h29" class="diag-ghost diag-wave-indigo"/>
        <path d="M24 60h12l7-24 10 32 8-20 6 12h29" class="diag-wave diag-wave-indigo" pathLength="1"/>
        <circle cx="43" cy="36" r="3.5" class="diag-dot-indigo"/>
        <circle cx="53" cy="68" r="3.5" class="diag-dot-cyan"/>`,
      cooling: `
        <rect x="14" y="18" width="92" height="64" rx="10" class="diag-card diag-hi-cyan"/>
        <path d="M28 58c8-18 18-26 32-26s24 8 32 26" class="diag-ghost diag-wave-cyan"/>
        <path d="M28 58c8-18 18-26 32-26s24 8 32 26" class="diag-wave diag-wave-cyan" pathLength="1"/>
        <path d="M36 68h48" class="diag-rib"/>
        <circle cx="60" cy="32" r="4" class="diag-dot-cyan"/>
        <circle cx="60" cy="54" r="7" class="diag-halo-cyan"/>`,
      source: `
        <rect x="14" y="18" width="92" height="64" rx="10" class="diag-card diag-hi-emerald"/>
        <path d="M24 64c8-28 24-36 36-36s28 8 36 36" class="diag-area-emerald"/>
        <path d="M24 64c8-28 24-36 36-36s28 8 36 36" class="diag-ghost diag-wave-emerald"/>
        <path d="M24 64c8-28 24-36 36-36s28 8 36 36" class="diag-wave diag-wave-emerald" pathLength="1"/>
        <circle cx="60" cy="28" r="4" class="diag-dot-amber"/>`,
      market: `
        <rect x="14" y="18" width="92" height="64" rx="10" class="diag-card diag-hi-amber"/>
        <path d="M24 62h14V48h14V60h14V34h14v28h16" class="diag-ghost diag-wave-amber"/>
        <path d="M24 62h14V48h14V60h14V34h14v28h16" class="diag-wave diag-wave-amber" pathLength="1"/>
        <circle cx="73" cy="34" r="3.5" class="diag-dot-amber"/>`,
    }[focus];

    return `<figure class="diag diag-mini" role="img" aria-label="${title}"><svg viewBox="0 0 120 100" fill="none">${icon}</svg></figure>`;
  }

  return `<figure class="diag diag-hero" role="img" aria-label="${title}">
<svg viewBox="0 0 860 272" fill="none">
  <defs>
    <marker id="arr-em" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 8 5 1 8.5Z" class="diag-arr-em"/>
    </marker>
    <marker id="arr-cy" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 8 5 1 8.5Z" class="diag-arr-cy"/>
    </marker>
    <marker id="arr-am" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 8 5 1 8.5Z" class="diag-arr-am"/>
    </marker>
  </defs>

  <rect x="8" y="8" width="844" height="256" rx="14" class="diag-frame"/>

  <!-- Node 1: AI Workloads -->
  <g transform="translate(26,30)">
    <rect width="184" height="106" rx="11" class="diag-node diag-node-indigo"/>
    <path d="M18 46h16l7-20 9 28 7-17 5 9h104" class="diag-ghost diag-wave-indigo"/>
    <path d="M18 46h16l7-20 9 28 7-17 5 9h104" class="diag-wave diag-wave-indigo" pathLength="1"/>
    <circle cx="41" cy="26" r="3" class="diag-dot-indigo"/>
    <text x="18" y="76" class="diag-node-title">${t.nWorkload}</text>
    <text x="18" y="93" class="diag-node-sub">${t.sWorkload}</text>
  </g>

  <!-- Node 2: Thermal & PUE -->
  <g transform="translate(306,30)">
    <rect width="190" height="106" rx="11" class="diag-node diag-node-cyan"/>
    <path d="M20 48c18-22 40-26 75-26s56 4 75 26" class="diag-ghost diag-wave-cyan"/>
    <path d="M20 48c18-22 40-26 75-26s56 4 75 26" class="diag-wave diag-wave-cyan" pathLength="1"/>
    <circle cx="95" cy="22" r="3" class="diag-dot-cyan"/>
    <text x="18" y="76" class="diag-node-title">${t.nCooling}</text>
    <text x="18" y="93" class="diag-node-sub">${t.sCooling}</text>
  </g>

  <!-- Node 3: Green Source & Storage -->
  <g transform="translate(592,30)">
    <rect width="242" height="106" rx="11" class="diag-node diag-node-emerald"/>
    <path d="M20 48c24-26 56-30 100-30s78 4 102 30" class="diag-area-emerald"/>
    <path d="M20 48c24-26 56-30 100-30s78 4 102 30" class="diag-ghost diag-wave-emerald"/>
    <path d="M20 48c24-26 56-30 100-30s78 4 102 30" class="diag-wave diag-wave-emerald" pathLength="1"/>
    <circle cx="120" cy="18" r="3.5" class="diag-dot-amber"/>
    <text x="18" y="76" class="diag-node-title">${t.nSource}</text>
    <text x="18" y="93" class="diag-node-sub">${t.sSource}</text>
  </g>

  <!-- Node 4: Market, LP & Grid DR -->
  <g transform="translate(306,162)">
    <rect width="190" height="80" rx="11" class="diag-node diag-node-amber"/>
    <path d="M18 35h26V23h26v12h26V14h26v21h50" class="diag-ghost diag-wave-amber"/>
    <path d="M18 35h26V23h26v12h26V14h26v21h50" class="diag-wave diag-wave-amber" pathLength="1"/>
    <text x="18" y="55" class="diag-node-title">${t.nMarket}</text>
    <text x="18" y="70" class="diag-node-sub">${t.sMarket}</text>
  </g>

  <!-- Connecting energy & control loops (drawn on top with generous 96px gaps) -->
  <path d="M214 83 H300" class="diag-flow diag-flow-cy" marker-end="url(#arr-cy)"/>
  <path d="M500 83 H586" class="diag-flow diag-flow-em" marker-end="url(#arr-em)"/>
  <path d="M712 138 V176 C712 194 698 202 680 202 H502" class="diag-flow diag-flow-am" marker-end="url(#arr-am)"/>
  <path d="M302 202 H144 C126 202 118 192 118 176 V142" class="diag-flow diag-flow-em" marker-end="url(#arr-em)"/>

  <!-- Flow labels -->
  <text x="258" y="72" text-anchor="middle" class="diag-flow-lbl">${t.fHeat}</text>
  <text x="544" y="72" text-anchor="middle" class="diag-flow-lbl">${t.fPower}</text>
  <text x="608" y="222" text-anchor="middle" class="diag-flow-lbl">${t.fPrice}</text>
  <text x="206" y="222" text-anchor="middle" class="diag-flow-lbl">${t.fFlex}</text>
</svg>
</figure>`;
}
