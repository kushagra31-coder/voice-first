# Haan · Pitch deck content (source text for the PDF)

> One `##` per slide. `KICKER` = small caps label, `TITLE` = serif headline, then body.
> `[SHOT: file]` = app screenshot from `scratchpad/deck/shots/`. `[BIG: …]` = oversized red number.
> Sources are numbered [n] and listed on the last slide.

---

## 1 · Cover (dark)

KICKER: India Runs on Voice · Track: Healthcare · Team TriVox
TITLE: Haan
SUB: Say it once. Donors are on their way.
BODY: A voice-first app that turns one spoken sentence from a panicked family member into a verified alert to eligible blood donors within 5 km, in Hindi, Marathi, Gujarati, Hinglish or English. No app, no login, no typing.
FOOT: Live demo: haan.adarzhpawar.workers.dev · Code: github.com/kushagra31-coder/voice-first · 30 Nov 2026

---

## 2 · The problem (dark)

KICKER: 2:07 a.m., outside a blood bank in Indore
TITLE: "Arrange two units of O negative by morning."
BODY:
The blood bank is out of stock. The doctor hands the family a requisition slip and the search begins: dozens of phone calls, forwards to every WhatsApp group, strangers who turn out to be the wrong blood group or 40 km away.
The person doing this is exhausted, scared, often far from home, and frequently more comfortable speaking Hindi or Marathi than typing English into a form.
Every hour spent searching is an hour a surgery, a delivery or a thalassaemia transfusion waits.

---

## 3 · Who has this problem, where, how often

KICKER: The problem in numbers
TITLE: A shortfall measured in millions of units
[BIG: 14.6 M] units of blood India needs every year [1]
[BIG: ~2 M] units short a year, per an independent 2022 national estimate [2]
[BIG: 26%] of people live within 30 minutes of a blood bank [3]
BODY:
Who: the patient's attendant (a family member) standing in a hospital corridor; the voluntary donor nearby who would help if asked in time; the blood bank technician who otherwise spends shifts phoning donor lists.
Where: everywhere, but hardest in Tier-2/3 cities and district hospitals, where 4,205 registered blood banks [4] serve patients who travel in from villages.
How often: every day, in every blood bank, whenever stock of a group or component runs out. Rare groups (O−, AB−) and platelets (5-day shelf life) fail first.

---

## 4 · Why today's options fail

KICKER: What families do today
TITLE: Searching, not dispatching
TABLE:
| Option | What goes wrong at 2 a.m. |
|---|---|
| Calling relatives and friends | Slow, exhausting, rarely the right blood group nearby |
| WhatsApp forwards | Unverified, no location, no eligibility check, stale for days, spam for donors |
| e-RaktKosh (government portal) | Shows stock, does not find donors; ~22% of blood banks rarely or never update it [3] |
| Donor apps and websites | Need download, signup and typing in English; you search a list and call people one by one |
| Blood bank staff calling donors | Busy technicians, paper lists, minutes per call |
BODY: Nobody closes the loop: who was alerted, who said yes, who is on the way, and when to stop asking.

---

## 5 · Our solution

KICKER: The 30-second flow
TITLE: One sentence in. Donors out.
STEPS:
1. **Scan & speak.** The attendant scans the QR code at the blood bank and says: "2 unit O negative platelets chahiye, slip 4821."
2. **Read back.** Haan repeats it as a ticket: "Alert donors for 2 units of O negative platelets, slip 4821?" Any word can be corrected by voice or one tap.
3. **"Haan."** Eligible donors are alerted instantly: exact blood group, within 5 km, at least 90 days since last donation.
4. **Live and self-closing.** Donors reply "Haan" on WhatsApp. The attendant sees "1 of 2 confirmed" on a live radar; the request closes itself when enough donors are coming, so nobody gets an unnecessary call.
[SHOT: 03-listening.png] [SHOT: 05-confirm.png] [SHOT: 07-dispatch-locked.png] [SHOT: 10-closed.png]

---

## 6 · Why voice first

