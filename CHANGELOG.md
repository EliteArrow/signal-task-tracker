# Changelog

All notable changes to this project will be documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed — inline subtask expansion + click-to-create + smarter AI (v0.13)
- **Inline-expand task** to see/manage subtasks without opening the modal.
  Every task card now has a chevron in the actions row (always visible when
  the task has subtasks, hover-revealed otherwise). Click → the card
  expands inline to reveal:
  - The full subtask list with mini animated SVG checkboxes
  - Inline title editing (commits on blur)
  - Inline delete button per subtask
  - An "Add subtask…" form with a real + button (Enter or click commits)
  - Expanded state persists across re-renders via `expandedTasks` Set in
    the controller — toggling a subtask no longer collapses the card
- **Less-generic visual polish** on task cards:
  - Layered backdrop: radial highlight at top-left + inset top edge highlight
  - Italic description for editorial feel
  - More dramatic hover: 2px lift, layered shadow (inset highlight + outer
    drop shadow), border brightens
  - Chevron animation rotates 180° when expanded
- **Click-to-create on timeline.** Click any empty space in the timeline
  grid → opens the quick-add overlay with date + time pre-filled (snapped
  to the nearest 15-minute slot). Cursor switches to `copy` on hover.
  New time input in the quick-add overlay; existing-block clicks still go
  to the edit modal.
- **AI inference is much more aggressive.** Updated system prompt with
  an explicit "INFERENCE RULE" section + worked examples for time,
  duration, and priority. The model now infers:
  - Time-of-day patterns: standup → 09:00, lunch → 12:00, dinner → 19:00,
    coffee → 10:00, gym → 07:00/18:00, reading → 21:00
  - Duration by task type: standup → 15m, call → 20-30m, meeting → 30-45m,
    lunch → 45-60m, deep work → 90m
  - Priority from urgency words: "urgent", "asap", "blocking", "production",
    "fix", "critical" → p1; "someday", "nice to have" → p4
  - The user's expectation is *every* field set unless truly open-ended.

### Changed — date+time, timeline view, P1 alert callout (v0.12)
- **Task time field** (`time: "HH:MM" | null`). Migration backfills null on
  existing tasks. `Store.setTime(id, time)` validates "HH:MM" 24-hour format.
  AI parser now extracts time too: "at 3pm" → `"15:00"`, "10:30am" →
  `"10:30"`, "morning" → `"09:00"`. The edit modal gets a native time input
  next to the Due-date dropdown.
- **Task cards show date + time.** "Today, 3:00 PM" in 12-hour format. On
  the Today view (where the date is redundant), only the time chip is shown.
  Description, subtasks chip, date+time chip all stack in the meta row.
- **P1 "ACTION NEEDED" alert design.** Tinted red gradient background
  (`rgba(229,9,20,0.12) → 0.02`), red border at 45% opacity, thicker red
  stripe with glow, and a new "URGENT" overline in red mono caps above the
  title. Cards subtly **breathe** with a 3.4s ease-in-out glow animation
  (suspended by `prefers-reduced-motion`).
- **Subtask + button now works.** Was a non-interactive `<span>`; wrapped
  in a proper `<form id="te-subtask-add-form">` with a real `<button
  type="submit">`. Both clicking + and pressing Enter add a subtask.
- **Timeline view** (new — Structured-style). Vertical hour grid 6 AM →
  11 PM, 64 px per hour. Tasks with `time` set are anchored at their start
  time, height = duration (min 28px). A crimson "now" line + circle
  indicator marks the current minute. Tasks without a time appear in an
  "Unscheduled · N" section below the grid. Each block is clickable
  (opens the edit modal). New "Timeline" tab between Today and Week.
- **P3 / P2 stripe colors clarified** on timeline blocks too: red for P1,
  dimmed red for P2, teal for P3, neutral for P4.

### Changed — strict palette + subtasks + Jira-style editor (v0.11)
- **Strict 3-color palette: red / teal / black-and-white.** Removed violet,
  indigo, orange, amber, pink, and info-blue tokens from the system. Success
  green replaced by teal. Priority colors collapse to `p1=red`,
  `p2=red-dimmed`, `p3=teal`, `p4=neutral`. The heatmap activity ramp moves
  from green to teal opacity. Reward confetti palette restricted to
  red/teal/white.
