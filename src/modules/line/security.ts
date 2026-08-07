import { createHmac, timingSafeEqual } from "node:crypto";

export function lineSignature(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("base64");
}

export function validateLineSignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(lineSignature(body, secret));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function postbackSignature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("base64url").slice(0, 20);
}

export function createPostbackData(
  action: string,
  transactionId: string,
  secret: string,
  extra?: string,
): string {
  const payload = [action, transactionId, extra ?? ""].join(":");
  return `${payload}:${postbackSignature(payload, secret)}`;
}

export function verifyPostbackData(
  data: string,
  secret: string,
): { action: string; transactionId: string; extra?: string } | null {
  const parts = data.split(":");
  if (parts.length !== 4) return null;
  const [action, transactionId, extra, signature] = parts;
  const payload = [action, transactionId, extra].join(":");
  const expected = Buffer.from(postbackSignature(payload, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  return { action, transactionId, extra: extra || undefined };
}
