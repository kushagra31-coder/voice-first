# Emergency Blood Dispatch Voice PWA (India)

## 1. The Problem
During sudden medical emergencies in India—such as road accidents, C-sections, or dengue platelet drops—hospital blood banks frequently ask families to arrange replacement blood donors within hours. Panicked relatives end up making dozens of frantic calls, forwarding unverified messages in WhatsApp groups, and struggling with English-only donor portals while running between the ICU and the blood bank.

## 2. Who Has It, Where, and How Often
Patient attendants—especially family members from Tier-2 and Tier-3 cities and nearby towns—standing outside hospital emergency wards and blood banks across India. This happens daily across thousands of hospitals whenever urgent surgeries, deliveries, or trauma cases deplete local stock.

## 3. The Voice-First Product
A zero-login, voice-first Progressive Web App (PWA) opened directly via a link or a QR code placed at the hospital blood bank. The screen displays only a single large, high-contrast microphone button—no forms, dropdowns, or menus.

1. **Tap and speak:** The attendant taps the mic and speaks in their native language, for example: *"MY Hospital mein 2 unit O-negative blood chahiye, accident case hai."*
2. **Clarify and verify:** The PWA automatically captures GPS to confirm the location is the hospital. It extracts the blood group and units, asks a brief voice follow-up if any details are missing (such as whole blood versus platelets, or the requisition slip number to prevent fake alerts), and reads the details back for verbal confirmation.
3. **Dispatch:** The system instantly notifies eligible registered donors within a 5 km radius via WhatsApp alerts and automated local-language voice calls. Donors can tap or say *"Yes"* to accept.
4. **Close the loop:** Confirmed donors receive the exact blood bank location and the attendant's contact information, and the alert automatically closes as soon as enough donors confirm.

## 4. Why Voice Comes First
In a loud, high-stress hospital corridor, a panicked attendant holding medical files cannot navigate menus, spell medical terms, or complete multi-step forms. Many users in India speak regional languages fluently but cannot type in them. A single-button voice PWA lets them trigger a verified, GPS-backed donor search in under 30 seconds without downloading an app or typing a single word.

---

## 5. Prototype Builder Prompt

Build a zero-login, voice-first Progressive Web App (PWA) for emergency blood donor dispatch in India, opened via a direct link or a QR code at a hospital blood bank. Use a strict 6-state machine (`IDLE`, `LISTENING`, `CLARIFYING`, `CONFIRMING`, `DISPATCHING`, `CLOSED`). The home screen (`IDLE`) must display only a live GPS hospital pill at the top, a language indicator, and one large, high-contrast red microphone button—no login screens, dropdowns, or text forms.

### Your Users and Their Languages
Primary users are panicked patient attendants—mostly family members from Tier-2 and Tier-3 Indian cities and nearby towns—standing outside hospital emergency wards and blood banks. They speak fast, emotionally, and often with trembling voices in Hindi, Hinglish (code-switched Hindi with English medical terms), Marathi, Gujarati, or regional Indian-accented English. They use everyday phrasing like *"O-minus"* for O-negative, *"do bottle"* for 2 units, or *"safed khoon"* for platelets.

