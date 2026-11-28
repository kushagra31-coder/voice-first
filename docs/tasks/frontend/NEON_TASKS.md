# Frontend headless tasks for the Neon orchestrator (agy CLI)

> Assigned by **Adarsh** (frontend owner). For these tasks only, the listed `apps/web/src/...` paths are **in your lane**.
> Tests were written by Adarsh. **Your job: write implementation code until the tests pass.**

## Hard rules for every task here (breaking any = run rejected)

1. **Never edit, rename, delete or skip any `*.test.ts` file.** Never special-case test inputs (no lookup tables keyed on exact test sentences). Implement the general rule.
2. **No git commands at all** (no checkout, stash, reset, restore, commit, add). Other agents are working in this same folder at the same time.
3. **No `npm install` / no new dependencies.** Available: `xstate@5`, `socket.io-client@4`, `zod`, `@app/shared`, vitest.
4. Only create/edit files under **your task's folder** (listed below). Never touch `src/features/types.ts`, `packages/shared`, `apps/api`, configs, or other tasks' folders.
5. Run **only your own tests**, from `apps/web`: e.g. `npx vitest run src/features/parser`. Type errors or test failures in other folders are other agents' work in progress — **ignore them, never "fix" them**.
6. TypeScript strict, no `any`, no `// @ts-ignore`. Pure functions where possible. No UI, no React components, no CSS.
7. When done: print the final test output (pass/fail counts) and a short list of files you created.

Shared types you must use (read-only): `apps/web/src/features/types.ts`, and `@app/shared` (`packages/shared/src`). API/data contract: `docs/CONTRACT.md`.

---

## A02 — Indian-speech parser

**Folder:** `apps/web/src/features/parser/` · **Tests:** `parser.test.ts` (60+ cases) · **Run:** `npx vitest run src/features/parser`

Create `index.ts` exporting:
```ts
export function parseRequest(text: string): ParseResult;      // types.ts
export function parseYesNo(text: string): YesNo;               // "yes" | "no" | null
export function parseFieldChoice(text: string): RequiredField | null;
export function parsePhone(text: string): string | null;       // "+91XXXXXXXXXX" or null
export function detectLanguage(text: string): Language;        // "hi" | "mr" | "gu" | "en"
export function normalize(text: string): string;
```
Split into small files (`normalize.ts`, `numbers.ts`, `bloodGroup.ts`, `language.ts`, …) re-exported from `index.ts`.

### Rules (implement these generally — the tests check them)
- **Normalize:** lowercase; Devanagari digits `०-९` and Gujarati digits `૦-૯` → `0-9`; strip nukta `़` (U+093C) so `पॉज़िटिव` = `पॉजिटिव`; replace punctuation (`, . ? ! ;`) with spaces; collapse spaces. Keep `+` and `-` attached to tokens like `b+`, `o-ve`, `+ve`.
- **Number words → digits** (only for units / slip / phone parsing):
  - Hinglish: shunya/zero 0, ek 1, do 2, teen 3, char/chaar 4, paanch/panch 5, chhe/chhah/che 6, saat 7, aath 8, nau 9
  - English: zero…nine, plus "a" is **not** a number
  - Hindi: शून्य एक दो तीन चार पांच/पाँच छह/छः सात आठ नौ
  - Marathi: एक दोन तीन चार पाच सहा सात आठ नऊ
  - Gujarati: શૂન્ય એક બે ત્રણ ચાર પાંચ છ સાત આઠ નવ
- **Blood group:** letter token + Rh token.
  - Letter: `o`/`ओ`/`ઓ`; `a`/`ए`/`એ`; `b`/`बी`/`બી`; `ab`/`एबी`/`એબી`, and `a b` / `ए बी` / `એ બી` (two tokens) = AB.
  - Rh +: positive, pos, plus, `+`, `+ve`, `ve` after `+`, पॉजिटिव, पोजिटिव, पॉझिटिव, प्लस, પોઝિટિવ, પ્લસ
  - Rh −: negative, neg, minus, `-`, `-ve`, नेगेटिव, निगेटिव, माइनस, નેગેટિવ, માઇનસ
  - Attached forms: `o-`, `b+`, `ab-ve`, `o+ve`, `o-ve`, and `o +ve` (letter, then `+ve` token).
  - A letter counts **only** if followed by an Rh token, **or** it directly follows "group" / "blood group" / "ग्रुप", **or** is directly followed by "group"/"ग्रुप". Bare `a` in English ("a bag") is never a blood group.
  - Letter found (by the group rule) but no Rh → `ambiguous: ["bloodGroup"]`, no `fields.bloodGroup`.
  - Multiple groups mentioned → **last one wins** (corrections).
