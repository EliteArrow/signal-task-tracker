# Signal — Task Tracker

A minimal, accessible task tracker built on the **Signal Design System v0.2**
(mint + dark-first). No build step, no dependencies, no backend — open
`public/index.html` and it works.

This is the first prototype in an ongoing exploration of what a day-to-day
task tracker should *actually* feel like, so the surface area is intentionally
small: three views, a Sandbox, and a couple of keyboard shortcuts.

## Why it exists

Most task trackers blur the line between three different problems:

1. **Friction of capture** — getting a thought out of your head is too costly.
2. **Ambiguous "done"** — bigger items never finish, smaller ones balloon.
3. **Maintenance vs. project work** — recurring noise crowds out real progress.

This prototype takes a deliberate stance on (1) by splitting capture into
two destinations:

- **Scheduled tasks** — tied to a specific day. Show up on Daily / Weekly /
  Monthly views.
- **Sandbox tasks** — captured but not scheduled. Always visible on the right
  sidebar. Move them onto a day when you're ready.

## Quickstart

```bash
# Just open the file:
open public/index.html             # macOS
xdg-open public/index.html         # Linux
start public/index.html            # Windows
```

If a hostname is required (e.g. for `localStorage` quirks on some browsers),
serve the folder statically:

```bash
cd public && python3 -m http.server 8000
# → http://localhost:8000
```

## Features

The v0.1.0 release shipped the core daily / weekly / monthly + sandbox loop.
The `[Unreleased]` section of `CHANGELOG.md` tracks everything since:
timeline view, AI-assisted capture, subtasks, stats, heatmap, rewards, and
the inline-expand task card.

Highlights today:

- **Daily view** (default landing) — today's tasks with the Sandbox on the side.
- **Weekly view** — Monday-start 7-day grid.
- **Monthly view** — calendar grid with per-day task counts.
- **Timeline view** — vertical hour grid; click any empty slot to quick-add.
- **Sandbox** — capture without committing to a day.
- **Assign** — move a sandbox task to a specific day, or shift between days.
- **Subtasks** — inline-expand any card to manage subtasks without a modal.
- **Priorities** — P1–P4, with Signal DS priority colors and a P1 alert callout.
- **AI-assisted capture** — natural language → date, time, duration, priority.
- **Stats & heatmap** — streaks, completion counts, GitHub-style contribution grid.
- **Keyboard shortcuts** — press `?` to see them all.
- **Export / clear** — JSON download for backup; one-click clear with confirm.
- **Persists locally** — `localStorage` only. No network calls. No accounts.

## Keyboard

| Key                | Action                                  |
|--------------------|------------------------------------------|
| `N`                | Focus the new-task field                 |
| `1` / `2` / `3`    | Daily / Weekly / Monthly                 |
| `T`                | Jump to Today                            |
| `←` / `→`          | Previous / next day, week, or month      |
| `?`                | Open keyboard shortcuts dialog           |
| `Esc`              | Close dialogs                            |

## Folder structure

```
task-tracker/
├── .github/
│   ├── ISSUE_TEMPLATE/         issue templates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/validate.yml  CI (HTML/JS/CSS + tokens lockstep)
├── .editorconfig
├── .gitignore
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md                   ← you are here
├── SECURITY.md
├── docs/
│   ├── ARCHITECTURE.md         data model + render pipeline
│   ├── ACCESSIBILITY.md        WCAG checklist + decisions
│   └── DESIGN_SYSTEM.md        how the Signal DS is consumed
├── public/
│   └── index.html              the app (served as-is)
├── src/
│   ├── design-system/
│   │   └── tokens.json         Signal DS tokens (authoritative)
│   ├── styles/
│   │   ├── tokens.css          CSS variables (mirrors tokens.json)
│   │   ├── base.css
│   │   ├── components/         one CSS file per component
│   │   └── index.css           imports all
│   └── scripts/
│       ├── config.js           feature flags + tunables
│       ├── store.js            localStorage CRUD + date helpers
│       ├── stats.js            streaks, completion counts, heatmap data
│       ├── rewards.js          XP / level / combo logic
│       ├── dropdown.js         accessible dropdown primitive
│       ├── quotes.js           daily quote rotation
│       ├── ai.js               natural-language task parsing
│       ├── views.js            daily / weekly / monthly / timeline / sandbox
│       ├── heatmap.js          GitHub-style contribution grid
│       ├── task-edit.js        edit modal + inline subtask expansion
│       └── app.js              controller + keyboard + DOM events
└── tests/
    └── manual-test-cases.md
```

## Design system

The UI is built on the **Signal Design System v0.2** — mint primary,
dark-first, Roboto + Material Symbols Rounded. Tokens are mirrored from the
parent `/Signal/tokens.json` into `src/design-system/tokens.json` so the
project is self-contained. See [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)
for which DS surfaces are wired here and which are intentionally deferred to
later releases (XP / streak / combo HUD, achievement badges, reward
animations).

## Accessibility

WCAG 2.1 AA in dark mode; most text reaches AAA. Visible focus rings, full
keyboard nav, semantic landmarks, `prefers-reduced-motion` and
`prefers-color-scheme` respected. Full checklist:
[`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).

## Roadmap (deliberately not in v0.1)

See `CHANGELOG.md` under `[Unreleased]`. Highlights:

- Drag-and-drop between Sandbox and day cells.
- Inline priority editing on task cards.
- Optional gamification HUD per Signal DS v0.2.
- Recurring tasks.

The immediate next step is to *use* this prototype for a week and learn
which of the three load-bearing problems feels worst — that's the one to
design for next.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Short version: no build step, use
the design system, accessibility is non-negotiable.

## License

MIT — see [LICENSE](LICENSE).
