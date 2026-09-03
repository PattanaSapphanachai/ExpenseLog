import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Category, Merchant, Transaction } from "@prisma/client";
import { expenseEffect, formatBaht } from "@/modules/uob/format";

type RowTransaction = Transaction & { category: Category; merchant: Merchant };

export function TransactionRow({ transaction }: { transaction: RowTransaction }) {
  const effect = expenseEffect(transaction.type, transaction.amountMinor);
  return (
    <Link href={`/transactions/${transaction.id}`} className="transaction-row">
      <span className={`transaction-icon ${transaction.type === "CANCELLATION" ? "cancel" : ""}`}>
        {transaction.type === "PURCHASE" ? <ArrowUpRight size={19} /> : <ArrowDownLeft size={19} />}
      </span>
      <span>
        <strong>{transaction.merchant.displayName}</strong>
        <span className="transaction-meta">
          <span>{transaction.category.name}</span><span>·</span>
          <span>{transaction.occurredOn.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
        </span>
      </span>
      <span className={`transaction-amount ${effect < 0 ? "negative" : ""}`}>
        {formatBaht(effect, true)}
        <span className="transaction-badges">
          <span className={`badge ${transaction.status.toLowerCase()}`}>{transaction.status}</span>
          <span className={`badge ${transaction.paidAt ? "paid" : "unpaid"}`}>{transaction.paidAt ? "Paid" : "Unpaid"}</span>
        </span>
      </span>
    </Link>
  );
}
