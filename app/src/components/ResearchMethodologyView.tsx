import { BookOpen, ExternalLink, Scale, Sigma } from "lucide-react";
import { useI18n } from "../i18n";
import type { ResearchCatalog } from "../types/simulation";

interface ResearchMethodologyViewProps {
  catalog: ResearchCatalog | null;
}

export function ResearchMethodologyView({
  catalog,
}: ResearchMethodologyViewProps) {
  const { locale, t } = useI18n();
  if (!catalog) return null;

  return (
    <div className="space-y-4">
      {/* Open-source benchmarks */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            {t("research.osTitle")}
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {catalog.open_source_benchmarks.map((item) => (
            <div
              key={item.name}
              className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">{item.name}</div>
                  <div className="text-[11px] font-medium text-indigo-600">{item.org}</div>
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-400 hover:text-indigo-600"
                  aria-label={item.name}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <p className="mt-2 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">{t("research.focus")}: </span>
                {locale === "zh" ? item.focus_zh : item.focus_en}
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                <span className="font-semibold">{t("research.adopted")}: </span>
                {locale === "zh" ? item.adopted_zh : item.adopted_en}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Policies */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Scale className="h-4 w-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            {t("research.policyTitle")}
          </h3>
        </div>
        <div className="space-y-2.5">
          {catalog.policies.map((pol) => (
            <div
              key={pol.code}
              className="rounded-lg border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  {pol.code}
                </span>
                <span className="text-xs font-semibold text-slate-900">
                  {locale === "zh" ? pol.title_zh : pol.title_en}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                {locale === "zh" ? pol.rules_zh : pol.rules_en}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Equations */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Sigma className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            {t("research.eqTitle")}
          </h3>
        </div>
        <div className="space-y-2.5">
          {catalog.equations.map((eq) => (
            <div
              key={eq.formula}
              className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5"
            >
              <div className="text-xs font-semibold text-slate-900">
                {locale === "zh" ? eq.name_zh : eq.name_en}
              </div>
              <pre className="mt-1.5 overflow-x-auto rounded bg-slate-900 px-3 py-2 font-mono text-xs text-emerald-300">
                {eq.formula}
              </pre>
              <p className="mt-1.5 text-xs text-slate-600">
                {locale === "zh" ? eq.desc_zh : eq.desc_en}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
