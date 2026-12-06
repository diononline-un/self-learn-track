# Design Constitution — LearnTrack

Version 1.0 · Date 2026-12-06 · Author Dion Otto · Binding reference for all UI work.

---

## 0. Why this document exists

LearnTrack is a local-first workbench for video curricula and academic literature. Without a written contract, screens drift toward SaaS marketing clichés: hero pills, nested cards, low-contrast slate labels, and overflowing mobile toolbars. This constitution locks an archival, indexed workbench aesthetic where tabular codes, ruled dividers, and legible ink do the work.

---

## 1. Positioning

| Dimension | Decision |
|---|---|
| Audience | Self-directed developers studying multi-part local video courses (`001…070.mp4`) and researchers organizing academic PDFs, DOIs, and nested study clusters. |
| Anti-audience | Corporate LMS administrators, gamified social feeds, and passive streaming platforms. |
| First 3 seconds | Archival, indexed, tactile. |
| Memorable signature | Numbered local tracks (`#001…#070`) in a tabular margin gutter with timestamp and page pins that stay on disk. |
| Convention stance | Fits serious reference tools (`Operate` / `Read`) on `/app`; departs from generic SaaS metric grids on `/` by leading with an indexed track specimen and a ruled telemetry ledger. |

---

## 2. Colour

| Role | Token | Dark (Default) | Light | Paper | Mono |
|---|---|---|---|---|---|
| Ground | `--bg` | `#0B0F17` | `#F7F8FA` | `#F5EFE4` | `#09090B` |
| Surface raised | `--bg-elevated` | `#121826` | `#FFFFFF` | `#FCFAF5` | `#111114` |
| Surface muted | `--bg-muted` | `#1A2234` | `#EEF1F6` | `#EBE3D3` | `#1C1C21` |
| Ink primary | `--fg` | `#E2E8F0` | `#0F172A` | `#261F19` | `#FAFAFA` |
| Ink secondary | `--fg-muted` | `#CBD5E1` | `#334155` | `#4A3F35` | `#D4D4D8` |
| Ink subtle | `--fg-subtle` | `#94A3B8` | `#475569` | `#5C5044` | `#A1A1AA` |
| Line | `--border` | `#243047` | `#CBD5E1` | `#D2C5B0` | `#3F3F46` |
| Accent | `--accent` | `#60A5FA` | `#1D4ED8` | `#9A3412` | `#FAFAFA` |
| Accent ink | `--accent-fg` | `#090D16` | `#FFFFFF` | `#FFFAF5` | `#09090B` |
| Success | `--success` | `#4ADE80` | `#15803D` | `#1E603C` | `#A3E635` |
| Warning | `--warn` | `#FBBF24` | `#92400E` | `#854D0E` | `#FACC15` |
| Danger | `--danger` | `#F87171` | `#B91C1C` | `#991B1B` | `#F87171` |

<!-- TOKENS
ground:         #F7F8FA #FFFFFF #EEF1F6 #F5EFE4 #FCFAF5 #EBE3D3
ink:            #0F172A #334155 #475569 #261F19 #4A3F35 #5C5044
accent:         #1D4ED8 #9A3412
on-accent:      #FFFFFF #FFFAF5
ground-dark:    #0B0F17 #121826 #1A2234 #09090B #111114 #1C1C21 #000000
ink-dark:       #E2E8F0 #CBD5E1 #94A3B8 #FAFAFA #D4D4D8 #A1A1AA
accent-dark:    #60A5FA
on-accent-dark: #090D16
color:          #243047 #CBD5E1 #D2C5B0 #3F3F46 #DBEAFE #1E3A5F #F5DDD3 #27272A #15803D #DCFCE7 #4ADE80 #143524 #1E603C #D8EDE0 #A3E635 #1A2E05 #92400E #FEF3C7 #FBBF24 #3B2A0E #854D0E #F7E4C3 #FACC15 #312607 #B91C1C #FEE2E2 #F87171 #3B1219 #991B1B
radius:         0 2 4 6 8 12 9999
spacing:        0 2 4 6 8 10 12 14 16 20 24 28 32 40 48 56 64 80 96 128
fonts:          "Adwaita Sans" "Adwaita Mono"
skip:           companion public promo-video
-->

Verified contrast floors (`audit.py contrast`):
- Dark `--fg-subtle` (`#94A3B8`) on `#121826` measures 6.92:1 (AA).
- Light `--fg-subtle` (`#475569`) on `#EEF1F6` measures 6.88:1 (AA).
- Paper `--fg-subtle` (`#5C5044`) on `#F5EFE4` measures 6.83:1 (AA).
- Mono `--fg-subtle` (`#A1A1AA`) on `#111114` measures 7.35:1 (AAA).

---

## 3. Typography

- Body and interface text uses self-hosted `Adwaita Sans` (`/public/fonts/AdwaitaSans-Regular.ttf`, variable weights 400–700).
- Index codes, timestamps, keyboard hints, and the `Mono` theme use self-hosted `Adwaita Mono` (`Regular` and `Bold`).
- Minimum font size is `12px` (`0.75rem`, `text-xs`); `10px` and `11px` micro-text is forbidden.
- All headings and buttons use sentence case without tracked all-caps eyebrows.
- Numeric columns and counters apply `font-variant-numeric: tabular-nums` product-wide.

---

## 4. Space and layout

- Spacing follows a `4px` base grid (`4, 8, 12, 16, 24, 32, 48, 64`).
- Mobile (`390px`) shows zero horizontal overflow, a compact `<select>` theme switcher, and an immediately visible primary action.
- Every interactive control (`button`, `select`, navigation link) maintains at least `32px` (`2rem`) height.
- Modals never open unprompted on initial load and cap height at `90dvh` with internal vertical scrolling.

---

## 5. Shape, icons, and motion

- Surface radius is `8px` (`0.5rem`), controls use `6px`, and `Mono` uses `4px`. Bordered cards are never nested inside bordered cards (`S7`); interior divisions use hairline rules (`divide-y` / `divide-x`).
- Icons come exclusively from `lucide-react` without mixing Unicode dingbats (`★`, `✓`, `▶`, `✕`) into UI chrome.
- Surfaces are opaque with `1px` borders and no decorative `backdrop-blur`.
- Browser surfaces style `caret-color`, `scrollbar-color`, `text-wrap: balance` on headings, and `text-underline-offset: 0.18em` on links.
- Transitions animate explicit properties (`140ms–180ms`) and collapse under `@media (prefers-reduced-motion: reduce)`.
