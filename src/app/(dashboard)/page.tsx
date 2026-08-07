import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { TransactionRow } from "@/components/transaction-row";
import { getDashboardSummary } from "@/modules/dashboard/queries";
import { formatBaht } from "@/modules/uob/format";

export const dynamic = "force-dynamic";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const summary = await getDashboardSummary(month);
  const maxCategory = Math.max(1, ...summary.categories.map((category) => Math.max(0, category.amountMinor)));
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(summary.range.start);

  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">Monthly pulse</p>
          <h1>{monthLabel}</h1>
          <p className="subtitle">Every purchase and cancellation, with no spreadsheet guilt.</p>
        </div>
        <form className="field" method="get">
          <label htmlFor="month">Month</label>
          <input id="month" type="month" name="month" defaultValue={summary.range.selected} aria-label="Choose month" />
        </form>
      </header>

      <section className="metrics" aria-label="Monthly totals">
        <article className="metric surface" style={{ "--metric-tint": "#d5e9df" } as React.CSSProperties}>
          <span className="metric-label">Net spending</span>
          <strong className="metric-value">{formatBaht(summary.netMinor)}</strong>
          <p className="metric-note">Purchases minus cancellations</p>
        </article>
        <article className="metric surface" style={{ "--metric-tint": "#f4d9c9" } as React.CSSProperties}>
          <span className="metric-label">Gross purchases</span>
          <strong className="metric-value">{formatBaht(summary.grossMinor)}</strong>
          <p className="metric-note">Before money returned</p>
        </article>
        <article className="metric surface" style={{ "--metric-tint": "#dcead8" } as React.CSSProperties}>
          <span className="metric-label">Cancellations</span>
          <strong className="metric-value">-{formatBaht(summary.cancellationsMinor)}</strong>
          <p className="metric-note">Reduced from this month</p>
        </article>
        <article className="metric surface" style={{ "--metric-tint": "#f4e4bd" } as React.CSSProperties}>
          <span className="metric-label">Awaiting confirmation</span>
          <strong className="metric-value">{summary.provisionalCount}</strong>
          <p className="metric-note">of {summary.transactionCount} transactions</p>
        </article>
      </section>

      <section className="grid-main">
        <article className="surface panel">
          <div className="panel-head">
            <h2>Recent activity</h2>
            <Link className="text-link" href={`/transactions?month=${summary.range.selected}`}>View all <ArrowRight size={14} /></Link>
          </div>
          {summary.recent.length ? (
            <div className="transaction-list">{summary.recent.map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} />)}</div>
          ) : (
            <div className="empty"><CalendarDays size={28} /><strong>No spending yet</strong>Forward a UOB alert to your LINE OA and it will appear here.</div>
          )}
        </article>

        <article className="surface panel">
          <div className="panel-head"><h2>Net by category</h2></div>
          {summary.categories.length ? (
            <div className="category-bars">
              {summary.categories.map((category) => (
                <div key={category.name}>
                  <div className="bar-head"><span>{category.name}</span><span>{formatBaht(category.amountMinor)}</span></div>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(2, Math.max(0, category.amountMinor) / maxCategory * 100)}%`, background: category.color }} /></div>
                </div>
              ))}
            </div>
          ) : <div className="empty"><strong>Nothing to break down</strong>Categories fill in as alerts arrive.</div>}
        </article>
      </section>
    </>
  );
}