- **Units (1–6):**
  - Explicit: number (digit or number word) directly before a unit word: unit, units, bottle, bottles, bag, bags, यूनिट, युनिट, बोतल, बाटली, बाटल्या, યુનિટ, બોટલ. Explicit beats bare.
  - Bare: a number 1–6 directly before a blood group ("2 O negative", "do O minus" counts only if no explicit units exist).
  - Number outside 1–6 with a unit word → `ambiguous: ["units"]`.
- **Component:**
  - platelets: platelet(s), platlet(s), plaatelets, sdp, rdp, safed khoon, प्लेटलेट्स, પ્લેટલેટ્સ
  - plasma: plasma, प्लाज्मा, प्लाज़्मा, પ્લાઝમા
  - whole_blood: whole blood, full blood, pura khoon, pura blood, होल ब्लड
  - Last mention wins. Nothing → missing.
- **Slip id (4–6 digits):**
  - After a slip keyword (slip, parchi, receipt, स्लिप, पर्ची, સ્લિપ; optional "number"/"no"/"नंबर"), join the following digits / digit groups / number words into one number ("4 8 2 1", "chaar aath do ek" → `4821`). Those tokens are consumed and must not become units.
  - Without a keyword: a standalone 4–6 digit number that is not part of a phone number.
  - 7–9 digits after a slip keyword → `ambiguous: ["slipId"]`.
- **Phone:** 10 digits starting 6–9, possibly split into groups ("98765 43210") or spoken as number words, optional "+91"/"91" prefix → `+91XXXXXXXXXX`. Phone digits never count as slip or units. In `parseRequest` it goes in `phone`; otherwise `phone` is `undefined`.
- **missing / ambiguous:** always in order `bloodGroup, units, component, slipId`; a field is in at most one of `fields`, `missing`, `ambiguous`.
- **detectLanguage:**
  - Gujarati script → `gu`.
  - Devanagari with Marathi markers (आहे, हवे, हवं, पाहिजे, दोन, सहा, बाटल्या, पॉझिटिव, नाही, होय) → `mr`, otherwise `hi`.
  - Latin with Hinglish markers (chahiye, hai, mein, me, ka, ki, ke, bhaiya, khoon, jaldi, nahi, haan, aur, teen, kijiye, parchi, bottle together with do/ek/teen) → `hi`, otherwise `en`.
- **parseYesNo:** token-based.
  - yes: haan, haa, ha, han, hanji, ji, yes, yeah, yep, sahi, theek, thik, ok, okay, confirm, हाँ, हां, हा, होय, हो, હા
  - no: nahi, nahin, nai, na, no, nope, galat, badlo, change, नहीं, नही, नाही, ના
  - Both or neither → `null`. A sentence containing a blood group/units ("O negative") and no yes/no word → `null`.
- **parseFieldChoice:**
  - bloodGroup: blood group, group, blood, ग्रुप, ब्लड
  - units: unit(s), bottle, bag, यूनिट, बोतल
  - slipId: slip, parchi, number, स्लिप, पर्ची
  - component: component, platelets, plasma, whole, प्लेटलेट्स

---

## A03 — Attendant state machine (XState v5)

**Folder:** `apps/web/src/features/attendant/` (only `machine.ts` and helpers; **not** `copy.ts`) · **Tests:** `machine.test.ts` · **Run:** `npx vitest run src/features/attendant`
**Depends on A02** (imports `parseRequest`, `parseYesNo`, `parseFieldChoice`, `parsePhone` from `../parser`). Start only after A02 tests pass.

Export `attendantMachine` built with `setup({ types: { context: AttendantContext, events: AttendantEvent, input: { demoMode?: boolean } }, actors: { createRequest, savePhone } })`.
- `createRequest`: `fromPromise<RequestDTO, CreateRequestInput>`; the default implementation throws "not provided". The app provides the real one later.
- `savePhone`: `fromPromise<RequestDTO, SavePhoneInput>`, same pattern.

### States
`idle`, `listening`, `clarifying`, `confirming` (substates `ask`, `chooseField`), `dispatching` (substates `sending`, `live`), `closed`.

### Prompts
Prompts are set **only in transition actions** (never in state `entry`), via a helper that sets `context.prompt = { key, params, id: prev.id + 1 }`.

