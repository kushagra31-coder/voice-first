# Haan — Pitch Deck

> Hackathon: India Runs on Voice (Scaler × Wispr Flow) · Round 2 "The Build"
> Theme: Healthcare access · Team: Adarsh Pathade, Kushagra Singh Tomar
> 30 Nov 2026

---

## Slide 1 — Title

**Haan**
Voice-first emergency blood donor dispatch for India.
Speak one sentence in Hindi. Nearby donors are alerted in seconds.

Team: Adarsh Pathade (frontend/lead) · Kushagra Singh Tomar (backend)
Theme: Healthcare access

---

## Slide 2 — The Problem

It is 2 a.m. A road accident. The doctor says: "Arrange two units of O-negative blood by morning."
The family member runs to the blood bank corridor. No blood in stock.
They spend the next two hours making frantic calls, sending unverified WhatsApp forwards, and struggling with an English-only donor portal they cannot type on while shaking.
This happens daily across thousands of hospitals in India.

---

## Slide 3 — Who Has It, Where, How Often

Panicked patient attendants — mostly family members from Tier-2 and Tier-3 cities — standing outside hospital emergency wards and blood banks.

India requires roughly 14.6 million units of blood per year. [NBTC Annual Report 2022–23]
About 30% still comes from replacement donors, meaning roughly 4.4 million units per year are arranged by families scrambling for donors. [NBTC Annual Report 2022–23]
India has over 3,200 licensed blood banks. [National AIDS Control Organisation / NBTC data]

---

## Slide 4 — Why Today's Options Fail

| Option | Why it fails |
|---|---|
| Calling friends / family | Exhausting, slow, unreliable in the middle of the night |
| WhatsApp forwards | Unverified, reach the wrong blood group, no one knows who is closest |
| Hospital portals | English-only, require typing and login, not usable under stress |
| Blood bank staff calls | Staff are busy with the lab; each call takes 3–5 minutes |

No existing tool lets an attendant send a verified, language-aware alert to nearby donors in under 30 seconds without an app download, a login, or typing a single word.

---

## Slide 5 — Our Solution: The 30-Second Voice Flow

**Haan** is a zero-login Progressive Web App opened by scanning a QR code at the blood bank.

1. **Tap** the microphone. Speak one sentence in Hindi, Marathi, Gujarati, or English.
   *"MY Hospital mein 2 unit O-negative chahiye, accident case hai."*
2. **Confirm** the read-back. The app asks for any missing detail (component, slip number).
   *"2 unit O-negative, slip 4821 — sahi hai?"* → say "Haan".
3. **Dispatch** — eligible donors within 5 km receive a WhatsApp alert instantly.
4. **Close** — when enough donors confirm, the alert closes itself. Attendant sees donor name, phone, ETA live.

No app download. No form. No English. No login.

---

## Slide 6 — Why Voice Comes First

A panicked attendant in a loud hospital corridor cannot:
- Navigate menus or dropdowns under emotional stress
- Spell medical terms in English
- Complete multi-step forms while holding medical files

Many users in Tier-2/3 India speak regional languages fluently but cannot type them.
One tap, one breath, one confirmation — that is the entire interaction.

The app handles noise (echo cancellation + noise suppression), low confidence (re-asks rather than guessing), mixed languages (Hindi + English medical terms), and voice failure (shows a large-tap blood-group grid as fallback).

---

## Slide 7 — Live Demo Flow (What the Video Shows)

1. Attendant opens Haan on a phone browser by scanning a QR code at the blood bank.
2. GPS matches the hospital automatically. Screen shows only: hospital name + big mic button.
3. Attendant taps, says: *"2 unit O-negative chahiye, 4821 slip number hai."*
4. App reads back: *"2 unit O-negative, slip 4821 — sahi hai?"* → Attendant says "Haan".
5. Three eligible donors are alerted. Two accept within seconds. Screen shows: name, phone, ETA.
6. When 2 donors confirm, alert closes. Third donor gets: *"Requirement poora ho gaya, dhanyavaad."*
7. Blood bank console shows the full audit log in real time.

---

## Slide 8 — How It Works (Architecture in Words)

**Browser (PWA):** Web Speech API captures the attendant's voice (no server call, no key needed). A parser extracts blood group, units, component, and slip number. A state machine (6 states) manages the flow. Socket.io receives live updates.

