"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_CONFIGURATION,
  ROOM_MAX,
  ROOM_MIN,
  formatMeters,
  formatMoney,
  isIntegerBetween,
  parseConfiguration,
  parseHundredths,
  type Calculation,
  type Catalog,
  type Configuration,
} from "@/domain/configurator";
import { ConfigurationControls, makeDraft } from "./configuration-controls";
import { openDemoSession, withDemoSession } from "./demo-session";
import { PricePanel } from "./price-panel";
import { QuoteSummary } from "./quote-summary";
import { RoomPanel } from "./room-panel";
import { SiteHeader } from "./site-header";

type QuoteState = { key: string; calculation: Calculation | null; error?: string };
type SaveState = { key: string; path?: string; url?: string; message?: string };

function quoteKey(value: ReturnType<typeof parseConfiguration>, revision: number) {
  return JSON.stringify([value, revision]);
}

function request(method: "POST" | "PATCH", body: object, signal?: AbortSignal): RequestInit {
  return { method, body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, signal };
}

export function Configurator({ initialCatalog, initialCalculation, preset }: {
  initialCatalog: Catalog;
  initialCalculation: Calculation | null;
  preset?: { configuration: Configuration; name: string; description: string; visualKitId: string; filters: string };
}) {
  const initialConfiguration = preset?.configuration ?? DEFAULT_CONFIGURATION;
  const [draft, setDraft] = useState(() => makeDraft(initialConfiguration));
  const [catalog, setCatalog] = useState(initialCatalog);
  const [priceRevision, setPriceRevision] = useState(0);
  const [quoteState, setQuoteState] = useState<QuoteState>({
    key: quoteKey(initialConfiguration, 0),
    calculation: initialCalculation,
  });
  const [saved, setSaved] = useState<SaveState | null>(null);
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState<"closed" | "opening" | "open">("closed");
  const [panelError, setPanelError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const shareInput = useRef<HTMLInputElement>(null);

  const width = parseHundredths(draft.width);
  const depth = parseHundredths(draft.depth);
  const budget = parseHundredths(draft.budget);
  const configuration = useMemo(() => parseConfiguration({
    scheme: draft.scheme, width, depth, budget, kitId: draft.kitId, receiverId: draft.receiverId,
  }), [draft.scheme, draft.kitId, draft.receiverId, width, depth, budget]);
  const key = quoteKey(configuration, priceRevision);
  const shown = configuration && quoteState.key === key ? quoteState : null;
  const needsQuote = configuration !== null && !shown;
  const visibleSave = saved?.key === key ? saved : null;

  useEffect(() => {
    if (!configuration || !needsQuote) return;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/quote", request("POST", { configuration }, controller.signal));
        const result = await response.json() as { calculation?: Calculation; message?: string };
        if (!controller.signal.aborted) {
          setQuoteState({ key, calculation: result.calculation ?? null, error: result.message });
        }
      } catch {
        if (!controller.signal.aborted) {
          setQuoteState({ key, calculation: null, error: "Не удалось получить расчёт." });
        }
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [configuration, key, needsQuote]);

  function updateCatalog(next: Catalog) {
    setCatalog(next);
    setPriceRevision((value) => value + 1);
  }

  async function openPanel() {
    setPanel("opening");
    setPanelError(null);
    try {
      updateCatalog(await withDemoSession(openDemoSession));
      setPanel("open");
    } catch {
      setPanelError("Панель цен временно недоступна. Попробуйте снова.");
      setPanel("closed");
    }
  }

  async function saveBuild() {
    const calculation = shown?.calculation;
    if (!configuration || !calculation || calculation.quote.issue) return;
    setSaving(true);
    setSaved(null);
    setCopied(false);
    try {
      const response = await fetch("/api/builds", request("POST", { configuration, revision: calculation.revision }));
      const data = await response.json() as { path?: string; calculation?: Calculation; message?: string };
      if (response.ok && data.path) {
        setSaved({ key, path: data.path, url: new URL(data.path, window.location.origin).href });
      } else {
        if (data.calculation) setQuoteState((current) => current.key === key ? { key, calculation: data.calculation! } : current);
        setSaved({ key, message: data.message ?? "Сборка не сохранена. Попробуйте снова." });
      }
    } catch {
      setSaved({ key, message: "Сборка не сохранена. Попробуйте снова." });
    } finally {
      setSaving(false);
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      shareInput.current?.focus();
      shareInput.current?.select();
    }
  }

  const quote = shown?.calculation?.quote ?? null;
  const displayedQuote = needsQuote ? quoteState.calculation?.quote ?? null : quote;
  return (
    <>
      <SiteHeader>
        <div className="site-actions">
          <Link className="button button-secondary" href={preset ? "/systems?" + preset.filters : "/systems"}>Готовые системы</Link>
          <button className="button button-secondary" type="button" disabled={panel === "opening"} onClick={openPanel}>
            {panel === "opening" ? "Открываем…" : "Панель цен"}
          </button>
        </div>
      </SiteHeader>
      <main className="workspace configurator-workspace">
        {preset ? (
          <div className="heading">
            <h1>{preset.name}</h1>
            {preset.description && <p>{preset.description}</p>}
          </div>
        ) : (
          <div className="cinema-hero">
            <div className="hero-media" aria-hidden="true">
              <Image src="/media/cinema-room.webp" alt="" fill preload unoptimized />
            </div>
            <div className="hero-content">
              <h1>Домашний кинотеатр</h1>
              <p>Подберите акустику под размеры комнаты и бюджет.</p>
            </div>
          </div>
        )}
        {panelError && <p className="field-error panel-error" role="status">{panelError}</p>}
        <div className="workspace-grid">
          {preset ? (
            <section className="panel setup-panel" aria-labelledby="preset-parameters">
              <h2 id="preset-parameters">Параметры подбора</h2>
              <dl className="saved-specs">
                <div><dt>Комната</dt><dd>{formatMeters(preset.configuration.width)} × {formatMeters(preset.configuration.depth)}</dd></div>
                <div><dt>Схема</dt><dd>{preset.configuration.scheme}</dd></div>
                <div><dt>Бюджет</dt><dd>{formatMoney(preset.configuration.budget)}</dd></div>
              </dl>
              <Link className="button button-secondary" href={"/systems?" + preset.filters}>Изменить фильтры</Link>
            </section>
          ) : <ConfigurationControls catalog={catalog} draft={draft} onChange={setDraft} invalid={!configuration} />}
          <RoomPanel configuration={{
            scheme: draft.scheme,
            kitId: preset?.visualKitId ?? draft.kitId,
            receiverId: draft.receiverId,
            width: isIntegerBetween(width, ROOM_MIN, ROOM_MAX) ? width : DEFAULT_CONFIGURATION.width,
            depth: isIntegerBetween(depth, ROOM_MIN, ROOM_MAX) ? depth : DEFAULT_CONFIGURATION.depth,
          }} />
          <QuoteSummary quote={displayedQuote} loading={needsQuote}>
            {shown?.error && (
              <div className="quote-error" role="status">
                <p className="field-error">{shown.error}</p>
                <button type="button" className="button button-secondary"
                  onClick={() => setPriceRevision((value) => value + 1)}>Повторить расчёт</button>
              </div>
            )}
            <button className="button button-primary save-button" type="button"
              disabled={!quote || !!quote.issue || saving} onClick={saveBuild}>
              <span>{saving ? "Сохраняем…" : "Сохранить сборку"}</span><span className="arrow-icon" aria-hidden="true" />
            </button>
            {visibleSave?.message && <p className="field-error" role="status">{visibleSave.message}</p>}
            {visibleSave?.path && visibleSave.url && (
              <div className="share-box">
                <label className="field" htmlFor="saved-link">
                  <span>Ссылка на сборку</span>
                  <input id="saved-link" className="share-input" value={visibleSave.url} readOnly ref={shareInput} />
                </label>
                <div className="share-actions">
                  <button className="button button-secondary" type="button"
                    onClick={() => copyLink(visibleSave.url!)}>{copied ? "Скопировано" : "Копировать"}</button>
                  <Link href={visibleSave.path}>Открыть сборку</Link>
                </div>
              </div>
            )}
          </QuoteSummary>
        </div>
        {displayedQuote && (
          <aside className="mobile-quote-dock">
            <p>
              <span>{needsQuote ? "Пересчитываем…" : "Итого"}</span>
              <strong>{needsQuote ? "—" : formatMoney(displayedQuote.total)}</strong>
            </p>
            <a className="button button-secondary" href="#quote-title">К расчёту</a>
          </aside>
        )}
      </main>
      {panel === "open" && <PricePanel catalog={catalog} onUpdate={updateCatalog} onClose={() => setPanel("closed")} />}
    </>
  );
}