### Initial context
`input.demoMode ?? true`, language `"hi"`, everything else empty / null / 0 / false, `phoneStep: "none"`.

### Global events
- `HOSPITALS_LOADED` (any state) → store the list.
- `RESET` (any state) → `idle`. Clear everything **except** `hospitals`, `hospital`, `gpsDenied`, `location`, `demoMode`. `showTapGrid` becomes false.

### `idle`
- `HOSPITAL_RESOLVED`: store hospital, gpsDenied, location.
  - hospital present → prompt `welcome` `{ hospital: name }`
  - hospital null → prompt `askHospital`
- `TAP_MIC`:
  - hospital set → `listening`
  - otherwise → prompt `askHospital`, stay
- `TRANSCRIPT` while no hospital: find a hospital whose name **without the word "hospital"** appears as a whole word in the lowercased text.
  - found → set it + prompt `welcome`
  - not found → prompt `hospitalNotFound`

### Handling a transcript in `listening` / `clarifying`
1. Append the text to `transcript` (join with `" | "`).
2. **Low confidence:** `0 < confidence < 0.75`. Treat `0` / `undefined` as unknown, not low. Low confidence counts as a **failure**: `failures++`, prompt `noise`, and if `failures >= 2` set `showTapGrid = true`. Do **not** use the text. Stay in the same state.
3. Parse with `parseRequest`. No fields **and** no ambiguous → failure (same as step 2).
4. Otherwise:
   - `failures = 0`
   - merge fields (new values overwrite)
   - language = parsed language, but only on the **first** successful parse of this request
   - then compute the next field: ambiguous fields first, then missing, in REQUIRED_FIELDS order, considering only fields still not set in context
   - a field to ask → `clarifying` with `askField` set, prompt `ask_<field>`
   - nothing left → `confirming.ask` with prompt `confirm`, params = fields + `hospital` name
5. In `clarifying`, any field the user mentions is applied, not just `askField`.

### Other `listening` / `clarifying` events
- `NOISE` → failure (as above).
- `STT_ERROR`:
  - `not-allowed` → prompt `micDenied`, `showTapGrid = true`
  - anything else → failure
- `TAP_GROUP` → set bloodGroup, then compute the next field as in step 4.
- `STOP` in `listening` → `idle`.

### `confirming.ask`
- `TAP_YES`, or `parseYesNo === "yes"` → `dispatching.sending`.
- `TAP_NO`, or `parseYesNo === "no"` → `confirming.chooseField`, prompt `whatToChange`.
- Otherwise:
  - the text contains request fields → merge, prompt `confirm` again
  - else → prompt `sayYesNo`
- Append every transcript to `transcript`.

### `confirming.chooseField`
- `TRANSCRIPT`:
  1. `parseRequest` finds fields → merge, then → `confirming.ask` with prompt `confirm`.
  2. Else `parseFieldChoice` returns a field → clear that field, `askField` = that field, → `clarifying`, prompt `ask_<field>`.
  3. Else prompt `whatToChange`.
- `TAP_FIELD` → same as 2.

### `dispatching.sending`
- Invokes `createRequest` with input `{ hospitalSlug, fields, transcript, language, location, demoMode }`.
- On done:
  - `request = output`
  - `phoneStep = "asking"`
  - prompt `alerting` `{ alerted: request.funnel.alerted }`
  - → `dispatching.live`
- On error: `error = err.message`, prompt `dispatchFailed`, → `confirming.ask`.

### `dispatching.live`
- `REQUEST_UPDATED`: store `request`.
  - Status `fulfilled` or `completed` → `closed`, prompt `closed`.
  - Else, if the count of `accepted` alerts > `announcedAccepted`, announce the first not-yet-announced accepted alert (in array order): prompt `donorAccepted` `{ name, eta: etaMinutes, confirmed: confirmedCount, units }`, then `announcedAccepted = count`.
- `TRANSCRIPT` when `phoneStep === "asking"`:
  - `parsePhone` finds a number → `pendingPhone`, `phoneStep = "confirming"`, prompt `confirmPhone` `{ phone }`
  - else `parseYesNo === "no"` → `phoneStep = "skipped"`, prompt `phoneSkipped`
  - else prompt `askPhone`
- `TRANSCRIPT` when `phoneStep === "confirming"`:
  - yes → save (see below)
  - no → `phoneStep = "asking"`, prompt `askPhone`