- **Fraunces font for the daily quote** (replaces Playfair Display).
  Optical-size 144 + soft 50 for the right cinematic feel at large sizes.
- **Fixed the sandbox task title wrapping** ("Medita / tion" bug). Sandbox
  tasks now use a 2-column layout: check + body, with the duration chip
  stacked below the body. Inline action buttons hidden in sandbox — editing
  happens in the modal instead.
- **Distinct task-creator field design.** New AI add-bar with:
  - 36px sparkle icon at left (auto_awesome) with teal soft glow
  - Teal→red gradient backdrop wash
  - 68px height (12px taller than task cards)
  - `↵ Enter` hint chip on the right
  - Spring-eased sparkle animation when focused
- **Today's-progress pill** in the stats row. Mini bar fills teal as you
  complete the day's tasks; shows `done / total` in mono.
- **P1 attention-grabbing design.** Thicker 6px red stripe with a soft red
  glow shadow, plus a red-tinted background gradient on the card. P1 hover
  adds the full `--shadow-glow` halo.
- **Subtasks schema.** New `subtasks: [{ id, title, done }]` array on every
  task. Migration backfills `[]` for existing tasks. Store API: `addSubtask`,
  `toggleSubtask`, `setSubtaskTitle`, `removeSubtask`, plus `setTitle` and
  `setPriority` for full editing.
- **Jira-style task editor.** New `<dialog>` opens when you click a task's
  body (not the checkbox/duration/actions). Holds: large title input,
  multi-line description, priority/date/duration dropdowns, an editable
  subtasks checklist with progress ratio, and Delete / Cancel / Save
  buttons in a sticky footer.
- **Subtask progress on task cards.** When a task has subtasks, the meta
  row shows a `checklist 1/3` chip with a teal icon, and a thin teal
  progress bar runs along the bottom edge of the card (red gradient for P1
  cards).
- **Focus ring stays teal** (carried over from v0.10) — no more crimson
  glow on inputs.

### Changed — teal accent + AI task parser + descriptions (v0.10)
- **Teal accent palette** replaces purple/violet and the streak's amber.
  New `--teal-200/300/400/500/600/700/800` scale + `--accent`,
  `--accent-soft`, `--accent-glow`, `--accent-gradient` aliases. Streak pill
  now glows teal; value shows in a mint→teal gradient via background-clip.
  Focus rings switched from crimson to teal (less alarming).
- **Live clock** in the topbar. 24h mono format ("23:42"), updates every
  30s. Hidden under 480px.
- **Removed the footer.** Export JSON / Clear all / New quote moved into a
  Netflix-style **overflow dropdown** behind a 3-dot button in the topbar.
  Click-bubble bug fixed (`stopPropagation` on the direct-bound trigger).
- **Fixed the bright crimson focus ring** that made the sandbox input
  look alarming. All input focus states now use `--accent` (teal) with a
  2px halo instead of 4px crimson. The sandbox-add wrapper handles its own
  focus state — the inner input's ring is suppressed so they don't
  compound.
- **Fixed the giant quote layout.** Font cap dropped from 72px → 36px;
  max-width widened from 32ch → 60ch. Two or three lines on a typical
  viewport instead of dominating the page.
- **Task descriptions.** New optional `description` field on Task (migration
  defaults to null). Renders below the title, clamped to 2 lines,
  expands to 8 on hover.
- **AI-powered "add task".** New `src/scripts/ai.js`. Form submits go
  through `AI.parseTask(text)` first (OpenAI `gpt-4o-mini`, JSON mode,
  strong system prompt with examples). Extracts: title, description,
  date (today/tomorrow/sandbox/YYYY-MM-DD), estimateMinutes, priority.
  Loading state on the input while AI processes. **Falls back to the
  existing local regex parser** when AI is disabled, fails CORS, hits a
  rate limit, or returns invalid JSON — verified by jsdom: with fetch
  stubbed, `!1 Email Priya tomorrow 30m` still creates a P1 task with
  30-min estimate. The OpenAI key now lives in
  `src/scripts/config.js` (`window.SignalConfig.OPENAI_API_KEY`) — shared
  by quotes.js and ai.js. Set it to `""` to disable all AI network calls.

