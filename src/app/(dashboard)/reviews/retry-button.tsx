"use client";

import { useActionState } from "react";
import { retryReviewAction } from "@/app/actions";

export function RetryButton({ id }: { id: string }) {
  const [error, action, pending] = useActionState(retryReviewAction, "");
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button className="button" disabled={pending} type="submit">
        {pending ? "Retrying…" : "Retry"}
      </button>
      {error && !pending && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}