- `TAP_PHONE` → `pendingPhone = phone`, then save.
- `SKIP_PHONE` → `phoneStep = "skipped"`, prompt `phoneSkipped`.
- **Saving:** `phoneStep = "saving"`, invoke `savePhone` with `{ requestId, phone }`. Use a parallel region or a child state of `live` that stays in `live`.
  - done → `request = output`, `phoneStep = "done"`, prompt `phoneSaved`
  - error → `phoneStep = "asking"`, prompt `askPhone`

### `closed`
Only `RESET` leaves it.

---

## A01p — Voice helpers (pure, no browser)

**Folder:** `apps/web/src/features/voice/` (only `pure.ts`) · **Tests:** `pure.test.ts` · **Run:** `npx vitest run src/features/voice`

Export from `pure.ts`:
- `type VoiceLike = { lang: string; name: string; localService: boolean }`
- `isLowConfidence(c?: number): boolean`: true only when `0 < c < 0.75`.
- `rms(samples: Float32Array): number`: root mean square; empty → 0.
- `createNoiseDetector({ threshold, windowMs })`: returns `{ push(level, nowMs, speechDetected): boolean; reset(): void }`.
  - Returns true **once**, when `level >= threshold` has held continuously for `windowMs` with no speech.
  - Speech or a quiet sample (`< threshold`) restarts the window.
  - After firing, it doesn't fire again until `reset()`, or until a quiet sample or speech re-arms it.
- `sttLang(lang: Language)`: `hi → hi-IN`, `mr → mr-IN`, `gu → gu-IN`, `en → en-IN`.
- `pickVoice(voices: VoiceLike[], lang: Language): VoiceLike | null`
  - Normalize voice lang: `_` → `-`, lowercase.
  - Candidates, in order:
    - hi: `hi-in`
    - mr: `mr-in`, then `hi-in`
    - gu: `gu-in`, then `hi-in`
    - en: `en-in`, then any `en-*`
  - Within the first matching candidate, prefer `localService === true`.

(The browser hooks for speech recognition, speech output and the mic are done by Adarsh, not by you.)

---

## A05 — API client, socket client, mock API

**Folder:** `apps/web/src/lib/` (only `api.ts`, `socket.ts`, `mock-api.ts`, `mock-data.ts`, `get-api.ts`) · **Tests:** `api.test.ts` · **Run:** `npx vitest run src/lib`

### `api.ts`
Export `class ApiClientError extends Error { status: number; code: string }`, the `Api` interface, and `createHttpApi(baseUrl: string): Api`.

```ts
export interface Api {
  health(): Promise<HealthDTO>;
  getConfig(): Promise<ConfigDTO>;
  listHospitals(): Promise<HospitalDTO[]>;
  nearestHospital(lat: number, lng: number): Promise<NearestHospitalDTO>;
  getHospital(slug: string): Promise<HospitalDTO>;
  getStats(slug: string): Promise<StatsDTO>;
  createRequest(body: CreateRequestBody): Promise<RequestDTO>;
  listRequests(hospitalSlug: string): Promise<RequestDTO[]>;
  getRequest(id: string): Promise<RequestDTO>;
  verifyRequest(id: string): Promise<RequestDTO>;
  rejectRequest(id: string): Promise<RequestDTO>;
  cancelRequest(id: string): Promise<RequestDTO>;
  closeRequest(id: string): Promise<RequestDTO>;
  setAttendantPhone(id: string, attendantPhone: string): Promise<RequestDTO>;
  setAlertProgress(alertId: string, progress: "arrived" | "donated"): Promise<RequestDTO>;
  getAlert(alertId: string): Promise<DonorAlertDTO>;
  respondToAlert(alertId: string, response: "yes" | "no"): Promise<DonorAlertDTO>;
  listDonors(q?: { hospitalSlug?: string; bloodGroup?: BloodGroup }): Promise<DonorDTO[]>;
  joinDonor(body: JoinDonorBody): Promise<{ donor: DonorDTO }>;
  listActivity(q: { hospitalSlug: string; requestId?: string; limit?: number }): Promise<ActivityDTO[]>;
  resetDemo(): Promise<{ ok: true }>;
  subscribe(room: SocketRoom, handlers: {
    onRequestUpdated?: (r: RequestDTO) => void;
    onAlertUpdated?: (a: DonorAlertDTO) => void;
    onActivity?: (a: ActivityDTO) => void;
  }): () => void;
}
```
- Paths and methods exactly as in `docs/CONTRACT.md` §4, plus endpoint 21.
- `fetch(url, { method, headers: { "Content-Type": "application/json" } (only when there's a body), body })`. Always pass `method`.
- Query strings via `URLSearchParams`, keys in the order shown, skipping undefined values.
- Non-2xx → `ApiClientError(status, body.error.code ?? "HTTP_<status>", body.error.message)`.
- `fetch` throwing → `ApiClientError(0, "NETWORK", message)`.
- `subscribe` delegates to `socket.ts`.

