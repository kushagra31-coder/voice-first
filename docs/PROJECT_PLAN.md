# Emergency Blood Dispatch — Voice-First PWA (Project Plan)

> Working name. Hackathon: **India Runs on Voice** (Scaler × Wispr Flow) — Round 2 "The Build".
> Theme: **Healthcare access**. Repo: https://github.com/kushagra31-coder/voice-first
> Deadline: **30 Nov, 11:59 PM** (landing page says 29 Nov — target 29 Nov to be safe). One submission only.

---

## 1. The Idea in One Line

A panicked family member at a hospital blood bank scans a QR code, **speaks one sentence in Hindi/Hinglish**, confirms the read-back, and verified nearby donors of the **exact blood group** get a WhatsApp alert. The first donors who tap "Haan" are shown live to the attendant, and the alert closes itself when enough donors confirm.

---

## 2. Round 2 Requirements (what we must deliver)

| # | Requirement | How we meet it |
|---|---|---|
| 1 | Voice-first: end users give input by voice | Attendant's entire flow (request → follow-ups → confirmation) is spoken |
| 2 | One core flow working end to end | Speak → clarify → read-back → dispatch → donors accept → auto-close |
| 3 | Public GitHub repo | `kushagra31-coder/voice-first` (public) |
| 4 | Runs via `docker compose up` | 3 services: `web`, `api`, `mongo` |
| 5 | Starts without `.env` / real keys, main screen visible | Browser speech APIs + local Mongo need no keys; key-based features show **"key not set"** and fall back to simulation |
| 6 | `.env.example` with every variable | Placeholders only, never real keys |
| 7 | YouTube demo ≤ 3 min, public/unlisted | Recorded at the end |
| 8 | Pitch deck PDF ≤ 30 pages / 10 MB, **text only is read** | Problem, users, market, third-party dependencies + cost/risk, go-to-market |
| 9 | Live link (optional bonus) | Vercel (web) + Render (api) + MongoDB Atlas |

---

## 3. Tech Stack

| Layer | Choice |
|---|---|
| Frontend | **Next.js** (App Router, TypeScript) + **Tailwind**, PWA via **Serwist** |
| Backend | **Express** (TypeScript) + **Socket.io** (live updates) |
| Database | **MongoDB** (seeded on startup, `2dsphere` geo index) |
| Voice (no keys) | Browser **Web Speech API** (STT, `hi-IN` / `en-IN`) + **speechSynthesis** (TTS) |
| Voice (optional, key-gated) | Sarvam / Bhashini STT-TTS upgrade |
| Messaging (optional, key-gated) | WhatsApp Business API, Exotel/Twilio voice calls — **simulated by default** |
| Run | `docker compose up` → `web`, `api`, `mongo` |
| Live (optional) | Vercel + Render + MongoDB Atlas (all free tiers) |

Not used: Neon / Postgres (dropped to keep it simple).

---

## 4. What's in the App

**One product. Two apps + a database. Four screens inside the `web` app.**