### The Voice Flow, Step by Step
1. **Launch & GPS Lock (`IDLE`):** On load, request browser GPS and match coordinates against a mock list of 5 local hospitals (e.g., MY Hospital Indore, Bombay Hospital, CHL Hospital) within 500 meters. Display the matched hospital name at the top and speak a 3-second prompt: *"Mic dabaiye aur blood group aur unit bataiye."*
2. **Tap & Speak (`LISTENING`):** The attendant taps the mic button and speaks freely in one breath, e.g., *"Bhaiya, MY Hospital mein 2 unit O-negative chahiye, accident case hai."* Show a pulsing audio waveform and live transcript.
3. **Entity Extraction & Follow-up (`CLARIFYING`):** Parse four required fields: `blood_group` (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`), `units` (integer 1–6), `component` (`whole_blood`, `platelets`, `plasma`), and `requisition_slip_id` (4–6 digit hospital slip number to prevent fake alerts). For any missing field, ask one short spoken question at a time in the user's detected language—e.g., *"Whole blood chahiye ya platelets? Aur blood bank slip number bataiye."*
4. **Mandatory Verbal Confirmation (`CONFIRMING`):** Before dispatching, always read back all four fields clearly in the user's language: *"Confirm kijiye: MY Hospital ke liye 2 unit O-negative whole blood, slip number 4821. Sahi hai toh 'Haan' boliye, badalna hai toh 'Nahi'."*
5. **Dispatch & Close the Loop (`DISPATCHING` -> `CLOSED`):** On hearing *"Haan"* or *"Yes"*, query a mock database of 15 registered donors (each with `name`, `blood_group`, `distance_km`, `phone`, `last_donated_days_ago`, `language`) and filter eligible donors (`last_donated_days_ago >= 90`) within 5 km. Trigger simulated WhatsApp alerts and automated local-language voice calls. Include a toggleable "Donor Demo View" drawer where a tester can simulate a donor tapping or saying *"Yes"* to accept. Automatically transition to `CLOSED` once confirmed donors equal requested `units`, halting all remaining alerts.

### What the Product Says or Shows Back
- **`LISTENING`:** Pulsing red waveform, live streaming transcript, and a "Stop" tap target.
- **`CONFIRMING`:** A high-contrast summary card showing only the Blood Group in 48px bold text, Units, Component, Hospital, and Slip ID—paired with spoken read-back and two large fallback buttons ("Confirm / Haan" and "Change / Nahi").
- **`DISPATCHING` & `CLOSED`:** A live progress bar ("Alerting 8 eligible donors within 5 km" -> "1 of 2 units confirmed"). Each donor acceptance plays an audio chime, displays their name, ETA, and masked phone number, and announces verbally: *"Ek donor confirm ho gaye hain, 10 minute mein pahunch rahe hain."* On `CLOSED`, announce *"Sabhi donors confirm ho gaye hain, alert band kar diya gaya hai."*

### Noise, Accents, Mixed Languages, and Misheard Input
- **Loud ER background noise:** Enable WebRTC `noiseSuppression` and `echoCancellation`. If speech-to-text confidence drops below 0.75 or ambient noise blocks speech for 3 seconds, never guess—speak back: *"Yahan shor zyada hai, phone ko muh ke paas laakar sirf blood group aur unit boliye."*
- **Critical blood-group disambiguation:** Because "B-positive" vs. "B-negative" or "A" vs. "O" are easily misheard, always require high-confidence matching and explicitly confirm the Rh sign aloud: *"Aapne O-negative (O-minus) bola, sahi hai?"*
- **Mixed languages & colloquialisms:** Normalize Indian phrasing before extraction—map *"minus"* to `-`, *"plus"* to `+`, *"bottle/unit/bag"* to `units`, and *"safed khoon/SDP/RDP/platlets"* to `platelets`. Always reply in the user's detected language or Hinglish mix.
- **Misheard input, GPS failure & fallbacks:** If the user says *"Nahi"* during confirmation, ask *"Kya badalna hai—blood group, unit, ya slip number?"* and re-capture only that field. If GPS is denied, ask *"Aap kis hospital mein hain?"* via voice. If voice recognition fails twice consecutively, reveal a minimal large-tap blood-group grid as an emergency fallback.

---

## 6. Impact & Success Metrics

### Who Benefits and Roughly How Many
Patient attendants and patients needing urgent blood. India requires roughly 14.6 million units a year, and around 30% still comes from replacement donors—meaning roughly 4 million units annually are arranged by families scrambling for donors. India has over 3,200 licensed blood banks. We start with one hospital blood bank and its attendants, then scale to surrounding hospitals. Blood bank staff and voluntary donors also benefit: staff receive structured, verified requests instead of repeated panicked calls, and donors get one verified, nearby alert instead of forwarded WhatsApp rumours.

### What Changes Compared With Today
Today, an attendant leaves the patient, makes dozens of frantic calls, forwards unverified messages in WhatsApp groups, and has no idea whether anyone is coming. With the voice PWA, they scan a QR code, speak once in their own language, and confirm a spoken read-back. Once verified via hospital GPS and requisition slip number, eligible donors within 5 km are alerted via WhatsApp and automated local-language voice calls. Attendants watch confirmations arrive live, the alert closes automatically once enough donors accept, and they never need English, typing, or an app download.

### How You'd Know It Worked (One-Hospital Pilot Targets)
- **Median time from first tap to first donor confirmation:** Under 15 minutes (compared with the blood bank's current manual process).
- **Share of requests fully covered through the app:** 70% or higher.
- **Manual calls an attendant still makes:** Fewer than 5 per request.
- **Fake or duplicate alerts reaching donors:** Under 1%.
- **Regional-language requests needing correction after read-back:** Under 20%.
- **One-question attendant survey ("Did this save you time?"):** 80% or more saying yes.

### Main Risk & Mitigation
- **Donor supply (cold start):** Alerts only work if enough opted-in, eligible donors live near the hospital, and Tier-2/3 towns may start with very few. If the donor pool is thin, the product feels fast but delivers nothing. We mitigate this by seeding donors through local college NSS units and NGO donor clubs, and by surfacing the blood bank's own backup contact list when fewer donors respond than needed.
- **Secondary risks:** Speech errors in loud corridors (mitigated by read-back confirmation and tap fallback) and misuse (mitigated by GPS and slip-number verification). We do not claim to solve India's overall blood shortage—we make the replacement-donor process faster, calmer, and safer.

---

## 7. Business & Monetization Model (NBTC-Compliant)

Charging patients for blood, taking commissions on donations, or paying donors is prohibited under India's blood banking regulations. The platform stays **100% free for patients, attendants, and donors**, generating revenue through institutional buyers:

1. **B2B SaaS for Private Hospitals & Blood Banks:** Monthly subscription for the voice-dispatch console, donor CRM, automated call/WhatsApp credits, and audit logs. Faster donor coordination reduces surgery delays and staff bottlenecks.
2. **CSR Sponsorships:** Corporates, pharma companies, and healthcare networks sponsor deployments and communication credits for government/public hospitals in exchange for verified impact metrics.
3. **Corporate & Campus Blood Drive SaaS:** Paid camp-management workflow (registration, eligibility tracking, certificates) for companies and colleges—which simultaneously builds the opt-in local donor pool.
4. **Public Health / SBTC Licensing:** Long-term licensing or partnership with State Blood Transfusion Councils and hospital networks once pilot metrics are validated.