### `socket.ts`
- `getSocket(baseUrl)`: lazy singleton `io(baseUrl, { transports: ["websocket", "polling"] })`.
- `subscribeRoom(baseUrl, room, handlers)`:
  - emit `subscribe` `{ room }`, and emit it again on every `connect` (for reconnects)
  - attach listeners that filter by room:
    - `request:<id>` → `dto.id === id`
    - `hospital:<slug>` → `dto.hospital.slug === slug`; activity is passed through
    - `alert:<id>` → `dto.id === id`
  - return an unsubscribe function that removes the listeners and emits `unsubscribe`
- Typed with `ServerToClientEvents` / `ClientToServerEvents` from `@app/shared`.

### `mock-data.ts` + `mock-api.ts`
`createMockApi(opts?: { autoAccept?: boolean }): Api` is an in-memory version that behaves like the real backend so the UI can be built before the backend exists.
- **Data:** the same 5 hospitals and 15 donors as `docs/tasks/backend/B02-seed.md`. Store each donor's distance from the hospital directly (the "≈ km" column) and `lastDonatedDaysAgo`. Phones are full `+91…`.
- **Matching:** follow CONTRACT §5 (exact group, ≤ 5 km, ≥ 90 days, not busy, not declined), so O− at my-hospital gives funnel `5/4/3/3`.
- **Create:**
  - validate with `CreateRequestBodySchema`
  - duplicate open slip at the same hospital → reject with `ApiClientError(409, "DUPLICATE_REQUEST")`
  - auto-verify → `alerting`, alerts sorted by distance
  - `etaMinutes` and `maskPhone` from `@app/shared`
  - `phone` is null unless accepted
- **Respond, attendant phone, progress, cancel, close, stats, activity:** follow CONTRACT §6.
- **Emitting:** after every change, call the matching subscribers synchronously (an in-memory map from room to handler sets).
- **autoAccept:** alert *i* auto-accepts at `8000 + i * 4000` ms via `setTimeout`, if still `sent`.
- **Call fallback:** after 45 s, set `callPlacedAt` on alerts still `sent`.
- `getAlert`, `listDonors`, `joinDonor`, `listActivity`, `resetDemo`, `health` (`{ ok: true, db: "up" }`) and `getConfig` (all integrations `"key not set"`) must all work.

### `get-api.ts`
`getApi(): Api`:
- Returns a cached mock if `process.env.NEXT_PUBLIC_MOCK === "true"`, or (in the browser) the URL has `?mock=1`.
- Otherwise returns `createHttpApi(env.apiUrl)` from `@/lib/env`.

---

## A04 — Dialogue copy (everything the app says)

**Folder:** `apps/web/src/features/attendant/copy.ts` only · **Tests:** `copy.test.ts` · **Run:** `npx vitest run src/features/attendant/copy`

