# PolyTalk — Product Requirements Document (PRD)

**Product Name:** PolyTalk — *You are not alone. Talk to the world, in your language.*
**Version:** 2.0 — MVP (Human Connection Edition)
**Date:** 11 December 2026
**Owner:** Product Team
**Status:** Concept draft — assumptions, safety design, language support and pricing require validation
**Location Context:** Sukkur, Sindh, Pakistan — Launching for Pakistan ↔ Gulf / Europe / USA
**Mission:** To help reduce loneliness by overcoming language barriers by connecting people across cultures through real-time translated conversation.

---

## Table of Contents
1. Executive Summary
2. Problem & Opportunity
3. Product Vision & Goals
4. Target Users & Personas
5. Solution Overview — How It Works
6. User Journeys
7. Functional Requirements
8. Non-Functional Requirements
9. MVP Scope (In / Out)
10. Roadmap — Phase 1, 2, 3
11. Success Metrics (KPIs)
12. Safety, Privacy & Moderation
13. Monetization
14. Risks & Mitigations
15. Assumptions & Dependencies
16. Glossary

---

## 1. Executive Summary

PolyTalk is a human-connection platform — not just a translation tool. It connects two strangers who do not share a common language so they can talk, share feelings, and share culture in real time. Each user speaks in their own native language. The app automatically translates speech in real time and plays it back in the other user's language using a natural AI voice, while also showing live subtitles.

**The human problem we solve:** Many people experience loneliness — workers far from home, elderly parents whose children live abroad, students in foreign countries, people in small towns with no one to talk to. They want to talk and be heard, but the language barrier stops them. They cannot share their feelings, stories, and culture with anyone outside their own language.

**One-line pitch:** *Two strangers. Two languages. One human conversation. You are not alone.*

**Launch languages:** Urdu ↔ English, Urdu ↔ Arabic (Phase 1). Sindhi ↔ Urdu/English in Phase 2.

**Platforms:** Web (MVP) → Android/iOS (Phase 2)

**Core use cases (in priority order):**
1. **Companionship & Friendship** — Lonely people talking to someone, anywhere in the world
2. **Culture Exchange** — Sharing festivals, food, stories, traditions with another culture
3. **Language Practice** — Students learning English/Arabic by talking to native speakers
4. **Business / Freelance** — Talking to foreign clients without language barrier

---

## 2. Problem & Opportunity

### Problem — Loneliness + Language Barrier
- **Loneliness is a global crisis.** Millions of people — especially migrants, elderly, students abroad, and people in small towns — have no one to talk to regularly. They want companionship, someone to listen, someone to share feelings with.
- **Language blocks human connection.** A Pakistani worker in Dubai, an elderly mother in Sukkur whose children are in London, a student in Canada who is homesick — they all want to talk to people outside their own language, but they cannot. They stay silent, not because they have nothing to say, but because they cannot say it in another language.
- Some people who want companionship, cultural exchange, work or study opportunities face language barriers; the size of this audience needs research.
- Text translation and existing voice-translation tools can help, but may not offer the spontaneous, accessible cross-cultural conversations users want.
- Existing calling and translation options vary in their support for matching, languages, and real-time interpretation.
- Freelancers, shop owners, drivers, and students in Pakistan lose opportunities because they cannot speak English/Arabic fluently — even though they are experts in their own language.

### Opportunity
- Migrant workers, students, and people living far from family may benefit; segment sizes and needs require validation.
- Demand for safe cross-cultural companionship is a hypothesis to validate with user research.
- Language-exchange and translation services are potential alternatives; market size and growth require validation.
- The combination of translated stranger calls, **human connection and culture sharing** is a positioning hypothesis; competitor research is needed.

### Why Now?
- Streaming speech recognition, translation, and speech synthesis make the concept feasible to test; latency, quality, and cost targets require measurement.
- WebRTC (LiveKit/Agora) makes global low-latency audio calls affordable.

---

## 3. Product Vision & Goals

**Vision:** A world where no one feels alone because of language — where any person, anywhere, can talk to any other person and share their heart and culture.

**Mission:** To connect lonely people across the globe through real-time translated conversation, so they can talk, be heard, and share culture in their own language.

**Values:** Empathy first • Culture with respect • Safe connection • Human before technology

**Name meaning:** *Poly* (many languages / many people) + *Talk* (conversation, companionship) = PolyTalk — many people, one conversation.

