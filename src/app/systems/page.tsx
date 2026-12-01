import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { DEFAULT_CONFIGURATION, formatMoney, schemes } from "@/domain/configurator";
import { filterSystemOffers, readSystemFilters, systemOffer, systemSearchQuery, type SystemSearchParams } from "@/domain/ready-systems";
import { getSessionId, getStore } from "@/server/runtime";

export const metadata: Metadata = { title: "Готовые системы" };
export const dynamic = "force-dynamic";
const areaFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

export default async function SystemsPage({ searchParams }: { searchParams: Promise<SystemSearchParams> }) {
  const [query, sessionId] = await Promise.all([searchParams, getSessionId()]);
  const { room, scheme, budget } = readSystemFilters(query);
  const store = getStore();
  const [catalog, systems] = await Promise.all([store.readCatalog(sessionId), store.readReadySystems(sessionId)]);
  const offers = systems.flatMap((system) => systemOffer(catalog, system) ?? []);
  const matching = room && budget !== undefined ? filterSystemOffers(offers, { room, scheme, budget }) : null;
  const roomMismatch = !room && (query.width !== undefined || query.depth !== undefined);
  const invalidBudget = scheme && query.budget !== undefined && budget === undefined;
  const widthValue = typeof query.width === "string" ? query.width : "4,2";
  const depthValue = typeof query.depth === "string" ? query.depth : "5,6";
  const budgetValue = typeof query.budget === "string" ? query.budget : String(DEFAULT_CONFIGURATION.budget / 100);

  return (
    <>
      <SiteHeader><Link className="button button-secondary" href="/systems/new">Панель систем</Link></SiteHeader>
      <main className="workspace systems-workspace">
        <div className="heading">
          <h1>Готовые системы</h1>
          <p>Подберите комплект под комнату, схему звука и бюджет.</p>
        </div>
        <div className="systems-grid">
          <section className="panel setup-panel systems-filters" aria-labelledby="filter-title">
            <h2 id="filter-title">Подбор системы</h2>
            <form action="/systems" className="setup-group">
              <h3>Размеры комнаты</h3>
              <div className="dimensions">
                <label className="field" htmlFor="systems-width">
                  Ширина, м
                  <input id="systems-width" name="width" inputMode="decimal" defaultValue={widthValue} required maxLength={6} />
                </label>
                <label className="field" htmlFor="systems-depth">
                  Глубина, м
                  <input id="systems-depth" name="depth" inputMode="decimal" defaultValue={depthValue} required maxLength={6} />
                </label>
              </div>
              {roomMismatch && <p className="field-error" role="status">Введите размеры от 2 до 20 м.</p>}
              <button type="submit" className="button button-secondary">Подтвердить размеры</button>
            </form>
            {room && (
              <section className="setup-group" aria-labelledby="system-scheme">
                <h3 id="system-scheme">Схема звука</h3>
                <div className="system-schemes">
                  {schemes.map((option) => (
                    <Link key={option} href={"/systems?" + systemSearchQuery(room, option)}
                      className="button button-secondary" aria-current={scheme === option ? "step" : undefined}>{option}</Link>
                  ))}
                </div>
              </section>
            )}
            {room && scheme && (
              <form action="/systems" className="setup-group">
                <input type="hidden" name="width" value={room.width / 100} />
                <input type="hidden" name="depth" value={room.depth / 100} />
                <input type="hidden" name="scheme" value={scheme} />
                <label className="field" htmlFor="systems-budget">
                  Бюджет до, ₽
                  <input id="systems-budget" name="budget" inputMode="decimal" defaultValue={budgetValue} maxLength={12} required />
                </label>
                {invalidBudget && <p className="field-error" role="status">Введите бюджет от 0,01 ₽ до 100 млн ₽.</p>}
                <button type="submit" className="button button-primary">Показать системы</button>
              </form>
            )}
          </section>
          {matching === null ? (
            <section className="systems-intro" aria-label="Следующий шаг подбора">
              <Image src="/media/cinema-room.webp" alt="" fill unoptimized />
              <p>{!room ? "Начните с размеров комнаты." : !scheme ? "Выберите схему звука." : "Укажите верхнюю границу бюджета."}</p>
            </section>
          ) : (
            <section className="system-offers" aria-labelledby="system-results">
              <div className="system-results-heading">
                <h2 id="system-results">Подходящие системы</h2>
                <span aria-live="polite">{matching.length} шт.</span>
              </div>
              {matching.length === 0 && <p className="panel setup-panel">Для этих параметров систем пока нет. Измените бюджет или схему.</p>}
              {matching.map((offer) => (
                <article className="panel system-offer" key={offer.id}>
                  <div>
                    <div className="system-metadata">
                      <span>{offer.scheme}</span>
                      <span>{areaFormat.format(offer.minArea / 100)}–{areaFormat.format(offer.maxArea / 100)} м²</span>
                      {offer.sessionOnly && <span>Ваша демо-сессия</span>}
                    </div>
                    <h3>{offer.name}</h3>
                    {offer.description && <p>{offer.description}</p>}
                  </div>
                  <div className="system-offer-action">
                    <strong>{formatMoney(offer.total)}</strong>
                    <Link className="button button-secondary"
                      aria-label={"Открыть в 3D " + offer.name}
                      href={"/systems/" + offer.id + "?" + systemSearchQuery(room!, scheme, budget)}>Открыть в 3D</Link>
                  </div>
                </article>
              ))}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