Export:
```ts
export function getCopy(key: PromptKey, lang: Language, params?: Record<string, string | number>): string;
export function spellDigits(s: string): string;                 // "4821" → "4 8 2 1"; strips a leading +91 from phones
export function speakBloodGroup(bg: BloodGroup, lang: Language): string; // hi: "ओ-नेगेटिव (ओ-माइनस)", en: "O negative (O minus)"
export function speakComponent(c: Component, lang: Language): string;
```
- One table `Record<PromptKey, Record<Language, (p) => string>>`. Params used: `hospital, bloodGroup, units, component, slipId, alerted, phone, name, eta, confirmed`.
- In `confirm`, convert `bloodGroup` with `speakBloodGroup`, `component` with `speakComponent`, `slipId` with `spellDigits`. In `confirmPhone`, `phone` with `spellDigits`.
- **Script:** `hi` and `mr` in Devanagari, `gu` in Gujarati script, `en` in English. English medical words are transliterated (ब्लड ग्रुप, यूनिट, प्लेटलेट्स, स्लिप नंबर). Proper names (hospital, donor) stay as given. This text is read aloud by `hi-IN` / `mr-IN` / `gu-IN` voices, so **never romanized Hindi**.
- **Tone:** short, calm, polite (आप form), at most 2 sentences, no jargon. Copy the Hindi anchors in the test **exactly**, and write every other key and language in the same style.
- Meaning of each key:
  - `welcome`: hospital + "tap the mic and say blood group and units"
  - `askHospital`: "which hospital are you in?"
  - `hospitalNotFound`: "couldn't find that hospital, say the name again"
  - `noise`: too noisy, bring the phone close
  - `micDenied`: mic permission is off; use the buttons below
  - `ask_bloodGroup`: which blood group, positive or negative?
  - `ask_units`: how many units?
  - `ask_component`: whole blood, platelets or plasma?
  - `ask_slipId`: blood bank slip number?
  - `confirm`: read-back (see anchors)
  - `sayYesNo`: please say yes or no
  - `whatToChange`: see anchor
  - `alerting`: "{alerted} nearby donors alerted. So donors can call you, say your mobile number." If `alerted` is 0, say no donors were found nearby and the blood bank's backup list is being used, and still ask for the number.
  - `dispatchFailed`: couldn't send, please try again
  - `askPhone`: say your 10-digit mobile number, or say 'no' to skip
  - `confirmPhone`: read back the number digit by digit, correct?
  - `phoneSaved`: number shared with donors
  - `phoneSkipped`: OK, donors will call the blood bank
  - `donorAccepted`: see anchor
  - `closed`: see anchor

---

## A02b — Fuzzy / phonetic matching for the parser

**Folder:** `apps/web/src/features/parser/**` · **Tests:** `fuzzy.test.ts` (new) **and** `parser.test.ts` (must keep passing) · **Run:** `npx vitest run src/features/parser`

Real speech-to-text output misspells words ("प्लैटलेट्स", "प्लेट लेट्स", "playlets", "o nagetive", "पोसिटिव"). Add sound-based matching.

1. **`phoneticKey(word: string): string`** (export from `index.ts`). Produces a script-independent consonant skeleton:
   - Devanagari and Gujarati consonants map to Latin letters: क/ક→k, ख→k, ग/ગ→g, घ→g, च→c, छ→c, ज/જ→j, झ→j, ट/ટ→t, ठ→t, ड/ડ→d, ढ→d, त/ત→t, थ→t, द/દ→d, ध→d, न/ન→n, ण→n, प/પ→p, फ→p, ब/બ→b, भ→b, म/મ→m, य/ય→y, र/ર→r, ल/લ→l, ळ→l, व/વ→v, श/શ→s, ष→s, स/સ→s, ह/હ→h. ज़ and ઝ map to j.
   - Drop all vowels, matras, virama, anusvara, chandrabindu, nukta and visarga.
   - Latin: lowercase, drop non-letters. Digraphs: ph→p, th→t, sh→s, ch→c, kh→k, gh→g, dh→d, bh→b. Single letters: w→v, z→j, q→k, x→ks, c→k (except inside "ch").
   - Then drop the vowels a e i o u, and drop **y** and **h** unless it's the first letter. Collapse repeated letters.
   - So `platelets`, `प्लेटलेट्स`, `playlets` and `प्लैटलेट्स` all give `pltlts`.
2. **Fuzzy keyword match in `parseRequest`:** for the component words (platelets, plasma) and the Rh words (positive, negative), a token, or two adjacent tokens joined, matches when its phonetic key is within **Levenshtein distance ≤ 1** of the keyword's key, **and** the key has at least 4 letters. Exact word lists still apply first. Fuzzy matching must not create false matches (see the "does not invent" test).
3. **`parseForField(text: string, field: RequiredField): Partial<RequestFields>`** (export from `index.ts`). Used when the app has just asked for one field, so it's more lenient:
   - `component`: `parseRequest` first. Otherwise a token whose key **starts with** `plt` → platelets, starts with `pls` → plasma, or the words whole / होल / પૂરા / pura / poora / पूरा / full → whole_blood, or safed → platelets. Otherwise distance ≤ 2 to platelets / plasma.
   - `units`: any single number 1–6 (digit or number word, any of the 4 languages). Anything else returns `{}`.
   - `slipId`: join all digits and number words in the text. If the result is 4–6 digits, return it.
   - `bloodGroup`: `parseRequest` with fuzzy Rh. An Rh word without a letter returns `{}`.
   - Always return only that one field, or `{}`.
