# Free-tier deployment

The intended personal deployment is a private GitHub repository, Vercel Hobby, and Supabase Free. All three are best-effort services whose limits and availability can change; InOutcome does not assume an SLA.

## Supabase PostgreSQL

1. Create one Supabase project in a region near the Vercel function region.
2. Create a dedicated Prisma database user as described in Supabase's [Prisma guide](https://supabase.com/docs/guides/database/prisma).
3. In **Connect**, copy the Supavisor **transaction pooler** string (port `6543`) to `DATABASE_URL`, adding `pgbouncer=true&connection_limit=1`.
4. Copy the Supavisor **session pooler** string (port `5432`) to `DIRECT_URL` for migrations.
4. From a trusted local checkout with production environment variables loaded, run:

   ```bash
   pnpm prisma:generate
   pnpm db:migrate
   pnpm db:seed
   ```

Supabase Free has a 500 MB database limit, no automatic backups, and may pause a project after low activity. InOutcome uses three small daily Vercel cron calls to `SELECT 1`; this reduces the risk of pausing but is not a guarantee. Keep personal exports and run `supabase db dump` periodically, as [Supabase recommends for free projects](https://supabase.com/docs/guides/platform/backups).

## GitHub OAuth

1. Create a GitHub OAuth App with the Vercel production URL as the homepage.
2. Set its callback URL to `https://YOUR_APP/api/auth/callback/github`.
3. Store the client ID and client secret in Vercel.
4. Find your immutable numeric GitHub user ID and set `GITHUB_ALLOWED_USER_ID`. A username or email is not accepted because either can change.

Preview deployments need their own callback URL or should remain inaccessible. Never broaden the GitHub allowlist to make preview authentication easier.

## GitHub and Vercel

1. Create a **private** GitHub repository, push this project, and protect `main` with the included CI workflow.
2. Import that repository as a Next.js project using pnpm in Vercel.
2. Add every variable from `.env.example` to the Production environment.
3. Set `APP_URL` to the final HTTPS origin.
4. Deploy and verify `GET /api/health` returns only `{ "status": "ok", "service": "inoutcome" }`.
5. Apply and seed the production database.
6. Set `CRON_SECRET` to a random value of at least 16 characters. Vercel sends it as a Bearer token to the configured keepalive jobs.
7. Complete the LINE configuration in `docs/line-setup.md`.

Vercel Hobby is restricted to personal/non-commercial use, which matches this service. If the project ever becomes public or commercial, create a separate service and revisit authentication, tenancy, privacy, backups, and billing instead of expanding this deployment.

## Operational checks

- If LINE retries a failed delivery, the same `webhookEventId` cannot create another transaction.
- A failed bot reply causes a non-2xx response so LINE can retry; a successful recorded reply is not resent.
- Do not add request-body logging, analytics SDKs, or log drains containing financial content.
- Check free-tier usage periodically. The included keepalive is an authenticated application query intended to reduce accidental project pausing; it is not a substitute for backups or monitoring.
