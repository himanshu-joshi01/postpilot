# PostPilot

A social media scheduling SaaS scaffold - plan, schedule, and auto-publish
content to **LinkedIn**, **Instagram** and more from one dashboard.

This is a runnable end-to-end skeleton: a polished enterprise UI, a real data
model, OAuth connect flows, and a working publish pipeline (scheduler →
platform adapters). It runs locally with **zero external infrastructure**.

---

## Quick start

```bash
npm install
docker compose up -d   # start Postgres + Redis
npm run db:migrate     # apply migrations to Postgres
npm run db:seed        # load a demo workspace (1 org, 2 accounts, 8 posts)
npm run dev            # http://localhost:3000
```

In a second terminal, run the worker so scheduled posts get published:

```bash
npm run worker
```

Open **http://localhost:3000** for the marketing landing page, or jump
straight to **/dashboard**.

**Demo login:** `founder@acmestudio.co` / `demo12345` - or create a fresh
workspace at `/signup`.

---

## What's included

| Area | Status |
| --- | --- |
| Enterprise UI (dashboard, composer w/ live preview, calendar, accounts, analytics, settings) | ✅ Built |
| Marketing landing page | ✅ Built |
| Data model (Prisma + **Postgres**, real migrations) | ✅ Built |
| Post creation + fan-out to multiple accounts | ✅ Built |
| Per-platform validation (char limits, media requirements) | ✅ Built |
| **Job queue (BullMQ + Redis)** - delayed jobs, retries w/ backoff, reconcile sweep | ✅ Built |
| Publish pipeline (queue → adapters → status roll-up) | ✅ Built |
| LinkedIn + Instagram + X publish adapters | ✅ Built (real API calls + dry-run) |
| OAuth connect/callback flows | ✅ Built (+ demo-connect fallback) |
| Token encryption at rest (AES-256-GCM) | ✅ Built |
| Auth - email/password, server-side sessions, signup/login/logout | ✅ Built |
| **Email** - verification, password reset, publish-failure & token-expiry alerts | ✅ Built (SMTP, + console "dev outbox" without keys) |
| **Media storage** - image upload to S3 / Cloudflare R2, local-disk fallback | ✅ Built (pluggable; set `S3_*` for production) |
| **Billing (Stripe)** - Checkout, customer portal, webhooks, plan-limit enforcement | ✅ Built (+ demo mode without keys) |
| **AI drafting** - composer generates posts via the Claude API (structured output) | ✅ Built (+ template fallback without a key) |
| **OAuth token refresh** - proactive refresh before expiry; flags accounts needing reconnect | ✅ Built (hourly job + dry-run) |
| **Analytics sync** - pulls engagement metrics for published posts | ✅ Built (15-min job; real fetch when configured, simulated otherwise) |

---

## Architecture

```
Next.js app (App Router)
├─ UI (server components + a few client islands)
│   /dashboard  /composer  /calendar  /accounts  /analytics  /settings
├─ Auth (src/app/(auth)/*, src/lib/auth.ts)
│   email/password + server-side sessions (httpOnly cookie, hashed token)
│   /login  /signup  /forgot  /reset  + logout action
│   email verification + password reset via single-use hashed tokens
├─ Email (src/lib/email.ts)
│   transactional mail (nodemailer SMTP, console fallback) - verify, reset,
│   publish-failure and account-expiry alerts
├─ Route handlers (src/app/api/*)
│   /api/posts            create/list/update/delete posts
│   /api/accounts/[id]    disconnect an account
│   /api/upload           image upload (returns a public URL)
│   /api/oauth/[platform] connect + callback (real OAuth or demo)
│   /api/billing/*        Stripe checkout + customer portal
│   /api/webhooks/stripe  subscription state sync (signature-verified)
│   /api/ai/draft         generate a post with the Claude API
│   /api/auth/verify      confirm an email address (verification link)
│   /api/cron/publish     publish due posts (secret-protected)
│   /api/cron/maintenance refresh OAuth tokens + sync analytics (secret-protected)
├─ Domain (src/lib)
│   db.ts          Prisma client
│   crypto.ts      token encryption
│   platforms.ts   platform metadata + validation
│   platforms/*    publish adapters (linkedin, instagram) behind one interface
│   oauth.ts       authorize URLs + token exchange
│   publish.ts     the publish engine (shared by worker + cron route)
│   queries.ts     read helpers (org-scoped)
└─ worker/scheduler.ts  (BullMQ Worker)
    • publish-post jobs - fired at each post's scheduled time, 3× retry w/ backoff
    • reconcile job      - repeats every minute as a DB safety-net sweep
    • refresh-tokens job - hourly: refresh OAuth tokens before they expire
    • sync-analytics job - every 15 min: pull engagement metrics
```

