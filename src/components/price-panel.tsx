import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatMoney, MAX_PRICE, parseHundredths, type Catalog } from "@/domain/configurator";

export function PricePanel({ catalog, onUpdate, onClose }: {
  catalog: Catalog;
  onUpdate: (catalog: Catalog) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [itemId, setItemId] = useState(catalog.items[0]?.id ?? "");
  const [edit, setEdit] = useState<string | null>(null);
  const [status, setStatus] = useState<{ message: string; error: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  const item = catalog.items.find((entry) => entry.id === itemId);
  const input = edit ?? (item ? String(item.price / 100).replace(".", ",") : "");

  useEffect(() => {
    const current = dialog.current;
    if (current && !current.open) current.showModal();
  }, []);

  async function savePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = parseHundredths(input);
    if (!item || price === null || price > MAX_PRICE) {
      setStatus({ message: "Укажите цену от 0 до 10 000 000 ₽.", error: true });
      return;
    }
    setPending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/demo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, price }),
      });
      const data = await response.json() as { catalog?: Catalog; message?: string };
      if (!response.ok || !data.catalog) throw new Error(data.message ?? "Не удалось сохранить цену.");
      onUpdate(data.catalog);
      setEdit(null);
      setStatus({ message: "Цена сохранена", error: false });
    } catch (error) {
      setStatus({
        message: error instanceof Error && error.name !== "SyntaxError" && error.name !== "TypeError"
          ? error.message : "Не удалось сохранить цену. Попробуйте снова.",
        error: true,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} className="price-dialog" aria-labelledby="price-title" onClose={onClose}>
      <div className="dialog-heading">
        <div>
          <h2 id="price-title">Панель цен</h2>
          <p>Цена действует до конца демо-сессии. Сессия длится 24 часа.</p>
        </div>
        <button type="button" className="icon-button" aria-label="Закрыть"
          onClick={() => dialog.current?.close()} />
      </div>
      <form className="price-form" onSubmit={savePrice}>
        <label className="field" htmlFor="price-component">
          <span>Компонент</span>
          <select id="price-component" value={itemId} disabled={pending} onChange={(event) => {
            setItemId(event.target.value);
            setEdit(null);
            setStatus(null);
          }}>
            {catalog.items.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
        {item && (
          <dl className="price-comparison">
            <div><dt>Цена каталога</dt><dd>{formatMoney(item.basePrice ?? item.price)}</dd></div>
            <div><dt>Цена в сессии</dt><dd data-testid="session-price">{formatMoney(item.price)}</dd></div>
          </dl>
        )}
        <label className="field" htmlFor="new-price">
          <span>Новая цена</span>
          <span className="input-shell">
            <input id="new-price" type="text" inputMode="decimal" maxLength={12}
              value={input} disabled={pending} onChange={(event) => setEdit(event.target.value)} />
            <span aria-hidden="true">₽</span>
          </span>
        </label>
        {status && <p className={status.error ? "field-error" : "status-good"} role="status">{status.message}</p>}
        <button className="button button-primary" disabled={pending || !item} type="submit">
          {pending ? "Сохраняем…" : "Сохранить цену"}
        </button>
      </form>
    </dialog>
  );
}