**Goals for MVP (First 6 Months):**
| Goal | Target |
|---|---|
| Successful translated calls | 10,000 calls/month |
| Call latency (speech → translated voice) | < 2.0 seconds (p95) |
| Translation quality (user rating) | ≥ 4.2 / 5 |
| Call completion rate (calls lasting > 60 sec) | ≥ 60% |
| Companionship calls (% of calls with topic = Friendship/Culture) | ≥ 40% |
| "I felt less lonely after this call" (post-call survey) | ≥ 70% agree |
| Safety incidents | < 0.1% of calls |

**Non-Goals for MVP:**
- Video calls
- End-to-end encryption of translated content (translation server needs audio)
- More than 4 launch languages
- Dating / social feed features

---

## 4. Target Users & Personas

### Persona 1: Ahmed — Lonely Worker in Dubai (Urdu Speaker) ⭐ Core
- Age 28, working in Dubai, living in shared accommodation far from family in Sukkur
- Fluent Urdu/Sindhi, weak English/Arabic
- Feels lonely in the evenings, wants someone to talk to, share feelings, hear a human voice
- **Need:** Talk to someone in the world in his own language, hear them in Urdu, share culture and stories — just companionship

### Persona 2: Amma Jan — Elderly Mother in Sukkur
- Age 62, children live in London / Toronto, house feels empty
- Speaks Urdu/Sindhi only, wants to talk to people, share memories, hear stories from other cultures
- **Need:** Safe, simple, one-tap call to a friendly stranger abroad; large subtitles; no tech complexity

### Persona 3: Fatima — Homesick Student in Canada
- Age 20, studying in Toronto, homesick, wants to practice English and make friends
- **Need:** Safe, structured conversation calls, subtitles to learn, cultural exchange

### Persona 4: Khalid — Shop Owner in Dubai (Arabic Speaker)
- Age 35, wants to hire / buy from Pakistani suppliers, also wants to talk to people from Pakistan
- Speaks Arabic only
- **Need:** Talk to Urdu speaker to place an order AND to share culture

### Persona 5: Sarah — Curious Traveler in London (English Speaker)
- Wants to talk to people in Pakistan, learn about their culture, festivals, food — before traveling
- **Need:** Instant connection, no language barrier, cultural exchange

**Primary launch segment:** Lonely Pakistani workers / students / elderly ↔ people in Gulf / Europe / USA who want companionship and culture exchange. Business/freelance is secondary.

---

## 5. Solution Overview — How It Works

```
User A (Urdu) speaks → STT → Translate → TTS (English voice) → User B hears English
User B (English) speaks → STT → Translate → TTS (Urdu voice) → User A hears Urdu
```

**Step-by-step (per 1–2 second chunk):**
1. User speaks into mic. Audio is captured via WebRTC.
2. Voice Activity Detection (VAD) detects speech vs silence.
3. Streaming STT converts speech chunk to text in original language.
4. Translation engine converts text to target language (preserving tone/formality).
5. Neural TTS converts translated text to natural voice (selected gender).
6. Translated audio is played to the other user via WebRTC.
7. Both original and translated subtitles appear on screen.
8. Safety engine scans text for abuse. If abusive, call is warned/ended.

**User Controls During Call:**
- Hear: Translated Only / Original + Translated / Text Only
- Voice: Female / Male / My Cloned Voice (Phase 2)
- Speed: 0.9x / 1.0x / 1.1x
- Mute, Speaker, End Call, Report, Block

---

## 6. User Journeys

### Journey 1: First-Time User (Ahmed)
1. Ahmed opens PolyTalk → Signs up with phone OTP (Pakistan number)
2. Selects: "I speak Urdu" → "I want to talk to English speaker"
3. Selects topic: "Business / Freelance"
4. Taps "Find Partner" → System matches him with Sarah in London (60 sec avg)
5. Call connects → He speaks Urdu, Sarah hears English + sees subtitle
6. Sarah speaks English, Ahmed hears Urdu + sees subtitle
7. Call ends → Both rate the call, Ahmed gets transcript on WhatsApp/email
8. Ahmed sees: "Free minutes left today: 3 min" → Upgrades to Pro

### Journey 2: Returning Pro User
1. Opens app → Taps "Quick Call"
2. Instantly matched (saved preferences)
3. Chooses his cloned voice → Partner hears *his* voice speaking English
4. Downloads transcript PDF after call

### Journey 3: Safety / Report
1. User feels unsafe → Taps Report during call
2. Call is flagged, audio/text log saved for 7 days for review
3. Reported user is warned / suspended after review
4. Reporter is blocked from that user forever

---

## 7. Functional Requirements