**API (Express + Socket.io):** Validates the request, checks for duplicates using the slip ID, and runs a MongoDB geospatial query. Finds donors matching the exact blood group, within 5 km, eligible (donated ≥ 90 days ago or never), and not already helping another request. Creates one alert record per donor, logs every event, and pushes live updates over sockets.

**Notifications:** Simulated WhatsApp message and automated voice call fallback by default. Real sending activates only when API keys are set — no crash, no silent failure.

**Database:** MongoDB with 2dsphere geo index on donor and hospital locations.

---

## Slide 9 — Trust and Safety

- **GPS verification:** The browser checks that the attendant is within 500 m of the hospital. Demo mode shows a badge and bypasses this for judges.
- **Slip ID verification:** 4–6 digit hospital requisition slip number is required and must pass staff review before dispatch.
- **Read-back confirmation:** Every request is read back and verbally confirmed before any alert is sent.
- **Exact blood-group matching:** Only donors with the exact requested blood group are alerted. O-negative is never sent to an O-positive request.
- **90-day rule:** Donors who gave blood less than 90 days ago are not alerted. [NBTC / WHO safe donation interval]
- **Donor privacy:** The donor's location is never shown to the attendant — only distance and ETA. The phone number is shared only after the donor taps "Haan" (consent).
- **Donor availability:** Donors already helping another request are skipped. A declined donor is not re-alerted for 24 hours.

---

## Slide 10 — Addressable Market

India needs approximately 14.6 million units of blood per year. [NBTC Annual Report 2022–23]
Roughly 30% (≈ 4.4 million units/year) still comes from replacement donors arranged by families. [NBTC Annual Report 2022–23]
India has 3,200+ licensed blood banks across 28 states and 8 UTs. [NBTC / NACO data]
A single blood bank in a Tier-2 city may handle 50–200 urgent replacement requests per month. [SOURCE NEEDED — to be validated in pilot]

Initial focus: hospitals in mid-size cities (Indore, Bhopal, Nagpur) with active NSS / NGO donor networks within 5 km.

---

## Slide 11 — Third-Party Dependencies: Cost and Risk

| Dependency | What we use it for | Cost | Risk | Our fallback |
|---|---|---|---|---|
| **Web Speech API** | Attendant STT + TTS (no key) | Free | Chrome/Edge only; accuracy drops in noise; no offline | Tap-grid fallback for blood group; re-ask for missing fields |
| **Sarvam / Bhashini** | Cloud STT+TTS upgrade (optional) | ≈ ₹0.02–0.05 / 15 s clip [Sarvam pricing page, 2024] | API availability; latency; template approval | Falls back to Web Speech API; feature flag |
| **WhatsApp Business API** | Donor alert messages | ≈ ₹0.35–0.70 / conversation [Meta pricing, India tier, Nov 2026] | Template approval (3–7 days); session window (24 h) | Simulated by default; plain SMS as secondary fallback |
| **Exotel / Twilio voice calls** | Automated call fallback for non-responding donors | ≈ ₹0.75–1.20 / min [Exotel public pricing, 2024] | Per-minute cost scales with donor pool size; regulatory DND issues | Skipped if key not set; simulated in prototype |
| **MongoDB Atlas (M0 free tier)** | Production database | Free up to 512 MB | Shared cluster; no SLA; Atlas region (Mumbai) latency | Local Mongo in Docker for self-hosted; upgrade to M2 (≈ \$9/month) for production |
| **Render (free web service)** | API hosting | Free; sleeps after 15 min idle | Cold start ≈ 50 s; 512 MB RAM limit | Upgrade to Starter (≈ \$7/month); self-host on a VPS |
| **Vercel (Hobby)** | Web PWA hosting | Free | Build time and bandwidth limits; no SLA | Upgrade to Pro (≈ \$20/month) for production |

---

## Slide 12 — Compliance

**Voluntary unpaid donation only:** Paying donors or taking commissions on blood donations is prohibited under the Supreme Court 1996 ruling and India's National Blood Policy. Haan never offers, suggests, or facilitates any payment to donors.

**NBTC rules:** All donor eligibility checks (90-day interval, blood group exact match) follow National Blood Transfusion Council guidelines. [NBTC Technical Manual, 4th Ed.]

**DPDP Act privacy:** Donor location is never shared with attendants. Phone number is shared only after explicit donor consent (tap "Haan"). No personal data is stored beyond what is needed for dispatch.

**No medical advice:** The app is a logistics tool. It does not advise on blood compatibility, medical suitability, or clinical decisions.

---

## Slide 13 — Business Model

**Always free for patients, attendants, and donors.**