| Route | Who uses it | Voice? |
|---|---|---|
| `/` | **Attendant** (patient's family) — the core product | **Fully voice** |
| `/donor/[alertId]` | **Donor** — opened from the WhatsApp alert link | Buttons + optional spoken prompt |
| `/donor/join` | **New donor** — sign-up via QR at camps/colleges | Short form + optional "Bol kar bhariye" mic |
| `/console` | **Blood bank staff** | No (desk tool) |

---

## 5. Attendant Voice Flow (`/`) — the core

Strict 6-state machine: `IDLE → LISTENING → CLARIFYING → CONFIRMING → DISPATCHING → CLOSED`

1. **IDLE** — GPS matches one of 5 mock Indore hospitals (within 500 m). Screen shows only: hospital pill, language indicator, big red mic. Spoken prompt: *"Mic dabaiye aur blood group aur unit bataiye."*
2. **LISTENING** — Pulsing waveform, live transcript, Stop button. Noise suppression + echo cancellation on.
3. **CLARIFYING** — Extracts 4 fields:
   - `blood_group` (A+, A-, B+, B-, AB+, AB-, O+, O-)
   - `units` (1–6)
   - `component` (whole_blood / platelets / plasma)
   - `requisition_slip_id` (4–6 digits)

   Asks **one short spoken question per missing field**, in the user's language.
4. **CONFIRMING** — Card with blood group in 48px bold + units, component, hospital, slip ID. Spoken read-back with explicit Rh: *"Aapne O-negative (O-minus) bola, sahi hai?"* Big **Haan / Nahi** buttons as fallback.
5. **DISPATCHING** — Donors are alerted immediately. In parallel the app asks: *"Donor aapko call kar sakein, iske liye apna mobile number boliye."* (read-back + keypad fallback, skippable; never blocks alerts; **no login / OTP for attendants**). Live progress: "Alerting 3 eligible donors within 5 km" → "1 of 2 units confirmed". Each acceptance plays a chime, shows donor name + phone + distance/ETA, and is announced aloud.
6. **CLOSED** — When confirmed donors = units requested: *"Sabhi donors confirm ho gaye hain, alert band kar diya gaya hai."* Remaining alerts are cancelled.

### Handling Indian speech, noise and errors
- **Normalization:** "minus" → `-`, "plus" → `+`, "bottle/unit/bag" → units, "do/teen" → 2/3, "safed khoon / SDP / RDP / platlets" → platelets.
- **Languages:** Hindi, Hinglish, Marathi, Gujarati, Indian English. Always reply in the detected language.
- **Low confidence (< 0.75) or 3 s of noise:** never guess → *"Yahan shor zyada hai, phone ko muh ke paas laakar boliye."*
- **"Nahi" at confirmation:** *"Kya badalna hai — blood group, unit, ya slip number?"* → re-capture only that field.
- **GPS denied:** *"Aap kis hospital mein hain?"* by voice.
- **Voice fails twice:** big tap grid of blood groups appears as an emergency fallback.

---

## 6. Donor Side

### Who gets alerted (strict matching)
A donor is alerted only if **all** are true:
1. **Exact same blood group** as requested (O− request → only O− donors)
2. **Within 5 km** of the hospital (Mongo `$near` geo query)
3. **Last donated ≥ 90 days ago**
4. **Available** — not already en route for another request, not declined in the last 24 h

Console shows the funnel, e.g. *"8 O− donors in city → 3 within 5 km → 2 eligible → 2 alerted"*.

### How a donor accepts (`/donor/[alertId]`)
1. Donor gets a **WhatsApp alert** (simulated in prototype):
   > 🩸 Urgent: 2 units O-negative needed at MY Hospital, Indore (2.1 km from you). Slip verified.
   > [ ✅ Haan, aa raha hoon ] [ ❌ Abhi nahi ]
2. Taps **Haan** →
   - **Attendant sees:** donor name, **phone number** (tap to call), distance + ETA.
   - **Donor gets:** blood bank map location, attendant's number, "carry an ID".
3. If donor doesn't respond in a few minutes → **automated voice call** fallback: *"Haan bolein ya 1 dabaiye"* (simulated).
4. When enough donors confirm → others get *"Requirement poora ho gaya, dhanyavaad."*

**Privacy rule:** donor's **location is never shown** to the attendant — only distance and ETA. Phone is shared only after the donor taps Haan (consent). (DPDP Act + donor safety.)

### Donor registration (`/donor/join`)
- Opened via QR at blood camps, colleges, NSS events.
- **Single-page short form** (not multi-step):
  - Name, phone (numeric keypad)
  - Blood group (8-button grid)
  - Last donated: Never / < 3 months / 3–6 months / 6+ months
  - "Use my location" button
  - Preferred language
- Optional **"Bol kar bhariye"** mic: *"Main Rahul, B-positive, chhe mahine pehle diya tha"* → auto-fills the form.
- Not in prototype: OTP verification, donor login, full medical questionnaire (mention in deck).

### No cash rewards / no referral money
Paying donors or paying for referrals is **not allowed** (voluntary, unpaid donation only — Supreme Court 1996, National Blood Policy, NBTC). Not included.

---

## 7. Blood Bank Staff Console (`/console`)

Used by the **blood bank technician / officer**. No login in prototype (hospital picker); deck says real version has per-blood-bank staff login.

**Header:** hospital picker · live connection dot · demo-mode badge

1. **Live counts:** open requests · waiting for slip check · donors on the way · units collected today
2. **Requests list:** blood group, units, component, slip ID, time since request, language, status
   (`Waiting for slip check → Verified → Alerting → Donors confirmed → Done` / `Rejected` / `Cancelled`), progress bar
3. **Request details:**
   - Slip check: Verify / Reject (auto-verify toggle for demo)
   - Original spoken sentence next to the extracted fields
   - Attendant contact (masked)
   - Donors: name, group, distance, ETA, status (alerted → accepted → arrived → donated) with **Arrived / Donated** buttons
   - Alert log (WhatsApp + calls with timestamps)
   - Close / Cancel request
4. **Donor list:** 15 donors, filter by group, eligibility, distance, language
5. **Backup contacts:** blood bank's own fallback list, shown when not enough donors respond
6. **Activity log:** live feed of all events

---

## 8. Backend (`api`)

- **Seed data:** 5 Indore hospitals (MY Hospital, Bombay Hospital, CHL Hospital, …) + 15 donors (`name`, `blood_group`, `location`, `phone`, `last_donated_days_ago`, `language`).
- **Matching:** geo query + exact blood group + 90-day rule + availability.
- **Anti-fake checks:** GPS within 500 m of hospital, slip ID format + staff verify, duplicate request blocking.
- **Notifications:** simulated WhatsApp + voice calls with an event log; real sending only if keys are set.
- **Realtime:** Socket.io pushes updates to attendant, donor and console screens.
- **Request lifecycle + audit log.**

---

## 9. Engineering

- `docker-compose.yml` (`web`, `api`, `mongo`), `.env.example`, README with setup + demo script
- CI: `docker compose build` + boot smoke test (protect `main`, all work via PRs)
- Unit tests for the Hinglish parser / entity extraction
- Repo owned by Kushagra; Adarsh has write access. Commit email: `adarzhpawar@gmail.com` (verified)

### Work split (2 devs + agents)
- **Person A:** `web` — attendant voice flow, state machine, parser, UI
- **Person B:** `api` + `mongo` — matching, dispatch simulation, Socket.io, donor pages, console
- Agree on the API + socket event contract first, then work in parallel on separate branches.

---

## 10. Pitch Deck (text-only PDF)

- Problem & solution
- Users (attendants, donors, blood bank staff)
- Market: ~14.6M units/year in India, ~30% from replacement donors (~4M units), 3,200+ licensed blood banks
- **Third-party dependencies + cost/availability risk:** Web Speech API, Sarvam/Bhashini, WhatsApp Business API, Exotel/Twilio, MongoDB Atlas, hosting
- Compliance: NBTC rules, voluntary unpaid donation, DPDP Act privacy
- Business model: B2B SaaS for hospitals/blood banks, CSR sponsorship, campus/corporate blood drive SaaS, SBTC licensing — **always free for patients and donors**
- Go-to-market: one hospital pilot in Indore → nearby hospitals; donor seeding via NSS units, colleges, NGO donor clubs
- Pilot metrics: first donor confirmation < 15 min, ≥ 70% requests covered, < 5 manual calls per request, < 1% fake alerts, < 20% read-back corrections, ≥ 80% "saved time"
- Main risk: donor cold start → NSS/NGO seeding + blood bank backup list

---

## 11. Demo Video Plan (≤ 3 min)

1. Problem in 15 s
2. Attendant scans QR → speaks Hinglish sentence → follow-up question → read-back → "Haan"
3. Donor phone receives alert → taps Haan → attendant screen chimes with donor details
4. Second donor confirms → alert auto-closes
5. Console view: slip verification, donors en route, log
6. Fallbacks in 20 s: noise warning, "Nahi" correction, tap grid
7. Close with impact + business model
