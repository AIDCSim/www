// Local preview of dist/ on http://localhost:4321 (PORT overrides).
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const dist = join(import.meta.dirname, "dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};
const port = Number(process.env.PORT ?? 4321);

createServer((req, res) => {
  let file = join(dist, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  const found = file.startsWith(dist) && existsSync(file);
  res.writeHead(found ? 200 : 404, {
    "content-type": types[extname(found ? file : ".html")] ?? "application/octet-stream",
  });
  res.end(readFileSync(found ? file : join(dist, "404.html")));
}).listen(port, () => console.log(`http://localhost:${port}`));
