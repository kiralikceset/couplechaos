# Couple Chaos: design spec

The menus use warm ivory paper and evergreen ink. Strawberry marks selection,
sage identifies shared play, and honey marks rewards. Dark spruce surrounds
the black canvas so artists keep their color choices and existing drawings.
The cream bunny has a strawberry pin, mint scarf and four poses for drawing,
waiting, judging and celebrating.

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
| `--cc-bg` | #FBF8F0 | App canvas |
| `--cc-surface-1` | #FFFFFC | Cards, grouped lists |
| `--cc-surface-2` | #F1EFE7 | Controls, secondary buttons, inputs |
| `--cc-surface-3` | #E5E7DB | Pressed / selected controls |
| `--cc-hairline` | #22493B1C | 1px borders, dividers |
| `--cc-ink` | #193D37 | Primary text |
| `--cc-ink-2` | #425D57 | Secondary text |
| `--cc-ink-3` | #626F67 | Tertiary text, captions |
| `--cc-pink` | #C84232 | Selection, strawberry details |
| `--cc-gold` | #965706 | Tokens, rewards, Premium, the jury |
| `--cc-violet` | #346E62 | Shared canvas mode, timers |
| `--cc-green` | #216D52 | Correct guess |
| `--cc-red` | #AE3627 | Errors and incorrect guesses on paper |
| `--cc-paper` | #FFFBF0 | Signature paper (welcome, result, share) |

