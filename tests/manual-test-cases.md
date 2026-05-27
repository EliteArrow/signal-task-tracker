# Manual test cases

There's no automated test runner in v0.1. Walk through this list whenever
you change something load-bearing.

## Capture

- [ ] Add a task with the default ("Today") target → it appears in the
      Daily view immediately, with the right priority chip.
- [ ] Add a task with "Sandbox (unassigned)" → it appears in the right
      sidebar, not in the Daily view, and the sandbox count increments.
- [ ] Add a task with "Tomorrow" → switch to Weekly → it shows in
      tomorrow's column.
- [ ] Submit an empty task → status message says "Enter a task first." and
      nothing is created.

## Completion

- [ ] Check a task → strike-through + mint check, persists on refresh.
- [ ] The check-pop animation plays (unless reduced-motion is on).
- [ ] Uncheck → returns to open state.
- [ ] In Daily, completed tasks sort to the bottom.

## Assign / move

- [ ] Press "Assign" on a sandbox task → small picker appears, pick "Today"
      → the task moves to Daily view.
- [ ] Assign a scheduled task to "Sandbox" → it leaves the day and shows
      up in the sidebar.
- [ ] Press Escape with the picker open → no change.

## Navigation

- [ ] Daily view: arrow keys (or prev/next) step day-by-day. "Today" jumps
      back.
- [ ] Weekly: arrow keys step week-by-week.
- [ ] Monthly: arrow keys step month-by-month.
- [ ] Keyboard `1` / `2` / `3` switches views.
- [ ] `N` focuses the task input.
- [ ] `?` opens the shortcuts dialog. `Esc` closes it.

## Persistence

- [ ] Add a task → refresh → task still there.
- [ ] Toggle done → refresh → state persists.
- [ ] Export JSON → opens a download dialog with
      `signal-tasks-YYYY-MM-DD.json`.
- [ ] Clear all (confirm dialog) → all tasks gone, sandbox shows empty
      state, view-count is "0 tasks".

## Design system

- [ ] Brand mint dot in header glows.
- [ ] Mint focus ring appears on Tab through all controls.
- [ ] Task hover lifts the surface (background changes to
      `--bg-elevated`).
- [ ] Today's day-cell in Weekly has a mint border. Today's month-cell in
      Monthly has a 2px mint border.

## Accessibility

- [ ] Tab from the top: skip link → view buttons → date nav → input → ...
      in a sensible order.
- [ ] Focus rings are visible on every focusable element.
- [ ] Resize to 380px wide: layout stacks (no horizontal scroll).
- [ ] `prefers-reduced-motion: reduce`: no animations.
- [ ] VoiceOver / NVDA: task checkbox announces "checkbox, not checked,
      <title>".

## Edge cases

- [ ] Add a 240-character task (the maxlength) → wraps cleanly.
- [ ] Add 5+ tasks for the same day → Weekly cell shows "+N more" after
      the first 4.
- [ ] Switch to Monthly on a month that overlaps neighbors → "other
      month" cells are dimmed but visible.
