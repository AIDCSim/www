export const site = "https://aidcsim.com";
export const appUrl = "/app";
export const contactEmail = "hello@aidcsim.com";

export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Chinese (zh) is the default at /; English (en) lives under /en/. */
export const locales = {
  zh: { prefix: "", html: "zh-CN", short: "中文" },
  en: { prefix: "/en", html: "en", short: "EN" },
};

export const localize = (path, lang) => `${locales[lang].prefix}${path}`;
export const loginPath = (lang) => localize("/login/", lang);
export const applyPath = (lang) => localize("/apply/", lang);

const ui = {
  zh: {
    docs: "技术文档",
    launch: "登录",
    customerLogin: "客户登录",
    applyAccess: "申请开通",
    applyWorkspace: "申请开通专属工作台",
    readDocs: "阅读技术文档",
    agentSupport: "Agent 接入",
    methodology: "联合调度算法",
    menu: "菜单",
    skip: "跳到正文",
    onThisPage: "本页目录",
    forAgents: "供 Agent 读取",
    sectionLink: "本节链接",
    tagline: "通用型 AI 智算中心算力负荷、液冷热力学、新能源直连与电力市场联合仿真平台。",
    overview: "文档概览",
    workloads: "算力负荷模型",
    cooling: "制冷与动态 PUE",
    dispatch: "源网荷储与 LP",
    buildingDistributed: "楼宇分布式算力",
    compliance: "650号文与能评",
    project: "平台入口",
    releases: "版本发布",
    releaseNotes: "发布说明",
    latest: "最新版本",
    rights: "。保留所有权利。",
    releasesLead: "每个 AIDCSim 版本新增的核心引擎能力与改进，最新的在前。",
    github: "GitHub",
    notFound: "页面不存在",
    notFoundLead: "这里没有这个页面。你可以回到官网首页、查阅技术文档或登录客户工作台。",
    home: "官网首页",
    capabilitiesLabel: "通用引擎边界",
    capScale: "100 kW 楼宇 – GW 园区",
    capRes: "15分钟 · 8760h · 1Hz",
    capPolicy: "一客一工作台 · 原生支持 Agent",
    heroEyebrow: "通用 AI 算力中心算电协同仿真平台 · 按客户专属定制 · 支持 Agent",
    heroHeadline: "从算力任务到电网协同，一屏仿真每一兆瓦",
    heroLead:
      "AIDCSim 是面向各类智算中心、能源设计院与算电投资方的云端通用仿真平台。将 AI 算力任务负荷、液冷/风冷热力学、全年 8,760 小时气象、新能源直连储能与电力市场交易融于一体，为每位客户单独定制专属工作台，并原生支持 AI Agent 接入与自动化调用。",
    heroShotCaption: "客户定制工作台实景示例 · 华东液冷智算中心 15 分钟负荷曲线与柔性调度界面",
    tenantSectionTitle: "一客一工作台 · 原生支持 Agent 协同",
    tenantSectionLead:
      "不同算力中心的硬件选型、区域气象、分时/现货电价与能评监管要求各不相同。AIDCSim 底层共享经工程验证的云端物理与优化引擎，上层为每位客户交付独立账号、定制界面与 Agent 工具入口。",
    tenantCards: [
      {
        title: "区域气象与电力市场定制",
        desc: "按项目所在地接入对应典型气象年（TMY）、省级分时电价、现货节点电价（LMP）与电网需求响应规则。",
      },
      {
        title: "算力集群与合规报告定制",
        desc: "匹配客户实际 GPU 选型、液冷/风冷拓扑、绿电直连比例红线与能评标煤核算，一键导出 CSV 与论证报告。",
      },
      {
        title: "原生支持 AI Agent 接入",
        desc: "内置 skill.md、llms.txt 与 Markdown 文档镜像，支持为企业 Agent 开通专属接口，自动执行多方案仿真与敏感性分析。",
      },
    ],
    showcaseTitle: "核心仿真能力实景",
    showcaseLead:
      "以下截取自已交付客户工作台的真实运行画面，完整覆盖日内源荷平衡、全年 8,760h 合规核验、秒级瞬态平抑与源储容量寻优。",
    learnMore: "查看技术文档 →",
    docsSectionTitle: "开放技术文档与方法论",
    docsSectionLead: "完整公开算力负荷、制冷热力学、联合调度与政策合规的数学建模说明，支持工程团队查阅与 Agent 读取。",
    bottomCtaTitle: "为您的智算项目定制专属仿真工作台",
    bottomCtaLead: "提交企业开通申请，工程团队将在 1 个工作日内对接您的项目边界，为您开通独立客户账号与定制界面。",
    loginTitle: "客户登录",
    loginLead: "输入您的专属客户账号与密码，进入为您定制的 AIDCSim 仿真工作台。",
    applyTitle: "申请开通专属工作台",
    applyLead: "AIDCSim 采用企业级专属租户交付模式。请填写项目基本信息，我们将为您定制对应区域、电价与合规模型并开通账号。",
    tabLogin: "客户登录",
    tabApply: "申请开通",
    accountLabel: "客户账号或工作邮箱",
    accountPlaceholder: "例如：customer 或 name@company.com",
    passwordLabel: "密码",
    passwordPlaceholder: "请输入密码",
    submitLogin: "登录进入工作台",
    submittingLogin: "正在验证账号…",
    hushsignLogin: "使用 HushSign 硬件登录",
    orPasswordLogin: "或使用专属客户账号密码",
    hushsignUnprovisionedErr: "您的 HushSign 硬件身份尚未绑定企业工作台账号，请先提交开通申请或联系工程团队绑定。",
    hushsignFailedErr: "HushSign 硬件认证未完成或已过期，请重试。",
    hushsignLinkLabel: "HushSign 硬件根认证 ↗",
    noAccountHint: "尚未开通专属工作台？",
    goApply: "填写开通申请表 →",
    haveAccountHint: "已有专属客户账号？",
    goLogin: "立即登录 →",
    formName: "联系人姓名",
    formNamePh: "请输入您的姓名",
    formOrg: "企业 / 机构名称",
    formOrgPh: "例如：某某算力科技 / 工程咨询研究院",
    formEmail: "工作邮箱",
    formEmailPh: "name@company.com",
    formPhone: "联系电话 / 微信",
    formPhonePh: "用于开通对接与账号通知",
    formScale: "规划 IT 算力规模",
    formScaleOptions: [
      { value: "", label: "请选择规划规模" },
      { value: "<1MW", label: "1 MW 以下（楼宇分布式 / 边缘机房）" },
      { value: "<10MW", label: "1 – 10 MW（边缘 / 行业智算）" },
      { value: "10-30MW", label: "10 – 30 MW（中型区域智算中心）" },
      { value: "30-100MW", label: "30 – 100 MW（大型训练/推理园区）" },
      { value: "100-300MW", label: "100 – 300 MW（超大规模算力枢纽）" },
      { value: ">300MW", label: "300 MW 以上（GW 级算电协同基地）" },
    ],
    formRegion: "项目所在省市 / 区域",
    formRegionPh: "例如：江苏、内蒙古、粤港澳、海外等",
    formNotes: "定制需求与仿真目标说明",
    formNotesPh: "例如：液冷选型、绿电直连比例核验、两高能评、电力现货交易、需定制的专属报表或接口等",
    submitApply: "提交开通申请",
    submittingApply: "正在提交申请…",
    applySuccessTitle: "开通申请已受理",
    backHome: "← 返回官网首页",
    viewDocs: "查阅技术文档",
    features: [
      {
        tag: "3D 数字孪生 · 空间仿真",
        title: "智算园区 3D 建模、24 小时回放与机柜级热力云图",
        desc: "基于 WebGL 实时渲染智算主机楼（64 组 GPU 机柜阵列、冷通道、列间液冷 CDU）、旋转冷却塔、动态水位水蓄冷罐、直连光伏风电、储能方阵与变电站并网点，支持 96 时段回放、能量/冷媒粒子流场与点击遥测。",
        shot: "/shots/digital-twin-3d.png",
        alt: "AIDCSim 3D 智算中心数字孪生全景与实时能量流向截图",
        href: "/docs/cooling/",
      },
      {
        tag: "热力耦合 · 源网荷储",
        title: "负荷-冷量-电耗与分时/现货电价同屏联动",
        desc: "IT 算力任务曲线实时驱动冷板液冷、风冷或浸没液冷热负荷，结合当地室外湿球温度动态计算 COP 与实时 PUE，并在分时或现货电价下协同调度光伏、风电、储能与水蓄冷罐。",
        shot: "/shots/source-balance.png",
        alt: "负荷冷量动态PUE与源网荷储平衡曲线截图",
        href: "/docs/cooling/",
      },
      {
        tag: "全年 8760h · 合规核验",
        title: "全年 8,760 小时运行与绿电/能评红线自动核算",
        desc: "在完整 8,760 小时气象与电价序列下，自动校核绿电自发自用率、绿电消费占比、余电上网比例以及当量/等价值综合能耗、碳减排量与全生命周期 IRR。",
        shot: "/shots/annual-compliance.png",
        alt: "全年8760小时合规与能评核算界面截图",
        href: "/docs/compliance/",
      },
      {
        tag: "需求响应 · 1Hz 瞬态",
        title: "VPP 电网削峰分解与大模型训练秒级震荡平抑",
        desc: "将电网削峰邀约拆解为算力柔性降载、制冷 PUE 放大联动、蓄冷释冷与储能放电四重贡献，并在 1Hz 尺度模拟 AllReduce / Checkpoint 功率阶跃及储能爬坡平抑效果。",
        shot: "/shots/dr-transients.png",
        alt: "需求响应削峰分解与1Hz大模型训练秒级震荡平抑截图",
        href: "/docs/dispatch/",
      },
      {
        tag: "以荷定源 · 容量寻优",
        title: "多维源储容量 8,760h 全局扫描与可行域热力矩阵",
        desc: "围绕目标算力负荷曲线，在全 8,760 小时内批量扫描光伏与储能装机组合，直观呈现综合度电成本 LCOE 与绿电占比可行域，一键锁定最低成本合规配比。",
        shot: "/shots/sizing-frontier.png",
        alt: "光伏储能容量配比8760h热力图与推荐方案截图",
        href: "/docs/dispatch/",
      },
    ],
  },
  en: {
    docs: "Docs",
    launch: "Sign in",
    customerLogin: "Customer Sign in",
    applyAccess: "Apply for Access",
    applyWorkspace: "Request Custom Workspace",
    readDocs: "Read Documentation",
    agentSupport: "Agents",
    methodology: "Dispatch & LP",
    menu: "Menu",
    skip: "Skip to content",
    onThisPage: "On this page",
    forAgents: "For agents",
    sectionLink: "Link to this section",
    tagline:
      "General-purpose AI data center power, cooling, green direct connection, and electricity market co-simulation platform.",
    overview: "Overview",
    workloads: "AI Workloads",
    cooling: "Cooling & PUE",
    dispatch: "Dispatch & LP",
    buildingDistributed: "Building-Distributed AI",
    compliance: "Compliance & Review",
    project: "Platform",
    releases: "Releases",
    releaseNotes: "Release notes",
    latest: "Latest release",
    rights: ". All rights reserved.",
    releasesLead: "What each AIDCSim engine release adds, newest first.",
    github: "GitHub",
    notFound: "Not found",
    notFoundLead: "That page is not here. Return home, browse documentation, or sign in to your workspace.",
    home: "Home",
    capabilitiesLabel: "Universal engine",
    capScale: "100 kW Towers – GW Campuses",
    capRes: "15-min · 8760h · 1Hz",
    capPolicy: "Tailored Workspaces · Agent-Ready",
    heroEyebrow: "Universal Cloud AI Data Center Power Simulator · Tailored Per Customer · Agent-Ready",
    heroHeadline: "Simulate every megawatt from GPU workloads to the grid.",
    heroLead:
      "AIDCSim is a cloud-hosted power and thermal co-simulation platform for AI data center operators, EPCs, and energy investors. It models multi-scale AI workloads, liquid/air cooling thermodynamics, 8,760h weather, renewable microgrids, and power markets—delivering a customized workspace for every customer with native AI Agent support.",
    heroShotCaption: "Customer workspace showcase · Liquid-cooled AI data center 15-min load & dispatch view",
    tenantSectionTitle: "Tailored per customer, built natively for AI Agents",
    tenantSectionLead:
      "Every AI campus differs in GPU mix, climate, tariff structure, and regulatory rules. AIDCSim pairs a cloud-hosted physics engine with isolated tenant accounts, custom interfaces, and machine-readable agent entry points.",
    tenantCards: [
      {
        title: "Regional climate & market tariffs",
        desc: "Configure local TMY weather, provincial TOU schedules, nodal spot pricing (LMP), and grid demand-response rules.",
      },
      {
        title: "Cluster hardware & compliance reports",
        desc: "Match actual GPU architectures, liquid/air cooling loops, green-direct thresholds, and exportable feasibility reports.",
      },
      {
        title: "Native AI Agent integration",
        desc: "Ships with skill.md, llms.txt, Markdown doc twins, and tenant API tooling so enterprise agents can automate multi-scenario sweeps.",
      },
    ],
    showcaseTitle: "Visual simulation capabilities",
    showcaseLead:
      "Real screenshots from deployed customer workspaces covering 15-minute source-load dispatch, 8,760h compliance, 1Hz transient damping, and capacity sizing.",
    learnMore: "Read technical doc →",
    docsSectionTitle: "Open engineering documentation",
    docsSectionLead:
      "Every physical model, cooling curve, optimization constraint, and policy formula is documented openly for engineers and AI agents.",
    bottomCtaTitle: "Ready for a tailored AIDCSim workspace for your project?",
    bottomCtaLead:
      "Submit an access request and our engineering team will configure your regional weather, tariff, and compliance workspace within 1 business day.",
    loginTitle: "Customer Sign in",
    loginLead: "Sign in with your provisioned customer account to open your tailored AIDCSim workspace.",
    applyTitle: "Apply for a Custom Workspace",
    applyLead:
      "AIDCSim provisions dedicated workspaces tailored to each customer's site, tariffs, and reporting needs. Submit your project details below.",
    tabLogin: "Customer Sign in",
    tabApply: "Apply for Access",
    accountLabel: "Account ID or work email",
    accountPlaceholder: "e.g. customer or name@company.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    submitLogin: "Sign in to Workspace",
    submittingLogin: "Signing in…",
    hushsignLogin: "Sign in with HushSign",
    orPasswordLogin: "or sign in with customer password",
    hushsignUnprovisionedErr: "Your HushSign hardware identity is not yet linked to a provisioned AIDCSim tenant. Submit an access application or contact support.",
    hushsignFailedErr: "HushSign hardware sign-in was cancelled or expired. Please try again.",
    hushsignLinkLabel: "HushSign Hardware Auth ↗",
    noAccountHint: "Need a customized workspace?",
    goApply: "Submit an application →",
    haveAccountHint: "Already have a customer account?",
    goLogin: "Sign in here →",
    formName: "Full name",
    formNamePh: "Your name",
    formOrg: "Company / Organization",
    formOrgPh: "e.g. AI Infrastructure Co. / Engineering Institute",
    formEmail: "Work email",
    formEmailPh: "name@company.com",
    formPhone: "Phone / WeChat",
    formPhonePh: "For onboarding & credential delivery",
    formScale: "Target IT Power Scale",
    formScaleOptions: [
      { value: "", label: "Select target capacity" },
      { value: "<1MW", label: "Under 1 MW (Building-Distributed / Edge)" },
      { value: "<10MW", label: "1 – 10 MW (Edge / Enterprise AI)" },
      { value: "10-30MW", label: "10 – 30 MW (Regional AI Hub)" },
      { value: "30-100MW", label: "30 – 100 MW (Large Training Campus)" },
      { value: "100-300MW", label: "100 – 300 MW (Hyperscale Cluster)" },
      { value: ">300MW", label: "300 MW+ (GW-class Compute & Energy Base)" },
    ],
    formRegion: "Project region / grid",
    formRegionPh: "e.g. Jiangsu, Inner Mongolia, Singapore, US ERCOT",
    formNotes: "Customization & simulation requirements",
    formNotesPh: "Cooling topology, green-direct policy rules, spot tariffs, custom reporting or integrations",
    submitApply: "Submit Application",
    submittingApply: "Submitting…",
    applySuccessTitle: "Application Submitted",
    backHome: "← Back to Home",
    viewDocs: "Browse Docs",
    features: [
      {
        tag: "3D Digital Twin · Spatial Simulation",
        title: "Interactive 3D AI data center campus, 24h playback & rack thermal maps",
        desc: "Real-time WebGL digital twin modeling GPU compute racks, cold-aisle containment, liquid-cooling CDUs, spinning cooling towers, dynamic TES tank thermocline, direct PV/wind, LFP BESS yard, and 110kV substation with animated power & coolant flows.",
        shot: "/shots/digital-twin-3d.png",
        alt: "AIDCSim 3D AI data center digital twin scene",
        href: "/en/docs/cooling/",
      },
      {
        tag: "Thermal Coupling · Source-Grid-Load",
        title: "IT load, cooling COP, dynamic PUE, and tariff dispatch in one view",
        desc: "GPU workload profiles drive cold-plate DLC, air, or immersion cooling heat rejection against local wet-bulb temperatures, co-optimizing PV, wind, BESS, and chilled-water TES under TOU or spot markets.",
        shot: "/shots/source-balance.png",
        alt: "Cooling PUE and source-load-storage balance charts",
        href: "/en/docs/cooling/",
      },
      {
        tag: "Annual 8760h · Compliance",
        title: "Full 8,760-hour renewable compliance & energy-review accounting",
        desc: "Verifies green-power self-use, renewable load share, grid export caps, standard coal consumption, carbon abatement, and lifecycle IRR across a full weather year.",
        shot: "/shots/annual-compliance.png",
        alt: "Annual 8760h compliance and review dashboard",
        href: "/en/docs/compliance/",
      },
      {
        tag: "Grid DR · 1Hz Micro-Transients",
        title: "VPP peak-shaving decomposition & 1Hz LLM training ramp damping",
        desc: "Breaks grid demand response into flexible IT shedding, cooling PUE amplification, TES discharge, and BESS support, while simulating 1Hz AllReduce/checkpoint power swings and BESS smoothing.",
        shot: "/shots/dr-transients.png",
        alt: "Demand response decomposition and 1Hz AI transient damping charts",
        href: "/en/docs/dispatch/",
      },
      {
        tag: "Capacity Sizing · Pareto Frontier",
        title: "Multi-point 8,760h PV × BESS sizing sweep & feasible region",
        desc: "Sweeps PV and BESS capacity combinations across 8,760 hours to map LCOE and green-share heatmaps, pinpointing lowest-cost compliant sizing points.",
        shot: "/shots/sizing-frontier.png",
        alt: "PV and BESS capacity sizing frontier heatmaps",
        href: "/en/docs/dispatch/",
      },
    ],
  },
};

