# AIDCSim Website (`aidcsim.com`)

Static bilingual (English `/` + Chinese `/zh/`) product & documentation site for [AIDCSim](https://aidcsim.com), built with zero-bloat Node ESM (`build.mjs` + `marked` + `yaml`) and deployed to Cloudflare Workers Static Assets (`wrangler.jsonc`).

## Features

- Self-hosted Geist Variable & Geist Mono Variable typography with automatic light/dark theme.
- Custom geometric SVG emblem (`public/favicon.svg`, `public/logo.svg`), 512×512 textured icon (`public/aidcsim.png`), and animated Source–Grid–Load–Storage coupling diagrams (`src/diagram.mjs`).
- Strict bilingual heading-depth parity and build-time internal link & anchor verification.
- Agent-native publishing: Markdown twin for every doc (`/<slug>.md`, `/zh/<slug>.md`), `/llms.txt`, `/llms-full.txt`, `/skill.md`, `/releases.md`, and `/sitemap.xml`.

## Local Development

```bash
npm install
npm run dev
# Opens local preview at http://localhost:4321
```

## Deploy to Cloudflare

1. Add `aidcsim.com` in Cloudflare and configure repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in `AIDCSim/www`.
2. Push to `main` (or trigger the `deploy` workflow manually) to publish to `https://aidcsim.com` and `https://www.aidcsim.com`.