### Changed — duration callout + universal DnD + daily quote (v0.9)
- **Duration is now a prominent right-side callout** instead of a tiny chip
  in the meta line. The task grid is `auto 1fr auto auto` —
  check / body / duration / actions. Filled state shows "30m" in mono on a
  surface chip; unset shows dashed "Set time" that brightens on hover.
- **Fixed the heatmap appearing on Week / Month views.** The `[hidden]`
  attribute was being overridden by `.heatmap-card { display: flex }`.
  Added a base rule `[hidden] { display: none !important }` so any element
  with the attribute hides regardless of its `display`.
- **Drag-and-drop now spans every list**, not just the Week board.
  All `.task` cards are draggable. Drop targets are unified under a single
  `[data-drop-zone]` attribute:
  - `.sandbox` → moves task to Sandbox (null date)
  - `#view-daily` → moves to the view's current ref date
  - `.day-cell` → that week-day
  - `.month-cell` (in-month only) → that month-day
  - Sandbox ↔ Daily, Sandbox ↔ Week, Daily ↔ Sandbox, Week ↔ Week — all
    verified by jsdom round-trips.
- **Daily motivational quote at the top of home.** Giant Playfair Display
  italic (clamp 34–72px), author + source attribution beneath, subtle
  refresh button. Fetched once per day from OpenAI (`gpt-4o-mini`, JSON
  mode) with a strong system prompt for verified, non-cliché quotes across
  Stoics, Existentialists, Eastern thought, scientists, novelists.
  Cached in localStorage by date — only one API call per day.
  Falls back to a **curated list of 32 verified quotes** (Seneca, Marcus
  Aurelius, Camus, Wittgenstein, Borges, Mary Oliver, Frankl, Newton,
  Feynman, Lao Tzu, Wilde, …) when the API is unreachable (CORS on
  `file://`, offline, rate limit). Quote section only renders on Today;
  hidden on Week and Month.

### Changed — DnD week board + editable duration + better layout (v0.8)
- **Layout no longer sprawls on wide screens.** Removed the
  `(min-width: 1600px)` padding hack from `.shell__main`; `.shell` now has
  `max-width: 1440px; margin: 0 auto` so it stays balanced on any
  display.
- **Task title switched from Bebas Neue to Inter Bold** — same large feel
  (22px on desktop, 19px mobile, 17px in sandbox) but legible non-condensed
  letterforms. Hero "TODAY" keeps the Bebas display font.
- **Task duration is editable.** Duration chip is now a button and is
  always rendered. With a value → shows "30m"; without → dimmed "Set time".
  Clicking opens a Netflix dropdown with options (15m / 30m / 45m / 1h /
  1h30m / 2h / 4h / clear). New `Store.setEstimate(id, minutes)` API.
- **Date chip removed from cards on Today view.** The view title already
  announces the day, so the per-task "Today" chip is redundant. New
  `buildTaskCard(task, { hideDate: true })` context.
- **Week view rebuilt as a drag-and-drop board.**
  - Day cells are 320px tall (380px on ≥1280px). Up to 10 tasks visible
    per cell.
  - Native HTML5 drag-and-drop: grab a task from any day, drop it on
    another. Drop zones light up crimson with a dashed border. Store is
    updated immediately and a toast confirms ("Moved to Tuesday, ...").
  - Cells expose `data-iso` so DnD and the new + buttons can target a
    specific date.
- **+ button on every day cell in week and month views.** Adds a task
  directly to that date. Opens the quick-add overlay with a new crimson
  "Adding to {date}" preset chip (the When dropdown is hidden when a
  preset is active). `app.js` tracks `pendingTarget` for the submission.
- **Today highlighted on the activity heatmap.** Crimson outline +
  offset + soft glow. Stays visible at any cell size and on hover.
