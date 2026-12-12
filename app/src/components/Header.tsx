import {
  Activity,
  BookOpen,
  Building2,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Home,
  LogOut,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { useState } from "react";
import type { AuthUser } from "../api/client";
import { useI18n } from "../i18n";
import type { TenantWorkspace } from "../tenants/registry";
import type { ScenarioPreset, SimulationConfig } from "../types/simulation";

interface HeaderProps {
  workspace: TenantWorkspace;
  presets: ScenarioPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: ScenarioPreset) => void;
  config: SimulationConfig;
  loading: boolean;
  latencyMs: number | null;
  onExport: (kind: "typical_day" | "annual_8760" | "report") => void;
  onToggleSidebar: () => void;
  user: AuthUser | null;
  onLogout: () => void;
}

export function Header({
  workspace,
  presets,
  activePresetId,
  onSelectPreset,
  loading,
  latencyMs,
  onExport,
  onToggleSidebar,
  user,
  onLogout,
}: HeaderProps) {
  const { locale, setLocale, t } = useI18n();
  const [exportOpen, setExportOpen] = useState(false);

  const homeHref = locale === "zh" ? "/" : "/en/";
  const docsHref = locale === "zh" ? "/docs/" : "/en/docs/";
  const titleText = locale === "zh" ? workspace.titleZh : workspace.titleEn;
  const subtitleText = locale === "zh" ? workspace.subtitleZh : workspace.subtitleEn;
  const badgeText = locale === "zh" ? workspace.badgeZh : workspace.badgeEn;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1221] text-slate-100 shadow-sm">
      <div className="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 lg:hidden"
            aria-label={t("app.toggleSidebar")}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t("app.toggleSidebar")}
          </button>
          <a
            href={homeHref}
            className="flex h-8 w-8 shrink-0 items-center justify-center"
            aria-label="AIDCSim"
          >
            <svg viewBox="0 0 64 64" fill="none" className="h-8 w-8" aria-hidden="true">
              <path
                fill="#141C2B"
                stroke="#2C384E"
                strokeWidth="1.6"
                d="M32 4C51.5 4 60 12.5 60 32C60 51.5 51.5 60 32 60C12.5 60 4 51.5 4 32C4 12.5 12.5 4 32 4Z"
              />
              <rect x="13" y="14" width="5.6" height="10" rx="1" fill="#10B981" />
              <rect x="21.1" y="14" width="5.6" height="19" rx="1" fill="#10B981" />
              <rect x="29.2" y="14" width="5.6" height="22" rx="1" fill="#10B981" />
              <rect x="37.3" y="14" width="5.6" height="11" rx="1" fill="#10B981" />
              <rect x="13" y="27.5" width="5.6" height="22.5" rx="1" fill="#FAFAFA" />
              <rect x="21.1" y="36.5" width="5.6" height="13.5" rx="1" fill="#FAFAFA" />
              <rect x="29.2" y="39.5" width="5.6" height="10.5" rx="1" fill="#FAFAFA" />
              <rect x="37.3" y="28.5" width="5.6" height="21.5" rx="1" fill="#FAFAFA" />
              <rect x="45.4" y="14" width="5.6" height="36" rx="1" fill="#FAFAFA" />
            </svg>
          </a>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                {titleText}
              </h1>
              <span className="hidden shrink-0 items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300 sm:inline-flex">
                <Building2 className="h-3 w-3" />
                {badgeText}
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-slate-400 md:block">{subtitleText}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <nav className="hidden items-center gap-1 lg:flex">
            <a
              href={homeHref}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <Home className="h-3.5 w-3.5 text-slate-400" />
              {t("app.navHome")}
            </a>
            <a
              href={docsHref}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <BookOpen className="h-3.5 w-3.5 text-slate-400" />
              {t("app.navDocs")}
            </a>
          </nav>

          <div className="hidden items-center gap-1.5 rounded-full bg-slate-800/90 px-2.5 py-1 text-[11px] text-slate-300 2xl:flex">
            <Activity
              className={`h-3.5 w-3.5 ${loading ? "animate-spin text-amber-400" : "text-emerald-400"}`}
            />
            <span className="tabular-nums">
              {loading
                ? t("app.simulating")
                : latencyMs !== null
                  ? t("app.latency", { ms: Math.round(latencyMs) })
                  : "OK"}
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">{t("app.exportMenu")}</span>
            </button>
            {exportOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setExportOpen(false)} />
                <div className="absolute right-0 z-20 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1.5 text-slate-800 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExport("typical_day");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-slate-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-600" />
                    {t("app.exportDayCsv")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExport("annual_8760");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-slate-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    {t("app.exportAnnualCsv")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExport("report");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-slate-100"
                  >
                    <FileText className="h-3.5 w-3.5 text-amber-600" />
                    {t("app.exportReport")}
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLocale(locale === "zh" ? "en" : "zh")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-400" />
            {locale === "zh" ? "EN" : "中文"}
          </button>

          {user && (
            <div className="flex items-center gap-1.5 border-l border-slate-700/80 pl-2">
              <span
                className="hidden items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 md:inline-flex"
                title={`${t("app.signedInAs")}: ${user.username} (${user.organization})`}
              >
                <User className="h-3.5 w-3.5 text-emerald-400" />
                <span className="max-w-[140px] truncate">{user.name || user.username}</span>
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/50 hover:bg-rose-950/60 hover:text-rose-200"
                title={t("app.signOut")}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("app.signOut")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {presets.length > 0 && (
        <div className="border-t border-slate-800/90 bg-slate-900/70 px-4 py-1.5 lg:px-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[11px] font-medium text-slate-400">
              {t("controls.presetsTitle")}:
            </span>
            {presets.map((p) => {
              const active = activePresetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPreset(p)}
                  title={locale === "zh" ? p.subtitle_zh : p.subtitle_en}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : "bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white"
                  }`}
                >
                  {locale === "zh" ? p.name_zh : p.name_en}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
