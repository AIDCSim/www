import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import enMessages from "./messages/en.json";
import zhMessages from "./messages/zh.json";

export type Locale = "zh" | "en";

const catalogs: Record<Locale, Record<string, unknown>> = {
  zh: zhMessages,
  en: enMessages,
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)aidcsim_lang=(zh|en)\b/);
    if (match?.[1] === "en" || match?.[1] === "zh") return match[1];
  }
  return "zh";
}

function writeLocaleCookie(loc: Locale): void {
  if (typeof document !== "undefined") {
    document.cookie = `aidcsim_lang=${loc}; Path=/; Max-Age=${60 * 60 * 24 * 60}; SameSite=Lax`;
  }
}

export function formatMessage(
  locale: Locale,
  key: string,
  params?: Record<string, string | number>,
): string {
  const parts = key.split(".");
  let cur: unknown = catalogs[locale];
  for (const part of parts) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  if (typeof cur !== "string") return key;
  if (!params) return cur;
  return cur.replace(/\{(\w+)\}/g, (_, k: string) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`,
  );
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    writeLocaleCookie(locale);
  }, [locale]);

  const setLocale = useCallback((loc: Locale) => {
    writeLocaleCookie(loc);
    setLocaleState(loc);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => formatMessage(locale, key, params),
    [locale],
  );

  return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
