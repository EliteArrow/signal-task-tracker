# Design System

This project is a **consumer** of the Signal Design System (v0.2). Tokens
live at `src/design-system/tokens.json` and are mirrored to CSS variables at
`src/styles/tokens.css`. If either changes, both must change.

## The two files in lockstep

| Source                                  | Role                                          |
|-----------------------------------------|-----------------------------------------------|
| `src/design-system/tokens.json`         | Authoritative. Designers + tools edit this.   |
| `src/styles/tokens.css`                 | Runtime. The browser reads only this file.    |

The CI workflow (`.github/workflows/validate.yml`) cross-checks that every
hex code in `tokens.css` also appears in `tokens.json`.

## Semantic aliases over raw scales

Components consume **semantic aliases**, never raw 50–950 scales:

| Use this              | Not this                                |
|-----------------------|------------------------------------------|
| `var(--bg-surface)`   | `var(--neutral-900)`                     |
| `var(--text-primary)` | `#F5F7FA`                                |
| `var(--brand)`        | `#01F9C6`                                |
| `var(--border-subtle)`| `var(--neutral-800)`                     |

This means we can re-skin the palette without touching components.

## Foundations used in this prototype

- **Mode:** dark-first. Canvas `--neutral-950`, surface `--neutral-900`,
  elevated `--neutral-800`, overlay `--neutral-700`.
- **Brand:** Mint (`--brand` = `#01F9C6` = `mint-500`). Hover → `mint-400`,
  active → `mint-600`.
- **Type:** Roboto (sans) + Roboto Mono. Body is 14/20, h1 is 24/32, h2 is
  20/28, captions are 12/16.
- **Icons:** Material Symbols Rounded, 20px default.
- **Emoji:** JoyPixels static (reserved for spectacle+ rewards, not yet
  implemented in v0.1).
- **Spacing:** 4pt grid (`--s-1` through `--s-24`).
- **Radius:** xs/sm/md/lg/xl + `pill`. We mostly use `--r-md` (8px) and
  `--r-lg` (12px).
- **Motion:** all transitions on `--ease-std` (0.2, 0, 0, 1) by default;
  `--ease-spring` for the check-pop reward.

## Component vocabulary

| Class                | Maps to DS spec               | Used here for                        |
|----------------------|-------------------------------|--------------------------------------|
| `.app`               | Layout shell                  | Page container, max-width 1280       |
| `.brand-mark`        | Logo + wordmark               | Header                               |
| `.card`              | Surface container             | Task input, view region, sandbox     |
| `.btn` + variants    | Buttons (primary, secondary, ghost, danger) | Add, prev/next, dialog close |
| `.input` / `.select` | Form fields                   | Task title, target picker            |
| `.input-with-icon`   | Icon-prefixed input           | Task title field                     |
| `.task` / `.check`   | Task card + reward-capable checkbox | Every task in every view       |
| `.task-meta`         | Secondary line on task        | Priority chip + when label           |
| `.prio` + `.flag`    | Priority indicator            | P1–P4 squares                        |
| `.badge` + variants  | Status pills                  | View-count, sandbox count            |
| `.view-switcher`     | Segmented control             | Daily/Weekly/Monthly toggle          |
| `.day-cell`          | Weekly grid cell              | Weekly view                          |
| `.month-cell`        | Monthly grid cell             | Monthly view                         |

## Intentionally **not** used yet

The Signal DS v0.2 also defines:

- **XP / streak / combo HUD** (gamification status bar)
- **Achievement badges with rarity** (common → mythic)
- **Reward animation tiers** (subtle, playful, spectacle, legendary)
- **Takeover modal** for level-ups

These are part of the DS but **out of scope for v0.1** — the prototype is
deliberately small so we can learn which of the three load-bearing problems
to design for next. Adding them later is just composition; the foundations
are already wired.

## Touching the design system

1. Edit `src/design-system/tokens.json`.
2. Mirror the change into `src/styles/tokens.css` (same variable name,
   same value).
3. Add a row to `CHANGELOG.md` under `[Unreleased]`.
4. Run through `tests/manual-test-cases.md` to make sure no component
   regressed visually.

If a change requires a new component class, add it under
`src/styles/components/<name>.css` and import it from `src/styles/index.css`.
