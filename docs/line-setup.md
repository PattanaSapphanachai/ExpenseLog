# LINE Official Account setup

LINE no longer creates Messaging API channels directly in the Developers Console. Create a LINE Official Account first, then enable Messaging API for it from Official Account Manager. Follow LINE's current [Messaging API getting-started guide](https://developers.line.biz/en/docs/messaging-api/getting-started/).

## 1. Create and configure the channel

1. Create a personal LINE Official Account and enable Messaging API.
2. In LINE Developers Console, open its Messaging API channel.
3. Copy the channel secret from **Basic settings** into `LINE_CHANNEL_SECRET`.
4. Issue a channel access token and store it as `LINE_CHANNEL_ACCESS_TOKEN`.
5. Add the OA as a friend from your personal LINE account.
6. Disable greeting and auto-reply messages in Official Account Manager so they do not compete with InOutcome replies.

Do not commit or share the secret or access token.

## 2. Find your allowlisted user ID

Deploy the application first, temporarily configure a known placeholder for `LINE_ALLOWED_USER_ID`, and forward a harmless test message. Inspect the authenticated webhook only in a secure environment to obtain `source.userId`, then set that exact value in Vercel and redeploy. Do not add it to application logs or screenshots.

Alternatively, use LINE's documented profile/user-ID tooling while signed into the provider that owns the Messaging API channel.

## 3. Register the webhook

1. Set the Webhook URL to `https://YOUR_APP/api/webhooks/line`.
2. Click **Verify**. LINE sends an authenticated payload whose `events` array is empty; InOutcome responds `200`.
3. Turn **Use webhook** on.
4. Forward one of the real bilingual UOB alerts to the OA.
5. Confirm that the bot replies and that the dashboard contains exactly one provisional transaction.
6. Select several UOB messages and forward them together. LINE may deliver one request containing several events or several consecutive requests; InOutcome supports both.

The webhook verifies HMAC-SHA256 against the untouched UTF-8 request body before parsing, as required by LINE's [signature-verification guide](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/). Sanitized webhook fixtures must use synthetic test secrets; a sanitized body will not match the production signature.

## 4. Expected first capture

The supplied parser tests assume a text event whose `message.text` contains the Thai and English paragraphs together. If real forwarding produces a different structure, save a sanitized fixture containing:

- Event type and `message.type`
- Exact text with line breaks and Unicode spaces intact
- `webhookEventId`, timestamp shape, and delivery context

Remove destination IDs, user IDs, reply tokens, and message IDs before sharing the fixture. Do not change production parsing until the sanitized fixture has a regression test.
