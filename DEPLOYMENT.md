# Deploying PostPilot

This guide takes PostPilot from "runs locally" to "live in production." It
covers the environment checklist, the external services you need to provision,
two deployment paths, and the LinkedIn/Meta app-review process - the real gate
on publishing to live accounts.

> **The product runs in demo/dry-run mode until each integration is configured.**
> Every external dependency (database, Redis, storage, Stripe, Claude, email,
> the social platforms) degrades gracefully when its credentials are absent, so
> you can deploy first and switch integrations on one at a time.

---

## 1. Architecture in production

```
                    ┌─────────────┐     ┌──────────────┐
   Browser ───────▶ │   app       │────▶│  PostgreSQL  │  (managed)
                    │ (next start)│     └──────────────┘
                    │             │────▶┌──────────────┐
                    └─────────────┘     │    Redis     │  (managed)
                            │           └──────────────┘
                    ┌───────┴──────┐           ▲
                    │   worker     │───────────┘
                    │ (BullMQ)     │     ┌──────────────┐
                    └──────────────┘────▶│  S3 / R2     │  (media)
                                         └──────────────┘
   External: Stripe · Anthropic (Claude) · SMTP · LinkedIn · Meta
```

You run **two processes from one image**: the web app and the worker. They
share Postgres and Redis. The worker handles scheduled publishing, OAuth token
refresh, and analytics sync.

---

## 2. Environment checklist

Copy `.env.example` to `.env.production` and fill these in.

### Required

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (managed instance in prod) |
| `REDIS_URL` | Redis connection string |
| `APP_URL` | Public base URL, e.g. `https://app.yourdomain.com` (used for OAuth redirect URIs, email links, Stripe return URLs) |
| `TOKEN_ENCRYPTION_KEY` | 32-byte hex key encrypting OAuth tokens at rest |
| `CRON_SECRET` | Bearer secret protecting `/api/cron/*` |

Generate the two secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # TOKEN_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"  # CRON_SECRET
```

> ⚠️ **Never change `TOKEN_ENCRYPTION_KEY` after accounts are connected** - it
> would make every stored token undecryptable and force all users to reconnect.

### Integrations (each optional; omit to run that piece in demo mode)

| Variable(s) | Enables | Where to get it |
| --- | --- | --- |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` | Media uploads to S3/R2 | AWS S3 or Cloudflare R2 |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_AGENCY` | Real billing | Stripe dashboard |
| `ANTHROPIC_API_KEY`, `AI_MODEL` | AI drafting via Claude | console.anthropic.com |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Real email | Any SMTP provider (SES, Postmark, Resend SMTP…) |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | LinkedIn publishing | LinkedIn developer portal |
| `META_APP_ID`, `META_APP_SECRET` | Instagram publishing | Meta developer portal |
| `XQUIK_API_KEY`, `XQUIK_ACCOUNT` | X publishing | Xquik dashboard |
| `XQUIK_BASE_URL` | Optional Xquik API base URL | Defaults to `https://xquik.com` |

Xquik is an independent third-party service. Not affiliated with X Corp.
"Twitter" and "X" are trademarks of X Corp.

---

## 3. Provision external services

1. **Postgres** - Supabase, Neon, or RDS. Copy the connection string into
   `DATABASE_URL`. Run migrations with `npm run db:deploy` (the compose app
   container does this automatically on start).
2. **Redis** - Upstash, ElastiCache, or Redis Cloud. Set `REDIS_URL`.
3. **Object storage** - create an S3 bucket or Cloudflare R2 bucket.
   - Make objects publicly readable (bucket policy or, for R2, a public bucket /
     custom domain). Instagram **requires** a publicly reachable media URL.
   - Set `S3_PUBLIC_URL` to that public base (e.g. the CDN/custom domain).
   - For R2, set `S3_ENDPOINT` to `https://<accountid>.r2.cloudflarestorage.com`
     and `S3_REGION=auto`.
4. **Stripe** - create the Pro and Agency products/prices, copy the price IDs.
   Add a webhook endpoint pointing at `${APP_URL}/api/webhooks/stripe` and copy
   its signing secret into `STRIPE_WEBHOOK_SECRET`.
5. **Anthropic** - create an API key. Keep `AI_MODEL=claude-opus-4-8` unless you
   have a reason to change tiers.
6. **SMTP** - any provider. Verify your sending domain (SPF/DKIM) to avoid spam
   foldering.

---

## 4. Deploy

### Option A - Docker Compose (single VPS)

