# Audit and milestone plan

Earlier entries below are historical; later increments supersede them.

## M0 findings (11 December 2026)

The repository originally contained only a minimal README; the attached PRD, architecture, diagram, prototype, README and build brief arrived separately and are preserved under `reference/`. The referenced cost spreadsheet was not attached. The reference documents describe concepts, not implemented capabilities. Their earlier emphasis on business, mandatory phone OTP, Redis, fixed prices, voice cloning, payments and transcript downloads conflicts with the current brief. Use companionship/culture, email magic links, PostgreSQL, no assumed pricing and no voice cloning/payments/downloads in MVP. No supported pair is enabled just because a prototype offers it. A birth date is self-declared, not proof of age.

Official documentation reviewed via search on 11 December 2026: [Azure Speech language/voice support](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support) and [Translator language support](https://learn.microsoft.com/en-us/azure/ai-services/translator/language-support). The latter lists Urdu for cloud text translation; this does not establish the entire pipeline or regional voice availability. [LiveKit publishing](https://docs.livekit.io/transport/media/publish/) describes track subscription permissions and notes that tracks are otherwise subscribable by all. [LiveKit subscriptions](https://docs.livekit.io/home/client/tracks/subscribe/) describes default auto-subscribe. Subscriber UI filtering alone is not a security boundary. We have not verified Urdu ↔ English or Urdu ↔ Arabic STT, translation and TTS in both directions for a specific region, dialect and voice; Sindhi is unverified. No real pipeline was tested. Official provider pages and SDK behavior must be checked again during integration, including enforcement against malicious participants and publication race conditions.

## Priorities

1. Finish M1: validate Prisma migration against PostgreSQL; implement maintained email magic-link auth, onboarding and settings only when ready, and add fuller browser/accessibility coverage. Select an email provider and configure credentials locally. No dev bypass in production.
2. M2: authenticate two separately verified users; authorize short-lived room tokens and lifecycle. Verify media permissions server-side and test two browsers. Do not publicly release before safety controls.
3. M3: investigate supported long-running SDK worker, build isolated provider stages and prove targeted media and caption routing, no loops, cleanup and two-way language support with actual credentials. No pair enabled before end-to-end testing.
4. M4: implement transactional matching with serialization/conflict retry, cancellation, stale expiry, block checks and one-active-call enforcement; build human-reviewed reports, suspension, audit and rate limits; test concurrency.
5. M5: review privacy, security, abuse handling, legal, accessibility, operations and cost, then request explicit human approval before a pilot.

There is no actual sign-in, queue, call, usage API, reporting, admin view or account deletion yet. Real provider, email and LiveKit credentials are missing by design; no decision blocks the demo. Email provider, processing region, supported pairs and retention need decisions before integration or launch.

## Subsequent increment

An isolated database-backed matching domain and migrations were added ahead of API wiring. Embedded PostgreSQL-compatible tests cover basic matching, blocks, cancellation, expiry and simultaneous requests, but the embedded test serializes its own transactions and cannot prove multi-connection locking. An opt-in real PostgreSQL test is included and was skipped in this environment. The initial migration was applied in PGlite, not verified with Prisma tooling or a standalone PostgreSQL server. Status, profile editing, suspension, deletion, reporting, auth, rate limits and real-call cleanup remain launch blockers. The demo remains simulated.

## Provider selection increment

The user selected Docker PostgreSQL and Clerk; Azure Speech/Translator remains the candidate and LiveKit remains the media provider. Added local Docker configuration, optional Clerk sign-in/sign-up/session UI and provider adapter foundations. No Docker daemon or provider credentials were available for real integration tests. Clerk is not yet connected to application identities or onboarding; LiveKit calling is disabled and Azure audio primitives are not streaming. The product remains a simulated preview, not a pilot.


## Onboarding increment

Experimental Clerk-authenticated onboarding now persists verified identity and a self-declared adult profile to PostgreSQL, validates inputs, records a preview notice acknowledgment and rate-limits profile writes. PGlite unit/integration tests passed; real Clerk + PostgreSQL, account deletion, saved-form prefill and a complete security/accessibility review are outstanding. Do not use real user data.


## Safety domain increment

Implemented and tested a server-only report/block/review/suspension domain using PGlite. It is not connected to a user interface, a real moderator queue, or LiveKit, and has not been tested on standalone PostgreSQL. An operational human safety workflow and real access controls remain essential before live calls.


## Profile editing and review UI increment

Saved profiles now prefill on the authenticated settings page, and an experimental active-admin-only moderation review UI invokes the audited safety service. Domain and build tests pass; end-to-end Clerk, database, browser, role-provisioning and real media tests remain outstanding.


## Real-functionality focus

Removed the simulated call from the user-facing landing page. Added a limited authenticated profile-only JSON export, with unit tests. It is not a full account-data export; deletion and real calling remain unimplemented. The previous demo components remain in the repository as unused historical code.

## Pre-call lifecycle increment

Added internal per-participant notice-version acceptance, revocation, membership and eligibility checks, and lazy expiry for stale pre-media matches. Embedded database tests exercise this state machine. No actual notice has been approved; no real call, provider connection or UI is enabled. The new migration has not been applied to the user's Docker database yet.

## Translation worker prototype increment

Implemented an experimental long-lived Node worker with two isolated rooms, continuous Azure recognition, queued translation/TTS and optional recipient-directed final captions. Mocked pipeline tests cover ordering, overflow and cancellation; no real media or provider test has run. The required server room/token authorization and worker dispatch do not exist, and worker checks alone do not establish room confidentiality. Do not enable calling or claim a working language pair until the complete two-browser proof passes.