KICKER: Designed for the worst moment of someone's life
TITLE: Voice is not a feature here. It is the only interface that works.
BODY:
- **Stress:** shaking hands and a file under one arm; speaking is faster than a form.
- **Language:** many attendants speak Hindi, Marathi or Gujarati fluently but cannot type them. Haan understands Hinglish and code-mixed speech ("do unit B positive blood").
- **Noise:** hospital corridors are loud. The mic uses noise suppression, detects noise without speech and asks the user to hold the phone closer.
- **Accuracy over speed:** low-confidence or incomplete answers are re-asked, never guessed. Everything is read back before dispatch. Medical details are confirmed, not assumed.
- **Fallbacks:** type instead (keyboard button), tap any word on the confirmation ticket to change it, switch language at any time.
[SHOT: 11-hindi-question.png] [SHOT: 04-clarifying.png]

---

## 7 · Product walkthrough

KICKER: What we built (working prototype)
TITLE: Every screen, one conversation
ROW: [SHOT: 02-idle.png] Tap to speak · [SHOT: 03-listening.png] The orb listens and speaks · [SHOT: 05-confirm.png] Confirm ticket · [SHOT: 06-confirm-picker.png] Tap a red word to fix it · [SHOT: 08-verify-otp.png] OTP unlock for donor details · [SHOT: 09-dispatch-unlocked.png] Live donor list
BODY: Built as an installable web app (PWA): it opens from a QR code in any phone browser, no app store, works on low-end Android.

---

## 8 · How it works

KICKER: Architecture in plain words
TITLE: Speech in the browser, matching on the server, updates live
BODY:
1. **Voice:** the browser's speech recognition and speech synthesis (no API key, no cost). Our own parser extracts blood group, units, component and slip number from Hindi, Marathi, Gujarati, English and mixes, including spoken numbers ("do", "teen") and common mishearings.
2. **Conversation:** a state machine drives the dialogue: ask only for what is missing, read back, confirm, correct.
3. **Matching:** the API finds donors with a geospatial query: exact blood group, within 5 km of the hospital, eligible by last donation date, not already alerted.
4. **Alerts:** WhatsApp message per donor (simulated in the prototype; real WhatsApp Business API plugs in with a key).
5. **Live updates:** Socket.io pushes every donor reply to the attendant's phone and the blood bank console; the request auto-closes when confirmed donors reach the units needed.
STACK: Next.js PWA · Express + Socket.io · MongoDB (2dsphere) · Docker Compose (runs with zero configuration) · 400+ automated tests

---

## 9 · Trust, safety and privacy

KICKER: Built for a regulated, sensitive domain
TITLE: Privacy by default
BODY:
- **Donor numbers are never exposed by default.** The attendant sees counts and live status only; names and phone numbers unlock after the attendant verifies their own mobile number with an OTP. A donor's full number is shared only after that donor says yes.
- **No payment, ever.** Paid donation was ordered phased out by the Supreme Court (Common Cause v Union of India, 1996) [5]. Haan only connects voluntary donors and never offers or handles money for blood.
- **Medical rules in code:** exact blood group match and donation interval (90 days; 120 days for women per NBTC guidelines [6]). The blood bank still does all screening and cross-matching.
- **Slip number:** every request carries the hospital requisition slip so staff can verify it is real.
- **DPDP Act 2023 / Rules 2025 [7]:** explicit opt-in consent from donors, purpose-limited data use, masked numbers in every log and screen.
[SHOT: 07-dispatch-locked.png] [SHOT: 08-verify-otp.png]

---

## 10 · Market

KICKER: Who pays, and how many of them
TITLE: Every blood bank in India is a customer
[BIG: 4,205] registered blood banks: 1,585 private · 1,252 charitable · 1,265 government · 103 Red Cross [4]
BODY:
- **Serviceable market (paid subscription):** 2,837 private and charitable blood banks × ₹60,000–1,56,000 a year = **₹17–44 crore ARR**.
- **Government blood banks (1,265 + Red Cross):** reached through CSR sponsorship and state licensing, not direct sales.
- **Benchmarks:** blood bank and hospital software in India already sells for ₹4,500–18,000 a month [8], so our price fits existing budgets.
- **Expansion:** multi-hospital chains, the 12,625 private hospitals empanelled under AB-PMJAY [9], and camp management for colleges and companies.
- **3-year goal:** 150 paying blood banks (≈ ₹1.1 crore ARR) plus CSR-funded deployments in government hospitals across 3 states.