- Bonus: Month view prev/next stepping confirmed in tests (was already
  wired; verification asserts forward + backward both work).

### Changed — heatmap fix + task duration + Netflix dropdowns (v0.7)
- **Fixed broken activity heatmap.** `heatmap.js` was still emitting the
  old `.heatmap__grid` wrapper while the CSS Grid layout expected three
  direct children. Rewrote `heatmap.js` to emit `.heatmap__months`,
  `.heatmap__day-labels`, and `.heatmap__weeks` directly. The grid now
  stretches end-to-end across the activity card (53 weeks × 7 days = 371
  cells, all visible at once).
- **Sandbox moved to the LEFT side.** Grid columns flipped:
  `340px minmax(0,1fr)` at ≥ 1024px, `380px ...` at ≥ 1280px. Sandbox in
  column 1, main in column 2. DOM order kept the same — only the CSS
  changed.
- **Removed Level pill and P1/P2/P3/P4 labels everywhere in the UI.**
  Stats row now shows only Streak + Completed. The filter bar and filter
  button in the topbar are gone entirely. Priority data is still stored
  (drives the colored left stripe on cards and the smart `!1`..`!4`
  parse) but never rendered as a label.
- **Task title now uses Bebas Neue.** Condensed-high-weight cinematic
  feel applied to every task card title — 24px on the daily list, 19px
  in the sandbox sidebar.
- **Added task duration / time-estimate.** New optional
  `estimateMinutes` field on `Task`. Smart-parses trailing tokens like
  `30m`, `45min`, `1h`, `1h30m`, `2 hours` from the inline-add field.
  Renders in the task meta with a `schedule` icon. Migration leaves
  existing tasks with `null`.
- **Netflix-style custom dropdown** (`src/scripts/dropdown.js` +
  `dropdown.css`). Replaces all native `<select>` elements:
  - **FAB sheet** uses two dropdowns (`When` + `Duration`).
  - **Assign action** on task cards uses the floating `menu()` variant —
    anchored next to the button, repositions if off-screen, click-outside
    or Escape closes.
  - Dark blurred surface, crimson focus ring, animated chevron, checkmark
    on the selected option, smooth fade + scale in.

### Changed — detach Signal DS, cinematic streaming aesthetic (v0.6)
- **Completed tasks no longer reorder.** Tasks sort by `createdAt` only —
  marking one done leaves it in its original slot (visual change only:
  strikethrough + 65% opacity, with a transient `.celebrating` green glow).
- **Detached from the Signal Design System.** New token palette:
  - Canvas: deep black (`#0A0A0A`), surfaces lift to `#141414` and `#1F1F1F`
  - Brand: crimson (`#E50914`, Netflix-inspired) for primary actions, tab
    underline, focus rings.
  - Success: green (`#22C55E`) for completion — checkbox fills green when
    checked, heatmap uses a 5-step green opacity ramp, ring-pulse and
    .celebrating glow all use the success palette.
  - Priority colors retuned: P1 red, P2 orange, P3 indigo, P4 neutral gray.
- **Typography revamp.** Body switched from Roboto to **Inter** for best
  on-screen legibility. Title font is **Bebas Neue** (88px on desktop,
  64px on tablet, 48px on mobile) — uppercase, condensed, cinematic
  poster aesthetic. Playfair Display removed.
- **Heatmap is fully responsive.** CSS Grid with `26px 1fr` columns; weeks
  are `flex: 1` and cells use `aspect-ratio: 1 / 1`. The whole grid stretches
  to fill the activity card's width on any viewport ≥ 600px. Mobile keeps
  horizontal scroll under that.
- **Accessibility:** all body-text pairs land at AAA contrast (text-primary
  on canvas: 18.97:1, text-secondary: 13.36:1, text-tertiary: 7.85:1).
  Body font bumped from 14 to 16px.
- **Topbar:** translucent blur with crimson-tinged brand dot and tab
  underline. Bebas Neue title-block hero sits beneath, with subtle text
  shadow for cinematic depth.

