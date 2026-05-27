# Accessibility

Target: **WCAG 2.1 AA**, with selective AAA wherever it's cheap. This
document is the working checklist — if you change something on this list,
update the entry.

## Contrast (dark-first)

All body-text combinations meet AA (4.5:1); most reach AAA (7:1).
Values from the Signal DS audit:

| Pair                                       | Ratio    | Status |
|--------------------------------------------|----------|--------|
| `--text-primary` on `--bg-canvas`          | 18.13 : 1 | AAA    |
| `--text-secondary` on `--bg-canvas`        | 12.79 : 1 | AAA    |
| `--text-tertiary` on `--bg-canvas`         | 8.49 : 1  | AAA    |
| `--text-on-brand` on `--brand` (mint-500)  | 6.4 : 1   | AA     |

Mint is **never used for body text** on dark surfaces — it's a UI accent
only. Where we need a colored text accent (link, success chip), we use the
400-step of that family, which clears 4.5:1.

## Typography

- Body is 14 / 20 (Signal DS default for dense UI).
- Headings use semantic sizes (`type-h1` … `type-h3` utilities).
- Roboto + Roboto Mono; system fallback ensures legibility before the font
  loads.
- Letter-spacing follows DS: -0.02em on display, -0.01em on h1, 0.08em
  uppercase tracking on overlines.

## Keyboard & focus

Every interactive element is reachable by `Tab` in DOM order. Focus uses
the Signal DS `--focus-ring`: a 2px inset + 2px brand outline. The skip
link jumps to `#main` when focused.

Shortcuts (also discoverable via `?`):

| Key                | Action                                |
|--------------------|----------------------------------------|
| `N`                | Focus the new-task input               |
| `1` / `2` / `3`    | Switch view (Daily / Weekly / Monthly) |
| `T`                | Jump to Today                          |
| `←` / `→`          | Previous / next period                 |
| `?`                | Open shortcuts dialog                  |
| `Esc`              | Close dialog                           |

## Semantics

- Landmark roles: `<header role="banner">`, `<main>`, `<aside>`,
  `<footer role="contentinfo">`. Each `<section>` has an explicit
  `aria-label` or `aria-labelledby`.
- The view switcher uses `aria-pressed` toggle buttons (not radio buttons)
  to match its visual segmented-control affordance.
- The task title field has a `visually-hidden` `<label>` — placeholders are
  not labels.
- `#form-status` is `role="status"` + `aria-live="polite"` so successful
  add/delete/assign actions are announced.
- The task template includes `aria-describedby` linking the checkbox to its
  title, so a screen reader reads "Mark complete · <title>".

## Motion

- All transitions ≤ 240ms.
- The `check-pop` reward is 600ms with a spring easing — well under the 3
  flashes/sec photosensitivity threshold.
- `@media (prefers-reduced-motion: reduce)` short-circuits all animations
  to ~0ms in `tokens.css`.

## Color scheme

The DS is dark-first; the prototype declares
`<meta name="color-scheme" content="dark">`. A light-mode pass is on the
roadmap — currently the page is intentionally dark regardless of OS
preference because mint is calibrated against a dark canvas.

## Touch targets

- Primary inputs: ≥ 44px (`.input-lg`).
- Buttons: 36px default, 28px small (used only in dense toolbars), 44px
  large.
- Task checkbox is 20px visually with a 28px hit area.

## High-contrast / forced-colors

When `forced-colors: active` is on, semantic borders fall back to
`CanvasText`. We rely on this rather than overriding the user's palette.

## Known gaps

- Drag-and-drop is not yet implemented; when added, it must have a
  keyboard alternative. The existing Assign menu serves that role today.
- The week/month grids use minimal ARIA (`role="grid"` + `role="gridcell"`).
  Arrow-key navigation within the grid is a planned follow-up.
- No screen-reader-driven user testing has happened yet — the checklist
  above is structural, not validated.
