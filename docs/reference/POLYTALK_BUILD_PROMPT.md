# PolyTalk — Master Build Prompt for an AI Development Agent

Copy everything below the divider into your AI development agent. Attach the other files in this package or add them to the repository under `docs/reference/`. This prompt is self-contained if attachments cannot be used.

---

You are a senior product engineer, real-time audio architect, security engineer, accessibility specialist, and product designer. Help me build **PolyTalk**, a safe, welcoming product that connects adults around the world for human conversation and cultural exchange, even when they speak different languages.

## 1. Mission and product principles

Many people want someone to talk to, but distance, loneliness, or language can make conversation difficult. PolyTalk matches two consenting adults for a translated voice conversation. Each person speaks their own language; the other hears a translation and may read subtitles. Friendship, listening, and sharing cultures are the primary purposes; language practice is secondary, and business is not the primary MVP use case.

Suggested tagline: **Speak your language. Share your world.** Do not imply that an app can cure loneliness, that a stranger is a therapist, or that automated translation is perfect. Do not make misleading claims about safety, privacy, language availability, or latency.

Initial target market is global, with early user research potentially involving Pakistan, the Gulf, and English-speaking countries. Treat this as a hypothesis, not an exclusive audience. Build an inclusive, accessible experience for adults, including people unfamiliar with technology.

## 2. How to work with me

1. Inspect the existing repository and attached reference files first. Preserve existing work; do not overwrite secrets, delete files, install a different stack, or make destructive changes without asking.
2. If the repository is empty, scaffold the project described below. Before major implementation, briefly summarize your plan, list assumptions, identify missing credentials and any product decisions that block progress. Ask only essential questions; otherwise choose safe, reversible defaults and document them.
3. Work incrementally: implement runnable code, tests, configuration templates, and documentation, not just descriptions. After each milestone run relevant checks and explain what works, how to run it, known limitations, and the next step.
4. Never claim a mock is a real service or a feature is tested when it isn't. Clearly label demo mode and unavailable providers. Never fabricate API support, provider pricing, language coverage, performance, legal compliance, or research results.
5. Never ask me to paste passwords, API keys, or GitHub tokens into chat. Use environment variables, `.env.example` without secrets, and a local `.env` ignored by Git. Do not commit real data or credentials.
6. Do not push, deploy, buy services, change DNS, or perform destructive operations unless I explicitly authorize that action. If you have repository access, show the changes and obtain approval when needed.
7. Prefer simple, maintainable implementation over premature microservices. Isolate only the long-running real-time worker as needed. Use strict TypeScript, input validation, accessible components, structured logging and tests.

## 3. Reference files and precedence

Use this prompt as the **current source of truth** whenever older files conflict. Reference files are useful drafts, not production-ready specifications:

- `PRD.md`: product requirements, user journeys, MVP roadmap and safety ideas; some older sections still emphasize business, phone OTP, fixed prices and features that are now deferred.
- `Architecture.md`: conceptual diagrams, service breakdown and candidate endpoint/schema ideas; verify every external integration and adjust to the actual implementation.
- `architecture-diagram.html`: conceptual visual diagram.
- `prototype/call-prototype.html`: interactive UI inspiration, simulated only. Its text and sample data are not actual product functionality.
- `cost-calculator.xlsx`: illustrative scenario model only. Do not use its old rate assumptions as verified prices or investment projections. Model assumptions may double-count audio and do not represent subscription economics reliably. Rebuild the cost model once provider, usage patterns and pricing are confirmed.
- `README.md`: overview; this prompt takes precedence.

Notable conflicts to resolve explicitly: companionship/culture rather than business is the primary use case; email magic links rather than mandatory SMS are the initial auth choice; PostgreSQL matching rather than Redis initially; voice cloning, payments, unverified moderation automation and downloadable transcripts are not MVP launch requirements; initial supported language pairs must be validated rather than assumed. A date-of-birth gate is a self-declaration, not verified proof of age. A privacy notice is not consent for indefinite retention.

## 4. Scope and release strategy

Build a **responsive web MVP** for adults. Start with a polished demo mode and a real two-person calling and translation proof of concept, then implement production foundations before public launch. Clearly distinguish:

- **Demo**: simulated participants, captions and translation; no live people or real translation. Works without provider credentials.
- **Integration/real-call mode**: genuinely connects two separately authenticated participants using LiveKit and provider services, when configured. No generated demo text pretending to be live.
- **Production readiness**: only claim after safety, privacy, reliability, security and legal review, and actual deployment/testing.

### MVP (P0)

