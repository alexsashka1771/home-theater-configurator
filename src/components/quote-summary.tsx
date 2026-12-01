import type { ReactNode } from "react";
import { formatMoney, roleLabels, type Quote } from "@/domain/configurator";

function compatibilityText(issue: NonNullable<Quote["issue"]>) {
  if (issue.code === "sub-out") return "Для активного сабвуфера нужен отдельный выход.";
  return "Нужно " + issue.needed + " каналов усиления, у ресивера " + issue.available + ".";
}

export function QuoteSummary({ quote, children, loading = false }: {
  quote: Quote | null;
  children?: ReactNode;
  loading?: boolean;
}) {
  const compatible = quote && !quote.issue;
  return (
    <section className="panel quote-panel" aria-labelledby="quote-title" aria-busy={loading}>
      <div className="quote-head">
        <h2 id="quote-title">Ваш комплект</h2>
        <div className="total" data-testid="quote-total" aria-live="polite">
          {quote ? formatMoney(quote.total) : "—"}
        </div>
        {quote && (
          <div className={"budget-delta " + (quote.budgetDelta < 0 ? "over-budget" : "")}>
            <span>{quote.budgetDelta < 0 ? "Сверх бюджета" : quote.budgetDelta > 0 ? "Остаток бюджета" : "Ровно по бюджету"}</span>
            {quote.budgetDelta !== 0 && <span>{formatMoney(Math.abs(quote.budgetDelta))}</span>}
          </div>
        )}
      </div>
      <div className="quote-body">
        {compatible && <p className="compatibility good"><i aria-hidden="true" />Компоненты совместимы</p>}
        {quote?.issue && (
          <div className="compatibility issue" role="status">
            <strong>Ресивер не подходит</strong>
            <span>{compatibilityText(quote.issue)}</span>
          </div>
        )}
        {loading && <p className="muted small" role="status">Пересчитываем комплект…</p>}
        {quote && (
          <ul className="quote-lines" aria-label="Состав комплекта">
            {quote.lines.map((line) => (
              <li key={line.id}>
                <div>
                  <strong>{line.name}</strong>
                  <span title={line.roles.length ? line.roles.map((role) => roleLabels[role]).join(", ") : undefined}>
                    {!line.roles.length && "Ресивер · "}{line.quantity} × {formatMoney(line.price)}
                  </span>
                </div>
                <span className="line-price">{formatMoney(line.quantity * line.price)}</span>
              </li>
            ))}
          </ul>
        )}
        {children && <div className="quote-actions">{children}</div>}
      </div>
    </section>
  );
}
