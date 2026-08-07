"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleDollarSign, LayoutDashboard, ListChecks, ReceiptText, Settings, Tags } from "lucide-react";

const links = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ReceiptText },
  { href: "/reviews", label: "Review", icon: ListChecks },
  { href: "/rules", label: "Aliases", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavigationLinks() {
  const pathname = usePathname();
  return links.map(({ href, label, icon: Icon }) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link key={href} href={href} className={`nav-link ${active ? "active" : ""}`}>
        <Icon size={18} strokeWidth={2.2} />
        <span>{label}</span>
      </Link>
    );
  });
}

export function AppNavigation() {
  return (
    <>
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark"><CircleDollarSign size={22} /></span>
          InOutcome
        </Link>
        <nav className="nav"><NavigationLinks /></nav>
        <p className="sidebar-foot">Private by design.<br />UOB alerts in, clarity out.</p>
      </aside>
      <nav className="mobile-nav" aria-label="Primary navigation"><NavigationLinks /></nav>
    </>
  );
}
