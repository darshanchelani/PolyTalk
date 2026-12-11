# PolyTalk — Complete Product Package

**You are not alone. Talk to the world, in your language.** — Real-time translated voice calls that connect lonely people across cultures.

**Mission:** To help reduce loneliness by overcoming language barriers by connecting people across the globe so they can talk, share feelings, and share culture in their own language.

Built for: Sukkur, Pakistan → Gulf / Europe / USA launch (Urdu ↔ English, Urdu ↔ Arabic) — for lonely workers, elderly, students abroad, and anyone who wants companionship.

---

## 📁 What's Inside

| File | What It Is | Open With |
|---|---|---|
| **PRD.md** | Complete Product Requirements Document — vision, personas, user stories, functional/non-functional requirements, MVP scope, roadmap, KPIs, safety, monetization, risks | Any text editor / Markdown viewer |
| **Architecture.md** | System architecture — components, data flow, **all APIs** (external + internal), database schema, sequence diagrams, deployment | Markdown viewer |
| **architecture-diagram.html** | Visual architecture diagram with latency budget + API table | Browser (double-click) |
| **cost-calculator.xlsx** | Interactive cost & profit calculator — change yellow cells, see live cost/min, monthly P&L, break-even, provider sensitivity, growth scenarios | Excel / Google Sheets |
| **prototype/call-prototype.html** | **Working interactive prototype** of the call screen — pick languages, find partner, live simulated translated call with subtitles, mute/voice/mode controls, rating | Browser (double-click) |

---

## 🚀 Quick Start

1. **Read PRD.md** first (15 min) — understand what to build and why.
2. **Open prototype/call-prototype.html** in your browser — test the call experience. Try Urdu→English, Urdu→Arabic, Sindhi→English.
3. **Open architecture-diagram.html** — see how the system fits together.
4. **Open cost-calculator.xlsx** — change the yellow inputs (calls/day, duration, prices) to see if the business is profitable.
5. **Give Architecture.md to your developer** — it has every API endpoint and the database schema.

---

## 💡 Key Decisions Made For You

- **Launch languages:** Urdu ↔ English + Urdu ↔ Arabic (biggest Pakistan demand)
- **Platform:** Web first (MVP in 6 weeks), mobile apps in Phase 2
- **Calling:** LiveKit (WebRTC, <300ms)
- **AI Stack (MVP):** Azure Speech STT + Azure Translator + Azure Neural TTS (one contract, best Urdu/Arabic support)
- **AI Stack (Production upgrade):** Deepgram STT + DeepL Translation + ElevenLabs TTS (best quality, higher cost)
- **Latency target:** <2 seconds end-to-end (streaming 1–2 sec chunks)
- **Cost target:** ~$0.09/min (Azure stack) → charge Pro $4.99/mo
- **Safety:** 18+, OTP, real-time abuse detection, report/block

---

## 📞 Next Steps

1. Test the prototype with potential users seeking friendship and cultural exchange, including people in Sukkur or Karachi.
2. Decide: Azure stack or Deepgram stack? (See cost calculator Sheet 1, Section ④)
3. Start MVP build using PRD + Architecture docs.
4. Ask me for: pitch deck, investor one-pager, developer task breakdown, or Figma-ready design specs.

---

*Package version 1.0 — 11 December 2026*
