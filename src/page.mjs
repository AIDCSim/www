export const site = "https://aidcsim.com";
export const appUrl = "/app";
export const githubUrl = "https://github.com/AIDCSim/aidcsim";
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

const ui = {
  zh: {
    docs: "技术文档",
    launch: "登录进入工作台",
    openApp: "登录进入仿真工作台",
    readDocs: "阅读技术文档",
    selfHost: "自托管部署",
    methodology: "联合调度算法",
    menu: "菜单",
    skip: "跳到正文",
    onThisPage: "本页目录",
    forAgents: "供 Agent 读取",
    sectionLink: "本节链接",
    tagline: "面向智算中心的算力负荷、液冷热力学、绿电直连与电力市场联合仿真平台。",
    overview: "文档概览",
    workloads: "算力负荷模型",
    cooling: "制冷与动态 PUE",
    dispatch: "源网荷储与 LP",
    compliance: "650号文与能评",
    project: "平台入口",
    releases: "版本发布",
    releaseNotes: "发布说明",
    latest: "最新版本",
    rights: "。保留所有权利。",
    releasesLead: "每个 AIDCSim 版本新增的能力与改进，最新的在前。可 Docker 自托管或登录后在线运行。",
    github: "GitHub",
    notFound: "页面不存在",
    notFoundLead: "这里没有这个页面。你可以回到官网首页、查阅技术文档或登录仿真工作台。",
    home: "官网首页",
    capabilitiesLabel: "工程仿真边界",
    capScale: "1 – 200 MW IT",
    capRes: "15分钟 · 8760h · 1Hz",
    capPolicy: "发改能源650号 · GB/T 2589",
    heroEyebrow: "AI 算力中心 · 算电协同 · 绿电直连 · 电力市场",
    heroHeadline: "从算力任务到电网协同，一屏仿真每一兆瓦",
    heroLead:
      "AIDCSim 专为 7.5 MW 至 200 MW 智算中心打造，内置四类 AI 负荷曲线、液冷/风冷动态 PUE、常州/长三角 8,760 小时气象、光伏储能与江苏分时/现货电价，一键输出发改能源〔2025〕650号绿电直连与两高能评论证报告。",
    heroShotCaption: "AIDCSim 在线工作台 · 常州 7.5 MW 智算中心典型日 15 分钟负荷与柔性调度实景",
    showcaseTitle: "全链路可视化仿真工作台",
    showcaseLead: "涵盖典型日 15 分钟源荷平衡、全年 8,760 小时合规核算、秒级瞬态平抑与源储容量寻优，登录后即可实时调参并导出 CSV / 论证报告。",
    learnMore: "查看对应文档 →",
    docsSectionTitle: "系统架构与技术文档",
    docsSectionLead: "完整公开算力负荷、制冷热力学、线性规划联合调度与 650 号文合规模型公式，支持自托管部署与 Agent 读取。",
    bottomCtaTitle: "立即登录，模拟你的算力中心负荷与绿电方案",
    bottomCtaLead: "内置常州 7.5 MW、30 MW 区域枢纽与 100 MW 训练基地预设，支持自定义 IT 规模、GPU 架构、制冷方式与电价参数。",
    loginTitle: "登录 AIDCSim 工作台",
    loginLead: "登录后即可进入完整交互式仿真平台，实时调整负荷、制冷、光伏储能与电价参数并导出论证报告。",
    tabLogin: "账号登录",
    tabRegister: "注册新账号",
    emailLabel: "工作邮箱",
    emailPlaceholder: "name@company.com",
    nameLabel: "显示名称",
    namePlaceholder: "例如：张工",
    passwordLabel: "密码",
    passwordPlaceholder: "请输入密码（注册至少 6 位）",
    submitLogin: "登录进入工作台",
    submitRegister: "注册并进入工作台",
    submitting: "验证中…",
    demoTitle: "快速体验演示账号",
    demoFill: "一键填入演示账号",
    demoHint: "账号 demo@aidcsim.com · 密码 aidcsim2026（也可切换到上方「注册新账号」创建独立账号）",
    backHome: "← 返回官网首页",
    viewDocs: "先看技术文档",
    features: [
      {
        tag: "热力耦合 · 源网荷储",
        title: "负荷-冷量-电耗与江苏分时电价同屏联动",
        desc: "IT 算力任务曲线实时驱动冷板液冷、风冷或浸没液冷热负荷，结合常州室外湿球温度动态计算 COP 与实时 PUE，并在江苏含午间谷（10:00–14:00）的分时/现货电价下协同调度光伏、储能与水蓄冷罐。",
        shot: "/shots/source-balance.png",
        alt: "负荷冷量动态PUE与源网荷储平衡曲线截图",
        href: "/docs/cooling/",
      },
      {
        tag: "两高论证 · 650号文合规",
        title: "全年 8,760 小时运行与绿电直连红线自动核验",
        desc: "在完整 8,760 小时气象与节假日深谷电价下，自动校验发改能源〔2025〕650号三大红线（自发自用 ≥60%、绿电占总用电 ≥30%/35%、余电上网 ≤20%），同步核算 GB/T 2589 当量值/等价值标煤、省市能评权限与 15 年 IRR。",
        shot: "/shots/annual-compliance.png",
        alt: "全年8760小时650号文合规与两高能评核算界面截图",
        href: "/docs/compliance/",
      },
      {
        tag: "需求响应 · 1Hz 瞬态",
        title: "VPP 电网削峰分解与大模型训练秒级震荡平抑",
        desc: "将电网削峰邀约拆解为算力柔性降载、制冷 PUE 放大联动、蓄冷释冷与储能放电四重贡献；同时在 1Hz 秒级尺度模拟 AllReduce 与 Checkpoint 功率骤降，量化储能 PCS 对并网爬坡率的平抑效果。",
        shot: "/shots/dr-transients.png",
        alt: "需求响应削峰分解与1Hz大模型训练秒级震荡平抑截图",
        href: "/docs/dispatch/",
      },
      {
        tag: "以荷定源 · 容量寻优",
        title: "49 组光伏 × 储能 8,760h 全局扫描与可行域矩阵",
        desc: "围绕目标 IT 装机功率，在全 8,760 小时内批量扫描 49 组光伏（MWp）与储能（MWh）配比，直观呈现度电成本 LCOE 与绿电占比热力矩阵，一键锁定满足 2025 / 2030 年 650 号文红线的最低成本方案。",
        shot: "/shots/sizing-frontier.png",
        alt: "光伏储能容量配比8760h热力图与推荐方案截图",
        href: "/docs/dispatch/",
      },
    ],
  },
  en: {
    docs: "Docs",
    launch: "Sign in to Studio",
    openApp: "Sign in & Launch Simulator",
    readDocs: "Read Documentation",
    selfHost: "Self-host",
    methodology: "Dispatch & LP",
    menu: "Menu",
    skip: "Skip to content",
    onThisPage: "On this page",
    forAgents: "For agents",
    sectionLink: "Link to this section",
    tagline:
      "Physics-grounded AI data center power, cooling, green direct connection, and electricity market co-simulator.",
    overview: "Overview",
    workloads: "AI Workloads",
    cooling: "Cooling & PUE",
    dispatch: "Dispatch & LP",
    compliance: "No. 650 & Review",
    project: "Platform",
    releases: "Releases",
    releaseNotes: "Release notes",
    latest: "Latest release",
    rights: ". All rights reserved.",
    releasesLead:
      "What each AIDCSim release adds, newest first. Self-host with Docker or sign in to run online.",
    github: "GitHub",
    notFound: "Not found",
    notFoundLead: "That page is not here. Return to the landing page, browse docs, or sign in to the studio.",
    home: "Home",
    capabilitiesLabel: "Simulation envelope",
    capScale: "1 – 200 MW IT",
    capRes: "15-min · 8760h · 1Hz",
    capPolicy: "NDRC No. 650 · GB/T 2589",
    heroEyebrow: "AI Data Center · Thermal · Green Direct Power · Electricity Market",
    heroHeadline: "Simulate every megawatt from GPU workloads to the grid.",
    heroLead:
      "Built for 7.5 MW to 200 MW AI computing centers, AIDCSim couples four-class GPU load curves, liquid/air dynamic PUE, 8,760-hour TMY weather, direct PV & BESS, and Jiangsu TOU/Spot tariffs to verify NDRC No. 650 and GB/T 2589 energy compliance in seconds.",
    heroShotCaption: "AIDCSim Studio · Changzhou 7.5 MW AI data center 15-min flexible workload & dispatch view",
    showcaseTitle: "End-to-end visual simulation studio",
    showcaseLead:
      "Inspect 15-minute source-load balance, annual 8,760-hour policy compliance, 1Hz AI burst damping, and PV × BESS sizing heatmaps. Sign in to run live scenarios and export CSVs & feasibility reports.",
    learnMore: "Read technical doc →",
    docsSectionTitle: "Architecture & technical documentation",
    docsSectionLead:
      "Every physical equation, cooling curve, dispatch constraint, and policy threshold is documented openly for engineers and AI agents.",
    bottomCtaTitle: "Ready to model your AI data center power & green-direct plan?",
    bottomCtaLead:
      "Includes Changzhou 7.5 MW, 30 MW regional hub, and 100 MW training campus presets with customizable IT scale, GPU hardware, cooling plant, and market tariffs.",
    loginTitle: "Sign in to AIDCSim Studio",
    loginLead:
      "Access the full interactive simulator to tune workloads, cooling, PV/BESS sizing, and market dispatch, and export engineering reports.",
    tabLogin: "Sign in",
    tabRegister: "Create account",
    emailLabel: "Work email",
    emailPlaceholder: "name@company.com",
    nameLabel: "Display name",
    namePlaceholder: "e.g. Alex Chen",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter password (min 6 chars)",
    submitLogin: "Sign in to Studio",
    submitRegister: "Create account & Launch",
    submitting: "Verifying…",
    demoTitle: "Instant demo credentials",
    demoFill: "Fill demo account",
    demoHint: "Email demo@aidcsim.com · Password aidcsim2026 (or create your own account above)",
    backHome: "← Back to Home",
    viewDocs: "Browse Docs",
    features: [
      {
        tag: "Thermal Coupling · Source-Grid-Load",
        title: "IT load, cooling COP, dynamic PUE, and TOU dispatch in one view",
        desc: "GPU workload profiles drive cold-plate DLC, air, or immersion cooling heat rejection against ambient wet-bulb temperatures, co-optimizing PV, BESS, and chilled-water TES under Jiangsu's midday solar-valley tariffs.",
        shot: "/shots/source-balance.png",
        alt: "Cooling PUE and source-load-storage balance charts",
        href: "/en/docs/cooling/",
      },
      {
        tag: "Energy Review · NDRC No. 650",
        title: "Full 8,760-hour green-direct compliance & dual-high verification",
        desc: "Automatically verifies NDRC No. 650 thresholds (self-use >=60%, green share >=30%/35%, grid export <=20%) alongside GB/T 2589 equivalent/primary standard coal, review jurisdiction, carbon abatement, and 15-year IRR.",
        shot: "/shots/annual-compliance.png",
        alt: "Annual 8760h compliance and GB/T 2589 review dashboard",
        href: "/en/docs/compliance/",
      },
      {
        tag: "Grid DR · 1Hz Micro-Transients",
        title: "VPP peak-shaving decomposition & 1Hz LLM training ramp damping",
        desc: "Breaks grid demand response into flexible IT shedding, cooling PUE amplification, TES discharge, and BESS support, while simulating 1Hz AllReduce/checkpoint power swings and BESS ramp-rate smoothing.",
        shot: "/shots/dr-transients.png",
        alt: "Demand response decomposition and 1Hz AI transient damping charts",
        href: "/en/docs/dispatch/",
      },
      {
        tag: "Capacity Sizing · Pareto Frontier",
        title: "49-point 8,760h PV × BESS capacity sweep & feasible region",
        desc: "Sweeps 49 PV (MWp) and BESS (MWh) combinations across 8,760 hours to map LCOE and green-share heatmaps, highlighting the lowest-cost 2025 and 2030 No. 650 compliant sizing points for one-click application.",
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

  const isDocs = path.startsWith("/docs/");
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
<a href="${localize("/releases/", lang)}"${isReleases ? ' aria-current="page"' : ""}>${t.releases}</a>
</nav>
</div>
<div class="actions-top"><a class="btn btn-primary launch-top" href="${loginPath(lang)}">${t.launch}</a><span class="lang" role="group" aria-label="语言 / Language">${switcher}</span>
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
<nav aria-label="${t.docs}"><h2>${t.docs}</h2><ul><li><a href="${l("/docs/")}">${t.overview}</a></li><li><a href="${l("/docs/workloads/")}">${t.workloads}</a></li><li><a href="${l("/docs/cooling/")}">${t.cooling}</a></li><li><a href="${l("/docs/dispatch/")}">${t.dispatch}</a></li><li><a href="${l("/docs/compliance/")}">${t.compliance}</a></li></ul></nav>
<nav aria-label="${t.forAgents}"><h2>${t.forAgents}</h2><ul><li><a href="/skill.md">skill.md</a></li><li><a href="/llms.txt">llms.txt</a></li><li><a href="/llms-full.txt">llms-full.txt</a></li><li><a href="/releases.md">releases.md</a></li></ul></nav>
<nav aria-label="${t.project}"><h2>${t.project}</h2><ul><li><a href="${loginPath(lang)}">${t.launch}</a></li><li><a href="${l("/docs/self-host/")}">${t.selfHost}</a></li><li><a href="${githubUrl}">${t.github} ↗</a></li><li><a href="mailto:${contactEmail}">${contactEmail}</a></li></ul></nav>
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
    `<li><h2>${ui[lang].project}</h2><ul><li><a href="${loginPath(lang)}"><span>${ui[lang].launch}</span><span class="ext-arrow" aria-hidden="true">→</span></a></li><li><a href="${githubUrl}"><span>GitHub</span><span class="ext-arrow" aria-hidden="true">↗</span></a></li></ul></li>`,
  ].join("");
}

export const releaseId = (version) => `v${version.replaceAll(".", "-")}`;

export function homePage({ at, release, lang, docs }) {
  const t = ui[lang];
  const l = (p) => localize(p, lang);
  const mobileMenu = [
    `<li><a href="${loginPath(lang)}">${t.launch}</a></li>`,
    `<li><a href="${l("/docs/")}">${t.docs}</a></li>`,
    `<li><a href="${l("/releases/")}">${t.releases}</a></li>`,
    `<li><a href="${githubUrl}">GitHub ↗</a></li>`,
  ].join("");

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
<a class="btn btn-primary btn-lg" href="${loginPath(lang)}">${esc(t.openApp)}</a>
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
<a class="chrome-go" href="${loginPath(lang)}">${esc(t.launch)} →</a>
</div>
<img src="/shots/hero-typical.png" alt="${esc(t.heroShotCaption)}" width="1440" height="856" fetchpriority="high">
<figcaption>${esc(t.heroShotCaption)}</figcaption>
</figure>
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
<a class="btn btn-primary btn-lg" href="${loginPath(lang)}">${esc(t.openApp)}</a>
<a class="btn btn-lg" href="${l("/docs/self-host/")}">${esc(t.selfHost)}</a>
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
    title: lang === "zh" ? "AIDCSim · AI 算力中心算电协同与负荷仿真平台" : "AIDCSim · AI Data Center Power & Green-Direct Simulator",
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
    `<li><a href="${l("/docs/")}">${t.docs}</a></li>`,
    `<li><a href="${l("/releases/")}">${t.releases}</a></li>`,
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

<div class="auth-tabs" role="tablist">
<button type="button" class="auth-tab" role="tab" data-mode="login" aria-selected="true">${esc(t.tabLogin)}</button>
<button type="button" class="auth-tab" role="tab" data-mode="register" aria-selected="false">${esc(t.tabRegister)}</button>
</div>

<form id="auth-form" class="auth-form" novalidate>
<div class="field field-name" hidden>
<label for="auth-name">${esc(t.nameLabel)}</label>
<input id="auth-name" name="name" type="text" autocomplete="name" placeholder="${esc(t.namePlaceholder)}">
</div>
<div class="field">
<label for="auth-email">${esc(t.emailLabel)}</label>
<input id="auth-email" name="email" type="email" required autocomplete="email" placeholder="${esc(t.emailPlaceholder)}">
</div>
<div class="field">
<label for="auth-password">${esc(t.passwordLabel)}</label>
<input id="auth-password" name="password" type="password" required minlength="6" autocomplete="current-password" placeholder="${esc(t.passwordPlaceholder)}">
</div>
<p id="auth-error" class="auth-error" role="alert" hidden></p>
<button id="auth-submit" type="submit" class="btn btn-primary btn-lg auth-submit">${esc(t.submitLogin)}</button>
</form>

<div class="auth-demo">
<div class="auth-demo-row">
<strong>${esc(t.demoTitle)}</strong>
<button type="button" id="fill-demo" class="btn auth-demo-btn">${esc(t.demoFill)}</button>
</div>
<p>${esc(t.demoHint)}</p>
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
  const labels = {
    login: ${JSON.stringify(t.submitLogin)},
    register: ${JSON.stringify(t.submitRegister)},
    submitting: ${JSON.stringify(t.submitting)},
    netErr: ${JSON.stringify(lang === "zh" ? "网络请求失败，请稍后重试。" : "Network error, please try again.")}
  };
  let mode = "login";
  const form = document.getElementById("auth-form");
  const nameField = form.querySelector(".field-name");
  const nameInput = document.getElementById("auth-name");
  const emailInput = document.getElementById("auth-email");
  const passInput = document.getElementById("auth-password");
  const errEl = document.getElementById("auth-error");
  const submitBtn = document.getElementById("auth-submit");
  const tabs = document.querySelectorAll(".auth-tab");

  function setMode(next) {
    mode = next;
    tabs.forEach((b) => b.setAttribute("aria-selected", b.dataset.mode === mode ? "true" : "false"));
    nameField.hidden = mode !== "register";
    passInput.setAttribute("autocomplete", mode === "register" ? "new-password" : "current-password");
    submitBtn.textContent = labels[mode];
    errEl.hidden = true;
  }
  tabs.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

  document.getElementById("fill-demo").addEventListener("click", () => {
    setMode("login");
    emailInput.value = "demo@aidcsim.com";
    passInput.value = "aidcsim2026";
    errEl.hidden = true;
    submitBtn.focus();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = labels.submitting;
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = {
        email: emailInput.value.trim(),
        password: passInput.value,
        ...(mode === "register" ? { name: nameInput.value.trim() } : {}),
      };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errEl.textContent = (lang === "zh" ? data.message_zh : data.message_en) || data.error || labels.netErr;
        errEl.hidden = false;
        return;
      }
      const params = new URLSearchParams(location.search);
      const next = params.get("next");
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/app";
      location.href = target;
    } catch {
      errEl.textContent = labels.netErr;
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = labels[mode];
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
<div class="cta"><a class="btn btn-primary" href="/">${ui.zh.home}</a><a class="btn" href="/docs/">${ui.zh.docs}</a><a class="btn" href="/login/">${ui.zh.launch}</a><a class="btn" href="/en/">English</a></div>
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
