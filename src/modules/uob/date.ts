const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

function dateOnlyUtc(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function inferBangkokYear(day: number, month: number, receivedAt: Date): Date | null {
  const bangkokNow = new Date(receivedAt.getTime() + BANGKOK_OFFSET_MS);
  const receivedDateUtc = Date.UTC(
    bangkokNow.getUTCFullYear(),
    bangkokNow.getUTCMonth(),
    bangkokNow.getUTCDate(),
  );

  const candidates = [
    bangkokNow.getUTCFullYear() - 1,
    bangkokNow.getUTCFullYear(),
    bangkokNow.getUTCFullYear() + 1,
  ]
    .map((year) => dateOnlyUtc(year, month, day))
    .filter((value): value is Date => value !== null);

  return (
    candidates.sort(
      (a, b) =>
        Math.abs(a.getTime() - receivedDateUtc) - Math.abs(b.getTime() - receivedDateUtc),
    )[0] ?? null
  );
}
