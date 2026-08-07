import { Download, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { auth } from "@/auth";
import { deleteFinancialDataAction, signOutAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; deleted?: string }> }) {
  const [session, query] = await Promise.all([auth(), searchParams]);
  const recentAuth = Boolean(session?.user?.authenticatedAt && Date.now() - session.user.authenticatedAt < 5 * 60 * 1000);
  return (
    <>
      <header className="topbar"><div><p className="eyebrow">Private controls</p><h1>Settings</h1><p className="subtitle">Export what is yours, or erase it permanently.</p></div></header>
      <section className="detail-grid">
        <div className="stack">
          <article className="surface panel">
            <div className="panel-head"><h2><Download size={18} /> Export</h2></div>
            <p className="muted">JSON preserves raw events and ledger details. CSV is optimized for spreadsheets.</p>
            <div className="form-actions"><a className="button" href="/api/export/json">Download JSON</a><a className="button secondary" href="/api/export/csv">Download CSV</a></div>
          </article>
          <article className="surface panel danger-zone">
            <div className="panel-head"><h2><Trash2 size={18} /> Permanent deletion</h2></div>
            {query.deleted && <p className="notice">All financial data was deleted.</p>}
            {query.error === "reauth" && <p className="notice">Sign out and back in with GitHub, then return here within five minutes.</p>}
            {query.error === "confirmation" && <p className="notice">The confirmation phrase did not match.</p>}
            <p className="muted">Deletes alerts, transactions, aliases, reviews, ledger entries, and card accounts. Categories remain so the empty app is usable.</p>
            <form action={deleteFinancialDataAction}>
              <div className="field"><label htmlFor="confirmation">Type DELETE ALL DATA</label><input id="confirmation" name="confirmation" autoComplete="off" /></div>
              <div className="form-actions"><button className="button danger" type="submit" disabled={!recentAuth}>Delete all financial data</button></div>
            </form>
          </article>
        </div>
        <aside className="stack">
          <article className="surface panel">
            <div className="panel-head"><h2><ShieldCheck size={18} /> Signed in</h2></div>
            <p><strong>{session?.user?.name ?? "GitHub account"}</strong><br /><span className="muted">Only the configured numeric GitHub ID is accepted.</span></p>
            <form action={signOutAction}><button className="button ghost" type="submit"><LogOut size={16} /> Sign out</button></form>
          </article>
          <article className="surface panel"><h2>Service boundary</h2><p className="muted">InOutcome tracks UOB card purchases and cancellations from forwarded LINE alerts. It does not calculate income, cash on hand, or a reconciled statement balance.</p></article>
        </aside>
      </section>
    </>
  );
}