Use `--accent` (#C34532) on ivory. The primary raised
button pairs #1E594F with #FFFCF2. The active palette is defined in `mochi.css`.

### Type
Outfit for display, numbers and text, Caveat for handwriting
(signature moments only, never for UI controls).

| Style | Font / size / line / weight | Use |
|---|---|---|
| Display | Outfit 900, fluid size | Welcome wordmark |
| Title 1 | Outfit 28/32 800, -0.02em | Screen titles |
| Title 2 | Outfit 22/26 700, -0.02em | Card titles, sheet titles |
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
`22` cards · `28` hero card · `32` sheets · full for chips and avatars.
Radii nest: inner radius = outer radius − padding.

### Elevation
Use fine borders on cards. A short bottom edge gives raised actions depth.
Reserve soft radial light for the mascot, paper and the shared canvas.

### Motion
- A keyed page enters over 400ms. Direction follows navigation history. Unmount the
  previous page immediately so game clocks and live subscriptions end with the page.
- Sheets rise on a damped spring. The panel title follows the initial movement.
- The ink stroke, orbit, mascot and glints have independent timing.
- Reveal a score in 950ms. Trigger one celebration at 80 points or above.
- Respect reduced motion. Use a short fade for page changes, show the final score
  immediately and omit the orbit drawing, glints and celebration.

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
- **Stat**: value (Outfit 20 700, tabular) over a Caption label; three in a row
  divided by hairlines inside one Card, not three separate cards.
- **Sheet**: bottom sheet, radius 32, grabber, title + optional subtitle, close button,
  Escape and scrim tap close, `role="dialog" aria-modal`, focus moves in on open and
  returns on close, content scrolls inside (max 85dvh).

## Iconography
lucide-react, 20px, stroke 2, in `ink-2` (or the accent of the row's meaning).
Emoji only where they are content: word emoji, theme emoji, bet cards, avatars,
co-draw reactions, achievement badges.

## Signature moments
- **Welcome hero** pairs a tilted wordmark with a pencil-carrying mascot.
- **Room code** appears on a perforated ticket. Tapping the ticket copies the code.
- **Jury** scans the drawing on an easel, then hands off to a scored print.
- **Album** collects the prints in two columns with handwritten captions.

## Preview coverage

Run the development client and append a query below to its URL. Sample data is
isolated in memory. Store prices, e-mail responses and scores are examples.
The preview is excluded from the production bundle.

- Açılış · `?preview=launch&lang=tr`
- Karşılama · `?preview=onboarding&lang=tr`
- Anlatmayı öğren · `?preview=how&lang=tr`
- Çizmeyi öğren · `?preview=how&panel=step2&lang=tr`
- Puanlamayı öğren · `?preview=how&panel=step3&lang=tr`
- Giriş · `?preview=login&lang=tr`
- E-posta · `?preview=email&lang=tr`
- Kod doğrulama · `?preview=email&variant=code&lang=tr`
- İlk profil · `?preview=profile&name=&lang=tr`
- Ana ekran · `?preview=home&lang=tr`
- Klasik oyun · `?preview=connect&lang=tr`
- Tek kişilik oyun · `?preview=connect&variant=solo&lang=tr`
- Ortak oyun kur · `?preview=connect&variant=codraw&lang=tr`
- Günlük oyun · `?preview=connect&variant=daily&lang=tr`
- İddia seç · `?preview=connect&panel=bet&lang=tr`
- Kendi kelimelerin · `?preview=connect&cat=custom&panel=words&premiumUser=1&lang=tr`
- Kodla katıl · `?preview=connect&panel=join&lang=tr`
- Rastgele eşleş · `?preview=connect&panel=rules&lang=tr`
- Davet kodu · `?preview=waiting&lang=tr`
- Davet al · `?preview=invite&lang=tr`
- Kapanmış oda · `?preview=invite&variant=closed&lang=tr`
- Tur başlangıcı · `?preview=game&variant=start&lang=tr`
- İpucu ver · `?preview=game&variant=describing&lang=tr`
- İpuçlarını oku · `?preview=game&variant=describing&role=drawer&lang=tr`
- Çiz ve tahmin et · `?preview=game&lang=tr`
- Çizimi izle · `?preview=game&variant=watch_drawing&lang=tr`
- Ortak tuval · `?preview=codraw&lang=tr`
- Jüri · `?preview=judging&lang=tr`
- Yüksek puan · `?preview=result&variant=high&lang=tr`
- Düşük puan · `?preview=result&variant=low&lang=tr`
- Yanlış tahmin · `?preview=result&variant=wrong&lang=tr`
- İddia sonucu · `?preview=result&variant=full&lang=tr`
- Ortak sonuç · `?preview=result&variant=codraw&lang=tr`
- Anı albümü · `?preview=album&lang=tr`
- Çizim detayı · `?preview=album&panel=detail&lang=tr`
- Boş albüm · `?preview=album&album=0&lang=tr`
- Albüm istatistikleri · `?preview=album&premiumUser=1&lang=tr`
- Başarılar · `?preview=achievements&lang=tr`
- Kazanılan rozet · `?preview=achievements&panel=earned&lang=tr`
- Kilitli rozet · `?preview=achievements&panel=locked&lang=tr`
- Günün sıralaması · `?preview=leaderboard&lang=tr`
- İlk yarışmacı · `?preview=leaderboard&variant=empty&lang=tr`
- Bağlantı hatası · `?preview=leaderboard&variant=offline&lang=tr`
- Profil ve ayarlar · `?preview=profile&lang=tr`
- Profili düzenle · `?preview=profile&panel=edit&lang=tr`
- Jeton mağazası · `?preview=shop&lang=tr`
- Premium · `?preview=premium&lang=tr`
- Oyun limiti · `?preview=premium&variant=limit&lang=tr`
- Üyelik · `?preview=premium&premiumUser=1&lang=tr`
- Gizlilik · `?preview=legal&variant=privacy&lang=tr`
- Kullanım koşulları · `?preview=legal&variant=terms&lang=tr`
- Destek · `?preview=legal&variant=support&lang=tr`
- Hesap silme bilgileri · `?preview=legal&variant=delete-account&lang=tr`
- Yeniden dene · `?preview=error&lang=tr`
- Sayfa bulunamadı · `?preview=missing&lang=tr`
- Ortak geri sayım · `?preview=codraw&variant=count&lang=tr`
- Ortak odaya katıl · `?preview=connect&variant=codraw&panel=join&lang=tr`
- Günlük sonuç · `?preview=result&variant=daily&lang=tr`
- İddia puanı · `?preview=result&variant=bet&lang=tr`
- Puan animasyonu · `?preview=reveal&lang=tr`
