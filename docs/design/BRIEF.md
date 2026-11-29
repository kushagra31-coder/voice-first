# Design brief: UI kit + attendant screens (v1)

Decided by Adarsh + Opus on 29 Nov. Built as static HTML mockups first, then ported to Next.js (A07).

## References (in `refs/`)
| File | Take from it |
|---|---|
| `ref-1-podcast-red.jpg` | Overall split: rounded **top card** + **dark lower half**; "Transcript" dark card; tactile, slightly 3D (skeuomorphic) button tiles. |
| `ref-2-music-light.jpg` | **Colors** (light top card, charcoal body, one red); the **condensed serif** headline + big serif numbers; the **waveform with a red highlighted section and a red playhead**; light pill **chips**; soft tactile buttons. |
| `ref-3-superfluent-bottom.jpg` | **Bottom bar**: small round icon button left, one big **pill** primary action in the middle, small round icon button right. Calm centered waveform blob while listening. |

## Language
**All UI text is in English** (labels, buttons, headings). Only *data* may be in Hindi: the transcript of what the attendant said and the sentence the app speaks back can appear in Devanagari as examples (that is what the user actually says/hears). Everything else is English.

## Design tokens
```css
--paper:    #F2F1EF;  /* top card */
--paper-2:  #E6E5E2;  /* tactile buttons on light, dividers */
--ink:      #141414;  /* headlines, numbers on light */
--charcoal: #232323;  /* page background (dark lower half) */
--card:     #2E2E2E;  /* dark cards (transcript) */
--card-2:   #3A3A3A;  /* tactile buttons on dark */
--muted:    #8C8C8C;  /* secondary text */
--on-dark:  #EDEDED;  /* text on dark */
--red:      #E5402B;  /* mic pill, waveform highlight, alerts */
--red-2:    #F26A4B;  /* gradient end (red → lighter red, like ref-2) */
--green:    #2FA36B;  /* donor confirmed — the only extra color */
radius: top card 0 0 36px 36px; cards 24px; tiles 20px; pill 999px; chips 999px.
```
- **Fonts (max 2):** `Instrument Serif` (headline, hospital name, blood group, numbers, timer) and `Mukta` (all UI text; it also covers Devanagari). Load from Google Fonts in the mockup.
- **Tactile style:** tiles/pills use a soft top highlight + bottom shadow (inset + drop shadow) like refs 1–2. Subtle, not glossy.
- **Motion:** animate only `transform` and `opacity`. Waveform bars scale with `transform: scaleY`. Respect `prefers-reduced-motion`.
- **Accessibility:** contrast ≥ 4.5:1 for text, tap targets ≥ 48 px, visible focus ring, `aria-label` on icon buttons.

## Screen anatomy (attendant, phone 360 × 780)
1. **Top card** (`--paper`, rounded bottom corners, ~55% height): small top row (back/settings icon left, "MY Hospital" pill center, language chip "HI" right) → big serif content → waveform.
2. **Dark middle card** (`--card`): title in serif ("Transcript", "We understood", "Donors"), body text, chips row.
3. **Bottom bar** (from ref-3): `[⌨ round]  [ ● Tap to speak — RED pill ]  [ HI round ]`. Round buttons are tactile `--card-2`.

## The 6 attendant states (show all side by side in one page)
Use this data: hospital **MY Hospital, Indore**; request **O− · 2 units · Whole blood · Slip 4821**; donors from the table at the end.

1. **Idle** — top card: "MY Hospital" in serif, under it "Need blood? Tap and speak." Waveform flat and grey. Middle card: short tip "Say the blood group, units and slip number. Example: *“2 unit O negative chahiye, slip 4821”*". Bottom: red pill "Tap to speak". *Rule: idle shows only hospital, language and the big red mic — keep it calm and empty.*
2. **Listening** — top card: small red dot + "Listening…" + timer `00:04` in big serif; waveform live with the red highlighted section + red playhead (ref-2). Middle card "Transcript": live text in Devanagari, e.g. "दो यूनिट ओ नेगेटिव चाहिए…" with the last word faded (interim). Bottom: pill becomes "Stop" (still red, with a square icon).
3. **Clarifying** (one field missing) — top card: question in big serif "Whole blood, platelets or plasma?". Middle card "We understood": chips `O−` `2 units` filled (light chips), plus dashed empty chips `Component?` `Slip?`. Bottom: red pill "Answer". Optional: a small "Tap instead" link that reveals a tap grid.
4. **Confirming** — top card: **"O−"** huge (≥ 72 px serif), "O negative" under it, then "2 units · Whole blood · Slip 4821". Middle card: "Is this correct?" + the spoken read-back sentence in small muted text. Bottom: pill splits into two big buttons **Yes** (red, filled) and **No** (tactile dark). Each chip in the middle card is tappable to fix that field (show a small pencil icon).
5. **Dispatching (live)** — top card becomes the **radar**: hospital at the center, concentric rings with a "5 km" label on the outer ring, 3 red dots (alerted donors) at fixed positions with a soft ping animation, one turned green (confirmed). Under the radar: "1 of 2 confirmed" in serif. Middle card "Donors": list rows — name, distance, ETA, status chip (`Alerted` red outline / `Coming` green / `Declined` muted). Phone numbers masked "+91 90•••••001" until confirmed. Bottom: round "share phone" button, pill "Call blood bank" (red), round "stop" button.
6. **Closed** — top card: big green check, "2 donors on the way" serif, "Request closed · 4 min 12 s". Middle card: the two confirmed donors with name, ETA and a "Call" button (full number visible now). Bottom: pill "New request".

### Donors (fake demo data)
| Name | Distance | ETA | Status in screen 5 | Status in screen 6 |
|---|---|---|---|---|
| Rahul Verma | 1.2 km | 10 min | Coming | Coming |
| Priya Patil | 2.8 km | 16 min | Alerted | Coming |
| Imran Sheikh | 3.9 km | 21 min | Alerted | Not needed |

## UI kit (first section of the page)
Show each component once with its states: color swatches with hex, type scale (serif display 96/72/40/28, Mukta 18/16/14/12), top card, dark card, chips (filled / dashed-empty / status variants), red pill (default / pressed / listening / split Yes-No), round tactile icon buttons (dark + light), waveform (idle / live), radar, donor row, tap grid (8 blood-group buttons in 2 rows).

## Hard rules for the builder
- One self-contained file per deliverable, inline CSS (and tiny inline JS only for waveform/radar animation). No frameworks, no build step, no images except inline SVG icons.
- English UI text. Instrument Serif + Mukta only.
- Phones rendered as 360 × 780 frames with 36 px radius, laid out in a responsive grid on a neutral `#DCDAD6` page; page itself works at 360 px wide (frames stack).
