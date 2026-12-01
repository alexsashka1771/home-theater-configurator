import {
  formatMoney,
  schemes,
  type Catalog,
  type Configuration,
  type Scheme,
} from "@/domain/configurator";

export interface Draft {
  scheme: Scheme;
  width: string;
  depth: string;
  budget: string;
  kitId: string;
  receiverId: string;
}

function decimal(value: number) {
  return String(value / 100).replace(".", ",");
}

export function makeDraft(config: Configuration): Draft {
  return { ...config, width: decimal(config.width), depth: decimal(config.depth), budget: decimal(config.budget) };
}

function DecimalField({ id, label, unit, value, onChange }: {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <span className="input-shell">
        <input id={id} type="text" inputMode="decimal" maxLength={12} value={value}
          onChange={(event) => onChange(event.target.value)} />
        <span aria-hidden="true">{unit}</span>
      </span>
    </label>
  );
}

export function ConfigurationControls({ catalog, draft, onChange, invalid }: {
  catalog: Catalog;
  draft: Draft;
  onChange: (draft: Draft) => void;
  invalid: boolean;
}) {
  const selectedKit = catalog.kits.find((item) => item.id === draft.kitId);
  return (
    <section className="panel setup-panel" aria-labelledby="setup-title">
      <h2 id="setup-title">Настройки</h2>
      <div className="setup-group">
        <h3>Схема звука</h3>
        <div className="scheme-options" role="group" aria-label="Схема звука">
          {schemes.map((scheme) => (
            <button key={scheme} type="button" aria-label={scheme} aria-pressed={draft.scheme === scheme}
              onClick={() => onChange({ ...draft, scheme })}>
              <span>{scheme}</span>
              <small>{scheme === "5.1" ? "5 колонок" : "7 колонок"}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="setup-group">
        <h3>Комната и бюджет</h3>
        <div className="dimensions">
          <DecimalField id="room-width" label="Ширина" unit="м" value={draft.width}
            onChange={(width) => onChange({ ...draft, width })} />
          <DecimalField id="room-depth" label="Глубина" unit="м" value={draft.depth}
            onChange={(depth) => onChange({ ...draft, depth })} />
        </div>
        <DecimalField id="room-budget" label="Бюджет" unit="₽" value={draft.budget}
          onChange={(budget) => onChange({ ...draft, budget })} />
        {invalid && <p className="field-error" role="status">Укажите размеры от 2 до 20 м и положительный бюджет до 100 млн ₽.</p>}
      </div>
      <div className="setup-group equipment-group">
        <h3>Компоненты</h3>
        <label className="field" htmlFor="kit-select">
          <span>Акустика</span>
          <select id="kit-select" value={draft.kitId}
            onChange={(event) => onChange({ ...draft, kitId: event.target.value })}>
            {catalog.kits.map((kit) => <option key={kit.id} value={kit.id}>{kit.name}</option>)}
          </select>
        </label>
        {selectedKit && <p className="field-note">{selectedKit.description}</p>}
        <label className="field" htmlFor="receiver-select">
          <span>Ресивер</span>
          <select id="receiver-select" value={draft.receiverId}
            onChange={(event) => onChange({ ...draft, receiverId: event.target.value })}>
            {catalog.items.filter((item) => item.type === "receiver").map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.channels} каналов · {formatMoney(item.price)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
