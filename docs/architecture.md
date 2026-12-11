# Architecture and boundaries

Current app: Next.js App Router renders a public landing page, with no simulated calls. Configured Clerk sessions can use an experimental profile-writing server action and profile-only export backed by PostgreSQL. Matching and calling are not exposed to users. No audio capture or background worker exists. The SQL migrations are tested in PGlite but remain unverified with Prisma and a standalone PostgreSQL server. Strings used for statuses and identity references are not sufficient authorization or referential integrity; a partial unique index backs up the active-call invariant but real database concurrency is unverified. Do not use for real users.

Proposed future trust boundaries: browser ↔ authenticated application ↔ PostgreSQL; browser ↔ LiveKit ↔ long-running worker ↔ speech/translation providers. Original speech may be processed by media infrastructure, worker and third parties; this is not end-to-end encrypted translation. Use publisher-enforced subscription permissions and explicitly scoped identities for both original and translated tracks; disable real calling if exclusive routing cannot be proven under adversarial testing. No raw audio, transcripts, email links, tokens or conversation content in logs by default. Subtitles and original-audio choices require authorization and disclosure. Partial/final ordering, simultaneous speech, cleanup and feedback prevention are unimplemented.

Proposed deletion policy needs legal review: prevent new sessions immediately, delete profile/session and operational data on an approved schedule, and retain only necessary pseudonymized safety reports/audit records for a justified, documented period. This is not yet implemented; don't promise immediate total erasure. Provide a real contact/request process before pilot.

Safety launch gates: human-access-restricted reports, blocks in both directions, suspension enforcement, abuse rate limits, audit and escalation process for minors/exploitation/threats; no claim of real-time monitoring. Explain immediate-danger guidance. Draft legal pages are placeholders, not policies approved by counsel. Determine processor regions, retention and terms before seeking meaningful audio-processing consent.

Measurement: aggregate queue times, outcomes and provider stage latency without speech content. p95 below two seconds is aspirational, unmeasured. Cost model must use separately confirmed per-region units/prices for participant connection minutes, audio seconds per speaker, translated/TTS characters and fixed costs; do not assume both speakers talk continuously. No verified cost model exists yet.

## Matching implementation increment

`MatchingService` is an internal domain library, not an HTTP endpoint. Each join, cancel, status, block and end operation locks the singleton `MatchLock` row first in a database transaction. All future writers that can affect queue eligibility or call state—including profile edits, suspension, deletion and expiry jobs—must participate in the same locking protocol, or the invariant may fail. Database-side unique active-participant index is an additional backstop, not a substitute for that protocol. This deliberately serialized approach is a simple starting point, not a throughput claim; test multi-connection behavior against real PostgreSQL and measure contention before production. Retryable serialization failures and deadlocks are retried by the PostgreSQL adapter up to three attempts; transaction callbacks must not have external side effects.

The matching layer has no session verification, HTTP rate limiting, reporting, moderation, room cleanup or pending-call expiration and is not reachable through the UI. Direct caller IDs and block targets are trusted internal inputs, not authorization. Implement and test lifecycle and eligibility updates under the same lock before exposing it. Queue expiry uses the database clock, and successful calls remove both queue entries. Ending a call releases both active participant rows; merely blocking someone does not currently end an existing call. No room or worker resources exist yet.

## Provider integration increment

Clerk's optional Next.js provider, proxy and prebuilt sign-in/sign-up pages are configured only when keys are present. `/account` checks the session server-side. Experimental onboarding validates the Clerk session and verified primary email server-side and can create an application user and self-declared profile; matching does not yet use a Clerk-accessible API. Clerk dashboard policy must enable verified email links and rate-limit/enumeration protections; test before enabling public signup. Account deletion, session revocation and suspended/deleted-user checks are not implemented.

Docker Compose provides a loopback-bound local PostgreSQL with persistent named volume, but was not run here. Azure's global text translation adapter posts text in the request body and treats provider errors as opaque. Azure Speech primitives are one-shot experiments, not a LiveKit worker; they need actual provider, region, language, cancellation and audio-format validation. A LiveKit admin connectivity primitive is present; it issues no room tokens. Keep actual calls disabled until membership, track permissions, participant-level confidentiality, resource cleanup and failure paths have been demonstrated. Never call the diagnostic from an unauthenticated browser endpoint. None of these integrations have been exercised with real provider credentials.


## Experimental onboarding

The authenticated server action derives the user ID and verified primary email from Clerk, never from form input. The profile service validates values and the 18+ self-declaration, serializes with matching on `MatchLock`, rejects suspended/deleted accounts and email collisions, and applies a PostgreSQL per-user profile-write limit. The stored preview-notice acknowledgment does not authorize audio processing. It is not a full privacy or abuse system: no account deletion, full moderation, CSRF/security review, broader rate limits or real-database concurrency testing has been completed. Profile editing and every future suspension/deletion writer must continue to respect the matching lock. No user-facing live matching endpoint exists.


## Safety domain increment

The internal safety service authorizes report and block operations by call membership, derives the report subject from the call, rate-limits reports and stores no audio or transcripts. A separate block-and-end operation remains available after the report rate limit. Active database admins can review or suspend with an audit record under the matching lock; suspension clears queue and active database call state. An experimental Clerk-authenticated administrator report page and server action use those domain methods and check the active database ADMIN role. Report/block submission UI, real-time room termination, role provisioning, moderator training and escalation, privacy retention and full security review remain unimplemented. Never treat the domain actor argument or a client-supplied role as authentication.

## Docker packaging

The local-only Dockerfile builds a Next.js image without copying environment files or the Clerk state directory. Compose runs PostgreSQL and the web app, plus an explicit migration job. The publishable Clerk key is a public build argument; server secrets are provided only to the running container. This setup has been syntax-parsed but has not been built or run with Docker in the sandbox. It is not a deployment or security approval. The database volume persists; migration and backup/recovery behavior must be validated on a disposable local installation before real data is considered.


## Profile reads and moderation UI

The profile settings page derives the identity from Clerk, loads only that user's saved profile and rejects suspended/deleted accounts; edits still go through server-side validation and verified email checks. The experimental report-review screen checks a Clerk session, then enforces active ADMIN role in the domain service for both reads and actions, with audit entries for review/suspension. Role is never taken from the client. The UI and Clerk/PostgreSQL integration have not been tested together in a real browser, no admin bootstrap flow is provided, and the report/block user journey and LiveKit resource shutdown are not implemented.

The profile export route derives the identity from Clerk, checks the active local account, returns only profile fields with no-store headers, and never includes private data from other users. It is not a complete account export and lacks real Clerk/PostgreSQL end-to-end validation.
