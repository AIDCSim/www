import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { catalogDocument } from "../worker/catalog";
import app from "../worker/index";

const file = join(tmpdir(), `aidcsim-openapi-${process.pid}.json`);
try {
  const { doc, entries } = catalogDocument(app);
  writeFileSync(file, JSON.stringify(doc, null, 2));
  execFileSync("npx", ["rungent", "check", "--openapi", file], {
    stdio: "inherit",
  });
} finally {
  rmSync(file, { force: true });
}