### 7.1 Onboarding & Profile
| ID | Requirement | Priority |
|---|---|---|
| FR-01 | User can sign up/login with Phone OTP (PK, AE, GB, US) and Email | P0 |
| FR-02 | User selects: Native language, Target language, Voice preference (M/F), Topic interest | P0 |
| FR-03 | User creates profile: Name, Age (18+ verification), Country, Avatar | P0 |
| FR-04 | User can edit language/voice anytime in Settings | P1 |

### 7.2 Matching
| ID | Requirement | Priority |
|---|---|---|
| FR-05 | System matches 2 users with opposite language pairs (A wants B's language and vice versa) | P0 |
| FR-06 | Matching considers: Language pair, Topic, Country, Rating, Availability | P0 |
| FR-07 | User can cancel matching queue anytime | P0 |
| FR-08 | If no partner in 90 sec, show "No partner now, try again / leave a callback request" | P1 |
| FR-09 | User can set "Available / Busy" status | P1 |

### 7.3 Call Experience (Core)
| ID | Requirement | Priority |
|---|---|---|
| FR-10 | 1-to-1 audio call via WebRTC with <300ms audio latency | P0 |
| FR-11 | Real-time translation pipeline: STT → Translate → TTS in streaming chunks (1–2 sec) | P0 |
| FR-12 | Partner hears translated voice; speaker hears own original voice (no echo) | P0 |
| FR-13 | Live subtitles: Show original text + translated text in chat bubbles | P0 |
| FR-14 | Call timer, connection quality indicator, reconnect on network drop (up to 10 sec) | P0 |
| FR-15 | Controls: Mute/Unmute, Speaker, End Call, Switch to Text-Only mode | P0 |
| FR-16 | Voice selector during call: Female / Male | P1 |
| FR-17 | Playback mode: Translated Only / Original+Translated / Text Only | P1 |
| FR-18 | After call: Rating (1–5 stars), Report, Block, Download Transcript | P0 |
| FR-19 | Call history: Last 20 calls with duration, partner, transcript | P1 |

### 7.4 Safety & Moderation
| ID | Requirement | Priority |
|---|---|---|
| FR-20 | Real-time abuse detection on transcribed text (Urdu/English/Arabic profanity + harassment) | P0 |
| FR-21 | Report & Block during and after call | P0 |
| FR-22 | Age gate: 18+ only, DOB verification at signup | P0 |
| FR-23 | No exchange of phone numbers/photos in MVP (auto-mask in subtitles) | P0 |
| FR-24 | Admin dashboard: Review reports, suspend users, view flagged calls | P1 |

### 7.5 Monetization & Limits
| ID | Requirement | Priority |
|---|---|---|
| FR-25 | Free users: 5 translated minutes/day, max 2 calls/day | P0 |
| FR-26 | Pro users: Unlimited, cloned voice, transcript download, priority matching | P0 |
| FR-27 | Payment via JazzCash / EasyPaisa / Stripe / PayPal | P1 |
| FR-28 | Usage meter: Show remaining minutes before and during call | P0 |

### 7.6 Admin & Analytics
| ID | Requirement | Priority |
|---|---|---|
| FR-29 | Admin can view: Users, Calls, Revenue, Translation errors, Reports | P1 |
| FR-30 | Analytics events: signup, match, call_start, call_end, rating, upgrade | P1 |

---

## 8. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Latency** | End-to-end translation latency p95 < 2.0 sec; Audio (WebRTC) < 300ms |
| **Scalability** | Support 1,000 concurrent calls at launch, scale to 10,000 |
| **Availability** | 99.5% uptime for calling; graceful fallback to text chat if TTS fails |
| **Security** | JWT auth, TLS everywhere, OTP rate-limiting, encrypted DB at rest |
| **Privacy** | Audio not stored by default; only transcribed text for flagged calls (7-day retention, consent shown) |
| **Accuracy** | STT Word Error Rate < 15% for Urdu/English/Arabic; handle Roman Urdu + code-switching |
| **Devices** | Web: Chrome/Edge/Safari latest; Mobile: Android 8+, iOS 14+ |
| **Cost** | Target COGS < $0.25 per translated minute at scale |
| **Compliance** | Pakistan PECA, GDPR (EU users), COPPA (no minors) |

---

## 9. MVP Scope

### ✅ IN (Phase 1 — 6 Weeks)
- Web app (responsive, mobile-first)
- Phone OTP login
- Language pairs: Urdu↔English, Urdu↔Arabic
- 1-to-1 audio calls with live translation + subtitles
- Matching queue
- Rating, Report, Block
- Free 5 min/day limit + Pro subscription (Stripe/JazzCash)
- Admin panel (basic)

### ❌ OUT (Later)
- Video calls
- Voice cloning (Phase 2)
- Sindhi, Punjabi, Hindi, Spanish (Phase 2)
- Group calls
- Dating/social features
- Native mobile apps (Phase 2, after web validation)

---

## 10. Roadmap

**Phase 1 — MVP (Weeks 1–6)**
Week 1–2: Design + LiveKit + Azure Speech integration + Matching
Week 3–4: Call screen, subtitles, safety, payments
Week 5: Testing with 50 beta users (Urdu↔English)
Week 6: Public launch (Web)

**Phase 2 — Growth (Weeks 7–16)**
- Android/iOS apps (React Native)
- Voice cloning (user records 30 sec, AI clones voice)
- Sindhi, Punjabi, Hindi languages
- Business plan: Pay-per-minute for companies
- WhatsApp transcript delivery

**Phase 3 — Scale (Month 4+)**
- Video calls
- Group calls (3–5 people, multi-language)
- AI conversation coach (suggests better phrasing)
- Marketplace: Hire translators / language partners

---

## 11. Success Metrics (KPIs)

**North Star Metric:** Weekly Translated Minutes (WTM) — total minutes of successful translated calls per week.

| Metric | MVP Target (Month 3) |
|---|---|
| Signups | 5,000 |
| Weekly Active Users | 1,500 |
| Weekly Translated Minutes | 15,000 min |
| Match success rate | > 80% within 60 sec |
| Avg call duration | > 3 minutes |
| D7 retention | > 25% |
| Pro conversion | > 3% of free users |
| NPS | > 40 |

---

## 12. Safety, Privacy & Moderation

1. **18+ only.** DOB required. Under-18 accounts auto-suspended.
2. **Real-time moderation:** Every transcribed chunk is scanned. Level 1 (mild abuse) → warning banner. Level 2 (harassment/threat) → auto-end call + flag account.
3. **Report & Block:** One tap. Blocked users can never be matched again.
4. **Data retention:** Audio is NOT stored. Transcripts stored 30 days for Pro users (downloadable), 7 days for flagged calls only. User can delete anytime.
5. **Consent:** Before first call, user agrees: "Your voice will be processed by AI for translation."
6. **No PII sharing:** Phone numbers, CNIC, addresses are masked in subtitles.

---

## 13. Monetization

| Plan | Price | Includes |
|---|---|---|
| **Free** | PKR 0 | 5 min/day, 2 calls/day, standard voices, subtitles |
| **Pro Monthly** | PKR 999 / $4.99 | Unlimited minutes, cloned voice, transcript download, priority matching |
| **Pro Yearly** | PKR 9,999 / $49 | Same as Pro, 2 months free |
| **Business** | Pay per minute ($0.35/min) | API access, CRM integration, team seats |

**Unit Economics Target:** Pro user pays $4.99, costs ~$2.50–$3.50 in AI + calling costs → 30–50% gross margin. See Cost Calculator for details.

---

## 14. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Translation latency too high | Calls feel unnatural, users leave | Streaming chunks, Azure streaming STT, cache common phrases, 1-sec VAD |
| Poor Urdu/Sindhi STT accuracy (accents, Roman Urdu) | Wrong translation | Use Deepgram/Whisper fine-tuned for South Asian accents; allow user to correct subtitle |
| Cost per minute too high | No profit | Start with Azure all-in-one, negotiate volume pricing, charge Pro, limit free minutes |
| Abuse / harassment by strangers | Reputation damage, legal risk | Real-time moderation, OTP, 18+, report/block, admin review |
| Both users speak at same time (overlap) | Garbled translation | VAD + turn-taking UI ("You're speaking" indicator), duck partner audio |
| Network issues in Pakistan (3G/4G) | Call drops | Opus codec (low bandwidth), reconnect logic, audio-only (no video) |

---

## 15. Assumptions & Dependencies

- Users have smartphone/laptop with mic and internet (≥ 256 kbps).
- Azure / Deepgram / LiveKit APIs are available in Pakistan (no geo-block).
- Users consent to AI processing of voice for translation.
- Payment gateways (JazzCash/Stripe) approve the business category.

---

## 16. Glossary

- **STT (Speech-to-Text):** Converts spoken audio to text.
- **TTS (Text-to-Speech):** Converts text to spoken audio.
- **VAD (Voice Activity Detection):** Detects when someone is speaking vs silent.
- **WebRTC:** Technology for real-time audio/video in browsers/apps.
- **SFU:** Selective Forwarding Unit — server that routes audio between users (LiveKit/Agora).
- **WTM:** Weekly Translated Minutes.

---

*End of PRD v1.0 — Next: See Architecture.md for system design and APIs.*
