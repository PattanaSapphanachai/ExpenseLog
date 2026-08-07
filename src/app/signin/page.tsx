import { CircleDollarSign, Github } from "lucide-react";
import { signIn } from "@/auth";

export default function SignInPage() {
  return (
    <main className="signin">
      <section className="signin-card surface">
        <span className="brand-mark"><CircleDollarSign /></span>
        <p className="eyebrow">Personal finance, quietly handled</p>
        <h1>InOutcome</h1>
        <p className="subtitle">Your private UOB spending record, built from the LINE alerts you already receive.</p>
        <form action={async () => { "use server"; await signIn("github", { redirectTo: "/" }); }}>
          <button className="button" type="submit"><Github size={18} /> Continue with GitHub</button>
        </form>
      </section>
    </main>
  );
}
