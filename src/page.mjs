import { diagramFigure } from "./diagram.mjs";

export const site = "https://aidcsim.com";
export const appUrl = "https://app.aidcsim.com";
export const githubUrl = "https://github.com/AIDCSim/aidcsim";
export const contactEmail = "hello@aidcsim.com";

export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** English at /, Chinese under /zh/. */
export const locales = {
  en: { prefix: "", html: "en", short: "EN" },
  zh: { prefix: "/zh", html: "zh-CN", short: "中文" },
};

export const localize = (path, lang) => `${locales[lang].prefix}${path}`;

const ui = {
  en: {
    docs: "Docs",
    launch: "Launch Simulator",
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
    project: "Resources",
    releases: "Releases",
    releaseNotes: "Release notes",
    latest: "Latest release",
    rights: ". All rights reserved.",
    releasesLead:
      "What each AIDCSim release adds, newest first. Self-host with Docker or run directly on app.aidcsim.com.",
    github: "GitHub",
    notFound: "Not found",
    notFoundLead: "That page is not here. Try the overview or launch the interactive simulator.",
    home: "Home",
    capabilitiesLabel: "Benchmark targets",
    capScale: "1 – 200 MW IT",
    capRes: "15-min · 8760h · 1Hz",
    capPolicy: "NDRC No. 650 · GB/T 2589",
  },
  zh: {
    docs: "文档",
    launch: "进入仿真平台",
    selfHost: "自托管部署",
    methodology: "联合调度算法",
    menu: "菜单",
    skip: "跳到正文",
    onThisPage: "本页目录",
    forAgents: "供 Agent 读取",
    sectionLink: "本节链接",
    tagline: "面向智算中心的算力负荷、液冷热力学、绿电直连与电力市场联合仿真平台。",
    overview: "概览",
    workloads: "算力负荷模型",
    cooling: "制冷与动态 PUE",
    dispatch: "源网荷储与 LP",
    compliance: "650号文与能评",
    project: "资源",
    releases: "版本发布",
    releaseNotes: "发布说明",
    latest: "最新版本",
    rights: "。保留所有权利。",
    releasesLead: "每个 AIDCSim 版本新增的能力与修复，最新的在前。可 Docker 自托管或直接在线运行。",
    github: "GitHub",
    notFound: "页面不存在",
    notFoundLead: "这里没有这个页面。你可以回到概览，或直接打开在线仿真工作台。",
    home: "首页",
    capabilitiesLabel: "核心能力边界",
    capScale: "1 – 200 MW IT",
    capRes: "15分钟 · 8760h · 1Hz",
    capPolicy: "发改能源650号 · GB/T 2589",
  },
};

export const sectionLink = (lang) => ui[lang].sectionLink;

// Architectural 5-bar Rack Matrix × Duck Curve Fill mark (adapts to light & dark themes).
const mark = `<svg class="mark" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false"><path class="mark-body" d="M32 4C51.5 4 60 12.5 60 32C60 51.5 51.5 60 32 60C12.5 60 4 51.5 4 32C4 12.5 12.5 4 32 4Z"/><rect class="mark-fill-green" x="13" y="14" width="5.6" height="10" rx="1"/><rect class="mark-fill-green" x="21.1" y="14" width="5.6" height="19" rx="1"/><rect class="mark-fill-green" x="29.2" y="14" width="5.6" height="22" rx="1"/><rect class="mark-fill-green" x="37.3" y="14" width="5.6" height="11" rx="1"/><rect class="mark-bar" x="13" y="27.5" width="5.6" height="22.5" rx="1"/><rect class="mark-bar" x="21.1" y="36.5" width="5.6" height="13.5" rx="1"/><rect class="mark-bar" x="29.2" y="39.5" width="5.6" height="10.5" rx="1"/><rect class="mark-bar" x="37.3" y="28.5" width="5.6" height="21.5" rx="1"/><rect class="mark-bar" x="45.4" y="14" width="5.6" height="36" rx="1"/></svg>`;

