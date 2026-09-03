type BillTransaction = {
  type: "PURCHASE" | "CANCELLATION";
  amountMinor: number;
};

export function calculateUnpaidTotal(transactions: BillTransaction[]) {
  return transactions.reduce(
    (total, transaction) => total + (transaction.type === "PURCHASE" ? transaction.amountMinor : -transaction.amountMinor),
    0,
  );
}
