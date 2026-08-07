export interface LineSource {
  type: string;
  userId?: string;
}

export interface LineMessageEvent {
  type: "message";
  webhookEventId?: string;
  replyToken?: string;
  timestamp?: number;
  source: LineSource;
  deliveryContext?: { isRedelivery?: boolean };
  message: {
    id?: string;
    type: string;
    text?: string;
  };
}

export interface LinePostbackEvent {
  type: "postback";
  webhookEventId?: string;
  replyToken?: string;
  timestamp?: number;
  source: LineSource;
  postback: { data: string };
}

export type LineEvent = LineMessageEvent | LinePostbackEvent | {
  type: string;
  webhookEventId?: string;
  replyToken?: string;
  timestamp?: number;
  source?: LineSource;
  [key: string]: unknown;
};

export interface LineWebhookBody {
  destination?: string;
  events: LineEvent[];
}

export interface LineTextMessage {
  type: "text";
  text: string;
  quickReply?: {
    items: Array<{
      type: "action";
      action:
        | { type: "postback"; label: string; data: string; displayText?: string }
        | { type: "uri"; label: string; uri: string };
    }>;
  };
}