function shell({ at, release, lang, path, title, description, body, menu, twin = true }) {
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
<a class="brand" href="${localize("/", lang)}" aria-label="AIDCSim">${mark}<span>AIDC<b>Sim</b></span></a>
<a class="version" href="${localize("/releases/", lang)}" title="${t.latest}: ${esc(release.title)}">v${release.version}</a>
<div class="actions-top"><a class="btn btn-primary launch-top" href="${appUrl}">${t.launch} ↗</a><span class="lang" role="group" aria-label="Language / 语言">${switcher}</span>
${menu ? `<details class="menu"><summary>${t.menu}</summary><nav aria-label="${t.menu}"><ul>${menu}</ul></nav></details>` : ""}</div>
</header>
${body}
</body></html>
`;
}

function footer(lang) {
  const t = ui[lang];
  const l = (p) => localize(p, lang);
  return `<footer class="bottom"><div class="footer-grid">
<div><a href="${l("/")}" class="brand">${mark}<span>AIDC<b>Sim</b></span></a><p>${t.tagline}</p></div>
<nav aria-label="${t.docs}"><h2>${t.docs}</h2><ul><li><a href="${l("/")}">${t.overview}</a></li><li><a href="${l("/workloads/")}">${t.workloads}</a></li><li><a href="${l("/cooling/")}">${t.cooling}</a></li><li><a href="${l("/dispatch/")}">${t.dispatch}</a></li><li><a href="${l("/compliance/")}">${t.compliance}</a></li></ul></nav>
<nav aria-label="${t.forAgents}"><h2>${t.forAgents}</h2><ul><li><a href="/skill.md">skill.md</a></li><li><a href="/llms.txt">llms.txt</a></li><li><a href="/llms-full.txt">llms-full.txt</a></li><li><a href="/releases.md">releases.md</a></li></ul></nav>
<nav aria-label="${t.project}"><h2>${t.project}</h2><ul><li><a href="${appUrl}">${t.launch} ↗</a></li><li><a href="${l("/self-host/")}">${t.selfHost}</a></li><li><a href="${githubUrl}">${t.github} ↗</a></li><li><a href="mailto:${contactEmail}">${contactEmail}</a></li></ul></nav>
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
    `<li><h2>${ui[lang].project}</h2><ul><li><a href="${appUrl}"><span>${ui[lang].launch}</span><span class="ext-arrow" aria-hidden="true">↗</span></a></li><li><a href="${githubUrl}"><span>GitHub</span><span class="ext-arrow" aria-hidden="true">↗</span></a></li></ul></li>`,
  ].join("");
}

export const releaseId = (version) => `v${version.replaceAll(".", "-")}`;

export function docPage({ at, release, lang, docs, doc, html, headings }) {
  const t = ui[lang];
  const side = sidebar(docs, doc, lang);
  const outline = headings.filter((h) => h.depth === 2 || h.depth === 3);
  const hero = doc.headline
    ? `<header class="hero">
<p class="eyebrow">${esc(doc.eyebrow)}</p><h1>${esc(doc.headline)}</h1><p class="lead">${esc(doc.lead)}</p>
<div class="cta"><a class="btn btn-primary btn-lg" href="${appUrl}">${t.launch} ↗</a><a class="btn btn-lg" href="${localize("/dispatch/", lang)}">${t.methodology}</a><a class="btn btn-lg" href="${localize("/self-host/", lang)}">${t.selfHost}</a></div>
<div class="hero-pills" aria-label="${esc(t.capabilitiesLabel)}"><span class="hero-pills-label">${esc(t.capabilitiesLabel)}</span><span class="spec-pill"><span class="spec-dot spec-dot-em" aria-hidden="true"></span>${esc(t.capScale)}</span><span class="spec-pill"><span class="spec-dot spec-dot-cy" aria-hidden="true"></span>${esc(t.capRes)}</span><span class="spec-pill"><span class="spec-dot spec-dot-am" aria-hidden="true"></span>${esc(t.capPolicy)}</span></div>
${doc.figure === "diagram" ? diagramFigure(lang, "all") : ""}
</header>`
    : "";
  const title = doc.headline
    ? ""
    : `<p class="crumbs"><a href="${localize("/", lang)}">AIDCSim</a>${
        doc.group ? `<span aria-hidden="true">/</span><span>${esc(doc.group)}</span>` : ""
      }</p>
<h1>${esc(doc.title)}</h1><p class="lead">${esc(doc.description)}</p>`;
  const body = `<main id="main" tabindex="-1" class="frame">
<nav class="doc-nav" aria-label="${t.docs}"><ul>${side}</ul></nav>
<div class="inset">${hero}<div class="page">
<article class="doc${hero ? " doc-home" : ""}">
${title}
<div class="body">${html}</div>
<p class="doc-foot"><span>${t.forAgents}: <a href="${localize(`/${doc.slug}.md`, lang)}">${doc.slug}.md</a></span></p>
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
    title: doc.headline ? `AIDCSim: ${doc.headline}` : doc.title,
    description: doc.description,
    body,
    menu: side,
  });
}

export function notFound({ at, release }) {
  const body = `<main id="main" tabindex="-1" class="frame frame-full"><div class="inset"><div class="home"><section>
<h1>${ui.en.notFound} · ${ui.zh.notFound}</h1><p class="lead">${ui.en.notFoundLead}</p><p class="lead">${ui.zh.notFoundLead}</p>
<div class="cta"><a class="btn btn-primary" href="/">${ui.en.home}</a><a class="btn" href="/zh/">${ui.zh.home}</a><a class="btn" href="${appUrl}">${ui.en.launch} ↗</a></div>
</section></div></div></main>`;
  return shell({
    at,
    release,
    lang: "en",
    path: "/404.html",
    title: "Not found",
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
