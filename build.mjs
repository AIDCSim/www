// Builds the AIDCSim product, landing, login & docs site into dist/ in Chinese (default at /) and English (/en/):
// visual Hero landing (/ and /en/), login (/login/ and /en/login/), docs (/docs/... and /en/docs/...),
// markdown twins, release notes, agent skill, llms.txt, llms-full.txt, sitemap.xml, _headers, robots.txt,
// and strict link/heading checks.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Marked } from "marked";
import { parse as parseYaml } from "yaml";
import { diagramFigure, diagramTitle } from "./src/diagram.mjs";
import {
  applyPage,
  docPage,
  homePage,
  localize,
  locales,
  loginPage,
  notFound,
  releaseId,
  releasesPage,
  sectionLink,
  site,
} from "./src/page.mjs";

const root = import.meta.dirname;
const out = join(root, "dist");
const read = (p) => readFileSync(join(root, p), "utf8");
const write = (p, body) => {
  mkdirSync(dirname(join(out, p)), { recursive: true });
  writeFileSync(join(out, p), body);
};

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error("missing frontmatter");
  return { meta: parseYaml(m[1]), body: text.slice(m[0].length) };
}

const docPath = (slug) => (slug === "overview" ? "/docs/" : `/docs/${slug}/`);

function docsOf(lang) {
  const dir = lang === "en" ? "docs/product" : `docs/product/${lang}`;
  return readdirSync(join(root, dir))
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { meta, body } = frontmatter(read(`${dir}/${f}`));
      const slug = f.replace(/\.md$/, "");
      const diag = /^\{\{diagram:(\w+)\}\}$/gm;
      const md = body.replace(diag, (_, focus) => diagramFigure(lang, focus));
      const twin = body.replace(diag, (_, focus) => `*${diagramTitle(lang, focus)}*`);
      return { ...meta, slug, md, twin, path: docPath(slug) };
    })
    .sort((a, b) => a.order - b.order);
}

const docsByLang = Object.fromEntries(Object.keys(locales).map((lang) => [lang, docsOf(lang)]));
const docs = docsByLang.en;

for (const [lang, list] of Object.entries(docsByLang)) {
  const have = new Set(list.map((d) => d.slug));
  const missing = docs.filter((d) => !have.has(d.slug)).map((d) => d.slug);
  const extra = list.filter((d) => !docs.some((e) => e.slug === d.slug)).map((d) => d.slug);
  if (missing.length || extra.length) {
    throw new Error(
      `${lang} docs differ from English: missing ${missing.join(", ") || "none"}, extra ${extra.join(", ") || "none"}`,
    );
  }
}

