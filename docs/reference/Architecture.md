# PolyTalk — System Architecture & APIs

**Version:** 1.0 | **Date:** 11 Dec 2026

---

## 1. High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["CLIENT APPS"]
        A["User A<br/>Web / Mobile<br/>Urdu Speaker"]
        B["User B<br/>Web / Mobile<br/>English Speaker"]
    end

    subgraph Edge["EDGE / GATEWAY"]
        G["API Gateway<br/>Auth (JWT) + Rate Limit<br/>Cloudflare"]
    end

    subgraph Core["CORE SERVICES (Node.js / NestJS)"]
        M["Matching Service<br/>Queue + Language Pairing"]
        C["Call Service<br/>Create Room, Token, Timer"]
        S["Safety Service<br/>Abuse Detection"]
        P["Payment Service<br/>Stripe / JazzCash"]
        U["User Service<br/>Profile, OTP, Rating"]
    end

    subgraph Realtime["REAL-TIME MEDIA"]
        LK["LiveKit SFU<br/>WebRTC Audio Routing<br/>Room per Call"]
        PIPE["Translation Pipeline<br/>Per-User Worker<br/>VAD → STT → Translate → TTS"]
    end

    subgraph AI["AI PROVIDERS"]
        STT["STT<br/>Azure Speech / Deepgram<br/>Streaming"]
        TR["Translation<br/>Azure Translator / DeepL"]
        TTS["TTS<br/>Azure Neural / ElevenLabs"]
    end

    subgraph Data["DATA"]
        DB[("PostgreSQL<br/>Users, Calls, Transcripts")]
        REDIS[("Redis<br/>Queue, Presence, Cache")]
        S3[("Object Storage<br/>Transcripts PDF, Avatars")]
    end

    A --> G --> M --> C --> LK
    B --> G --> M --> C --> LK
    LK <--> PIPE
    PIPE --> STT --> TR --> TTS --> PIPE
    PIPE --> LK
    C --> S
    PIPE --> S
    G --> U --> DB
    M --> REDIS
    C --> DB
    P --> DB
    PIPE --> DB
