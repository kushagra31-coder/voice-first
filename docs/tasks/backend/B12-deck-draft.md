# B12 — Pitch deck first draft (text)

**Branch:** `feat/B12-deck` · **Can start any time; due Mon 30, 12:00**

## Goal
Write the deck content as Markdown in `docs/deck/DECK.md`. Adarsh turns it into the final PDF.
**Judges only read the text in the PDF, not images.** So every point must be written as text — no "see chart".

## Files you may create/edit
- `docs/deck/DECK.md` (new)

## Rules
- Source material: `docs/PROJECT_PLAN.md` and `docs/IDEA.md`. Reuse their wording where it is good.
- One `## Slide N — Title` per slide, 15–20 slides, ≤ 80 words per slide.
- Every number gets a source in brackets, e.g. `[NACO / NBTC annual report]`. If you can't find a source, write `[SOURCE NEEDED]` — **never invent numbers**.
- Plain language. No buzzwords like "revolutionary", "seamless", "cutting-edge".

## Required slides (Round 2 rules say the deck must cover these)
1. Title — product name, one-line pitch, team (Adarsh, Kushagra), theme: Healthcare access
2. The problem — the 2 a.m. blood-bank corridor story
3. Who has it, where, how often
4. Why today's options fail (calls, WhatsApp forwards, English-only portals)
5. Our solution — the 30-second voice flow (4 steps)
6. Why voice-first (noise, stress, regional languages, no typing)
7. Live demo flow (what the video shows)
8. How it works — architecture in words (PWA → API → matching → alerts → live updates)
9. Trust & safety — GPS + slip verification, read-back confirmation, exact blood group matching, 90-day rule, donor privacy (location never shared, phone only after consent)
10. Addressable market — India blood need, replacement donor share, number of licensed blood banks
11. **Third-party dependencies with cost & availability risk** — one row each: Web Speech API (free, Chrome-only, accuracy in noise), Sarvam/Bhashini (cost per minute, availability), WhatsApp Business API (per-conversation cost, template approval time), Exotel/Twilio voice calls (per-minute cost), MongoDB Atlas, Vercel, Render (free-tier limits). For each: what we use it for, cost, risk, our fallback.
12. Compliance — NBTC / voluntary unpaid donation only, no payment to donors, DPDP Act privacy
13. Business model — free for patients & donors; B2B SaaS for hospitals/blood banks, CSR sponsorship, campus/corporate drive SaaS, SBTC licensing
14. Go-to-market — one-hospital pilot in Indore → nearby hospitals; donor seeding via NSS units, colleges, NGO donor clubs
15. Pilot success metrics (from PROJECT_PLAN §10)
16. Main risk (donor cold start) and mitigation
17. Roadmap after the hackathon (real WhatsApp/IVR, more languages, OTP for donors, staff login, SBTC integration)
18. Ask / closing line

## PR
Title `[B12] Deck draft`. Adarsh reviews wording and numbers.