const headingsOf = (md) => new Marked().lexer(md.replace(/^\s*# .*\n/, "")).filter((t) => t.type === "heading");
const englishSlug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>|`/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function sectionIds(doc) {
  const seen = new Map();
  return headingsOf(doc.md).map((h) => {
    const base = englishSlug(h.text) || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return { depth: h.depth, id: n ? `${base}-${n}` : base };
  });
}

const idsBySlug = Object.fromEntries(docs.map((d) => [d.slug, sectionIds(d)]));
for (const [lang, list] of Object.entries(docsByLang)) {
  for (const d of list) {
    const want = idsBySlug[d.slug].map((h) => h.depth).join(",");
    const got = headingsOf(d.md).map((h) => h.depth).join(",");
    if (want !== got) throw new Error(`${lang}/${d.slug}.md headings (${got}) differ from English (${want})`);
  }
}

const pins = Object.fromEntries([...read("versions.env").matchAll(/^(\w+)=(.*)$/gm)].map((m) => [m[1], m[2]]));
const version = pins.AIDCSIM_VERSION;
const semver = (v) => v.split(".").map(Number);
const newestFirst = (a, b) => semver(b.version).reduce((d, n, i) => d || n - semver(a.version)[i], 0);

function releasesOf(lang) {
  const dir = lang === "en" ? "docs/releases" : `docs/releases/${lang}`;
  return readdirSync(join(root, dir))
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { meta, body } = frontmatter(read(`${dir}/${f}`));
      return { ...meta, version: f.replace(/\.md$/, ""), md: body };
    })
    .sort(newestFirst);
}

const releasesByLang = Object.fromEntries(Object.keys(locales).map((lang) => [lang, releasesOf(lang)]));
const releases = releasesByLang.en;
for (const [lang, list] of Object.entries(releasesByLang)) {
  if (list.map((r) => r.version).join() !== releases.map((r) => r.version).join()) {
    throw new Error(`${lang} release notes differ from English`);
  }
  list.forEach((r, i) => Object.assign(r, { date: releases[i].date }));
}
if (releases[0]?.version !== version) {
  throw new Error(`no release notes for ${version}`);
}
const release = Object.fromEntries(Object.entries(releasesByLang).map(([lang, list]) => [lang, list[0]]));

const skills = ["skill"].map((name) => {
  const text = read(`docs/skills/${name}.md`);
  return { name, text, meta: frontmatter(text).meta };
});

rmSync(out, { recursive: true, force: true });
cpSync(join(root, "public"), out, { recursive: true });

const assets = {};
function publish(name, body) {
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 8);
  const file = name.replace(/(\.[^.]+)$/, `.${hash}$1`);
  write(`assets/${file}`, body);
  assets[name] = `/assets/${file}`;
}

for (const f of readdirSync(join(root, "src/fonts"))) publish(f, readFileSync(join(root, "src/fonts", f)));
publish("styles.css", read("src/styles.css").replace(/url\("fonts\/([^"]+)"\)/g, (_, f) => `url("${assets[f]}")`));
publish("site.js", read("src/site.js"));

const at = (name) => {
  if (!assets[name]) throw new Error(`unknown asset ${name}`);
  return assets[name];
};

function render(doc, lang) {
  const ids = [...idsBySlug[doc.slug]];
  const headings = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const { id } = ids.shift();
        const inner = this.parser.parseInline(tokens);
        headings.push({ depth, id, html: inner });
        return `<h${depth} id="${id}">${inner}<a class="anchor" href="#${id}" aria-label="${sectionLink(lang)}">#</a></h${depth}>\n`;
      },
      image({ href, title, text }) {
        const img = `<img src="${href}" alt="${text}" loading="lazy">`;
        return title ? `<figure>${img}<figcaption>${title}</figcaption></figure>` : img;
      },
    },
    hooks: {
      postprocess: (html) =>
        html
          .replaceAll("<table>", '<div class="table-scroll"><table>')
          .replaceAll("</table>", "</table></div>")
          .replace(/href="([a-z0-9-]+)\.md(#[^"]*)?"/g, (m, slug, hash = "") =>
            idsBySlug[slug] ? `href="${localize(docPath(slug), lang)}${hash}"` : m,
          ),
    },
  });
  return { html: marked.parse(doc.md.replace(/^\s*# .*\n/, "")), headings };
}

const notes = new Marked({
  hooks: {
    postprocess: (html) =>
      html.replaceAll("<table>", '<div class="table-scroll"><table>').replaceAll("</table>", "</table></div>"),
  },
});

const routes = [];
for (const [lang, list] of Object.entries(docsByLang)) {
  // Visual Hero Landing Page (/ for zh, /en/ for en)
  const homeRoute = localize("/", lang);
  write(`${homeRoute.slice(1)}index.html`, homePage({ at, release: release[lang], lang, docs: list }));
  routes.push(homeRoute);

  // Customer Login Page (/login/ for zh, /en/login/ for en)
  const loginRoute = localize("/login/", lang);
  write(`${loginRoute.slice(1)}index.html`, loginPage({ at, release: release[lang], lang }));
  routes.push(loginRoute);

  // Enterprise Application Form Page (/apply/ for zh, /en/apply/ for en)
  const applyRoute = localize("/apply/", lang);
  write(`${applyRoute.slice(1)}index.html`, applyPage({ at, release: release[lang], lang }));
  routes.push(applyRoute);

  // Documentation pages under /docs/ (zh) and /en/docs/ (en)
  for (const doc of list) {
    const { html, headings } = render(doc, lang);
    write(
      `${localize(doc.path, lang).slice(1)}index.html`,
      docPage({ at, release: release[lang], lang, docs: list, doc, html, headings }),
    );
    write(`${localize(`/docs/${doc.slug}.md`, lang).slice(1)}`, doc.twin);
    routes.push(localize(doc.path, lang));
  }

  // Releases page
  const notesOf = releasesByLang[lang].map((r) => ({ ...r, html: notes.parse(r.md) }));
  write(
    `${localize("/releases/", lang).slice(1)}index.html`,
    releasesPage({ at, release: release[lang], lang, docs: list, releases: notesOf }),
  );
  routes.push(localize("/releases/", lang));
}

const notesMd = (r) => `## ${r.version} · ${r.title}\n\n${r.date}\n\n${r.summary}\n\n${r.md.trim()}\n`;
for (const r of releases) {
  write(`releases/${r.version}.md`, `${notesMd(r)}\n${site}/releases/#${releaseId(r.version)}\n`);
}
write("releases.md", `# AIDCSim release notes\n\nNewest first. ${site}/releases/\n\n${releases.map(notesMd).join("\n")}`);
// Emit embedded knowledge documents module for the Cloudflare Worker (Rungent BM25 + CJK knowledge base).
const knowledgeDocs = [];
for (const [lang, list] of Object.entries(docsByLang)) {
  for (const d of list) {
    knowledgeDocs.push({
      id: `${lang}:${d.slug}`,
      title: d.title,
      url: localize(d.path, lang),
      markdown: d.twin.trim(),
    });
  }
}
mkdirSync(join(root, "worker"), { recursive: true });
writeFileSync(
  join(root, "worker/docs.generated.ts"),
  `// Auto-generated by build.mjs — do not edit manually.\nimport type { KnowledgeDocument } from "rungent/knowledge";\n\nexport const SITE_DOCS: readonly KnowledgeDocument[] = ${JSON.stringify(knowledgeDocs, null, 2)};\n`,
);
write("404.html", notFound({ at, release: release.zh }));

const llmsDoc = (lang) => (d) => `- [${d.title}](${site}${localize(`/docs/${d.slug}.md`, lang)}): ${d.description}`;
const llmsSkill = (s) => `- [${s.meta.name}](${site}/${s.name}.md): ${s.meta.description}`;
write(
  "llms.txt",
  `# AIDCSim

> AIDCSim is an engineering simulation platform for AI data centers: modeling 0.1–200 MW GPU cluster load curves (centralized campuses and urban building-distributed towers), liquid/air cooling thermodynamics, dynamic PUE and ISO/IEC 30134-6 ERE waste-heat recovery, building 10kV transformer headroom reuse, direct-connected PV/BIPV/wind/BESS/TES energy matching, HiGHS convex linear programming dispatch, power markets, grid demand response, and NDRC No. 650 / GB/T 2589 compliance.

- Interactive Simulator (customer login required): ${site}/app
- Customer Login: ${site}/login/
- Apply for Tailored Workspace / Agent Access: ${site}/apply/
- Agent Integration Guide: ${site}/docs/agents.md

## Skills

${skills.map(llmsSkill).join("\n")}

## 中文文档

${docsByLang.zh.map(llmsDoc("zh")).join("\n")}

## English Docs

${docs.map(llmsDoc("en")).join("\n")}

## Optional

- [Release notes, newest first](${site}/releases.md): ${version} is the latest release
- [Full text of every doc](${site}/llms-full.txt)
`,
);
write("llms-full.txt", docsByLang.zh.map((d) => `<!-- ${site}/docs/${d.slug}.md -->\n\n${d.twin.trim()}\n`).join("\n\n"));

const alternates = (path) =>
  Object.values(locales)
    .map((l) => `<xhtml:link rel="alternate" hreflang="${l.html}" href="${site}${l.prefix}${path}"/>`)
    .join("");
const unprefixed = (r) =>
  Object.values(locales).reduce((p, l) => (l.prefix && p.startsWith(`${l.prefix}/`) ? p.slice(l.prefix.length) : p), r);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${routes
    .filter((r) => !r.endsWith("/login/"))
    .map((r) => `  <url><loc>${site}${r}</loc>${alternates(unprefixed(r))}</url>`)
    .join("\n")}\n</urlset>\n`,
);
write(
  "_headers",
  "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/shots/*\n  Cache-Control: public, max-age=604800\n/*.md\n  Content-Type: text/markdown; charset=utf-8\n/docs/*.md\n  Content-Type: text/markdown; charset=utf-8\n/en/docs/*.md\n  Content-Type: text/markdown; charset=utf-8\n",
);
write("robots.txt", `User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /api/\nSitemap: ${site}/sitemap.xml\n`);

// Verify every internal link & anchor resolves inside dist/.
const pages = [...routes.map((r) => `${r}index.html`), "/404.html"];
const ids = new Map(
  pages.map((p) => [p, new Set([...readFileSync(join(out, p), "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]),
);
const broken = [];
for (const p of pages) {
  for (const [, href] of readFileSync(join(out, p), "utf8").matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    if (href === "/app" || href.startsWith("/app/")) continue;
    if (/^\/(mcp|skill\.md|llms\.txt|api\/|rungent\/)/.test(href)) continue;
    if (!href.startsWith("/")) {
      broken.push(`${p} -> ${href} (relative)`);
      continue;
    }
    const [path, hash] = href.split("#");
    const file = path.endsWith("/") ? `${path}index.html` : path;
    if (!existsSync(join(out, file))) broken.push(`${p} -> ${href}`);
    else if (hash && ids.has(file) && !ids.get(file).has(hash)) broken.push(`${p} -> ${href} (no anchor)`);
  }
}
if (broken.length) {
  console.error(`broken links:\n${broken.join("\n")}`);
  process.exit(1);
}
console.log(
  `built ${routes.length} pages, ${docs.length} docs in ${Object.keys(locales).length} languages into dist/`,
);