**Why this shape:** each platform lives behind a small `PlatformAdapter`
interface, so a breaking API change on one network can't take down the others.
Posts are enqueued as **delayed BullMQ jobs** at schedule time (`src/lib/queue.ts`);
the worker publishes them with automatic retries. If Redis is briefly
unreachable when a post is created, it's still saved as `scheduled` and the
repeatable **reconcile** sweep (which reuses the same `publishDuePosts()` engine,
also exposed at `/api/cron/publish`) picks it up. Run multiple worker replicas to
scale - BullMQ guarantees each job runs once.

---

## Deploying

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the full guide. Quickest path -
build and run the whole stack (app + worker + Postgres + Redis) with Docker:

```bash
cp .env.example .env.production   # fill in secrets
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

The `Dockerfile` builds one image that runs both the web app (`npm start`) and
the worker (`npm run worker`); the app container applies migrations on start.

## Going to production

1. **Database** - runs on **Postgres** with real migrations. For prod, point
   `DATABASE_URL` at a managed instance (Supabase/Neon/RDS) and run
   `npm run db:deploy` (`prisma migrate deploy`). Local Postgres comes from
   `docker compose`.
2. **Auth** - email/password sessions are built (`src/lib/auth.ts`). Add SSO /
   social login by swapping this layer for Auth.js if you need it, and add
   email verification + password reset.
3. **Job queue** - built on **BullMQ + Redis** (`src/lib/queue.ts` +
   `worker/scheduler.ts`): delayed jobs, retries with backoff, a reconcile
   safety-net, and horizontal scaling via multiple worker replicas. For prod,
   point `REDIS_URL` at a managed Redis (Upstash/ElastiCache).
4. **Media** - pluggable storage is built (`src/lib/storage.ts`). Set `S3_*`
   (AWS S3 or Cloudflare R2 via `S3_ENDPOINT`) and a public `S3_PUBLIC_URL` to
   store uploads in object storage; without them it uses local disk. Production
   must use object storage - Instagram requires a publicly reachable media URL.
5. **Billing** - Stripe Checkout, customer portal, webhooks, and plan-limit
   enforcement are built (`src/lib/billing.ts`). Set `STRIPE_SECRET_KEY`,
   `STRIPE_WEBHOOK_SECRET`, and the `STRIPE_PRICE_*` ids to go live; without
   them it runs in demo mode (upgrades flip the plan, no charge). In dev,
   forward webhooks with `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.
6. **Platform app review** - the real gating factor. Apply early:
   - **LinkedIn**: create an app at developer.linkedin.com, request the
     *Share on LinkedIn* / *Community Management* products. Set
     `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`.
   - **Instagram**: create a Meta app, add *Instagram Graph API*, use a
     Business/Creator account linked to a Facebook Page. Set `META_APP_ID` /
     `META_APP_SECRET`.
   - **X**: connect the publishing account in Xquik, then set
     `XQUIK_API_KEY` and `XQUIK_ACCOUNT` (an `@username` or account ID).
     `XQUIK_BASE_URL` is optional and defaults to `https://xquik.com`.
     Xquik is an independent third-party service. Not affiliated with X Corp.
     "Twitter" and "X" are trademarks of X Corp.

   Redirect URI for each is `${APP_URL}/api/oauth/<platform>/callback`.

When credentials are present, the connect flow and adapters hit the real APIs.
When absent, the app uses **demo connect** and **dry-run publishing** so the
whole product is usable before app review completes.

---

## Environment variables

See `.env.example`. Generate a real token key with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Scripts

| Script | Purpose |
| --- | --- |
| `docker compose up -d` | Start Postgres + Redis |
| `npm run dev` | Start the app (Turbopack) |
| `npm run worker` | Start the BullMQ publishing worker |
| `npm run db:migrate` | Create/apply a dev migration |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:seed` | Load demo data |
| `npm run db:reset` | Wipe + reseed |
| `npm run db:studio` | Open Prisma Studio |
| `npm run build` | Production build |

---

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 ·
Prisma 6 · PostgreSQL · Redis + BullMQ · Stripe · Claude API
(`@anthropic-ai/sdk`) · Nodemailer · AWS SDK (S3/R2) · Docker Compose ·
lucide-react.
