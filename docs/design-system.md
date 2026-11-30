# Offbeat Design System

Direction: **youthful editorial**. Photography and typography carry the personality.
Colour is used as punctuation, not decoration. No decorative gradients, no heavy shadows,
no glassmorphism.

Audience note: students, solo explorers and friend groups (roughly 16-28). The app should
feel current without looking like a generic social template: big photos, confident type,
witty micro-copy, and a fast, tactile feel.

## Themes

Three modes, and the app must support all of them from the first screen:

| Mode | Behaviour |
| --- | --- |
| `system` | Default. Follows the OS setting and updates live when the user toggles the phone theme. |
| `light` | Warm paper canvas. |
| `dark` | Warm near-black canvas. Not pure black, not blue-grey. |

Rules:

- Mode preference is stored on the device (`expo-secure-store`), default `system`.
- `app.json` sets `"userInterfaceStyle": "automatic"`.
- Components read colours from `useTheme()`. **No hex values inside components.**
- The status bar style and navigation theme follow the active palette.
- Photos are never tinted or dimmed to "match" a theme; only the surrounding surfaces change.

## Palette

### Light ("Daylight")

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#FBF7F0` | Screen canvas |
| `surface` | `#FFFFFF` | Cards, sheets, inputs |
| `surfaceMuted` | `#F3EDE3` | Chips, empty states, skeletons |
| `ink` | `#16130F` | Primary text, primary button fill |
| `inkMuted` | `#6B6259` | Secondary text, metadata |
| `border` | `#E6DCCE` | Hairlines, dividers |
| `accent` | `#E8452A` | Selected states, badges, large numerals |
| `accentSoft` | `#FDE7E1` | Accent backgrounds behind labels |
| `trust` | `#2F6F5E` | Reputation and "helpful" signals |

### Dark ("Nightfall")

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#121014` | Screen canvas |
| `surface` | `#1B181D` | Cards, sheets, inputs |
| `surfaceMuted` | `#232026` | Chips, empty states, skeletons |
| `ink` | `#F5EFE7` | Primary text |
| `inkMuted` | `#A79F96` | Secondary text, metadata |
| `border` | `#332E36` | Hairlines, dividers |
| `accent` | `#FF6E4D` | Selected states, badges, large numerals |
| `accentSoft` | `#33201B` | Accent backgrounds behind labels |
| `trust` | `#57B99A` | Reputation and "helpful" signals |

### Contrast rules

- Accent is **not** used for small body text on the canvas; it does not reach 4.5:1 there.
- Primary buttons are `ink` fill with `background` label (light) and reverse in dark.
  This is also the more editorial choice.
- Accent labels always sit on `accentSoft`, never directly on `background`.
- Body text targets 4.5:1 minimum, large display text 3:1.

## Typography

| Role | Font | Size / line height | Weight |
| --- | --- | --- | --- |
| Display | Fraunces | 34 / 40 | 600, tight tracking |
| Title | Fraunces | 24 / 30 | 600 |
| Heading | Inter | 18 / 24 | 600 |
| Body | Inter | 15 / 22 | 400 |
| Body strong | Inter | 15 / 22 | 600 |
| Caption | Inter | 12 / 16 | 500 |
| Overline | Inter | 11 / 14, uppercase, 0.08em tracking | 700 |

Fraunces' optical size axis is what keeps the serif feeling young rather than formal.
Use it only for display and title roles; everything functional stays in Inter.

## Spacing, radius, elevation

- Spacing scale: `4, 8, 12, 16, 20, 24, 32, 40, 56`. Nothing in between.
- Radii: `10` small controls, `16` inputs and chips, `22` cards, `28` sheets, `999` pills.
- Elevation: borders do the work. Shadows only for floating elements (active tab pill, FAB, sheets).
- Minimum tap target: 44x44. Screen edge padding: 20.
- Images use a 4:5 crop for feed posts and 16:9 for place covers.

## Mood colours

Each mood gets one muted hue used for its chip and for empty-state illustration accents.
Same hue family in both themes, adjusted for contrast.

| Mood | Hue | Light tint | Dark tint |
| --- | --- | --- | --- |
| Peaceful | teal | `#DCEFEB` | `#1B3330` |
| Adventurous | orange | `#FCE7D6` | `#3A2415` |
| Romantic | rose | `#FBE1E6` | `#3A1D25` |
| Social | amber | `#FBEBC9` | `#3A2E15` |
| Solo time | indigo | `#E3E4F7` | `#23243F` |
| Food craving | red | `#FBE0DA` | `#3B1E19` |
| Productive | blue | `#DEE9F6` | `#1B2A3B` |
| Spontaneous | lime | `#EAF0D2` | `#2C331A` |

## Personality in the details

- Empty states speak like a person: "Nothing saved yet. Go find something offbeat."
- Numbers (spots visited, helpful votes) are set in Fraunces at display size on profile
  headers. It reads as a travel journal, not a dashboard.
- Reputation badges are small sticker-like pills using `trust` and mood tints.
- Press feedback is a quick scale to `0.97`; no bounce, no ripple.
- Tab bar: five text labels with small icons, active tab gets a filled pill in `ink`
  and inverts its label. No floating action button competing with Create.

## What to avoid

- Gradients as decoration (legibility scrims over photos are fine).
- Drop shadows on every card.
- Purple-to-blue "AI app" palettes.
- Emoji as primary UI icons.
- Red notification badges without a count.

## Implementation map (Phase 1, step 5)

```
mobile/src/theme/
├─ palette.js      light and dark token sets above
├─ typography.js   font families, sizes, line heights
├─ spacing.js      spacing, radius, elevation scales
├─ moods.js        mood -> hue mapping
└─ index.js        ThemeProvider, useTheme, mode persistence
```