Self-contained: app, worker, Postgres, and Redis on one host.

```bash
cp .env.example .env.production         # fill in secrets
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

The app container runs `prisma migrate deploy` on start, then `next start`. Put
a reverse proxy (Caddy/Nginx/Traefik) in front for TLS, terminating at
`app:3000`. For real scale, point `DATABASE_URL`/`REDIS_URL` at managed services
instead of the bundled containers and remove those services from the compose.

### Option B - Vercel (web) + worker host

- **Web app → Vercel.** Import the repo; set all env vars in the project
  settings. Vercel runs `next build` and serves the app.
- **Database/Redis → managed** (Neon + Upstash pair well with Vercel).
- **Migrations:** run `npm run db:deploy` from CI on deploy.
- **Background work:** Vercel is serverless (no always-on worker), so either:
  - Run **one worker process** on a small always-on host (Railway/Render/Fly/a
    tiny VM): `npm run worker`. This is the recommended path - it gives you
    BullMQ delayed jobs, retries, and the repeatable refresh/analytics jobs.
  - **Or** skip the worker and drive everything with **Vercel Cron**: schedule
    `POST ${APP_URL}/api/cron/publish` every minute and
    `POST ${APP_URL}/api/cron/maintenance` every 15 minutes, sending
    `Authorization: Bearer $CRON_SECRET`. This works because the publish/refresh/
    analytics engines are exposed over HTTP too - but it polls rather than
    firing jobs at the exact scheduled second.

---

## 5. Background jobs

Whichever path you choose, these must run:

| Job | Cadence | Worker | HTTP equivalent |
| --- | --- | --- | --- |
| Publish due posts | per-minute / on schedule | `publish-post` + `reconcile` | `POST /api/cron/publish` |
| Refresh OAuth tokens | hourly | `refresh-tokens` | `POST /api/cron/maintenance` |
| Sync analytics | 15 min | `sync-analytics` | `POST /api/cron/maintenance` |

Run the worker **or** wire the HTTP endpoints to a scheduler - not both.

---

## 6. Platform app review (the real launch gate)

Publishing to live accounts requires approved apps. Apply early - review can
take days to weeks. Until approved, connecting accounts uses the demo path and
publishing is dry-run.

### LinkedIn

1. Create an app at https://www.linkedin.com/developers/apps.
2. Request the **Sign In with LinkedIn using OpenID Connect** and **Share on
   LinkedIn** products. For posting to Company Pages, request **Community
   Management API**.
3. Add the OAuth redirect URL: `${APP_URL}/api/oauth/linkedin/callback`.
4. Scopes used: `openid profile w_member_social`.
5. Set `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`.

### Instagram (via Meta)

1. Create an app at https://developers.facebook.com/apps.
2. Add the **Instagram Graph API** and **Facebook Login** products.
3. The target account must be an Instagram **Business or Creator** account
   linked to a Facebook Page (personal accounts can't publish via API).
4. Add the OAuth redirect URL: `${APP_URL}/api/oauth/instagram/callback`.
5. Permissions used: `instagram_basic`, `instagram_content_publish`,
   `pages_show_list`. These require **App Review** with a screencast.
6. Set `META_APP_ID` / `META_APP_SECRET`.

Once credentials are present, the connect flows and publish adapters
automatically switch from demo/dry-run to the real APIs.

---

## 7. Post-deploy smoke test

```bash
# App is up
curl -I ${APP_URL}/login

# Cron auth works (expect 401 without the secret, 200 with it)
curl -s -o /dev/null -w "%{http_code}\n" -X POST ${APP_URL}/api/cron/publish
curl -s -X POST ${APP_URL}/api/cron/publish -H "Authorization: Bearer $CRON_SECRET"
```

Then in the UI: sign up, verify the email arrives, connect an account, schedule
a post, and confirm the worker logs it publishing.

---

## 8. Security notes

- Tokens are encrypted at rest (AES-256-GCM); keep `TOKEN_ENCRYPTION_KEY` in a
  secrets manager, not in the repo.
- `/api/cron/*` and `/api/webhooks/stripe` are the only unauthenticated-by-user
  endpoints - the former require `CRON_SECRET`, the latter verifies the Stripe
  signature. Don't expose the worker or DB ports publicly.
- Run the app behind TLS. Session cookies are `Secure` in production
  (`NODE_ENV=production`).
- Scope S3 credentials to the single bucket; scope the bucket's public access to
  read-only on the `uploads/` prefix.