export const sectionLink = (lang) => ui[lang].sectionLink;

// Architectural 5-bar Rack Matrix × Duck Curve Fill mark (approved Option 3).
const mark = `<svg class="mark" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false"><path class="mark-body" d="M32 4C51.5 4 60 12.5 60 32C60 51.5 51.5 60 32 60C12.5 60 4 51.5 4 32C4 12.5 12.5 4 32 4Z"/><rect class="mark-fill-green" x="13" y="14" width="5.6" height="10" rx="1"/><rect class="mark-fill-green" x="21.1" y="14" width="5.6" height="19" rx="1"/><rect class="mark-fill-green" x="29.2" y="14" width="5.6" height="22" rx="1"/><rect class="mark-fill-green" x="37.3" y="14" width="5.6" height="11" rx="1"/><rect class="mark-bar" x="13" y="27.5" width="5.6" height="22.5" rx="1"/><rect class="mark-bar" x="21.1" y="36.5" width="5.6" height="13.5" rx="1"/><rect class="mark-bar" x="29.2" y="39.5" width="5.6" height="10.5" rx="1"/><rect class="mark-bar" x="37.3" y="28.5" width="5.6" height="21.5" rx="1"/><rect class="mark-bar" x="45.4" y="14" width="5.6" height="36" rx="1"/></svg>`;