Revenue comes from institutional buyers:

1. **B2B SaaS for hospitals and blood banks:** Monthly subscription for the voice-dispatch console, donor CRM, real WhatsApp/call credits, and audit logs. Reduces staff calls and surgery delays.
2. **CSR sponsorships:** Corporates, pharma companies, and healthcare networks sponsor deployments and communication credits for government hospitals in exchange for verified impact metrics.
3. **Campus and corporate blood drive SaaS:** Paid camp-management workflow (registration, eligibility tracking, certificates) for companies and colleges — which simultaneously builds the local opted-in donor pool.
4. **Public health / SBTC licensing:** Long-term licensing or partnership with State Blood Transfusion Councils once pilot metrics are validated.

---

## Slide 14 — Go-to-Market

**Phase 1 (pilot — 3 months):** One blood bank in Indore (MY Hospital). Seed 150–200 opted-in donors through Holkar Science College NSS unit, Indore Blood Donors Club, and local Red Cross volunteers. Measure the six pilot metrics (Slide 15).

**Phase 2 (city — months 4–12):** Expand to the other 4 Indore hospitals in the seed data. Partner with one corporate office and one engineering college for campus donor drives.

**Phase 3 (region):** Neighbouring cities (Bhopal, Ujjain, Jabalpur) via hospital associations and district health offices.

The QR code at the blood bank window is the only distribution needed for attendants. Donor acquisition is ground-level, via trusted community channels, not digital advertising.

---

## Slide 15 — Pilot Success Metrics

[Targets from docs/PROJECT_PLAN.md §10]

| Metric | Target |
|---|---|
| Median time: first tap → first donor confirmation | Under 15 minutes |
| Share of requests fully covered through the app | 70% or higher |
| Manual calls the attendant still makes after using Haan | Fewer than 5 per request |
| Fake or duplicate alerts reaching donors | Under 1% |
| Regional-language requests needing correction after read-back | Under 20% |
| One-question attendant survey ("Did this save you time?") | 80% or more saying yes |

---

## Slide 16 — Main Risk and Mitigation

**Risk: Donor cold start.**
Alerts only work if enough opted-in, eligible donors live near the hospital. In Tier-2/3 cities at launch, the pool may be very thin. If the pool is thin, the product feels fast but delivers nothing.

**Mitigation:**
- Seed the first 150–200 donors before going live through NSS units, NGO clubs, and college drives — not through digital ads.
- Show the blood bank's own backup contact list (already in the app) whenever the matched pool is too small, so the product is still useful even at Day 1.
- Donor join form is a QR code — it goes on posters at blood camps, college notice boards, and hospital canteens.
- Track "eligible donors within 5 km" as a live dashboard metric; do not launch at a hospital until the number reaches 10+ per blood group.

**Secondary risks:** Speech errors in loud corridors (read-back confirmation + tap fallback) · GPS misuse (500 m radius check + slip ID verification) · WhatsApp template rejection delays (simulated mode as fallback, no blocking).

---

## Slide 17 — Roadmap After the Hackathon

Near-term (3–6 months post-pilot, with hospital partner):
- Real WhatsApp Business API integration with pre-approved templates
- Real IVR / voice call via Exotel for donors who do not tap
- OTP or silent flash-call verification for donor phone numbers
- More Indian languages: Tamil, Telugu, Kannada, Punjabi
- Staff login with per-blood-bank role access

Medium-term (6–18 months):
- SBTC / district health office integration for public-sector blood banks
- Blood component inventory sync with blood bank LIS (laboratory information system)
- Multi-hospital pooling (request routed to the nearest hospital with stock, not just the original)
- Donor health history (medical questionnaire, deferral tracking) in compliance with NBTC guidelines

Long-term vision:
- National donor registry layer, interoperable with eRaktkosh [National Blood Bank Software, NIC]
- Predictive dispatch (surge alerts before major surgeries or festivals)

---

## Slide 18 — Ask / Closing

Haan turns a 2-hour family ordeal into a 30-second voice interaction.

We are not solving India's blood shortage. We are making the replacement-donor process faster, calmer, and safer — for the attendant who is already there, already panicking, already in the right place.

One hospital. One QR code. One sentence.

**Next step:** a three-month pilot at one Indore blood bank with 150 seeded donors.

Thank you.

---

*All numbers with [NBTC / NACO / SOURCE NEEDED] tags require source verification before the final PDF is submitted. Numbers without tags are derived from the project documents or publicly stated platform pricing.*
