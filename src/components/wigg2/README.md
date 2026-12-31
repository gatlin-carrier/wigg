# WIGG 2.0 design system

The 2.0 screens (behind the `wigg-2-0` flag) use the Memphis × Zine look. Build them from
these pieces; the lint check in `eslint/wigg2-design-tokens.js` fails on one-off colors.

## Tokens (`tailwind.config.ts`, values in the `.wigg2` block of `src/index.css`)

| Token | Use |
| --- | --- |
| `wz-ink` | Cream lines and borders; takes opacity, e.g. `border-wz-ink/15` |
| `wz-navy` | Text on yellow or cream |
| `wz-field` | Inputs on the navy ground |
| `wz-pink` | The one accent: offset shadows, the answer column, the slider fill |
| `wz-yellow` | The main action and the highlighter |
| `shadow-pop`, `shadow-pop-sm`, `shadow-pop-ink` | Small, sharp offset shadows instead of blur |
| `text-2xs` | Axis and tick labels |
| `font-sans`, `font-display`, `font-mono` | Space Grotesk and Space Mono inside `.wigg2` |

The usual shadcn tokens (`background`, `foreground`, `card`, `muted-foreground`, `ring`…) are
set for 2.0 in the same block, so prefer them for anything that isn't an accent.

## Components

| Component | Where |
| --- | --- |
| `Button variant="cta" size="xl"` | `@/components/ui/button`, the one main action on a screen |
| `Card variant="pop"` (with `asChild` for a `<section>`) | `@/components/ui/card` |
| `SegmentedControl` | One choice of a few, as a radio group (Gameplay / Story / Both) |
| `ToggleChip` | An on/off pill (`aria-pressed`), sizes `md` and `sm` |
| `ClickSlider` | The seven "when it clicked" ranges |
| `Highlight` | Yellow marker behind a few words |
| `Chip` | A small outlined pill, or a link with `asChild` |
| `PillLink` | A router link that reads as a pill; `active` marks the current one |
| `SearchBox` | The title search on home and results |
| `TextField` | A labeled text field, such as email and password on sign-in |
| `Wordmark` | WIGG in mono capitals |

A new 2.0 screen goes in `WIGG2_FILES` in `eslint/wigg2-design-tokens.js`.