function shell({ at, release, lang, path, title, description, body, menu, twin = true, extraScript = "" }) {
  const t = ui[lang];
  const here = localize(path, lang);
  const full = path === "/" ? title : `${title} · AIDCSim`;
  const switcher = Object.entries(locales)
    .map(
      ([code, l]) =>
        `<a href="${localize(twin ? path : "/", code)}" hreflang="${l.html}" lang="${l.html}" data-lang="${code}"${
          code === lang ? ' aria-current="true"' : ""
        }>${l.short}</a>`,
    )
    .join("");
  const alternates = twin
    ? Object.values(locales)
        .map((l) => `<link rel="alternate" hreflang="${l.html}" href="${site}${l.prefix}${path}">`)
        .join("") + `<link rel="alternate" hreflang="x-default" href="${site}${path}">`
    : "";

  const isAgents = path === "/docs/agents/";
  const isDocs = path.startsWith("/docs/") && !isAgents;
  const isReleases = path.startsWith("/releases/");

  return `<!doctype html>
<html lang="${locales[lang].html}" dir="ltr" data-lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title><meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f5f6f8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d1117" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="${site}${here}">${alternates}
<meta property="og:url" content="${site}${here}"><meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:site_name" content="AIDCSim"><meta property="og:type" content="website"><meta property="og:image" content="${site}/aidcsim.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/aidcsim.png">
<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt">
<link rel="preload" as="font" type="font/woff2" crossorigin href="${at("geist-latin-wght-normal.woff2")}">
<link rel="stylesheet" href="${at("styles.css")}">
<script src="${at("site.js")}" defer></script>
</head><body>
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
<div class="top-left">
<a class="brand" href="${localize("/", lang)}" aria-label="AIDCSim">${mark}<span>AIDC<b>Sim</b></span></a>
<a class="version" href="${localize("/releases/", lang)}" title="${t.latest}: ${esc(release.title)}">v${release.version}</a>
<nav class="top-nav" aria-label="Primary">
<a href="${localize("/docs/", lang)}"${isDocs ? ' aria-current="page"' : ""}>${t.docs}</a>
<a href="${localize("/docs/agents/", lang)}"${isAgents ? ' aria-current="page"' : ""}>${t.agentSupport}</a>
<a href="${localize("/releases/", lang)}"${isReleases ? ' aria-current="page"' : ""}>${t.releases}</a>
</nav>
</div>
<div class="actions-top"><a class="btn launch-top" href="${applyPath(lang)}">${t.applyAccess}</a><a class="btn btn-primary launch-top" href="${loginPath(lang)}">${t.launch}</a><span class="lang" role="group" aria-label="语言 / Language">${switcher}</span>
${menu ? `<details class="menu"><summary>${t.menu}</summary><nav aria-label="${t.menu}"><ul>${menu}</ul></nav></details>` : ""}</div>
</header>
${body}
${extraScript}
</body></html>
`;
}

