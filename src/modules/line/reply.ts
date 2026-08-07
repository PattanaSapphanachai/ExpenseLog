import type { LineTextMessage } from "./types";

export async function sendLineReply(
  replyToken: string,
  messages: LineTextMessage[],
  channelAccessToken: string,
): Promise<void> {
  const response = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${channelAccessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ replyToken, messages: messages.slice(0, 5) }),
  });

  if (!response.ok) {
    throw new Error(`LINE reply failed with status ${response.status}`);
  }
}