- Landing page explaining the product, who it is for, how translated calling works, and key safety/privacy limitations.
- Email magic-link sign-in and sign-out using a maintained authentication solution compatible with Next.js. Development-only email preview or mock auth must be clearly isolated and disabled in production. Account deletion and data export or an explicit, documented process to request them; prevent new sessions after deletion.
- Onboarding: 18+ date-of-birth self-declaration; display name, optional country (not precise location), native language, preferred partner language, conversation topics, voice preference when available; explicit notice about third-party audio processing and privacy choices. No public phone numbers or profile photos required.
- Profiles/settings: edit display name, language and topics; sign out; manage/delete account. Make optional fields actually optional.
- Matchmaking: explicitly join/cancel queue, match two different available adults with mutually compatible language preferences and topics, and exclude blocks and suspended accounts. Use a transaction/locking or equivalent atomic operation to avoid double matches under concurrency, and expire stale queue entries. Support retries, waiting and no-match states. Do not promise demographic matches or show fabricated ratings.
- One-to-one voice calls: secure, short-lived server-issued LiveKit room tokens bound to authenticated participant identity and correct room; server-side authorization for joining and ending. Consent before microphone access; mic failure guidance; mute/unmute, hang up, elapsed time, network/connection status, reconnection with bounded timeout, partner-disconnected state. Do not promise a browser speaker-output switch where unsupported. Do not publish a user's original audio track to the other participant by default.
- Translation: per-speaker streaming audio → speech recognition → translation → speech synthesis → translated audio plus opt-in subtitles for the intended listener. Original speech is processed only as disclosed. Ensure translated TTS is never re-ingested as source speech (no feedback loops), handle simultaneous speech and ordering, interruptions, partial vs finalized captions, timeouts, and cleanup. Clearly label partial, delayed or failed translation. Provide safe fallback such as subtitles-only or end call; do not silently transmit original speech. Support user choice to view/hide subtitles; do not promise an original-audio playback mode until explicit consent and actual routing exist.
- Call lifecycle: enforce one active call per participant, idempotent end, release room and resources, record only minimum metadata, and give a post-call screen with optional rating and a report/block option.
- Safety: immediate end, report and block during and after calls; blocked users cannot rematch either direction. Reports create an actionable, access-restricted moderation queue. Rate-limit sign-in, queue, calls and reports; suspend users and enforce suspension. Explain that reports are reviewed and outcomes are not guaranteed. Show a visible reminder not to share sensitive information. Provide clear ways to leave if uncomfortable. The service is not crisis support; offer guidance to contact local emergency services in immediate danger without implying PolyTalk monitors calls in real time.
- Admin: minimum authenticated, role-restricted view for reports and suspensions, audited moderation actions, and least-privilege access. Do not expose arbitrary transcripts or audio to moderators by default.
- Usage: show a configurable allowance only if implemented server-side. For early development default to a feature-flagged limit rather than promising free/unlimited plans. Define whether call duration or translated audio is counted; enforce on the server, prevent races, and handle reconnects fairly.
- Accessibility: keyboard access, semantic HTML, labelled controls, visible focus, sufficient contrast, captions when available, responsive layout, reduced motion, large readable text, understandable error states and screen-reader announcements without disclosing private speech unnecessarily.

### Later (P1/P2; design seams, do not falsely ship)

Real provider-supported multilingual moderation subject to human review; reconnect with previous partners only after mutual opt-in; saved friends; scheduling; richer topic preferences; optional transcripts and downloads with explicit consent from both parties and retention rules; mobile apps; supported voice selection; optional original-audio mode requiring explicit consent; verified age where required; payments and subscriptions; Redis or a queue service when PostgreSQL becomes a bottleneck. Voice cloning is not MVP; any future design needs explicit, revocable consent, anti-impersonation controls and legal review. Business matching and video are out of scope for the initial MVP.

## 5. User journeys and acceptance criteria

### A. New user
1. Open landing page and understand what PolyTalk does and that a provider processes speech.
2. Sign in using email link; complete adult self-declaration and profile.
3. Select own/partner languages and a topic such as Friendship, Culture, or Language Practice.
4. Join matching queue, cancel or wait; see honest loading, empty and error states.
5. After a compatible match, grant mic permission and enter a call. Each person hears only the intended translated output by default and can optionally view captions.
6. End the call; optionally rate, report or block. No rating is required.

Acceptance: works with keyboard and mobile browser layouts; failure states are recoverable; users are not automatically matched again without action.

### B. Safety
A user can end immediately and block/report during or after a call. A block prevents matching in both directions; the report stores a category and optional text, not audio or transcripts by default. Admin can review and suspend with an audit record. Rate limiting is enforced server-side. No claim that automatic moderation detects every language or incident.

### C. Two-user real translation proof
Use two browser sessions and two test users. Show source A audio being received by the worker, STT, translation to B's language, synthesized output delivered exclusively to B, and reverse direction. Display source/target captions only to authorized participants in accordance with settings; do not log their content. Demonstrate no audio feedback loop, cancellation on disconnect, and behavior on provider failure. Use actual supported APIs and audio formats, not a mocked result unless demo mode is prominently identified. Report any untested steps.

