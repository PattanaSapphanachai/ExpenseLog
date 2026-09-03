import Link from "next/link";
import { Filter, SearchX } from "lucide-react";
import { getTransactions } from "@/modules/dashboard/queries";
import { expenseEffect, formatBaht } from "@/modules/uob/format";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; type?: string; status?: string; category?: string }>;
}) {
  const filters = await searchParams;
  const { transactions, categories, range } = await getTransactions(filters);
  return (
    <>
      <header className="topbar">
        <div><p className="eyebrow">The full trail</p><h1>Transactions</h1><p className="subtitle">Provisional, confirmed, cancelled, or ignored—nothing disappears.</p></div>
      </header>
      <section className="surface panel">
        <form className="filters" method="get">
          <div className="field"><label htmlFor="month">Month</label><input id="month" name="month" type="month" defaultValue={range.selected} /></div>
          <div className="field"><label htmlFor="type">Type</label><select id="type" name="type" defaultValue={filters.type ?? ""}><option value="">All types</option><option value="PURCHASE">Purchase</option><option value="CANCELLATION">Cancellation</option></select></div>
          <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={filters.status ?? ""}><option value="">All statuses</option><option value="PROVISIONAL">Provisional</option><option value="CONFIRMED">Confirmed</option><option value="IGNORED">Ignored</option></select></div>
          <div className="field"><label htmlFor="category">Category</label><select id="category" name="category" defaultValue={filters.category ?? ""}><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
          <button className="button secondary" type="submit"><Filter size={16} /> Apply</button>
        </form>

        {transactions.length ? (
          <div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>Merchant</th><th>Category</th><th>Status</th><th>Payment</th><th>Effect</th></tr></thead>
            <tbody>{transactions.map((transaction) => {
              const effect = expenseEffect(transaction.type, transaction.amountMinor);
              return <tr key={transaction.id}>
                <td>{transaction.occurredOn.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</td>
                <td><Link className="text-link" href={`/transactions/${transaction.id}`}>{transaction.merchant.displayName}</Link><div className="muted">•••• {transaction.account.cardLast4}</div></td>
                <td>{transaction.category.name}</td>
                <td><span className={`badge ${transaction.status.toLowerCase()}`}>{transaction.status}</span></td>
                <td><span className={`badge ${transaction.paidAt ? "paid" : "unpaid"}`}>{transaction.paidAt ? "Paid" : "Unpaid"}</span></td>
                <td className={`transaction-amount ${effect < 0 ? "negative" : ""}`}>{formatBaht(effect, true)}</td>
              </tr>;
            })}</tbody>
          </table></div>
        ) : <div className="empty"><SearchX size={30} /><strong>No matching transactions</strong>Try a different month or remove a filter.</div>}
      </section>
    </>
  );
}
