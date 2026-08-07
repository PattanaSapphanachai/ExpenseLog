import { handleLineWebhook } from "@/modules/line/processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const result = await handleLineWebhook(rawBody, request.headers.get("x-line-signature"));
  return Response.json(result.body, { status: result.status });
}