function footer(lang) {
  const t = ui[lang];
  const l = (p) => localize(p, lang);
  return `<footer class="bottom"><div class="footer-grid">
<div><a href="${l("/")}" class="brand">${mark}<span>AIDC<b>Sim</b></span></a><p>${t.tagline}</p></div>
<nav aria-label="${t.docs}"><h2>${t.docs}</h2><ul><li><a href="${l("/docs/")}">${t.overview}</a></li><li><a href="${l("/docs/workloads/")}">${t.workloads}</a></li><li><a href="${l("/docs/cooling/")}">${t.cooling}</a></li><li><a href="${l("/docs/dispatch/")}">${t.dispatch}</a></li><li><a href="${l("/docs/building-distributed/")}">${t.buildingDistributed}</a></li><li><a href="${l("/docs/compliance/")}">${t.compliance}</a></li></ul></nav>
<nav aria-label="${t.forAgents}"><h2>${t.forAgents}</h2><ul><li><a href="/skill.md">skill.md</a></li><li><a href="/llms.txt">llms.txt</a></li><li><a href="/llms-full.txt">llms-full.txt</a></li><li><a href="/releases.md">releases.md</a></li><li><a href="https://hushsign.com" target="_blank" rel="noopener">${t.hushsignLinkLabel}</a></li><li><a href="https://rungent.dev" target="_blank" rel="noopener">Rungent ↗</a></li></ul></nav>
<nav aria-label="${t.project}"><h2>${t.project}</h2><ul><li><a href="${loginPath(lang)}">${t.customerLogin}</a></li><li><a href="${applyPath(lang)}">${t.applyAccess}</a></li><li><a href="${l("/docs/agents/")}">${t.agentSupport}</a></li><li><a href="mailto:${contactEmail}">${contactEmail}</a></li></ul></nav>
</div><div class="colophon"><p>© ${new Date().getFullYear()} AIDCSim${t.rights}</p></div></footer>`;
}

