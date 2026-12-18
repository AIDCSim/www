import type { DockConnectTokenProps } from "@rungent/react";
import { useEffect, useRef, useState } from "react";
import {
  type ApiTokenItem,
  createApiToken,
  fetchApiTokens,
  revokeApiToken,
} from "../api/client";
import { useI18n } from "../i18n";

type ExpiryPreset = "30" | "90" | "365" | "never";

export function AgentConnect({ token, setToken }: DockConnectTokenProps) {
  const { t } = useI18n();
  const [name, setName] = useState("aidcsim-agent");
  const [expiry, setExpiry] = useState<ExpiryPreset>("90");
  const [busy, setBusy] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    fetchApiTokens()
      .then((list) => {
        if (!aliveRef.current) return;
        setTokens(list);
        setLoaded(true);
      })
      .catch(() => {
        if (aliveRef.current) setLoaded(true);
      });
    return () => {
      aliveRef.current = false;
    };
  }, []);

  async function handleGenerate() {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 60) {
      setError(t("assistant.connect.nameRequired"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const expiresInDays = expiry === "never" ? null : Number(expiry);
      const created = await createApiToken({ name: trimmed, expiresInDays });
      if (!aliveRef.current) return;
      if (created?.token) setToken(created.token);
      if (created?.item) setTokens((prev) => [created.item, ...prev]);
    } catch {
      if (aliveRef.current) setError(t("assistant.connect.createFailed"));
    } finally {
      if (aliveRef.current) setBusy(false);
    }
  }

  async function handleRevoke(id: string) {
    setRevokingId(id);
    setError("");
    try {
      await revokeApiToken(id);
      if (!aliveRef.current) return;
      setTokens((prev) => prev.filter((item) => item.id !== id));
    } catch {
      if (aliveRef.current) setError(t("assistant.connect.revokeFailed"));
    } finally {
      if (aliveRef.current) setRevokingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-2.5 text-xs text-slate-900">
      <div>
        <div className="font-semibold text-slate-900">{t("assistant.connect.title")}</div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
          {t("assistant.connect.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">
            {t("assistant.connect.nameLabel")}
          </span>
          <input
            type="text"
            value={name}
            maxLength={60}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
            placeholder={t("assistant.connect.namePlaceholder")}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-slate-400"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">
            {t("assistant.connect.expiryLabel")}
          </span>
          <select
            value={expiry}
            onChange={(e) => setExpiry(e.target.value as ExpiryPreset)}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-slate-400"
          >
            <option value="30">{t("assistant.connect.expiry30d")}</option>
            <option value="90">{t("assistant.connect.expiry90d")}</option>
            <option value="365">{t("assistant.connect.expiry365d")}</option>
            <option value="never">{t("assistant.connect.expiryNever")}</option>
          </select>
        </label>
      </div>

      {error ? (
        <p role="alert" className="text-[11px] text-rose-600">
          {error}
        </p>
      ) : null}

      {token ? (
        <p className="rounded-md bg-[var(--rungent-accent-soft)] px-2.5 py-1.5 text-[11px] text-[var(--rungent-fg)]">
          {t("assistant.connect.createdBanner")}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGenerate()}
          className="rungent-button rungent-primary"
        >
          {busy
            ? t("assistant.connect.generating")
            : token
              ? t("assistant.connect.regenerate")
              : t("assistant.connect.generate")}
        </button>
      </div>

      {loaded && tokens.length > 0 ? (
        <div className="border-t border-slate-200 pt-2">
          <div className="mb-1.5 text-[11px] font-medium text-slate-500">
            {t("assistant.connect.activeTokens", { count: tokens.length })}
          </div>
          <ul className="flex flex-col gap-1.5">
            {tokens.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2 py-1.5"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-800">{item.name}</div>
                  <div className="text-[10px] text-slate-500">
                    {item.tokenPrefix}… ·{" "}
                    {item.expiresAt
                      ? item.expiresAt.slice(0, 10)
                      : t("assistant.connect.expiryNever")}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={revokingId === item.id}
                  onClick={() => void handleRevoke(item.id)}
                  className="shrink-0 rounded border border-slate-200 px-2 py-0.5 text-[11px] text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                >
                  {t("assistant.connect.revoke")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