```

---

## 2. Component Breakdown

### 2.1 Client Apps (Web MVP → Mobile Phase 2)
- **Web:** React + TypeScript, Tailwind CSS. Mobile-first responsive.
- **Mobile (Phase 2):** React Native (shared logic with Web).
- **Audio:** WebRTC via LiveKit JS SDK. Opus codec, echo cancellation, noise suppression.
- **UI States:** Home → Language Select → Matching → Call → Rating → History.

### 2.2 API Gateway
- Cloudflare + Nginx/Traefik. JWT validation, rate limiting (100 req/min/user), CORS, TLS 1.3.
- Routes: `/api/v1/*` → Core Services.

### 2.3 Matching Service
- Redis sorted set per language pair: `queue:ur-en`, `queue:ur-ar`, etc.
- Algorithm: FIFO + score (rating, topic match, wait time). Match when both sides present.
- Creates a LiveKit room and returns token to both clients via WebSocket.

### 2.4 Call Service
- Creates LiveKit room (`room_<uuid>`), generates access tokens (JWT, 1 hr expiry).
- Tracks call state: `connecting → active → ended`, duration, minutes consumed.
- Emits WebSocket events: `call:matched`, `call:started`, `call:ended`, `call:reconnecting`.

### 2.5 LiveKit SFU (Real-Time Media)
- Open-source SFU. Routes audio between 2 users with <300ms latency.
- One room per call. Each user publishes 1 audio track (mic).
- Translation Pipeline joins the room as a bot participant (`translator-bot`) to receive audio and publish translated audio.

### 2.6 Translation Pipeline (The Heart ❤️)
Per-user worker (Node.js + WebRTC audio consumer):

```
1. Subscribe to user's audio track in LiveKit room
2. VAD (Silero / WebRTC VAD) → detect speech segments (300ms silence = end of chunk)
3. Buffer 1–2 sec chunk → Send to Streaming STT
4. STT returns partial + final text (e.g., "Mujhe ye product chahiye")
5. Send text to Translation API → "I need this product"
6. Send translated text to TTS → MP3/WAV audio stream
7. Publish TTS audio back to LiveKit room as bot track → Partner hears it
8. Publish subtitle events via WebSocket → Both clients show live text
9. Send text to Safety Service → check abuse
```

**Latency Budget (Target < 2 sec):**
| Step | Budget |
|---|---|
| VAD + chunking | 200 ms |
| STT (streaming) | 400 ms |
| Translation | 200 ms |
| TTS (first byte) | 500 ms |
| Playback (WebRTC) | 200 ms |
| **Total** | **~1.5 sec** |

### 2.7 Safety Service
- Input: Every STT final text chunk.
- Model: Azure Content Safety / custom profanity list (Urdu/English/Arabic) + LLM classifier.
- Action: `allow` / `warn` / `end_call_and_flag`.
- Logs flagged calls for admin review (7-day retention).

### 2.8 Data Layer
- **PostgreSQL:** Users, Calls, Transcripts, Ratings, Payments, Reports.
- **Redis:** Matching queues, online presence, rate-limit counters, call timers.
- **S3 / Cloud Storage:** Transcript PDFs, avatars, cloned voice samples (Phase 2).

---

## 3. All APIs — Complete List

### 3.1 External AI & Calling APIs (You Pay Per Use)

| # | Service | Purpose | API Type | Pricing (approx) | Alternative |
|---|---|---|---|---|---|
| 1 | **LiveKit Cloud** (or Self-hosted) | WebRTC audio calls, SFU, room/token | REST + WebRTC SDK | $0.0005 / participant-min (cloud) / Free self-hosted | Agora, Daily.co, Twilio |
| 2 | **Azure Speech-to-Text** | Streaming STT (Urdu, English, Arabic, Sindhi) | WebSocket Streaming | $1.00 / audio hour ($0.0167/min) | Deepgram ($0.0043/min), Whisper API ($0.006/min) |
| 3 | **Azure Translator** | Text translation (100+ languages) | REST | $10 / 1M chars (~$0.01 per 1k chars) | DeepL ($25/1M chars, better quality), Google Translate ($20/1M chars) |
| 4 | **Azure Neural TTS** | Text → Natural voice (Urdu/English/Arabic voices) | REST / WebSocket | $16 / 1M chars (~$0.016 per 1k chars) | ElevenLabs ($0.30 / 1k chars, best voice), Google TTS ($16/1M chars) |
| 5 | **Azure Content Safety** | Abuse / profanity detection | REST | $1 / 1k text units | Perspective API (Free), Hive |
| 6 | **Twilio Verify / Firebase Auth** | Phone OTP (SMS) | REST | $0.05 / SMS (PK) | MessageBird, AWS SNS |
| 7 | **Stripe / JazzCash / EasyPaisa** | Payments | REST / Webhooks | 2.9% + $0.30 (Stripe) / 1.5% (JazzCash) | PayPal, Paddle |
| 8 | **SendGrid / Resend** | Email (transcripts, receipts) | REST | Free up to 100/day, then $19/mo | Amazon SES |
| 9 | **Cloudflare** | CDN, DNS, WAF, Turn server | — | Free / $20/mo Pro | AWS CloudFront |
| 10 | **Sentry / PostHog** | Error tracking + Analytics | JS SDK | Free tier available | Mixpanel, GA4 |

### 3.2 Internal APIs (You Build)

#### Auth
```
POST /api/v1/auth/otp/request    { phone } → { otp_sent: true }
POST /api/v1/auth/otp/verify     { phone, code } → { access_token, refresh_token, user }
POST /api/v1/auth/refresh        { refresh_token } → { access_token }
GET  /api/v1/users/me            → { id, name, languages, voice_pref, plan }
PATCH /api/v1/users/me           { native_lang, target_lang, voice_pref } → updated user
```

#### Matching & Calls
```
POST /api/v1/matching/join       { native_lang, target_lang, topic } → { queue_position, status }
POST /api/v1/matching/leave      → { left: true }
GET  /api/v1/calls/active        → { room_name, livekit_token, partner: { name, lang } } | null
POST /api/v1/calls/:id/end       → { duration_sec, minutes_used }
GET  /api/v1/calls/history       → [ { id, partner, duration, date, rating } ]
GET  /api/v1/calls/:id/transcript → { turns: [ { speaker, original, translated, ts } ] }
POST /api/v1/calls/:id/rating    { stars: 5, comment? } → { ok: true }
POST /api/v1/calls/:id/report    { reason, details? } → { report_id }
POST /api/v1/users/:id/block     → { blocked: true }
```

#### Payments & Usage
```
GET  /api/v1/usage               → { plan: "free", minutes_used_today: 2, minutes_limit: 5 }
POST /api/v1/billing/checkout    { plan: "pro_monthly" } → { checkout_url }
POST /api/v1/billing/webhook     (Stripe/JazzCash webhook) → 200 OK
```

#### WebSocket Events (Real-Time)
```
→ Client joins matching:  { event: "matching:join", payload: { native_lang, target_lang } }
← Server:                 { event: "matching:queued", payload: { position: 2 } }
← Server:                 { event: "call:matched", payload: { room_name, livekit_token, partner } }
← Server:                 { event: "subtitle", payload: { speaker_id, original, translated, is_final } }
← Server:                 { event: "call:warning", payload: { reason: "abusive_language" } }
← Server:                 { event: "call:ended", payload: { duration_sec, minutes_used } }
← Server:                 { event: "usage:updated", payload: { minutes_left: 3 } }
```

#### Admin
```
GET  /api/v1/admin/reports       → [ reports ]
POST /api/v1/admin/users/:id/suspend → { suspended: true }
GET  /api/v1/admin/stats         → { dau, wtm, revenue, match_rate }
```

---

## 4. Database Schema (Simplified)

```sql
users (id UUID PK, phone VARCHAR UNIQUE, email VARCHAR, name VARCHAR,
       dob DATE, native_lang VARCHAR, target_lang VARCHAR, voice_pref VARCHAR,
       plan VARCHAR DEFAULT 'free', rating_avg DECIMAL, rating_count INT,
       is_suspended BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ)

calls (id UUID PK, room_name VARCHAR, user_a UUID FK, user_b UUID FK,
       lang_a VARCHAR, lang_b VARCHAR, started_at TIMESTAMPTZ, ended_at TIMESTAMPTZ,
       duration_sec INT, minutes_used DECIMAL, status VARCHAR)

transcripts (id UUID PK, call_id UUID FK, speaker_id UUID FK,
             original_text TEXT, translated_text TEXT, created_at TIMESTAMPTZ)

ratings (id UUID PK, call_id UUID FK, rater_id UUID FK, stars INT, comment TEXT)

reports (id UUID PK, call_id UUID FK, reporter_id UUID FK, reported_id UUID FK,
         reason VARCHAR, status VARCHAR DEFAULT 'open')

blocks (user_id UUID FK, blocked_id UUID FK, PRIMARY KEY(user_id, blocked_id))

payments (id UUID PK, user_id UUID FK, plan VARCHAR, amount DECIMAL,
          currency VARCHAR, status VARCHAR, provider VARCHAR, created_at TIMESTAMPTZ)
```

---

## 5. Sequence Diagram — One Translated Utterance

```mermaid
sequenceDiagram
    participant A as User A (Urdu)
    participant LK as LiveKit SFU
    participant PIPE as Translation Pipeline
    participant STT as Azure STT
    participant TR as Azure Translator
    participant TTS as Azure TTS
    participant B as User B (English)

    A->>LK: Audio chunk (Urdu, 1.5 sec)
    LK->>PIPE: Forward audio
    PIPE->>PIPE: VAD detect speech end
    PIPE->>STT: Stream audio
    STT-->>PIPE: Text "Mujhe ye chahiye" (final)
    PIPE->>TR: Translate ur→en
    TR-->>PIPE: "I need this"
    PIPE->>TTS: Synthesize en voice
    TTS-->>PIPE: Audio stream (English)
    PIPE->>LK: Publish translated audio
    LK->>B: Play English voice
    PIPE->>B: WebSocket subtitle "I need this"
    PIPE->>A: WebSocket subtitle (original + translated)
```

---

## 6. Deployment & Infrastructure

| Layer | Tech | Hosting |
|---|---|---|
| Frontend (Web) | React + Vite, deployed to Vercel/Cloudflare Pages | Vercel |
| Backend API | Node.js (NestJS) + TypeScript | Railway / AWS ECS / DigitalOcean |
| LiveKit | LiveKit Cloud (MVP) → Self-hosted on Fly.io (Scale) | LiveKit Cloud |
| Translation Workers | Node.js workers (auto-scale per concurrent call) | Fly.io / AWS Fargate |
| Database | PostgreSQL 15 | Neon / Supabase / RDS |
| Cache/Queue | Redis 7 | Upstash / ElastiCache |
| Storage | S3-compatible | Cloudflare R2 / AWS S3 |
| Monitoring | Sentry + Grafana | Sentry Cloud |

**Scaling:** Each concurrent call needs 1 translation worker (per user = 2 workers/call). Auto-scale workers based on active rooms. Use Redis pub/sub to coordinate.

---

## 7. Security

- JWT access token (15 min) + refresh token (7 days, httpOnly cookie)
- OTP rate limit: 5 attempts/hour/phone
- All API calls over HTTPS, WebRTC over DTLS-SRTP
- LiveKit tokens signed, room-scoped, 1-hour expiry
- PII encryption at rest (PostgreSQL TDE / pgcrypto for phone)
- Admin panel behind IP allowlist + 2FA

---

## 8. Open Questions for Dev Team

1. Azure Speech region: Use `uaenorth` or `westeurope` for lowest latency to Pakistan? Test both.
2. LiveKit Cloud vs Self-hosted: Start Cloud for speed, migrate at 5k concurrent calls for cost.
3. Roman Urdu handling: Does Azure STT handle "Mujhe ye product chahiye" in Roman script? If not, add Whisper fallback.

---

*See `architecture-diagram.html` for visual diagram and `cost-calculator.xlsx` for pricing.*