function sidebar(docs, doc, lang) {
  const link = (d) =>
    `<li><a href="${localize(d.path, lang)}"${d.path === doc.path ? ' aria-current="page"' : ""}>${esc(d.title)}</a></li>`;
  const groups = [...new Set(docs.filter((d) => d.group).map((d) => d.group))];
  return [
    ...docs.filter((d) => !d.group).map(link),
    ...groups.map(
      (g) => `<li><h2>${esc(g)}</h2><ul>${docs.filter((d) => d.group === g).map(link).join("")}</ul></li>`,
    ),
    `<li><h2>${ui[lang].releases}</h2><ul>${link({ path: "/releases/", title: ui[lang].releaseNotes })}</ul></li>`,
    `<li><h2>${ui[lang].project}</h2><ul><li><a href="${loginPath(lang)}"><span>${ui[lang].customerLogin}</span><span class="ext-arrow" aria-hidden="true">→</span></a></li><li><a href="${applyPath(lang)}"><span>${ui[lang].applyAccess}</span><span class="ext-arrow" aria-hidden="true">→</span></a></li></ul></li>`,
  ].join("");
}

export const releaseId = (version) => `v${version.replaceAll(".", "-")}`;

export function homePage({ at, release, lang, docs }) {
  const t = ui[lang];
  const l = (p) => localize(p, lang);
  const mobileMenu = [
    `<li><a href="${loginPath(lang)}">${t.customerLogin}</a></li>`,
    `<li><a href="${applyPath(lang)}">${t.applyAccess}</a></li>`,
    `<li><a href="${l("/docs/")}">${t.docs}</a></li>`,
    `<li><a href="${l("/docs/agents/")}">${t.agentSupport}</a></li>`,
    `<li><a href="${l("/releases/")}">${t.releases}</a></li>`,
  ].join("");

  const tenantCards = t.tenantCards
    .map(
      (c) => `<div class="tenant-card"><h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p></div>`,
    )
    .join("\n");

  const showcaseItems = t.features
    .map(
      (f, i) => `<article class="showcase-item${i % 2 === 1 ? " showcase-rev" : ""}">
<div class="showcase-copy">
<p class="eyebrow">${esc(f.tag)}</p>
<h3>${esc(f.title)}</h3>
<p>${esc(f.desc)}</p>
<div class="showcase-links"><a class="link-arrow" href="${f.href}">${esc(t.learnMore)}</a></div>
</div>
<div class="showcase-media">
<div class="shot-card"><img src="${f.shot}" alt="${esc(f.alt)}" loading="lazy" width="1440" height="860"></div>
</div>
</article>`,
    )
    .join("\n");

  const docCards = docs
    .map(
      (d) => `<a class="doc-card" href="${l(d.path)}"><b>${esc(d.title)}</b><span>${esc(d.description)}</span></a>`,
    )
    .join("\n");

  const body = `<main id="main" tabindex="-1" class="frame frame-full">
<div class="inset">
<section class="landing-hero">
<div class="landing-hero-copy">
<p class="eyebrow">${esc(t.heroEyebrow)}</p>
<h1>${esc(t.heroHeadline)}</h1>
<p class="lead">${esc(t.heroLead)}</p>
<div class="cta cta-center">
<a class="btn btn-primary btn-lg" href="${applyPath(lang)}">${esc(t.applyWorkspace)}</a>
<a class="btn btn-lg" href="${loginPath(lang)}">${esc(t.customerLogin)}</a>
<a class="btn btn-lg" href="${l("/docs/")}">${esc(t.readDocs)}</a>
</div>
<div class="hero-pills hero-pills-center" aria-label="${esc(t.capabilitiesLabel)}">
<span class="spec-pill"><span class="spec-dot spec-dot-em" aria-hidden="true"></span>${esc(t.capScale)}</span>
<span class="spec-pill"><span class="spec-dot spec-dot-cy" aria-hidden="true"></span>${esc(t.capRes)}</span>
<span class="spec-pill"><span class="spec-dot spec-dot-am" aria-hidden="true"></span>${esc(t.capPolicy)}</span>
</div>
</div>
<figure class="hero-shot-wrap">
<div class="shot-chrome">
<span class="chrome-dots" aria-hidden="true"><i></i><i></i><i></i></span>
<span class="chrome-url">aidcsim.com/app</span>
<a class="chrome-go" href="${loginPath(lang)}">${esc(t.customerLogin)} →</a>
</div>
<img src="/shots/hero-typical.png" alt="${esc(t.heroShotCaption)}" width="1440" height="856" fetchpriority="high">
<figcaption>${esc(t.heroShotCaption)}</figcaption>
</figure>
</section>

<section class="landing-section landing-section-alt">
<div class="section-head">
<h2>${esc(t.tenantSectionTitle)}</h2>
<p class="lead">${esc(t.tenantSectionLead)}</p>
</div>
<div class="tenant-grid">
${tenantCards}
</div>
</section>

<section class="landing-section">
<div class="section-head">
<h2>${esc(t.showcaseTitle)}</h2>
<p class="lead">${esc(t.showcaseLead)}</p>
</div>
<div class="showcase">
${showcaseItems}
</div>
</section>

<section class="landing-section landing-section-alt">
<div class="section-head">
<h2>${esc(t.docsSectionTitle)}</h2>
<p class="lead">${esc(t.docsSectionLead)}</p>
</div>
<div class="docs-grid">
${docCards}
</div>
</section>

<section class="landing-section">
<div class="cta-band">
<div>
<h2>${esc(t.bottomCtaTitle)}</h2>
<p>${esc(t.bottomCtaLead)}</p>
</div>
<div class="cta">
<a class="btn btn-primary btn-lg" href="${applyPath(lang)}">${esc(t.applyWorkspace)}</a>
<a class="btn btn-lg" href="${loginPath(lang)}">${esc(t.customerLogin)}</a>
</div>
</div>
</section>
${footer(lang)}
</div></main>`;

  return shell({
    at,
    release,
    lang,
    path: "/",
    title: lang === "zh" ? "AIDCSim · AI 算力中心算电协同仿真平台" : "AIDCSim · AI Data Center Power & Thermal Co-Simulator",
    description: t.heroLead,
    body,
    menu: mobileMenu,
  });
}