### D. Concurrent matching
Automated tests simulate at least three simultaneous queue requests and cancellation/timeout; assert a person cannot be assigned to two calls and blocked accounts never match. Match operation must use sound database transaction semantics and handle retryable conflicts.

## 6. Technology choices

- **Web:** current stable supported Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui where useful. Use server components and server actions/route handlers appropriately; validate and authorize on the server regardless of UI state.
- **App/backend:** Next.js route handlers/server-side services for auth, profiles, queue, call lifecycle, reports, settings and admin. Keep domain logic testable outside HTTP handlers.
- **Database:** PostgreSQL with Prisma migrations. Start with Postgres for matching using appropriate transactions/locks and indexing; no Redis until measured need.
- **Real-time audio:** LiveKit Cloud and WebRTC for managed development/production. Investigate local LiveKit only if it reduces complexity and documented setup works. LiveKit secrets remain server-side.
- **Long-running translation worker:** Node.js + TypeScript if the actual official LiveKit and selected provider SDKs adequately support the necessary subscription, processing, audio publishing and cleanup. Otherwise, explain evidence and propose a supported worker runtime rather than faking compatibility. The worker must run as a long-lived process, not inside Vercel short-lived route handlers. It joins rooms under scoped service identity, subscribes only to permitted original audio, and publishes separate translated tracks addressed/routed only to intended listeners. If the platform cannot enforce recipient routing, explain and implement a secure supported alternative before enabling real calls.
- **Initial provider candidate:** Azure Speech STT/TTS + Azure Translator. Check actual language/dialect, streaming, voice and region support in current official documentation for Urdu ↔ English and Urdu ↔ Arabic, and validate the entire pipeline experimentally before enabling each pair. The actual pairs are bidirectional only if all pipeline stages work in both directions. Keep each stage behind provider interfaces; offer an alternative only after checking it. Do not enable Sindhi real translation until proven supported. Demo mode can illustrate it and must label it as simulated.
- **Authentication:** email magic links through a maintained Next.js-compatible auth library and an email delivery provider selected during implementation. Avoid requiring paid credentials for demo mode.
- **Deployment:** Vercel is a candidate for the Next.js app, managed PostgreSQL, and a separate host supporting long-running worker processes. Validate regional connectivity, WebSocket/WebRTC behavior, deployment limitations and cost before selection.
- **Tests:** Vitest or equivalent for unit/integration, Playwright for browser flows; mock external providers for CI. Document how to run real-provider tests separately. Include formatting, linting, typechecking and CI if repository access permits.

## 7. Architecture, data flows and APIs

Implement this as a starting design, adjusting names to the chosen stack:

`Browser A ↔ LiveKit room ↔ worker (STT → translate → TTS) ↔ LiveKit room ↔ Browser B`

`Browser ↔ Next.js authenticated APIs ↔ PostgreSQL`

Original audio is available only to the worker and originating participant under provider-supported permissions; translated tracks and caption events go only to their intended recipient. Do not rely solely on hiding a track in the UI for confidentiality. The worker must not loop its own output back into STT. Document trust boundaries: application backend, media infrastructure, worker and third-party AI providers may process audio; this is not end-to-end encrypted translation.

Create and document appropriately authenticated, validated, rate-limited endpoints or server actions for:
- auth session, sign-in/out;
- create/read/update/delete profile, language/consent settings;
- queue join/status/cancel;
- create/get/end call and issue a room token for the authenticated member only;
- usage status;
- rating, report and block;
- authorized admin report listing, review and suspension.

Use actual implementation for paths, request and response schemas and error codes. Validate webhook signatures, idempotency and event ordering when receiving provider events. Do not accept user-supplied user IDs or roles as proof of authorization. Avoid leaking whether an email account exists.

Model at least: User, Profile, Consent/PolicyVersion, QueueEntry, CallSession, CallParticipant, UsageLedger, Rating, Block, Report and AdminAction. Include timestamps, explicit statuses, indexes, uniqueness constraints and migrations. Keep transcripts/audio out of persistent storage by default. Decide and document what happens to reports and audit records on account deletion while respecting safety and applicable law; don't claim immediate erasure of data that must be retained.

## 8. Safety, privacy and security requirements

