# PolyTalk

Speak your language. Share your world.

**M0 / partial M1: simulated conversation preview.** Optional Clerk sign-in scaffolding is present but untested with credentials. There are no real matches, calls, moderation or safety reporting. Azure adapters are not connected to the app. This is not ready for public use. See [audit and next steps](docs/plan.md) and [architecture and security notes](docs/architecture.md). The attached reference drafts are preserved in `docs/reference/`; the current user brief takes precedence.

## Run the demo

Requires Node.js 20.9+ (Node 22 recommended) and npm. No database or credentials are needed for the demo.

```sh
npm ci
npm run dev
# Open http://localhost:3000
```

The demo stores choices in component state only, doesn't request microphone permissions, and resets when refreshed. Example languages are not a claim of provider support. Privacy, terms and guidelines are drafts for review, not legal advice.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright requires a browser download. The current environment lacks it, so the browser smoke test has **not** run successfully. No accessibility audit or real-device testing has been completed.

## Docker PostgreSQL (local development)

Install Docker Desktop or Docker Engine with Compose. Copy `.env.example` to `.env`; replace the local placeholder password in both `POSTGRES_PASSWORD` and `DATABASE_URL` (URL-encode special characters in the URL). Do not share or commit `.env`.

```sh
cp .env.example .env
# Edit .env locally before starting; use a disposable local database only.
docker compose up -d postgres
npm run db:generate
npm run db:migrate
```

Docker binds PostgreSQL to `127.0.0.1:5432` and uses a named volume. `docker compose stop` stops it without removing data. No Docker executable is available in this environment, so this setup has not been run here. Prisma's engine download was also blocked; migrations were exercised with PGlite, not Prisma against PostgreSQL. Before storing any real data validate the migrations and schema, authorization and retention.

## Clerk sign-in (development integration)

Create a Clerk development application and put its publishable and secret keys in `.env`. In Clerk's dashboard configure **email verification link** for both sign-up verification and sign-in; require verified email, disable unwanted methods, and retain same-browser link protection. See [Clerk sign-in options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options) and [email link protection](https://clerk.com/docs/guides/secure/best-practices/protect-email-links). Configure the permitted local/preview origins in Clerk as appropriate. Restart the dev server; `NEXT_PUBLIC_` variables are embedded at build time, so rebuild after changing the publishable key for a production build.

`/sign-in`, `/sign-up`, and `/account` use Clerk when both keys exist; without them, they show an unavailable state. Signing in only creates a Clerk session: there is no local user sync, age gate, profile, deletion process, suspension enforcement, protected APIs or matching access. Do not use this with real users yet. We could not test an actual email link without a Clerk instance. Check Clerk's current account-enumeration protections and rate-limit settings before pilot. `lib/auth.ts` remains an unused legacy disabled interface, not the Clerk session integration.

## LiveKit and Azure integrations

`.env.example` lists server-only LiveKit and Azure settings. No browser routes expose them. `lib/server/providers/livekit.ts` has a server-side connectivity primitive but **no room-token endpoint, media routing or calling**. `speech.ts` contains experimental single-utterance PCM recognition/synthesis primitives, not a streaming worker. `translator.ts` implements the Azure global text-translation request, tested with mocked responses; custom/regional endpoints are not yet supported. These primitives are not wired to the demo and none have been tested with real providers. No language pair is enabled, and no claims of regional availability, privacy terms or latency are made. Never paste credentials into chat.

## Current checks and risks

Lint, TypeScript, nine embedded/unit tests and production build passed; one real-PostgreSQL test was skipped. Basic no-credentials HTTP requests to home, sign-in and account returned 200. Playwright was blocked by a missing Chromium binary. `npm audit` reports four high findings through Prisma's dependencies. Review and remediate before any deployment. No configured Clerk, Docker, real-provider, real PostgreSQL concurrency, security, accessibility or two-browser calling tests have been run. No push or deployment was performed.

## Matching domain (not connected to the demo)

A server-only, PostgreSQL-oriented matching service now exists in `lib/server/matching.ts`. It can join/cancel a queue, check status, match mutual language/topic preferences, exclude either-direction blocks and inactive users, and end a call idempotently. A database lock serializes participating writes, and a partial unique index backs up the one-active-call invariant. It is **not an API** and must not be exposed until real authentication, authorization, rate limiting, moderation, profile validation and lifecycle cleanup exist. Its user ID arguments are trusted internal identities, never proof of identity. `block` is a domain building block, not a complete report/block safety flow or a way to end a call.

`npm test` applies both migrations to an embedded PGlite database and tests the matching logic, including simultaneous promises. PGlite uses one embedded database and does not establish the behavior of independent networked PostgreSQL connections. An additional test uses multiple real PostgreSQL connections and is skipped unless explicitly configured. To run it against a **disposable test database**, use:

```sh
TEST_DATABASE_URL='postgresql://.../disposable_test_database' npm test
```

The test creates and drops a uniquely named temporary schema in that database. Never point it at production. That test has not been run here. The migration still needs validation with Prisma tooling and real PostgreSQL. In particular, Prisma does not model the partial index: do not remove it during future schema changes.