export function loginPage({ at, release, lang }) {
  const t = ui[lang];
  const l = (p) => localize(p, lang);
  const mobileMenu = [
    `<li><a href="${l("/")}">${t.home}</a></li>`,
    `<li><a href="${applyPath(lang)}">${t.applyAccess}</a></li>`,
    `<li><a href="${l("/docs/")}">${t.docs}</a></li>`,
  ].join("");

  const body = `<main id="main" tabindex="-1" class="frame frame-full">
<div class="inset auth-inset">
<div class="auth-wrap">
<div class="auth-card">
<div class="auth-head">
<a class="brand auth-brand" href="${l("/")}" aria-label="AIDCSim">${mark}<span>AIDC<b>Sim</b></span></a>
<h1>${esc(t.loginTitle)}</h1>
<p class="auth-lead">${esc(t.loginLead)}</p>
</div>

<div class="auth-tabs" role="navigation" aria-label="Auth navigation">
<a class="auth-tab" href="${loginPath(lang)}" aria-current="page">${esc(t.tabLogin)}</a>
<a class="auth-tab" href="${applyPath(lang)}">${esc(t.tabApply)}</a>
</div>

<div class="auth-sso">
<a id="hushsign-login-btn" class="btn btn-lg auth-sso-btn" href="/api/auth/hushsign/start?lang=${lang}">
<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>
<span>${esc(t.hushsignLogin)}</span>
</a>
<div class="auth-divider"><span>${esc(t.orPasswordLogin)}</span></div>
</div>

<form id="login-form" class="auth-form" novalidate>
<div class="field">
<label for="login-account">${esc(t.accountLabel)}</label>
<input id="login-account" name="account" type="text" required autocomplete="username" placeholder="${esc(t.accountPlaceholder)}">
</div>
<div class="field">
<label for="login-password">${esc(t.passwordLabel)}</label>
<input id="login-password" name="password" type="password" required autocomplete="current-password" placeholder="${esc(t.passwordPlaceholder)}">
</div>
<p id="login-error" class="auth-error" role="alert" hidden></p>
<button id="login-submit" type="submit" class="btn btn-primary btn-lg auth-submit">${esc(t.submitLogin)}</button>
</form>

<div class="auth-switch">
<span>${esc(t.noAccountHint)}</span>
<a href="${applyPath(lang)}">${esc(t.goApply)}</a>
</div>

<div class="auth-links">
<a href="${l("/")}">${esc(t.backHome)}</a>
<a href="${l("/docs/")}">${esc(t.viewDocs)}</a>
</div>
</div>
</div>
${footer(lang)}
</div></main>`;

  const extraScript = `<script>
(() => {
  const lang = ${JSON.stringify(lang)};
  const idleText = ${JSON.stringify(t.submitLogin)};
  const busyText = ${JSON.stringify(t.submittingLogin)};
  const netErr = ${JSON.stringify(lang === "zh" ? "网络请求失败，请稍后重试。" : "Network error, please try again.")};
  const hsUnprovErr = ${JSON.stringify(t.hushsignUnprovisionedErr)};
  const hsFailErr = ${JSON.stringify(t.hushsignFailedErr)};
  const form = document.getElementById("login-form");
  const hsBtn = document.getElementById("hushsign-login-btn");
  const accountInput = document.getElementById("login-account");
  const passInput = document.getElementById("login-password");
  const errEl = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit");

  const initParams = new URLSearchParams(location.search);
  const nextParam = initParams.get("next");
  if (hsBtn && nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
    hsBtn.setAttribute("href", "/api/auth/hushsign/start?lang=" + encodeURIComponent(lang) + "&next=" + encodeURIComponent(nextParam));
  }
  const initErr = initParams.get("error");
  if (initErr === "hushsign_unprovisioned") {
    errEl.textContent = hsUnprovErr;
    errEl.hidden = false;
  } else if (initErr === "hushsign_failed") {
    errEl.textContent = hsFailErr;
    errEl.hidden = false;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = busyText;
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ account: accountInput.value.trim(), password: passInput.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errEl.textContent = (lang === "zh" ? data.message_zh : data.message_en) || data.error || netErr;
        errEl.hidden = false;
        return;
      }
      const params = new URLSearchParams(location.search);
      const next = params.get("next");
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/app";
      location.href = target;
    } catch {
      errEl.textContent = netErr;
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = idleText;
    }
  });
})();
</script>`;

  return shell({
    at,
    release,
    lang,
    path: "/login/",
    title: t.loginTitle,
    description: t.loginLead,
    body,
    menu: mobileMenu,
    extraScript,
  });
}