---

## 11 · Business model (dark)

KICKER: How Haan makes money
TITLE: Free for families and donors. Paid by institutions.
STREAMS:
1. **Blood bank subscription (core revenue).** Starter ₹4,999/month (1 blood bank, 300 requests); Pro ₹12,999/month (multi-site, 1,000 requests, console, donor CRM, audit logs, analytics).
2. **Messaging credits.** WhatsApp, SMS and voice-call credits beyond the plan, resold with a margin.
3. **CSR sponsorship.** Companies fund deployments at government hospitals and get verified impact reports (requests filled, minutes saved). Healthcare is an eligible CSR activity under Schedule VII [10].
4. **Licensing (year 2+).** District and State Blood Transfusion Council deployments, integrated with e-RaktKosh.
5. **Blood-drive SaaS.** Paid camp registration and eligibility tracking for colleges and companies, which also grows the opted-in donor base.
NEVER: We will never charge patients or donors, sell donor data, or show ads.

---

## 12 · Unit economics

KICKER: Cost per request vs price
TITLE: About ₹4 to serve a request
TABLE:
| Cost item (per request) | Assumption | Cost |
|---|---|---|
| WhatsApp donor alerts | 10 utility messages × ₹0.115–0.145 [11], + BSP fee | ₹1.2–4.5 |
| OTP for attendant | 2 SMS × ₹0.15–0.25 + GST [12] | ₹0.4–0.6 |
| Speech (optional cloud upgrade) | 30 s STT + read-back TTS (Sarvam) [13] | ₹0.9 |
| Browser speech (default) | Web Speech API | ₹0 |
| **Total** | | **₹2.4–5.9** |
BODY:
- Starter plan: 300 requests × ~₹4 + ~₹600 hosting share ≈ ₹1,800 cost against ₹4,999 → **~64% gross margin**.
- Pro plan: 1,000 requests × ~₹4 + ~₹1,500 hosting ≈ ₹5,500 against ₹12,999 → **~58% gross margin**.
- Key risk: if Meta classes the alert as "marketing" instead of "utility", WhatsApp cost rises ~7×. Alerts are strictly transactional templates; SMS is the fallback.

---

## 13 · Third-party dependencies: cost and risk

KICKER: What we rely on, what it costs, what if it fails
TABLE:
| Dependency | Use | Cost | Risk | Fallback |
|---|---|---|---|---|
| Web Speech API (browser) | Speech-to-text, text-to-speech | Free | Best on Chrome/Android; accuracy drops in noise | Re-ask, read-back, type or tap |
| Sarvam AI / Bhashini | Better Indian-language speech | ₹30/hour STT, ₹30/10k chars TTS [13]; Bhashini free for pilots | API availability, latency, approval for production | Browser speech |
| WhatsApp Business Platform | Donor alerts | ~₹0.12–0.15 per utility message [11] | Template approval, category reclassification, INR billing migration by 31 Dec 2026 | SMS, voice call |
| SMS (MSG91 or similar) | OTP, fallback alerts | ₹0.15–0.25 + GST [12] | DLT registration (sender ID, templates) | WhatsApp OTP |
| Exotel / Twilio | Automated call to donors who do not reply | Quote-based, per minute | Cost scales with donor pool | WhatsApp reminder |
| MongoDB Atlas | Database | Free tier → ~$57/month per node (M10) [14] | Shared tier has no SLA | Self-hosted Mongo (Docker) |
| Hosting (Cloudflare / Render / Vercel) | Web app and API | Free → ~$7–20/month [15] | Cold starts on free tiers | Any Docker host |
BODY: Every paid dependency is optional. With no keys at all, the full app runs on `docker compose up` and simulates messaging, so a blood bank pilot can start at zero cost.

---

## 14 · Go-to-market

KICKER: From one blood bank to a state
TITLE: Start where the pain is, prove it, then spread
PHASES:
1. **Pilot (months 0–3):** one blood bank in Indore. QR posters at the blood bank counter. Seed 200 opted-in donors through NSS units, college clubs, Red Cross volunteers and local donor groups.
2. **City (months 3–9):** 10 blood banks in Indore and Bhopal. Shared donor pool across hospitals. First paid Starter subscriptions from private and charitable blood banks; first CSR sponsor for a government hospital.
3. **State (months 9–24):** Madhya Pradesh State Blood Transfusion Council partnership; Maharashtra and Gujarat next (our Marathi and Gujarati support is already built).
CHANNELS: blood bank officers (direct sales and referrals), hospital chains, CSR teams of companies with healthcare mandates, college NSS and corporate blood-drive organisers (donor supply).

