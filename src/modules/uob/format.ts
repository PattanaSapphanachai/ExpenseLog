import type { TransactionType } from "@prisma/client";

export function formatBaht(minor: number, signed = false): string {
  const value = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(minor) / 100);
  const sign = signed ? (minor >= 0 ? "+" : "-") : "";
  return `${sign}฿${value}`;
}

export function expenseEffect(type: TransactionType | "PURCHASE" | "CANCELLATION", amount: number) {
  return type === "PURCHASE" ? amount : -amount;
}

export function formatAlertDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