export function applyPage({ at, release, lang }) {
  const t = ui[lang];
  const l = (p) => localize(p, lang);
  const mobileMenu = [
    `<li><a href="${l("/")}">${t.home}</a></li>`,
    `<li><a href="${loginPath(lang)}">${t.customerLogin}</a></li>`,
    `<li><a href="${l("/docs/")}">${t.docs}</a></li>`,
  ].join("");

  const scaleOptions = t.formScaleOptions
    .map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`)
    .join("");

  const body = `<main id="main" tabindex="-1" class="frame frame-full">
<div class="inset auth-inset">
<div class="auth-wrap">
<div class="auth-card auth-card-wide">
<div class="auth-head">
<a class="brand auth-brand" href="${l("/")}" aria-label="AIDCSim">${mark}<span>AIDC<b>Sim</b></span></a>
<h1>${esc(t.applyTitle)}</h1>
<p class="auth-lead">${esc(t.applyLead)}</p>
</div>

<div class="auth-tabs" role="navigation" aria-label="Auth navigation">
<a class="auth-tab" href="${loginPath(lang)}">${esc(t.tabLogin)}</a>
<a class="auth-tab" href="${applyPath(lang)}" aria-current="page">${esc(t.tabApply)}</a>
</div>

<div id="apply-success" class="auth-success" role="status" hidden>
<strong>${esc(t.applySuccessTitle)}</strong>
<p id="apply-success-msg"></p>
<div class="cta"><a class="btn btn-primary" href="${l("/")}">${esc(t.home)}</a><a class="btn" href="${l("/docs/")}">${esc(t.viewDocs)}</a></div>
</div>

<form id="apply-form" class="auth-form" novalidate>
<div class="field-row">
<div class="field">
<label for="apply-name">${esc(t.formName)} *</label>
<input id="apply-name" name="name" type="text" required autocomplete="name" placeholder="${esc(t.formNamePh)}">
</div>
<div class="field">
<label for="apply-org">${esc(t.formOrg)} *</label>
<input id="apply-org" name="organization" type="text" required autocomplete="organization" placeholder="${esc(t.formOrgPh)}">
</div>
</div>

<div class="field-row">
<div class="field">
<label for="apply-email">${esc(t.formEmail)} *</label>
<input id="apply-email" name="email" type="email" required autocomplete="email" placeholder="${esc(t.formEmailPh)}">
</div>
<div class="field">
<label for="apply-phone">${esc(t.formPhone)} *</label>
<input id="apply-phone" name="phone" type="text" required autocomplete="tel" placeholder="${esc(t.formPhonePh)}">
</div>
</div>

<div class="field-row">
<div class="field">
<label for="apply-scale">${esc(t.formScale)} *</label>
<select id="apply-scale" name="scale_mw" required>${scaleOptions}</select>
</div>
<div class="field">
<label for="apply-region">${esc(t.formRegion)}</label>
<input id="apply-region" name="region" type="text" placeholder="${esc(t.formRegionPh)}">
</div>
</div>

<div class="field">
<label for="apply-notes">${esc(t.formNotes)}</label>
<textarea id="apply-notes" name="notes" rows="3" placeholder="${esc(t.formNotesPh)}"></textarea>
</div>

<p id="apply-error" class="auth-error" role="alert" hidden></p>
<button id="apply-submit" type="submit" class="btn btn-primary btn-lg auth-submit">${esc(t.submitApply)}</button>
</form>

<div class="auth-switch">
<span>${esc(t.haveAccountHint)}</span>
<a href="${loginPath(lang)}">${esc(t.goLogin)}</a>
</div>

<div class="auth-links">
<a href="${l("/")}">${esc(t.backHome)}</a>
<a href="${l("/docs/")}">${esc(t.viewDocs)}</a>
</div>
</div>
</div>
${footer(lang)}
</div></main>`;

  const extraScript = `<script>
(() => {
  const lang = ${JSON.stringify(lang)};
  const idleText = ${JSON.stringify(t.submitApply)};
  const busyText = ${JSON.stringify(t.submittingApply)};
  const netErr = ${JSON.stringify(lang === "zh" ? "网络提交失败，请稍后重试。" : "Network error, please try again.")};
  const form = document.getElementById("apply-form");
  const errEl = document.getElementById("apply-error");
  const okBox = document.getElementById("apply-success");
  const okMsg = document.getElementById("apply-success-msg");
  const submitBtn = document.getElementById("apply-submit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = busyText;
    try {
      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());
      const res = await fetch("/api/access-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errEl.textContent = (lang === "zh" ? data.message_zh : data.message_en) || data.error || netErr;
        errEl.hidden = false;
        return;
      }
      form.hidden = true;
      okMsg.textContent = (lang === "zh" ? data.message_zh : data.message_en) || "";
      okBox.hidden = false;
    } catch {
      errEl.textContent = netErr;
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = idleText;
    }
  });
})();
</script>`;

  return shell({
    at,
    release,
    lang,
    path: "/apply/",
    title: t.applyTitle,
    description: t.applyLead,
    body,
    menu: mobileMenu,
    extraScript,
  });
}

export function docPage({ at, release, lang, docs, doc, html, headings }) {
  const t = ui[lang];
  const side = sidebar(docs, doc, lang);
  const outline = headings.filter((h) => h.depth === 2 || h.depth === 3);
  const title = `<p class="crumbs"><a href="${localize("/", lang)}">AIDCSim</a><span aria-hidden="true">/</span><a href="${localize("/docs/", lang)}">${esc(t.docs)}</a>${
    doc.group ? `<span aria-hidden="true">/</span><span>${esc(doc.group)}</span>` : ""
  }</p>