### Changed — cinematic redesign (v0.5)
- **Cinematic title font.** Switched to Playfair Display Italic 800 for the
  Today/Week/Month title, 64px on desktop, fluid down to 40px on mobile. Adds
  the "movie credits / editorial" character the user asked for. Body and UI
  text stay Roboto.
- **New animated SVG checkbox.** 28px square. On check: SVG bounces (scale
  1 → 1.3 → 0.9 → 1.05 → 1 over 600ms with spring easing); box fills mint-500
  and stroke matches; tick draws in via `stroke-dashoffset` animation
  (320ms). Reduced-motion respected.
- **Clearer task details.** Bigger title (16px), priority shows as both a
  colored left-edge stripe (P1 danger → P4 neutral) and a colored P1/P2/P3/P4
  chip in the meta line. Date next to it with a small `schedule` icon.
- **Bottom-nav and sidebar removed → top horizontal tabs.** Today | Week |
  Month tabs in the topbar with a mint underline + glow on the active tab.
- **Sandbox is a permanent side panel.** Right column on desktop (≥ 1024px,
  320px wide; 360px at ≥ 1280px). Stacks below main content on mobile/tablet.
  Has its own quick-add input.
- **Stats brought home.** Three pills (🔥 streak / ⭐ level / ✓ completed) on
  Today only. Heatmap card moved to the bottom of Today. Hidden on Week and
  Month — those views stay focused on the calendar grid.
- **No more Active/Completed section split.** Flat task list, sorted with
  completed tasks at the bottom. Strike-through + softer background does the
  visual work.
- **Removed Search, Shortcuts dialog, all keyboard shortcuts.** No more
  `Cmd+K`, no more `?` dialog. Keeps the surface simple for non-technical
  users.

### Changed — radical simplification (v0.4)
- **Daily view now shows only 4 things:** title ("Today"), single-line
  subtitle ("Tuesday, May 26 · 3 tasks · 1 done"), inline add field, task
  list. Everything else — heatmap, streak/level chips, cal-strip, sandbox
  sidebar, filter bar — moved off the default surface.
- **New dedicated Stats view** holds the GitHub-style heatmap and three big
  stat cards (Day streak, Level, Tasks completed). Reach it via bottom-nav
  or sidebar; not on the path for casual users.
- **Filter bar hidden by default.** Filter icon in the topbar (or `F` key)
  toggles it open. Power-user feature, not in the way for everyone else.
- **Cal-strip removed.** Two icon buttons in the today-header step day-by-day
  (or week/month on those views) + a "Today" jump button. The Week view *is*
  the cal-strip if you need the broader picture.
- **Sandbox sidebar removed.** Sandbox is a destination via bottom-nav.
  Frees up to 26% of horizontal space on desktop.
- **Inline add at the top.** Single-line field, focus and type. No multi-field
  card. Smart parsing (`!1 ship feature tomorrow`) still works under the hood
  but isn't advertised in the placeholder anymore.
- **Bottom nav simplified to 5 friendly items:** Today · Week · Month ·
  Sandbox · Stats. ("Done" removed — done tasks are visible inline within
  each view.)
- **Plain-language pass:** dropped "01 · Schedule" labels, "Daily view"
  jargon, syntax hints in placeholder text. Where v0.3 said "Today's
  schedule", v0.4 just says "Today".

### Changed — IA refocus (v0.3)
- **Removed the 4-cell HUD strip.** It pulled attention away from the actual
  content. Streak and level are now compact pill chips in the today header;
  combo is communicated through escalating completion toasts only.
- **New today-header** is the page's focal element. Big gradient day-of-week
  + mono YYYY-MMM-DD line + summary count + thin progress bar — all the info
  that was scattered across HUD/hero/section-labels, now condensed.
- **GitHub-style activity heatmap** (53 weeks × 7 days = 371 cells) shows
  completion density across the last 12 months. Mint opacity ramp at 5 levels
  (0, 1, 2-3, 4-6, 7+). Hover for date + count tooltip; click a day to jump
  to its daily view.
- **Slimmer chrome.** Calendar strip is now a compact 44px-wide week picker
  that only shows on Daily view (Weekly/Monthly views are already calendars).
  Filter chips reduced to 24px height. Section labels and 4-cell metric
  blocks gone.
