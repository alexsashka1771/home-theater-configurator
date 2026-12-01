"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { formatMoney, parseHundredths, type Catalog, type Scheme, type SpeakerSlot } from "@/domain/configurator";
import { parseSystemDraft } from "@/domain/ready-systems";
import { openDemoSession, withDemoSession } from "./demo-session";

const slots: [SpeakerSlot, string][] = [
  ["front", "Фронтальные колонки"],
  ["center", "Центральная колонка"],
  ["surround", "Боковые колонки"],
  ["rear", "Задние колонки"],
  ["sub", "Сабвуфер"],
];

export function SystemForm({ catalog, canUseSharedCatalog }: { catalog: Catalog; canUseSharedCatalog: boolean }) {
  const [scheme, setScheme] = useState<Scheme>("5.1");
  const [scope, setScope] = useState<"session" | "catalog">("session");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [created, setCreated] = useState("");
  const speakers = catalog.items.filter((item) => item.type === "speaker");
  const receivers = catalog.items.filter((item) => item.type === "receiver");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const system = parseSystemDraft({
      name: form.get("name"), description: form.get("description"), scheme, receiverId: form.get("receiver"),
      minArea: parseHundredths(String(form.get("minArea"))), maxArea: parseHundredths(String(form.get("maxArea"))),
      slots: Object.fromEntries(slots.map(([slot]) => [slot, form.get(slot)])),
    });
    setProblem("");
    setCreated("");
    if (!system) {
      setProblem("Проверьте название, площади от 4 до 400 м² и состав системы.");
      return;
    }
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (scope === "catalog") headers.Authorization = "Bearer " + String(form.get("accessKey")).trim();

    setPending(true);
    try {
      const submit = () => fetch("/api/systems", {
        method: "POST", headers, body: JSON.stringify({ system, scope }),
      });
      const response = scope === "catalog" ? await submit() : await withDemoSession(async () => {
        await openDemoSession();
        return submit();
      });
      const data = await response.json() as { id?: string; message?: string };
      if (!response.ok || !data.id) {
        setProblem(data.message ?? "Систему не удалось сохранить.");
        return;
      }
      setCreated(system.name);
    } catch {
      setProblem("Сервер не ответил. Повторите сохранение.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="system-editor" onSubmit={save}>
      <div className="system-editor-grid">
        <fieldset className="panel setup-panel system-fieldset" disabled={pending}>
          <legend>Параметры системы</legend>
          <label className="field">Название<input name="name" minLength={3} maxLength={64} required /></label>
          <label className="field">Описание<textarea name="description" maxLength={160} rows={2} /></label>
          <label className="field">Схема звука
            <select name="scheme" value={scheme} onChange={(event) => setScheme(event.target.value === "7.1" ? "7.1" : "5.1")}>
              <option>5.1</option><option>7.1</option>
            </select>
          </label>
          <div className="dimensions">
            <label className="field">Площадь от, м²<input name="minArea" defaultValue="16" inputMode="decimal" required maxLength={6} /></label>
            <label className="field">Площадь до, м²<input name="maxArea" defaultValue="32" inputMode="decimal" required maxLength={6} /></label>
          </div>
        </fieldset>
        <fieldset className="panel setup-panel system-fieldset" disabled={pending}>
          <legend>Товары каталога</legend>
          <label className="field">Ресивер
            <select name="receiver" defaultValue={receivers[0]?.id} required>
              {receivers.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.channels} каналов · {formatMoney(item.price)}</option>
              ))}
            </select>
          </label>
          <div className="system-slot-grid">
            {slots.filter(([slot]) => slot !== "rear" || scheme === "7.1").map(([slot, label]) => (
              <label className="field" key={slot}>{label}
                <select name={slot} defaultValue={catalog.kits[0]?.slots[slot]} required>
                  {speakers.filter((item) => Boolean(item.subwoofer) === (slot === "sub")).map((item) => (
                    <option key={item.id} value={item.id}>{item.name} · {formatMoney(item.price)}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="panel setup-panel system-submit">
        {canUseSharedCatalog && (
          <label className="field">Куда сохранить
            <select value={scope} onChange={(event) => setScope(event.target.value === "catalog" ? "catalog" : "session")} disabled={pending}>
              <option value="session">Моя демо-сессия</option>
              <option value="catalog">Общий каталог</option>
            </select>
          </label>
        )}
        {scope === "catalog" ? (
          <label className="field">Ключ администратора<input name="accessKey" type="password" required autoComplete="off" disabled={pending} /></label>
        ) : <p className="muted">Система будет доступна в каталоге в вашей демо-сессии.</p>}
        <button type="submit" className="button button-primary" disabled={pending || !receivers.length || !speakers.length}>
          {pending ? "Сохраняем…" : "Создать систему"}
        </button>
        {problem && <p role="alert" className="field-error">{problem}</p>}
        {created && <div role="status" className="system-created">
          <p>Система «{created}» создана.</p>
          <Link href="/systems" prefetch={false}>Перейти к подбору</Link>
        </div>}
      </div>
    </form>
  );
}
