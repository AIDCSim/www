import { describe, expect, it } from "vitest";
import { formatMessage } from "../i18n";
import en from "../i18n/messages/en.json";
import zh from "../i18n/messages/zh.json";

function collectKeys(obj: Record<string, any>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return typeof v === "object" && v !== null ? collectKeys(v, path) : [path];
  });
}

describe("i18n catalogs", () => {
  it("keeps zh and en message keys in strict parity", () => {
    const zhKeys = collectKeys(zh).sort();
    const enKeys = collectKeys(en).sort();
    expect(zhKeys).toEqual(enKeys);
  });

  it("formats ICU placeholders correctly", () => {
    expect(formatMessage("zh", "app.latency", { ms: 92 })).toContain("92");
    expect(formatMessage("en", "app.latency", { ms: 92 })).toContain("92");
  });
});
