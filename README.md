# PolyTalk

Speak your language. Share your world.

**Development application: real account/profile functionality, no simulated calls.** Optional Clerk sign-in is configured and the user reported it works locally; it has not been tested with credentials in the sandbox. There are no real matches, calls, moderation or safety reporting. Azure adapters are not connected to the app. This is not ready for public use. See [audit and next steps](docs/plan.md) and [architecture and security notes](docs/architecture.md). The attached reference drafts are preserved in `docs/reference/`; the current user brief takes precedence.

## Run the application

Requires Node.js 20.9+ (Node 22 recommended) and npm. The public landing page needs no database or credentials; account and profile functionality requires the configuration below.

```sh
npm ci
npm run dev
# Open http://localhost:3000
```

The landing page does not access the microphone or simulate a conversation. Language preferences are not a claim of provider support. Privacy, terms and guidelines are drafts for review, not legal advice.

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

Install Docker Desktop or Docker Engine with Compose. Copy `.env.example` to `.env` if it does not already exist; replace the local placeholder password in `POSTGRES_PASSWORD`, `DATABASE_URL`, and `DOCKER_DATABASE_URL` (URL-encode special characters in the URL). Do not share or commit `.env`.

```sh
cp .env.example .env
# Edit .env locally before starting; use a disposable local database only.
docker compose up -d postgres
npm run db:generate
npm run db:migrate
```

Docker binds PostgreSQL to `127.0.0.1:5432` and uses a named volume. `docker compose stop` stops it without removing data. No Docker executable is available in this environment, so this setup has not been run here. Prisma's engine download was also blocked; migrations were exercised with PGlite, not Prisma against PostgreSQL. Before storing any real data validate the migrations and schema, authorization and retention.

## Run the web app and database with Docker

This is a local evaluation setup, not a public deployment. Docker Desktop must be running and able to download images and npm packages. The Dockerfile and Compose configuration have **not been built or run in this sandbox**, which has no Docker or Docker Hub access.

1. If you do not already have a `.env` file, copy `.env.example` to `.env` (Windows Command Prompt: `copy .env.example .env`). Never overwrite an existing `.env` without backing it up.
2. Edit `.env` locally. Choose a URL-safe development password and put the same value in `POSTGRES_PASSWORD`, `DATABASE_URL` and `DOCKER_DATABASE_URL`. The host URL uses `localhost`; the Docker URL uses `postgres`. Configure your Clerk publishable and secret keys in `.env` for Docker. Compose does **not** automatically load Clerk's `.env.local`; leave that file untouched for local Node use. Don't share or commit either file. Other provider settings are optional and calls are disabled.
3. From the project directory run these commands in order:

```sh
docker compose build app
docker compose up -d postgres
docker compose run --rm migrate
docker compose up -d app
```

Open `http://localhost:3000`. To stop without deleting the database, use `docker compose stop`. PostgreSQL persists in the named `polytalk_postgres` volume. Changing `POSTGRES_PASSWORD` in `.env` does **not** update an already initialized database volume; do not delete a volume containing data to work around this. Ports 3000 and 5432 must be free. Migrations are explicit and are never automatically applied by the app. If a command fails, stop and investigate before proceeding.

The Clerk publishable key is intentionally embedded in the web build. If it changes, rebuild with `docker compose build app` before restarting the app. The Clerk secret is passed to the running container, not as a build argument. The Compose file binds ports to localhost; it is not hardened for deployment.

## Clerk sign-in (development integration)

Create a Clerk development application and put its publishable and secret keys in `.env`. In Clerk's dashboard configure **email verification link** for both sign-up verification and sign-in; require verified email, disable unwanted methods, and retain same-browser link protection. See [Clerk sign-in options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options) and [email link protection](https://clerk.com/docs/guides/secure/best-practices/protect-email-links). Configure the permitted local/preview origins in Clerk as appropriate. Restart the dev server; `NEXT_PUBLIC_` variables are embedded at build time, so rebuild after changing the publishable key for a production build.

`/sign-in`, `/sign-up`, and `/account` use Clerk when both keys exist; without them, they show an unavailable state. Signing in creates a Clerk session. The experimental `/onboarding` page can create or update a local profile when PostgreSQL is configured, using the verified primary Clerk email and a self-declared date of birth. There is no deletion process, complete suspension enforcement, public matching API or calling. Do not use this with real users yet. We could not test an actual email link without a Clerk instance. Check Clerk's current account-enumeration protections and rate-limit settings before pilot. `lib/auth.ts` remains an unused legacy disabled interface, not the Clerk session integration.

## LiveKit and Azure integrations

