import Link from "next/link";

export default function NotFound() {
  return <main className="signin"><section className="signin-card surface"><p className="eyebrow">Not found</p><h1>Nothing here.</h1><p className="subtitle">The transaction may have been deleted.</p><Link className="button" href="/">Back to overview</Link></section></main>;
}
