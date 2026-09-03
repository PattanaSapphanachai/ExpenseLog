# InOutcome

InOutcome is a private spending tracker for UOB Thailand credit-card alerts that you manually forward to your own LINE Official Account. A deterministic parser records purchases as positive spending and cancellations as negative spending, then the mobile dashboard lets you confirm, categorize, annotate, and teach exact merchant aliases.

## What it does

- Validates LINE webhook signatures against the exact raw request body.
- Accepts only one configured LINE user ID.
- Handles one or many events in a LINE webhook and remains idempotent across retries.
- Parses the supplied bilingual Thai/English UOB purchase and cancellation formats.
- Preserves every authorized raw event before parsing.
- Creates balanced expense/liability ledger postings in integer satang.
- Shows gross purchases, cancellations, and net monthly spending.
- Tracks the all-time unpaid card balance and marks transactions paid individually or in bulk.
- Supports exact merchant aliases with optional category and purchase-label defaults.
- Provides authenticated JSON/CSV export and permanent financial-data deletion.

It deliberately does not support income, statements, PDFs, email, other banks, public users, or statement reconciliation.

## Local development

Requirements: Node.js 22+, pnpm, and Docker.

1. Copy `.env.example` to `.env.local` and set the secrets described below.
2. Start PostgreSQL with `docker compose up -d`.
3. For the bundled local database, use these two values:

   ```dotenv
   DATABASE_URL="postgresql://inoutcome:inoutcome@localhost:5432/inoutcome?schema=public"
   DIRECT_URL="postgresql://inoutcome:inoutcome@localhost:5432/inoutcome?schema=public"
   ```

4. Install and initialize:

   ```bash
   pnpm install
   pnpm prisma:generate
   pnpm db:migrate:dev
   pnpm db:seed
   pnpm dev
   ```

5. Open `http://localhost:3000`. GitHub OAuth requires a callback URL of `http://localhost:3000/api/auth/callback/github`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase Supavisor transaction-pooler URL or local PostgreSQL URL |
| `DIRECT_URL` | Supabase Supavisor session-pooler URL used by Prisma migrations |
| `AUTH_SECRET` | Random Auth.js signing secret |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | GitHub OAuth application credentials |
| `GITHUB_ALLOWED_USER_ID` | Immutable numeric ID of the only allowed GitHub user |
| `LINE_CHANNEL_SECRET` | Messaging API channel secret used only for signature validation |
| `LINE_CHANNEL_ACCESS_TOKEN` | Token used to send bot replies |
| `LINE_ALLOWED_USER_ID` | The only LINE user allowed to create or change records |
| `POSTBACK_HMAC_SECRET` | Separate secret signing Confirm/Category/Ignore postbacks |
| `CRON_SECRET` | Secret Vercel sends to the Supabase keepalive endpoint |
| `APP_URL` | Deployed application origin, without a trailing slash |
| `PARSER_CONFIDENCE_THRESHOLD` | Review threshold, default `0.90` |

Generate independent secrets rather than reusing a provider token. Never paste them into source code, issue reports, or webhook fixtures.

## Commands

- `pnpm test` — deterministic parser, signature, ledger, and reply tests
- `pnpm test:integration` — PostgreSQL tests when `TEST_DATABASE_URL` is set
- `pnpm test:e2e` — mobile Safari and desktop Chromium smoke tests
- `pnpm typecheck` — strict TypeScript validation
- `pnpm build` — production build

See [LINE setup](docs/line-setup.md), [free-tier deployment](docs/deployment.md), and [data handling](docs/data-management.md).