- People can be vulnerable. Avoid manipulative engagement loops, promises of friendship, incentives to share sensitive information, and treating the service as therapy.
- Adult-only self-declaration is not verified age. Consult a qualified adviser about age assurance and local requirements before launch. Plan how to respond to a report involving a minor, exploitation, threats or immediate danger.
- Make notice and user choice clear before sending audio to third-party processors. Describe what is sent, who processes it, purposes, region if known, possible retention, and options. Never assert audio is not stored by a third party without checking its current terms/configuration.
- Minimize collection and retention. Do not log raw audio, transcripts, tokens, email links, or private conversation content. Use TLS, strong session handling, least-privilege service credentials, proper CORS/CSRF controls as applicable, server-side authorization, dependency checks, audit logs and secret rotation practices.
- Limit exposure of personal data; no phone/contact sharing feature in MVP. Do not claim that automatic subtitle masking reliably prevents sharing spoken contact details.
- Automated moderation, if added, must state supported languages, false negatives/positives and appeal/review process. Never present it as guaranteed protection.
- Provide draft Terms, Privacy and Community Guidelines for qualified legal review, with truthful placeholders; don't claim legal compliance.

## 9. Performance, costs and observability

- Measure end-to-end time from the end of a meaningful spoken utterance to start of translated playback, with stage-level timing for STT, translation and TTS. Record conditions, network, language pair and percentiles. A p95 under 2 seconds is an **aspirational target**, not an acceptance guarantee until measured; speech segmentation may itself add delay.
- Handle simultaneous speech, slow networks, provider outages, duplicate events, stale queue entries, participant disconnect, limited usage and worker restarts.
- Collect privacy-preserving aggregate metrics: queue time, match success, call completion, stage latency, provider errors, report volume and optional post-call experience. Do not interpret a low report count as proof of safety. Ask optional, neutrally worded questions about whether the user felt heard; measure changes in loneliness only through appropriate validated research, never infer a cure from one call.
- Build an editable cost model with transparent units: participant connection minutes, actual audio seconds processed for each speaker, translated/TTS characters, monthly fixed infrastructure, email, moderation and taxes/overage where applicable. Avoid automatically doubling speech charges if one person speaks at a time. Include cost per call, per active user and per month, plus sensitivity ranges. Use verified current published regional prices with source and date or clearly labelled inputs and assumptions; don't invent or hard-code old estimates as facts. Revenue/subscriber assumptions must be independent explicit inputs; distinguish gross margin from operating profit.

## 10. UX/design requirements

Friendly, calm, optimistic and respectful—not a dating app or corporate dashboard. Mobile-first, readable, and simple. Brand name PolyTalk; tagline 'Speak your language. Share your world.' Use friendship and culture as visible topics. Include:
- Landing, sign in, onboarding, settings, queue, waiting/no-match, pre-call permission, live call, call failure/reconnect, post-call feedback, report/block and admin report queue.
- Prominent End call and safety actions. No dark patterns that pressure users to stay. Matching screen should not show a fabricated location or rating.
- On-call speaker labels, transcript/subtitle panel, time, translation status, microphone and connection status. All displayed messages must be either real call data or explicitly labelled demo content.
- Internationalization-ready UI, RTL-aware layout and semantic language metadata; actual translated UI copy only where verified. Design for smaller screens and assistive technology.

## 11. Project structure and deliverables

Choose a maintainable repository layout, for example:

```
apps/web/                 Next.js UI and backend
apps/translation-worker/  long-running audio worker, if supported
packages/shared/          shared types and validation if useful
prisma/                   schema/migrations (or web/prisma)
docs/                     architecture, decisions, safety, operations, cost model
.env.example              placeholders only
README.md                 setup, tests, modes and deployment
```

A simpler single-app layout is acceptable; document your choice. Supply actual source files, migrations, seed/demo data clearly identified as fictional, `.env.example`, `.gitignore`, setup instructions, test commands, architecture and API documentation, operational/safety checklists, and current limitations. Ensure local setup does not require paid credentials just to view the demo.

## 12. Milestones — start now

**M0 — Audit and plan:** Inspect repo and references; identify inconsistencies, verify current provider documentation and language support when web access is available; explicitly report what cannot be verified. Produce a prioritized implementation plan.

**M1 — Runnable foundation:** Scaffold Next.js app, design system, public pages and accessible, clearly labelled demo flow; database setup, migrations, auth interface and local documentation; unit/browser smoke tests. Integrations can be stubbed with clear labels. No claim that simulated calls are real.

**M2 — Real calling proof:** Add real auth and two-user LiveKit audio calling, secure tokens and call lifecycle; test two browser sessions. Disable public release until safety controls exist.

**M3 — Real translation proof:** Build worker and provider interfaces; validate supported pair in both directions with real speech; implement targeted tracks, caption delivery, no-loop protection, error handling and latency measurements. Test using real credentials supplied via local environment only.

**M4 — Matching and safety:** Transaction-safe queue, blocks, reports, admin controls, rate limits, lifecycle cleanup, tests and data policies.

**M5 — Pilot readiness:** Privacy/security/accessibility review, cost measurement, operations, abuse response and documented test results. Launch only after explicit human approval.

Start with M0 and M1. Provide complete code and exact commands, but do not claim later milestones are complete. Ask me for an essential decision only if it actually blocks progress; otherwise use reasonable documented defaults.