---

## 15 · Pilot success metrics and the main risk

KICKER: How we will know it works
TABLE:
| Metric | Target |
|---|---|
| Time to first donor confirmation | under 15 minutes |
| Requests fully covered by Haan donors | at least 70% |
| Manual phone calls per request | fewer than 5 |
| Read-back corrections needed | fewer than 20% |
| Fake or invalid requests | under 1% |
| Attendants who say it saved time | at least 80% |
RISK: **Donor cold start.** An alert is only as good as the donors nearby. Mitigation: seed donors before launch through NSS units, colleges and blood-drive SaaS; fall back to the blood bank's own backup donor list; show the blood bank phone when no donor is in range.

---

## 16 · Roadmap

KICKER: What's next
TITLE: From prototype to production
BODY:
- **Next 3 months:** real WhatsApp Business templates, SMS OTP with DLT, IVR call for donors who don't reply, staff login for blood bank consoles, more languages (Tamil, Telugu, Kannada, Bengali).
- **6–18 months:** e-RaktKosh and blood bank software integration (stock-aware routing), multi-hospital pooling, donor health questionnaire and deferral tracking, offline-tolerant PWA.
- **Long term:** the default "voice front door" for blood requests in India, with every blood bank one QR code away.

---

## 17 · Team and honesty (what is real today)

KICKER: Team TriVox
TEAM:
- **Kushagra Singh Tomar**: backend and voice engine (API, matching, realtime, speech parser)
- **Adarsh Pathade**: lead and frontend (product design, PWA, conversation state machine, deployment)
- **Mitushi Tawar**: research (market, regulation, pricing, user research)
WORKING TODAY: the full voice flow in Hindi, Marathi, Gujarati and English (plus Hinglish), read-back and correction, donor matching rules, live updates, OTP-gated donor details (OTP simulated), auto-close, zero-config Docker setup, public live demo.
SIMULATED IN THE PROTOTYPE: WhatsApp messages, SMS OTP delivery and donors (seeded test data). Each plugs in with an API key; without one the app says "key not set" and simulates.

---

## 18 · Sources

1. Requirement 14.6 million units/yr: NBTC-commissioned study (2018), via DGHS Blood Transfusion Services, dghs.mohfw.gov.in/bts.php
2. ~12.6 M units collected, ~2 M shortfall (2022 national study): ISBT Transfusion Today, July 2025
3. Access within 30 min (26%) and e-RaktKosh update gaps (22%): Observer Research Foundation, "Securing India's lifeblood"
4. 4,205 blood banks by sector (Jan–Jun 2024 data): Parliament reply, eparlib.sansad.in
5. Common Cause v Union of India, W.P.(C) 91/1992, judgment 4 Jan 1996
6. NBTC Revised Donor Selection Guidelines, June 2017
7. Digital Personal Data Protection Act 2023; DPDP Rules notified Nov 2025
8. Blood bank / HMIS software pricing: Birlamedisoft (₹4,500/month), RAKT (~₹96,000/year), Atmsoftek HMIS (₹18,000/month), vendor sites, 2026
9. AB-PMJAY empanelled hospitals (12,625 private of 29,281): Lok Sabha reply, Aug 2024
10. Companies Act 2013, Schedule VII (healthcare)
11. WhatsApp Business Platform pricing, India utility ₹0.115–0.145 per message: Meta developer docs; Free Press Journal; AiSensy (2026)
12. SMS OTP pricing India ₹0.15–0.25 + GST: MSG91 and aggregator comparisons (2026)
13. Sarvam AI pricing: docs.sarvam.ai (STT ₹30/hour, TTS ₹30 per 10,000 characters)
14. MongoDB Atlas pricing: mongodb.com/pricing (M10 from $56.94/month)
15. Render (Starter ~$7/month), Vercel Pro ($20/user/month): vendor pricing pages