<h1>${esc(doc.title)}</h1><p class="lead">${esc(doc.description)}</p>`;

  const body = `<main id="main" tabindex="-1" class="frame">
<nav class="doc-nav" aria-label="${t.docs}"><ul>${side}</ul></nav>
<div class="inset"><div class="page">
<article class="doc">
${title}
<div class="body">${html}</div>
<p class="doc-foot"><span>${t.forAgents}: <a href="${localize(`/docs/${doc.slug}.md`, lang)}">${doc.slug}.md</a></span></p>
</article>
${
  outline.length
    ? `<nav class="outline" aria-label="${t.onThisPage}"><h2>${t.onThisPage}</h2><ul>${outline
        .map((h) => `<li class="d${h.depth}"><a href="#${h.id}">${h.html}</a></li>`)
        .join("")}</ul></nav>`
    : ""
}
</div>${footer(lang)}</div></main>`;

  return shell({
    at,
    release,
    lang,
    path: doc.path,
    title: doc.title,
    description: doc.description,
    body,
    menu: side,
  });
}

export function notFound({ at, release }) {
  const body = `<main id="main" tabindex="-1" class="frame frame-full"><div class="inset"><div class="home"><section>
<h1>${ui.zh.notFound} · ${ui.en.notFound}</h1><p class="lead">${ui.zh.notFoundLead}</p><p class="lead">${ui.en.notFoundLead}</p>
<div class="cta"><a class="btn btn-primary" href="/">${ui.zh.home}</a><a class="btn" href="/docs/">${ui.zh.docs}</a><a class="btn" href="/login/">${ui.zh.customerLogin}</a><a class="btn" href="/apply/">${ui.zh.applyAccess}</a></div>
</section></div>${footer("zh")}</div></main>`;
  return shell({
    at,
    release,
    lang: "zh",
    path: "/404.html",
    title: "页面不存在 · Not found",
    description: "Page not found.",
    body,
    twin: false,
  });
}

export function releasesPage({ at, release, lang, docs, releases }) {
  const t = ui[lang];
  const side = sidebar(docs, { path: "/releases/" }, lang);
  const sections = releases
    .map((r) => {
      const id = releaseId(r.version);
      return `<section class="release" aria-labelledby="${id}">
<h2 id="${id}">${r.version}<span> · ${esc(r.title)}</span><a class="anchor" href="#${id}" aria-label="${t.sectionLink}">#</a></h2>
<p class="release-meta"><time datetime="${r.date}">${r.date}</time></p>
<p class="lead">${esc(r.summary)}</p>
${r.html}</section>`;
    })
    .join("\n");
  const body = `<main id="main" tabindex="-1" class="frame">
<nav class="doc-nav" aria-label="${t.docs}"><ul>${side}</ul></nav>
<div class="inset"><div class="page">
<article class="doc">
<p class="crumbs"><a href="${localize("/", lang)}">AIDCSim</a><span aria-hidden="true">/</span><span>${t.releases}</span></p>
<h1>${t.releaseNotes}</h1><p class="lead">${t.releasesLead}</p>
<div class="body">${sections}</div>
<p class="doc-foot"><span>${t.forAgents}: <a href="/releases.md">releases.md</a></span></p>
</article>
<nav class="outline" aria-label="${t.onThisPage}"><h2>${t.onThisPage}</h2><ul>${releases
    .map((r) => `<li class="d2"><a href="#${releaseId(r.version)}">${r.version}</a></li>`)
    .join("")}</ul></nav>
</div>${footer(lang)}</div></main>`;
  return shell({
    at,
    release,
    lang,
    path: "/releases/",
    title: t.releaseNotes,
    description: t.releasesLead,
    body,
    menu: side,
  });
}