`.env.example` lists server-only LiveKit and Azure settings. No browser routes expose them. `lib/server/providers/livekit.ts` has a server-side connectivity primitive but **no room-token endpoint, media routing or calling**. `speech.ts` contains experimental single-utterance PCM recognition/synthesis primitives, not a streaming worker. `translator.ts` implements the Azure global text-translation request, tested with mocked responses; custom/regional endpoints are not yet supported. These primitives are not wired to the application and none have been tested with real providers. No language pair is enabled, and no claims of regional availability, privacy terms or latency are made. Never paste credentials into chat.

## Current checks and risks

Lint, TypeScript, nineteen embedded/unit tests and production build passed; one real-PostgreSQL test was skipped. Basic no-credentials HTTP requests to home, sign-in and account returned 200. Playwright was blocked by a missing Chromium binary. `npm audit` reports four high findings through Prisma's dependencies. Review and remediate before any deployment. No configured Clerk test has been run in the sandbox; the user reported it working locally. No sandbox Docker, real-provider, real PostgreSQL concurrency, security, accessibility or two-browser calling tests have been run. No push or deployment was performed.

## Matching domain (not connected to the application)

A server-only, PostgreSQL-oriented matching service now exists in `lib/server/matching.ts`. It can join/cancel a queue, check status, match mutual language/topic preferences, exclude either-direction blocks and inactive users, and end a call idempotently. A database lock serializes participating writes, and a partial unique index backs up the one-active-call invariant. It is **not an API** and must not be exposed until real authentication, authorization, rate limiting, moderation, profile validation and lifecycle cleanup exist. Its user ID arguments are trusted internal identities, never proof of identity. `block` is a domain building block, not a complete report/block safety flow or a way to end a call.

`npm test` applies both migrations to an embedded PGlite database and tests the matching logic, including simultaneous promises. PGlite uses one embedded database and does not establish the behavior of independent networked PostgreSQL connections. An additional test uses multiple real PostgreSQL connections and is skipped unless explicitly configured. To run it against a **disposable test database**, use:

```sh
TEST_DATABASE_URL='postgresql://.../disposable_test_database' npm test
```

The test creates and drops a uniquely named temporary schema in that database. Never point it at production. That test has not been run here. The migration still needs validation with Prisma tooling and real PostgreSQL. In particular, Prisma does not model the partial index: do not remove it during future schema changes.

## Experimental onboarding

After configuring Clerk and the local PostgreSQL container, sign in and open `/account` → **Set up or edit your profile**. The database must have all migrations applied (see Docker setup above). The profile collects a display name, birth date, optional country, language preferences and topics, and records acknowledgment of a preview notice. This acknowledgment is **not consent to process call audio**. The birthday is a self-declaration, not age verification. The only current write rate limit is for profile saves (10 per account per 10 minutes); this is not a complete abuse-prevention system.

The form loads saved profile fields for an active signed-in user and can update them. Clerk onboarding and real PostgreSQL integration have not been tested end to end in the sandbox. Account deletion and privacy-request processes are not implemented. Use fictional data only, and do not invite real users. No real language pair, calling or matching is enabled.

## Safety and moderation (experimental)

A server-only safety domain can record participant reports, rate-limit submissions, block a previous partner and end the associated database call, and allow an active database admin to review or suspend with an audit entry. Actor identity must be supplied by verified authentication when the service is eventually wired up. An experimental `/admin/reports` screen checks the signed-in user against the database ADMIN role and can review or suspend with audit records. Report and block submission are not wired to a real user flow, and these actions do not disconnect a LiveKit participant or clean up media resources. There is no production-ready abuse escalation or legal retention policy. PGlite tests cover this domain; standalone PostgreSQL, browser and security tests remain outstanding.

The moderator page requires a previously provisioned active `ADMIN` database user; no self-service admin promotion or bootstrap UI exists. Role provisioning must be handled by a trusted operator and reviewed before any pilot. The review screen and Clerk-to-PostgreSQL interaction have not been tested end to end. Moderators should never use real reports until privacy, safety and incident-handling procedures are in place.

## Limited profile export

A signed-in user can download their saved profile from the account page. The JSON download contains only the profile fields (including the self-declared date of birth), not all account data, reports, consents, or Clerk-held data. It is not a full data export or a substitute for an account-deletion process. The route checks the Clerk session and active local user and sets no-store headers. The format is unit tested, but the authenticated download has not been tested end to end with Clerk and PostgreSQL.

### Windows: start with one helper

After editing `.env` as described above, from the project folder in PowerShell:

```powershell
.\scripts\start-docker.ps1
```

The helper pulls the `postgres:16` image, builds the app image, starts PostgreSQL, runs the migrations, and starts the app. It stops on errors and does not delete the named database volume. If `.env` is absent, it copies the example and stops so you can edit the settings before running it again; it never overwrites an existing `.env`. If PowerShell blocks script execution, run the commands in **Run the web app and database with Docker** above instead. This helper has not been tested on Windows or with Docker in the sandbox.
