import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoomPanel } from "@/components/room-panel";
import { QuoteSummary } from "@/components/quote-summary";
import { SiteHeader } from "@/components/site-header";
import { formatMeters, formatMoney } from "@/domain/configurator";
import { getStore } from "@/server/runtime";

export const metadata: Metadata = { title: "Сохранённая сборка", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BuildPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const build = await getStore().readBuild(token);
  if (!build) notFound();

  const { configuration, kitName, quote, expiresAt, visualKitId } = build;
  const date = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "UTC" }).format(new Date(expiresAt));

  return (
    <>
      <SiteHeader>
        <Link className="button button-secondary" href={visualKitId ? "/systems" : "/"}>
          {visualKitId ? "Подобрать систему" : "Собрать новый комплект"}
        </Link>
      </SiteHeader>
      <main className="workspace">
        <div className="heading">
          <h1>Сохранённая сборка</h1>
          <p>Комплектация и цены на момент сохранения.</p>
        </div>
        <div className="workspace-grid saved-grid">
          <section className="panel setup-panel" aria-labelledby="saved-params">
            <h2 id="saved-params">Параметры</h2>
            <dl className="saved-specs">
              <div><dt>Схема</dt><dd>{configuration.scheme}</dd></div>
              <div><dt>Комната</dt><dd>{formatMeters(configuration.width)} × {formatMeters(configuration.depth)}</dd></div>
              <div><dt>{visualKitId ? "Система" : "Акустика"}</dt><dd>{kitName}</dd></div>
              <div><dt>Бюджет</dt><dd>{formatMoney(configuration.budget)}</dd></div>
            </dl>
            <p className="muted small">Ссылка действует до <time dateTime={expiresAt}>{date}</time>.</p>
          </section>
          <RoomPanel configuration={{ ...configuration, kitId: visualKitId ?? configuration.kitId }} />
          <QuoteSummary quote={quote} />
        </div>
      </main>
    </>
  );
}
