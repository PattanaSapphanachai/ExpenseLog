import { Tags } from "lucide-react";
import { getRules } from "@/modules/dashboard/queries";
import { toggleRuleAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const rules = await getRules();
  return (
    <>
      <header className="topbar"><div><p className="eyebrow">Teach it once</p><h1>Merchant aliases</h1><p className="subtitle">Exact rules improve future alerts without rewriting history.</p></div></header>
      <section className="surface panel">
        {rules.length ? <div className="table-wrap"><table>
          <thead><tr><th>Incoming merchant</th><th>Display as</th><th>Default category</th><th>Default label</th><th>State</th></tr></thead>
          <tbody>{rules.map((rule) => <tr key={rule.id}>
            <td><code>{rule.matchKey}</code></td><td><strong>{rule.merchant.displayName}</strong></td><td>{rule.defaultCategory?.name ?? "No default"}</td><td>{rule.defaultNote ?? "—"}</td>
            <td><form action={toggleRuleAction}><input type="hidden" name="id" value={rule.id} /><input type="hidden" name="enabled" value={String(!rule.enabled)} /><button className={`button ${rule.enabled ? "ghost" : "secondary"}`} type="submit">{rule.enabled ? "Disable" : "Enable"}</button></form></td>
          </tr>)}</tbody>
        </table></div> : <div className="empty"><Tags size={32} /><strong>No aliases yet</strong>Open a transaction and choose “Remember this merchant.”</div>}
      </section>
    </>
  );
}
