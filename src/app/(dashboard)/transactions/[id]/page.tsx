import { notFound } from "next/navigation";
import { ArrowLeft, CreditCard, Fingerprint, ReceiptText, Tags } from "lucide-react";
import Link from "next/link";
import { getTransaction } from "@/modules/dashboard/queries";
import { prisma } from "@/lib/prisma";
import { saveMerchantRuleAction, setTransactionPaymentAction, updateTransactionAction } from "@/app/actions";
import { expenseEffect, formatBaht } from "@/modules/uob/format";

export const dynamic = "force-dynamic";

export default async function TransactionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [transaction, categories] = await Promise.all([
    getTransaction(id),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!transaction) notFound();
  const effect = expenseEffect(transaction.type, transaction.amountMinor);

  return (
    <>
      <header className="topbar">
        <div><Link href="/transactions" className="text-link"><ArrowLeft size={14} /> Transactions</Link><p className="eyebrow" style={{ marginTop: 18 }}>Transaction detail</p><h1>{transaction.merchant.displayName}</h1><p className="subtitle">{formatBaht(effect, true)} · {transaction.occurredOn.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}</p></div>
      </header>
      <section className="detail-grid">
        <div className="stack">
          <article className="surface panel">
            <div className="panel-head"><h2><ReceiptText size={18} /> Review transaction</h2><span className={`badge ${transaction.status.toLowerCase()}`}>{transaction.status}</span></div>
            <form action={updateTransactionAction}>
              <input type="hidden" name="id" value={transaction.id} />
              <div className="form-grid">
                <div className="field"><label htmlFor="categoryId">Category</label><select id="categoryId" name="categoryId" defaultValue={transaction.categoryId}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
                <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={transaction.status}><option value="PROVISIONAL">Provisional</option><option value="CONFIRMED">Confirmed</option><option value="IGNORED">Ignored</option></select></div>
                <div className="field full"><label htmlFor="note">What was this purchase?</label><textarea id="note" name="note" defaultValue={transaction.note ?? ""} placeholder="Optional personal note" maxLength={300} /></div>
              </div>
              <div className="form-actions"><button className="button" type="submit">Save transaction</button></div>
            </form>
          </article>

          <article className="surface panel" id="alias">
            <div className="panel-head"><h2><Tags size={18} /> Remember this merchant</h2></div>
            <p className="muted">Create an exact rule for <strong>{transaction.merchantKey}</strong>. It changes this transaction and future matches only.</p>
            <form action={saveMerchantRuleAction}>
              <input type="hidden" name="transactionId" value={transaction.id} />
              <div className="form-grid">
                <div className="field"><label htmlFor="displayName">Display alias</label><input id="displayName" name="displayName" required defaultValue={transaction.appliedRule ? transaction.merchant.displayName : ""} placeholder="e.g. Grab" maxLength={80} /></div>
                <div className="field"><label htmlFor="defaultCategoryId">Default category</label><select id="defaultCategoryId" name="defaultCategoryId" defaultValue={transaction.appliedRule?.defaultCategoryId ?? ""}><option value="">Do not assume</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
                <div className="field full"><label htmlFor="defaultNote">Default purchase label</label><input id="defaultNote" name="defaultNote" defaultValue={transaction.appliedRule?.defaultNote ?? ""} placeholder="Optional—leave blank for multi-purpose merchants" maxLength={200} /></div>
              </div>
              <div className="form-actions"><button className="button secondary" type="submit">Save exact-match alias</button></div>
            </form>
          </article>
        </div>

        <aside className="stack">
          <article className="surface panel">
            <div className="panel-head">
              <h2><CreditCard size={18} /> Card bill</h2>
              <span className={`badge ${transaction.paidAt ? "paid" : "unpaid"}`}>{transaction.paidAt ? "Paid" : "Unpaid"}</span>
            </div>
            <p className="muted">
              {transaction.paidAt
                ? `Marked paid on ${transaction.paidAt.toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Asia/Bangkok" })}.`
                : "This transaction is included in the unpaid card balance."}
            </p>
            <form action={setTransactionPaymentAction}>
              <input type="hidden" name="id" value={transaction.id} />
              <input type="hidden" name="paid" value={transaction.paidAt ? "false" : "true"} />
              <button className={`button ${transaction.paidAt ? "secondary" : ""}`} type="submit">
                {transaction.paidAt ? "Mark as unpaid" : "Mark as paid"}
              </button>
            </form>
          </article>
          <article className="surface panel">
            <div className="panel-head"><h2><Fingerprint size={18} /> Source trace</h2></div>
            <dl className="data-list">
              <div className="data-row"><dt>Original merchant</dt><dd>{transaction.merchantRaw}</dd></div>
              <div className="data-row"><dt>Card</dt><dd>UOB •••• {transaction.account.cardLast4}</dd></div>
              <div className="data-row"><dt>Available credit</dt><dd>{transaction.availableCreditMinor === null ? "Not provided" : formatBaht(transaction.availableCreditMinor)}</dd></div>
              <div className="data-row"><dt>Confidence</dt><dd>{Math.round(transaction.parserConfidence * 100)}%</dd></div>
              <div className="data-row"><dt>Raw event</dt><dd>{transaction.rawEvent.webhookEventId}</dd></div>
            </dl>
          </article>
          <article className="surface panel">
            <h2>Original message</h2>
            <pre className="raw">{transaction.rawEvent.rawText ?? JSON.stringify(transaction.rawEvent.rawPayload, null, 2)}</pre>
          </article>
        </aside>
      </section>
    </>
  );
}
