# Couple Chaos: design spec

Dark, calm, precise. One pink accent for action, gold only for rewards and Premium,
violet only for the shared-canvas mode. The playful, hand-made part of the brand
(cream paper, tape, handwriting) is saved for three signature moments: the welcome
hero, the result card and the share card. Everywhere else the app is quiet so those
moments land.

## The one-screen rule

Every main screen fits **one phone screen without vertical scrolling** at
**390×844** (iPhone 14, insets 47/34) and **360×740** (small Android, insets 24/16),
with safe areas respected. Long collections (badges, album, leaderboard, bet list,
"our words") may scroll **inside a contained area**, but the screen always leads with
a compact summary and keeps its primary action visible.

How screens achieve it:
- `Screen` is a fixed-height flex column (`100dvh` minus safe areas), never a scroller.
- One region per screen is `flex-1 min-h-0` and absorbs the difference between phones
  (hero art, canvas, drawing card). Everything else has a fixed, compact height.
- Decorative art shrinks first (`max-height` media queries), text and actions never do.
- No paragraph is longer than two lines at 360 wide in German.

## Tokens

### Colour
| Token | Value | Use |
|---|---|---|
| `--cc-bg` | `#07060A` | App canvas |
| `--cc-surface-1` | `#121016` | Cards, grouped lists |
| `--cc-surface-2` | `#1A1720` | Controls, secondary buttons, inputs |
| `--cc-surface-3` | `#24202C` | Pressed / selected controls |
| `--cc-hairline` | `rgba(255,255,255,.07)` | 1px borders, dividers |
| `--cc-ink` | `#F7F3FF` | Primary text (17.9:1 on bg) |
| `--cc-ink-2` | `#B9B3C7` | Secondary text (9.6:1) |
| `--cc-ink-3` | `#8C8798` | Tertiary text, captions (5.6:1 on bg, 5.0:1 on surface-2) |
| `--cc-pink` | `#FF1A6C` | Primary action, selection, brand |
| `--cc-gold` | `#FBBF24` | Tokens, rewards, Premium, the jury |
| `--cc-violet` | `#8B5CF6` | Shared canvas mode, timers |
| `--cc-green` | `#22C55E` | Correct guess |
| `--cc-red` | `#FCA5A5` | Errors, wrong guess (text on dark) |
| `--cc-paper` | `#FFF9F2` | Signature paper (welcome, result, share) |

Rules: pink text on dark only at ≥ 18px bold; white text on pink at any size (4.0:1 is
used only for ≥ 15px bold labels). Never put two saturated blocks side by side.

### Type
Space Grotesk for display and numbers, Outfit for text, Caveat for handwriting
(signature moments only, never for UI controls).

| Style | Font / size / line / weight | Use |
|---|---|---|
| Display | Space Grotesk 34/36 700, -0.03em | Welcome wordmark |
| Title 1 | Space Grotesk 28/32 700, -0.02em | Screen titles |
| Title 2 | Space Grotesk 22/26 700, -0.02em | Card titles, sheet titles |
| Headline | Outfit 16/21 600 | Row titles, button labels |
| Body | Outfit 15/21 400 | Leads, descriptions |
| Callout | Outfit 13/18 500 | Secondary row text |
| Caption | Outfit 12/16 500 | Meta, labels |
| Overline | Outfit 11/14 600, +0.08em, uppercase | Section labels |
| Hand | Caveat 22–28 700 | Jury verdicts, paper captions |
Numbers use `tabular-nums`.

### Spacing (4pt grid)
`4 8 12 16 20 24 32`. Screen gutter **20px** (16px below 375 wide). Section gap 16–20,
inside cards 12–16. Headers are 52px tall below the safe area.

### Radii
`8` tiny tags · `12` small controls, swatches · `16` buttons, inputs, list rows ·
`22` cards · `28` sheets and the hero card · full for chips and avatars.
Radii nest: inner radius = outer radius − padding.

### Elevation
Flat by default; depth comes from tone (bg → surface-1 → surface-2) plus a 1px hairline.
- `e0` none
- `e1` hairline + inset top highlight `inset 0 1px 0 rgba(255,255,255,.04)`
- `e2` primary CTA only: `0 12px 28px -12px rgba(255,26,108,.65)`
- `e3` sheets: `0 -24px 60px rgba(0,0,0,.6)`; scrim `rgba(4,3,6,.72)`
No glows, no gradient washes on surfaces.

### Motion
- Press: scale .97 in 120ms (`cc-press`).
- Enter: 240ms `cubic-bezier(.2,.8,.2,1)`, 8–12px rise, stagger ≤ 60ms.
- Sheets: spring (damping 32, stiffness 340) from the bottom.
- Signature moments may use longer, playful choreography (paper drop, stamp).
- `prefers-reduced-motion`: every animation becomes an instant state change.

## Components (`components/ui/cc.tsx`)

- **Screen**: full-height column, safe-area aware, never scrolls.
- **ScreenHeader**: 52px row. Leading 44px icon button (back/close), centred title
  (Headline, truncates) or none, trailing slot. Large titles live in the content.
- **IconButton**: 44×44 circle on surface-2, 20px lucide icon, `aria-label` required.
- **Button**: `primary` (pink, white, e2), `secondary` (surface-2, hairline),
  `ghost` (text only), `gold` (reward actions). Sizes `lg` 54px, `md` 46px.
  Min tap area 44px always. Disabled = 40% opacity.
- **Card**: surface-1, radius 22, hairline. Used for grouped content, not decoration;
  never nest cards.
- **ListRow**: min 52px; leading 32px icon tile (tinted), title, optional detail,
  trailing value or chevron. Rows inside a Card are separated by inset hairlines.
- **Chip**: pill, 32px visual height inside a 44px hit area; neutral or selected (pink).
- **Badge**: tiny pill (Overline type) for "Premium", "New best", counts.
- **Stat**: value (Space Grotesk 20 700, tabular) over a Caption label; three in a row
  divided by hairlines inside one Card, not three separate cards.
- **Sheet**: bottom sheet, radius 28, grabber, title + optional subtitle, close button,
  Escape and scrim tap close, `role="dialog" aria-modal`, focus moves in on open and
  returns on close, content scrolls inside (max 85dvh).

## Iconography
lucide-react, 20px, stroke 2, in `ink-2` (or the accent of the row's meaning).
Emoji only where they are content: word emoji, theme emoji, bet cards, avatars,
co-draw reactions, achievement badges.

## Signature moments
- **Welcome hero**: taped cream paper with the self-drawing doodle, the real thing on a
  dark card, the score stamp and the jury's handwritten verdict.
- **Result card**: the drawing taped onto cream paper, score stamp in the corner, the
  jury's line in Caveat underneath.
- **Share card**: rendered by `lib/replayVideo` from the same scene.
