# Architecture

## Goals

- **Zero build step.** Every file ships as-is. Open `public/index.html` and it
  runs.
- **Three layers, one direction.** `Store` → `Views` → DOM. Events route back
  to the controller (`app.js`), which writes to `Store`. No view mutates state
  directly.
- **Pure renderers.** `views.js` exposes functions that take a container and
  a reference date and rewrite the container's children. No internal state,
  no diffing.

```
 ┌──────────┐ subscribe()  ┌──────────┐  renders   ┌─────────┐
 │  Store   │ ───────────▶ │ app.js   │ ─────────▶ │  Views  │ ──▶ DOM
 └──────────┘              │ (view +  │            └─────────┘
       ▲                   │  refISO) │
       │ events            └──────────┘
       └──────── DOM ◀───────────┘
```

## Folder layout (GitHub-standard)

```
task-tracker/
├── .github/
│   ├── ISSUE_TEMPLATE/{bug_report,feature_request,config}
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/validate.yml
├── .editorconfig
├── .gitignore
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── SECURITY.md
├── docs/
│   ├── ARCHITECTURE.md          ← you are here
│   ├── ACCESSIBILITY.md
│   └── DESIGN_SYSTEM.md
├── public/                      ← served as-is (no build)
│   └── index.html
├── src/
│   ├── design-system/
│   │   └── tokens.json          ← authoritative DS spec (mirror of /Signal/tokens.json)
│   ├── styles/
│   │   ├── tokens.css           ← CSS variables, mirrors tokens.json
│   │   ├── base.css             ← reset + body + type utilities
│   │   ├── components/
│   │   │   ├── app.css          ← shell, header, footer, dialog
│   │   │   ├── badge.css
│   │   │   ├── button.css
│   │   │   ├── card.css         ← surfaces + section-head + layout helpers
│   │   │   ├── input.css
│   │   │   ├── sandbox.css
│   │   │   ├── task.css         ← .task + .check (with check-pop)
│   │   │   └── view.css         ← daily, weekly, monthly, view-switcher
│   │   └── index.css            ← imports everything
│   └── scripts/
│       ├── config.js            ← feature flags + tunables
│       ├── store.js             ← localStorage CRUD + date helpers
│       ├── stats.js             ← streaks, completion counts, heatmap data
│       ├── rewards.js           ← XP / level / combo logic
│       ├── dropdown.js          ← accessible dropdown primitive
│       ├── quotes.js            ← daily quote rotation
│       ├── ai.js                ← natural-language task parsing
│       ├── views.js             ← daily / weekly / monthly / timeline / sandbox renderers
│       ├── heatmap.js           ← GitHub-style contribution grid renderer
│       ├── task-edit.js         ← edit modal + inline subtask expansion
│       └── app.js               ← controller + keyboard + DOM events
└── tests/
    └── manual-test-cases.md
```

## Data model

```ts
type Priority = "p1" | "p2" | "p3" | "p4";

type Task = {
  id: string;             // "t_<timestamp>_<rand>"
  title: string;
  done: boolean;
  date: string | null;    // "YYYY-MM-DD" or null (sandbox)
  priority: Priority;     // default "p3"
  createdAt: string;      // ISO
  updatedAt: string;      // ISO
};

type State = { version: 1; tasks: Task[] };
```

Persisted at `localStorage["task-tracker.v1"]`. The single distinction that
matters most is `date === null` ⇒ **Sandbox**.

## Date handling

Dates are kept as `YYYY-MM-DD` strings and parsed to local-time midnight via
`fromISODate` to avoid the `new Date("2026-05-26")`-is-UTC pitfall. All week
math is Monday-indexed.

## View contract

```js
renderDaily(container, refISO)   // returns count
renderWeekly(container, refISO)
renderMonthly(container, refISO)
renderSandbox(container, emptyPlaceholder, countEl)
```

They:
- Read from `Store.*`
- Write into the passed container
- Never touch UI state (current view, current date)
- Never wire up events — that's `app.js`'s job

Re-renders are full `innerHTML = ""` rebuilds. The dataset is small enough
that this is fine and avoids the complexity of diffing.

## Event flow

`app.js` uses **delegated** listeners on `document`, so re-renders never
break event bindings:

- `click` on `.task` → check for `[data-action]` and dispatch.
- `change` on `.check` → toggle done.

## Extending

Adding a new view (say, "Quarter") is mechanical:

1. Add `<section id="view-quarter" hidden>` in `public/index.html`.
2. Add a button to `.view-switcher` with `data-view="quarter"`.
3. Add `renderQuarter(container, refISO)` to `views.js`.
4. Add `if (ui.view === "quarter") count = Views.renderQuarter(...)` in `app.js#render()`.
5. Handle period stepping in `app.js#stepPeriod()`.

Adding recurring tasks would be a more invasive change — it would mean
expanding the data model (a `Task` has a recurrence rule) or introducing a
separate `RecurrenceRule` type that *generates* tasks. That decision should
wait until we know which of the three load-bearing problems matters most in
practice.
