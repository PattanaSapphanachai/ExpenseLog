import { AppNavigation } from "@/components/navigation";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.githubId || session.user.githubId !== process.env.GITHUB_ALLOWED_USER_ID) {
    redirect("/signin");
  }
  return <div className="app-shell"><AppNavigation /><main className="main">{children}</main></div>;
}