- **Schema migration** adds `completedAt` to the task model with a
  best-effort migration from `updatedAt` for existing done tasks. Powers the
  heatmap and a more accurate streak.

### Added — full UX/UI redesign (v0.2)
- **App shell** with persistent sidebar (desktop), off-canvas drawer (tablet),
  and bottom nav (mobile). Five destinations: Today, Week, Month, Sandbox,
  Completed.
- **Sticky topbar** with mobile hamburger, brand, search trigger, and
  shortcuts button. Translucent with `backdrop-filter` blur.
- **HUD strip** (`.hud`) with four cells: XP bar + level, streak with flame
  animation, today completion ring (conic-gradient), and combo meter. All
  derived from existing data — no schema change.
- **Stats module** (`src/scripts/stats.js`) computes XP (priority-weighted),
  level (soft curve), streak (consecutive days), today progress, and
  in-session combo.
- **Time-of-day hero** ("Good morning, Meet") with gradient name, tasks-left
  subtitle, and the date in mono on the right.
- **Calendar strip** — always-visible 7-day ribbon above the view; click any
  day to jump straight to it in daily mode.
- **Grouped daily view** — splits Active and Completed into labeled sections.
- **Filter chips** for P1–P4 priorities and a "Hide completed" toggle.
- **FAB** (mint, bottom-right, mobile only) opens a focused quick-add sheet.
- **Search palette** (`/` or `⌘K`) — full-text task search overlay with live
  results, click to jump.
- **Smart quick-add parsing**: `!1`–`!4` for priority and trailing
  `today`/`tomorrow`/`sandbox`/`this-week` for target.
- **Combo toasts** that escalate by tier ("Nice!" → "Streak!" → "On fire!" →
  "Unstoppable" → "LEGENDARY") based on how many completions land within 60s.
- **Sandbox + Completed standalone views** in addition to the side rail.
- **Mobile-first responsive overhaul**: layout cascades at 640 → 1024 →
  1280px, no horizontal scroll at any size, touch targets ≥ 44px on mobile.

### Added
- **Hero section** with gradient (mint→violet) display type and lede.
- **Toast notification system** (`Rewards.toast`) with semantic left-border
  variants per Signal DS — replaces the inline status line.
- **Reward animations** on task completion: confetti-mini burst + ring-pulse
  from the checkbox + transient `.celebrating` glow on the card.
- **Priority-colored dots** in weekly cells (instead of bland text rows) and
  in monthly cells (mini dots, with `+N` overflow).
- **Progress chip** in view header — shows count + done count for the
  current view.
- **Section-head numbered labels** ("01 · Schedule" / "02 · This week" /
  "03 · This month").
- **Empty states with icons** for the daily view and Sandbox.
- **View-switcher icons** (today / view_week / calendar_month).
- **Sandbox count badge** rendered as a pill instead of plain text.

### Planned
- Drag-and-drop between sandbox and day cells.
- Inline priority editing on task cards.
- Optional gamification HUD (XP / streak / combo) per Signal DS v0.2.
- Recurring tasks.

## [0.1.0] — 2026-05-26

### Added
- Initial prototype scaffolded to GitHub-standard layout.
- Daily / Weekly / Monthly views.
- Sandbox (unassigned-task) sidebar.
- Task model with `priority` (P1–P4) and `date | null`.
- localStorage persistence (schema `task-tracker.v1`).
- Keyboard shortcuts: `N`, `1`/`2`/`3`, `T`, `←`/`→`, `?`.
- JSON export + clear-all.
- Wired to the Signal Design System v0.2 (mint, dark-first, Roboto,
  Material Symbols Rounded). Tokens mirrored at `src/design-system/tokens.json`
  and `src/styles/tokens.css`.
- Community health files: README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY,
  issue + PR templates, `.editorconfig`, MIT LICENSE.

[Unreleased]: https://github.com/MeetNavadiya/signal-task-tracker/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/MeetNavadiya/signal-task-tracker/releases/tag/v0.1.0
