import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "InOutcome", template: "%s · InOutcome" },
  description: "A private, LINE-powered UOB spending tracker.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
