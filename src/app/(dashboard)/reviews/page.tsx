import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { getOpenReviews } from "@/modules/dashboard/queries";
import { resolveReviewAction } from "@/app/actions";
import { RetryButton } from "./retry-button";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const reviews = await getOpenReviews();
  return (
    <>
      <header className="topbar"><div><p className="eyebrow">Human judgment</p><h1>Review queue</h1><p className="subtitle">Ambiguous alerts stay visible until you decide what they mean.</p></div></header>
      {reviews.length ? reviews.map((review) => (
        <article className="review-card surface" key={review.id}>
          <div className="panel-head"><div><span className="badge">{review.reason.replaceAll("_", " ")}</span><h3 style={{ marginTop: 9 }}>{review.transaction?.merchant.displayName ?? "Unrecognized LINE event"}</h3></div><time className="muted">{review.createdAt.toLocaleDateString("en-GB")}</time></div>
          <p className="muted">{review.rawEvent?.rawText ?? "This event did not contain supported text."}</p>
          <div className="form-actions">
            {!review.transaction && review.rawEvent?.rawText &&
              ["UNRECOGNIZED", "CONFLICT"].includes(review.rawEvent.parseStatus) &&
              <RetryButton id={review.id} />}
            {review.transaction && <Link className="button secondary" href={`/transactions/${review.transaction.id}`}>Open transaction</Link>}
            <form action={resolveReviewAction}><input type="hidden" name="id" value={review.id} /><button className="button ghost" type="submit">Dismiss review</button></form>
          </div>
        </article>
      )) : <section className="surface empty"><ClipboardCheck size={32} /><strong>All clear</strong>No alerts need your attention.</section>}
    </>
  );
}
