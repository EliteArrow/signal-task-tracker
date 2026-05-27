/**
 * app.js — controller (v0.7).
 *
 * Notable changes from prior versions:
 *   - No filter UI, no shortcuts dialog, no search.
 *   - No "Level" stat pill, no P1/P2/P3 chip in task meta. Priority is data-only
 *     (drives the colored left stripe on cards). Set via smart-parse "!1".
 *   - Native <select> removed. Custom Netflix-style Dropdown is used for FAB
 *     sheet "When" + "Duration", and for the in-place Assign menu on tasks.
 *   - Tasks support an optional `estimateMinutes`; parsed from trailing tokens
 *     like "30m", "1h", "1h30m" in the add-task field.
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const ui = {
    view: "daily",
    refISO: Store.todayISO(),
  };

  const pendingCelebrate = new Set();
  // Track which tasks are currently expanded so the state survives re-renders
  // (every Store mutation triggers a full view rebuild).
  const expandedTasks = new Set();

  // ---- DOM refs ----------------------------------------------------------
  const viewDaily      = $("view-daily");
  const viewTimeline   = $("view-timeline");
  const viewWeekly     = $("view-weekly");
  const viewMonthly    = $("view-monthly");

  const viewTitleEl    = $("view-title");
  const viewSubEl      = $("view-sub");
  const periodNav      = $("period-nav");

  const tabBtns        = document.querySelectorAll(".tab");

  // Inline add (Today)
  const form           = $("task-form");
  const titleField     = $("task-title");

  // Sandbox panel
  const sandboxForm    = $("sandbox-form");
  const sandboxInput   = $("sandbox-input");
  const sandboxList    = $("sandbox-list");
  const sandboxEmpty   = $("sandbox-empty");
  const sandboxCount   = $("sandbox-count");

  // Stats (home only)
  const statsRow       = $("stats-row");
  const statStreak     = $("stat-streak");
  const statStreakLbl  = $("stat-streak-label");
  const statDone       = $("stat-done");
  const heatmapCard    = $("heatmap-card");
  const heatmapScroll  = $("heatmap-scroll");
  const heatmapTotal   = $("heatmap-total");

  // Quote (home only)
  const quoteSection   = $("quote-section");

  // Period nav
  const prevBtn        = $("prev-period");
  const nextBtn        = $("next-period");
  const todayBtn       = $("today-btn");

  // Topbar — clock + settings (export/clear moved here from footer)
  const clockEl        = $("clock");
  const settingsBtn    = $("settings-btn");

  // FAB / quick-add overlay
  const fab            = $("fab");
  const qaOverlay      = $("quickadd-overlay");
  const qaClose        = $("quickadd-close");
  const qaForm         = $("quickadd-form");
  const qaTitleInput   = $("qa-title-input");
  const qaTimeInput    = $("qa-time");

  // FAB sheet dropdowns
  const whenOptions = [
    { value: "today",     label: "Today",     icon: "today" },
    { value: "tomorrow",  label: "Tomorrow",  icon: "event" },
    { value: "this-week", label: "This week", icon: "view_week" },
    { value: "sandbox",   label: "Sandbox",   icon: "inbox" },
  ];
  const durationOptions = [
    { value: "0",   label: "No estimate",     icon: "schedule" },
    { value: "15",  label: "15 minutes",      icon: "timer",       hint: "15m" },
    { value: "30",  label: "30 minutes",      icon: "timer",       hint: "30m" },
    { value: "45",  label: "45 minutes",      icon: "timer",       hint: "45m" },
    { value: "60",  label: "1 hour",          icon: "schedule",    hint: "1h"  },
    { value: "90",  label: "1 hour 30 min",   icon: "schedule",    hint: "1h30m" },
    { value: "120", label: "2 hours",         icon: "schedule",    hint: "2h"  },
    { value: "240", label: "4 hours",         icon: "schedule",    hint: "4h"  },
  ];

  let whenDropdown, durationDropdown;
  // When clicking the + button on a specific day cell, we remember the
  // target ISO so the next form submission lands on that date.
  let pendingTarget = null;

  // =========================================================================
  // Smart parser — extracts duration, priority, target from a single string
  // =========================================================================
  function parseDuration(text) {
    // "1h30m" / "1h 30m" / "2 hours" / "90 min" / "30m" at the end
    let m = text.match(/(?:^|\s)(\d+)\s*(?:h|hr|hours?)(?:\s*(\d+)\s*(?:m|min|mins|minutes?))?\s*$/i);
    if (m) {
      const minutes = parseInt(m[1], 10) * 60 + (m[2] ? parseInt(m[2], 10) : 0);
      return { minutes, remaining: text.slice(0, m.index).trim() };
    }
    m = text.match(/(?:^|\s)(\d+)\s*(?:m|min|mins|minutes?)\s*$/i);
    if (m) {
      return { minutes: parseInt(m[1], 10), remaining: text.slice(0, m.index).trim() };
    }
    return { minutes: null, remaining: text };
  }

  function parseQuickAdd(raw) {
    let title = String(raw || "").trim();
    let priority = "p3";
    let target = null;
    let estimateMinutes = null;

    // 1) Priority: "!1".."!4" anywhere
    const prio = title.match(/(?:^|\s)!([1-4])(?:\s|$)/);
    if (prio) {
      priority = "p" + prio[1];
      title = (title.slice(0, prio.index) + " " + title.slice(prio.index + prio[0].length)).trim();
    }

    // 2) Trailing date keywords
    const dateMap = {
      today: "today", tomorrow: "tomorrow", tmrw: "tomorrow", tom: "tomorrow",
      sandbox: "sandbox", inbox: "sandbox", later: "sandbox",
      "this-week": "this-week", thisweek: "this-week",
    };
    let tokens = title.split(/\s+/);
    while (tokens.length) {
      const last = tokens[tokens.length - 1].toLowerCase();
      if (dateMap[last]) { target = dateMap[last]; tokens.pop(); }
      else break;
    }
    title = tokens.join(" ").trim();

    // 3) Trailing duration token(s)
    const dur = parseDuration(title);
    if (dur.minutes != null) {
      estimateMinutes = dur.minutes;
      title = dur.remaining;
    }

    return { title, priority, target, estimateMinutes };
  }

  // ---- Stats / heatmap render ------------------------------------------
  function renderStats() {
    const snap = Stats.snapshot();
    const totalDone = Store.getAll().filter(t => t.done).length;
    statStreak.textContent = snap.streak;
    statStreakLbl.textContent = "day streak";
    statDone.textContent = totalDone;

    // Today's progress (count + bar). Uses the snapshot.today object.
    const tp = snap.today;
    const progFill  = document.getElementById("stat-progress-fill");
    const progRatio = document.getElementById("stat-progress-ratio");
    if (progFill && progRatio) {
      const total = tp ? tp.total : 0;
      const done  = tp ? tp.done  : 0;
      progRatio.textContent = done + " / " + total;
      const pct = total > 0 ? (done / total) * 100 : 0;
      progFill.style.width = pct.toFixed(0) + "%";
    }
  }

  function renderHeatmap() {
    if (!window.Heatmap) return;
    Heatmap.render(heatmapScroll, {
      weeks: 53,
      totalEl: heatmapTotal,
      onSelect: (iso) => {
        ui.refISO = iso;
        setView("daily");
      },
    });
  }

  // ---- Main render -----------------------------------------------------
  function render() {
    viewDaily.hidden     = ui.view !== "daily";
    viewTimeline.hidden  = ui.view !== "timeline";
    viewWeekly.hidden    = ui.view !== "weekly";
    viewMonthly.hidden   = ui.view !== "monthly";

    // Stats + quote + heatmap show on home (daily) only. Timeline is a focused
    // view — keep it clean of the extras.
    statsRow.hidden     = ui.view !== "daily";
    heatmapCard.hidden  = ui.view !== "daily";
    if (quoteSection) quoteSection.hidden = ui.view !== "daily";

    const summary = getViewSummary();
    const t = Views.viewTitle(ui.view, ui.refISO, summary);
    viewTitleEl.textContent = t.title;
    viewSubEl.textContent = t.subtitle;

    periodNav.hidden = false;

    if (ui.view === "daily")    Views.renderDaily(viewDaily, ui.refISO);
    if (ui.view === "timeline") Views.renderTimeline(viewTimeline, ui.refISO, {
      onCreateAt: (iso, time) => openQuickAddForDate(iso, time),
    });
    if (ui.view === "weekly")   Views.renderWeekly(viewWeekly, ui.refISO);
    if (ui.view === "monthly")  Views.renderMonthly(viewMonthly, ui.refISO);

    Views.renderSandboxList(sandboxList, sandboxEmpty, sandboxCount);

    for (const btn of tabBtns) {
      btn.setAttribute("aria-current", btn.dataset.view === ui.view ? "page" : "false");
    }

    if (ui.view === "daily") {
      renderStats();
      renderHeatmap();
    }

    // Re-apply expanded state — every render rebuilds the cards, so any task
    // the user expanded would otherwise collapse on the next Store mutation.
    for (const id of expandedTasks) {
      const card = document.querySelector('.task[data-task-id="' + id + '"]');
      if (card) {
        card.dataset.expanded = "true";
        const btn = card.querySelector('[data-action="expand"]');
        if (btn) btn.setAttribute("aria-expanded", "true");
      } else {
        expandedTasks.delete(id);
      }
    }

    // Celebration animations
    for (const id of pendingCelebrate) {
      const card = document.querySelector('.task[data-task-id="' + id + '"]');
      if (!card) continue;
      card.classList.add("celebrating");
      const cb = card.querySelector(".check__svg");
      if (cb) Rewards.ringPulse(cb);
      Rewards.confettiBurst(cb || card, 14);
      setTimeout(() => card.classList.remove("celebrating"), 1200);
    }
    pendingCelebrate.clear();
  }

  function getViewSummary() {
    if (ui.view === "daily" || ui.view === "timeline") {
      const ts = Store.getForDate(ui.refISO);
      return { count: ts.length, done: ts.filter(t => t.done).length };
    }
    if (ui.view === "weekly") {
      const w = Store.weekRange(ui.refISO);
      const ts = Store.getInRange(w[0], w[6]);
      return { count: ts.length, done: ts.filter(t => t.done).length };
    }
    if (ui.view === "monthly") {
      const d = Store.fromISODate(ui.refISO);
      const start = Store.toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
      const end   = Store.toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      const ts = Store.getInRange(start, end);
      return { count: ts.length, done: ts.filter(t => t.done).length };
    }
    return { count: 0, done: 0 };
  }

  function setView(name) { ui.view = name; render(); }
  function stepPeriod(direction) {
    if (ui.view === "daily" || ui.view === "timeline")
      ui.refISO = Store.addDaysISO(ui.refISO, direction);
    else if (ui.view === "weekly")  ui.refISO = Store.addDaysISO(ui.refISO, 7 * direction);
    else if (ui.view === "monthly") {
      const d = Store.fromISODate(ui.refISO);
      d.setMonth(d.getMonth() + direction);
      ui.refISO = Store.toISODate(d);
    }
    render();
  }

  function defaultTargetForView() {
    if (ui.view === "daily") return ui.refISO;
    return Store.todayISO();
  }

  // Local fallback path — no AI, just regex
  function handleAddLocal(rawTitle, opts) {
    opts = opts || {};
    const parsed = parseQuickAdd(rawTitle);
    const target = parsed.target || opts.target || defaultTargetForView();
    const estimate = parsed.estimateMinutes != null ? parsed.estimateMinutes : opts.estimateMinutes;
    const t = Store.add(parsed.title || rawTitle, target, parsed.priority, estimate, null, null);
    if (!t) {
      Rewards.toast({ text: "Type a task first.", icon: "info", tone: "warning" });
      return null;
    }
    return { task: t, durText: Views.formatDuration(t.estimateMinutes) };
  }

  // AI-assisted path — natural-language parser. Falls back to local on failure.
  // opts.forceTarget — if set, overrides whatever AI returns for date.
  async function handleAdd(rawTitle, opts) {
    opts = opts || {};
    if (!rawTitle || !rawTitle.trim()) {
      Rewards.toast({ text: "Type a task first.", icon: "info", tone: "warning" });
      return false;
    }

    let task = null, durText = null;

    if (window.AI && window.SignalConfig && window.SignalConfig.OPENAI_API_KEY) {
      try {
        setAddLoading(opts.input, true);
        const ai = await AI.parseTask(rawTitle);
        const target = opts.forceTarget || ai.target || opts.target || defaultTargetForView();
        task = Store.add(ai.title, target, ai.priority, ai.estimateMinutes, ai.description, ai.time);
        durText = task ? Views.formatDuration(task.estimateMinutes) : null;
      } catch (err) {
        console.warn("[add] AI parse failed, using local parser:", err.message || err);
      } finally {
        setAddLoading(opts.input, false);
      }
    }

    // Fallback — also runs if AI is disabled or returned no task.
    if (!task) {
      const result = handleAddLocal(rawTitle, opts);
      if (!result) return false;
      task = result.task;
      durText = result.durText;
    }

    const where = task.date ? Views.formatRelative(task.date) : "Sandbox";
    Rewards.toast({
      text: "Added <strong>" + escapeHTML(task.title) + "</strong> · " +
            escapeHTML(where) + (durText ? " · " + escapeHTML(durText) : ""),
      icon: "add_task",
      tone: "info",
    });
    return true;
  }

  function setAddLoading(inputEl, on) {
    const el = inputEl || titleField;
    if (!el) return;
    if (on) {
      el.dataset.prevPlaceholder = el.placeholder;
      el.placeholder = "AI is figuring this out…";
      el.disabled = true;
    } else {
      el.disabled = false;
      if (el.dataset.prevPlaceholder !== undefined) {
        el.placeholder = el.dataset.prevPlaceholder;
        delete el.dataset.prevPlaceholder;
      }
    }
  }

  // ---- Events: tabs ----------------------------------------------------
  for (const btn of tabBtns) {
    btn.addEventListener("click", () => {
      const target = btn.dataset.view;
      if (target === "daily") ui.refISO = Store.todayISO();
      setView(target);
    });
  }

  // ---- Events: period nav ----------------------------------------------
  prevBtn.addEventListener("click",  () => stepPeriod(-1));
  nextBtn.addEventListener("click",  () => stepPeriod(+1));
  todayBtn.addEventListener("click", () => { ui.refISO = Store.todayISO(); render(); });

  // ---- Events: inline form ---------------------------------------------
  // Forms are async because AI parsing happens during submit (fallback inside).
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = titleField.value;
    const ok = await handleAdd(raw, { input: titleField });
    if (ok) {
      titleField.value = "";
      titleField.focus();
    }
  });

  // ---- Events: sandbox form --------------------------------------------
  sandboxForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = sandboxInput.value.trim();
    if (!raw) return;
    // Force the target to sandbox even if AI suggests a date — sandbox is a
    // deliberate capture path.
    const ok = await handleAdd(raw, { input: sandboxInput, forceTarget: "sandbox" });
    if (ok) {
      sandboxInput.value = "";
    }
  });

  // ---- Events: task interactions ---------------------------------------
  document.addEventListener("click", (e) => {
    // "+ Add task" button on a day cell (week or month view)
    const addHere = e.target.closest('[data-action="add-here"]');
    if (addHere) {
      const cell = addHere.closest(".day-cell, .month-cell");
      if (cell && cell.dataset.iso) {
        openQuickAddForDate(cell.dataset.iso);
      }
      return;
    }

    const card = e.target.closest(".task");
    if (!card) return;
    const id = card.dataset.taskId;

    // Subtask delete (inline expansion) — must come before .task delegation
    const subDel = e.target.closest('[data-action="subtask-delete"]');
    if (subDel) {
      e.stopPropagation();
      const subId = subDel.closest(".task-subtask").dataset.subtaskId;
      Store.removeSubtask(id, subId);
      return;
    }

    // Expand / collapse — does NOT open the modal
    const expandBtn = e.target.closest('[data-action="expand"]');
    if (expandBtn) {
      e.stopPropagation();
      const expanded = card.dataset.expanded === "true";
      if (expanded) expandedTasks.delete(id);
      else          expandedTasks.add(id);
      card.dataset.expanded = expanded ? "false" : "true";
      expandBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
      return;
    }

    if (e.target.closest('[data-action="delete"]')) {
      Store.remove(id);
      Rewards.toast({ text: "Task deleted.", icon: "delete", tone: "danger" });
      return;
    }
    const assignBtn = e.target.closest('[data-action="assign"]');
    if (assignBtn) {
      openAssignMenu(assignBtn, id);
      return;
    }
    const durBtn = e.target.closest('[data-action="duration"]');
    if (durBtn) {
      openDurationMenu(durBtn, id);
      return;
    }

    // Clicks inside the inline expansion (title input, etc.) — don't bubble
    // up to open the modal.
    if (e.target.closest(".task-expansion")) return;

    // Any click on the task BODY (not check/duration/actions/expansion)
    // opens the edit modal for full editing.
    if (e.target.closest(".task-body") || e.target.closest(".task-meta")) {
      if (window.TaskEdit) TaskEdit.open(id);
    }
  });

  document.addEventListener("change", (e) => {
    // Inline subtask toggle (not main task done)
    const subInput = e.target.closest(".task-subtask__input");
    if (subInput) {
      const card = subInput.closest(".task");
      const sub  = subInput.closest(".task-subtask");
      if (card && sub) {
        Store.toggleSubtask(card.dataset.taskId, sub.dataset.subtaskId);
      }
      return;
    }

    const checkbox = e.target.closest(".check__input");
    if (!checkbox) return;
    const card = checkbox.closest(".task");
    if (!card) return;
    const id = card.dataset.taskId;
    const wasDone = card.dataset.done === "true";

    if (!wasDone) {
      pendingCelebrate.add(id);
      Stats.recordCompletion();
      const c = Stats.currentCombo();
      const tier = Stats.comboTier(c);
      Rewards.toast({
        text: tier ? "<strong>" + escapeHTML(tier.label) + "</strong> · combo ×" + c
                   : "Task complete · <strong>nice!</strong>",
        icon: "check_circle",
        tone: "success",
      });
    }
    Store.toggleDone(id);
  });

  // Inline subtask add (delegated — works for every task's add form)
  document.addEventListener("submit", (e) => {
    const form = e.target.closest("[data-subtask-add-form]");
    if (!form) return;
    e.preventDefault();
    const card = form.closest(".task");
    if (!card) return;
    const input = form.querySelector("input");
    const v = input.value.trim();
    if (!v) return;
    Store.addSubtask(card.dataset.taskId, v);
    input.value = "";
    // Keep the card expanded so the user can add more
    card.dataset.expanded = "true";
    setTimeout(() => input.focus(), 0);
  });

  // Inline subtask title edit (blur or Enter on the subtask title input)
  document.addEventListener("blur", (e) => {
    const tEl = e.target.closest && e.target.closest(".task-subtask__title");
    if (!tEl) return;
    const card = tEl.closest(".task");
    const sub  = tEl.closest(".task-subtask");
    if (!card || !sub) return;
    const v = tEl.value.trim();
    if (v) Store.setSubtaskTitle(card.dataset.taskId, sub.dataset.subtaskId, v);
  }, true);   // capture phase — blur doesn't bubble

  // ---- Duration menu (Netflix dropdown) --------------------------------
  function openDurationMenu(anchorBtn, taskId) {
    const task = Store.getAll().find(t => t.id === taskId);
    const current = task && task.estimateMinutes ? String(task.estimateMinutes) : "0";
    Dropdown.menu({
      anchor: anchorBtn,
      options: durationOptions,
      value: current,
      ariaLabel: "Set task duration",
      onChange: (v) => {
        const min = parseInt(v, 10);
        Store.setEstimate(taskId, min || null);
        Rewards.toast({
          text: min
            ? "Duration set to <strong>" + escapeHTML(Views.formatDuration(min)) + "</strong>"
            : "Duration cleared",
          icon: "schedule",
          tone: "info",
        });
      },
    });
  }

  // ---- Drag and drop (sandbox ⇄ daily / week / month) ------------------
  // Drag sources: any .task (full card) or .day-cell__task (small tile in week).
  // Drop targets: any element with [data-drop-zone]:
  //   - .sandbox            → null (becomes a sandbox task)
  //   - #view-daily         → refISO (today's daily view)
  //   - .day-cell           → that day's ISO
  //   - .month-cell (in-month) → that day's ISO
  document.addEventListener("dragstart", (e) => {
    const node = e.target.closest(".task, .day-cell__task");
    if (!node || !node.dataset.taskId) return;
    e.dataTransfer.setData("text/plain", node.dataset.taskId);
    e.dataTransfer.effectAllowed = "move";
    node.classList.add("dragging");
  });
  document.addEventListener("dragend", () => {
    document.querySelectorAll(".dragging").forEach(el => el.classList.remove("dragging"));
    document.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over"));
  });
  document.addEventListener("dragover", (e) => {
    const zone = e.target.closest("[data-drop-zone]");
    if (!zone) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    zone.classList.add("drag-over");
  });
  document.addEventListener("dragleave", (e) => {
    const zone = e.target.closest("[data-drop-zone]");
    if (!zone) return;
    if (!zone.contains(e.relatedTarget)) zone.classList.remove("drag-over");
  });
  document.addEventListener("drop", (e) => {
    const zone = e.target.closest("[data-drop-zone]");
    if (!zone) return;
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain");
    zone.classList.remove("drag-over");
    if (!taskId) return;
    // Sandbox zone (no data-iso) → null; everywhere else → the zone's ISO.
    const targetDate = zone.dataset.iso || null;
    const task = Store.getAll().find(t => t.id === taskId);
    if (task && task.date === targetDate) return;
    Store.assign(taskId, targetDate);
    Rewards.toast({
      text: targetDate
        ? "Moved to <strong>" + escapeHTML(Views.formatRelative(targetDate)) + "</strong>"
        : "Moved to <strong>Sandbox</strong>",
      icon: "event",
      tone: "info",
    });
  });

  // ---- Assign menu (Netflix dropdown) ----------------------------------
  function openAssignMenu(anchorBtn, taskId) {
    const today = Store.todayISO();
    const opts = [
      { value: "sandbox", label: "Sandbox", icon: "inbox" },
      { divider: true },
      { value: today, label: "Today", icon: "today" },
      { value: Store.addDaysISO(today, 1), label: "Tomorrow", icon: "event" },
      { value: Store.addDaysISO(today, 2), label: Views.formatHumanDate(Store.addDaysISO(today, 2)), icon: "event" },
      { value: Store.addDaysISO(today, 3), label: Views.formatHumanDate(Store.addDaysISO(today, 3)), icon: "event" },
      { value: Store.addDaysISO(today, 7), label: "In one week", icon: "event_repeat" },
    ];

    const task = Store.getAll().find(t => t.id === taskId);
    const currentValue = task && task.date ? task.date : "sandbox";

    Dropdown.menu({
      anchor: anchorBtn,
      options: opts,
      value: currentValue,
      ariaLabel: "Assign task to a date",
      onChange: (v) => {
        Store.assign(taskId, v === "sandbox" ? null : v);
        Rewards.toast({
          text: v === "sandbox"
            ? "Moved to <strong>Sandbox</strong>"
            : "Assigned to <strong>" + escapeHTML(Views.formatRelative(v)) + "</strong>",
          icon: "event", tone: "info",
        });
      },
    });
  }

  // ---- FAB / quick-add overlay -----------------------------------------
  const qaPreset       = document.getElementById("qa-preset");
  const qaPresetLabel  = document.getElementById("qa-preset-label");
  const qaWhenWrap     = document.getElementById("qa-when-dropdown");

  function openQuickAdd() {
    qaOverlay.dataset.open = "true";
    qaOverlay.setAttribute("aria-hidden", "false");
    setTimeout(() => qaTitleInput.focus(), 50);
  }
  function openQuickAddForDate(iso, time) {
    pendingTarget = iso;
    if (qaPreset) {
      qaPreset.hidden = false;
      const at = time ? " at " + Views.formatTime(time) : "";
      qaPresetLabel.textContent = "Adding to " + Views.formatRelative(iso) + at;
    }
    if (qaWhenWrap) qaWhenWrap.hidden = true;
    if (qaTimeInput) qaTimeInput.value = time || "";
    openQuickAdd();
  }
  function closeQuickAdd() {
    qaOverlay.dataset.open = "false";
    qaOverlay.setAttribute("aria-hidden", "true");
    qaTitleInput.value = "";
    if (qaTimeInput) qaTimeInput.value = "";
    if (whenDropdown) whenDropdown.set("today");
    if (durationDropdown) durationDropdown.set("0");
    // Reset preset state
    pendingTarget = null;
    if (qaPreset) qaPreset.hidden = true;
    if (qaWhenWrap) qaWhenWrap.hidden = false;
  }
  fab.addEventListener("click", () => openQuickAdd());
  qaClose.addEventListener("click", closeQuickAdd);
  qaOverlay.addEventListener("click", (e) => { if (e.target === qaOverlay) closeQuickAdd(); });
  qaForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const target = pendingTarget || (whenDropdown ? whenDropdown.get() : "today");
    const durMin = durationDropdown ? parseInt(durationDropdown.get(), 10) || 0 : 0;
    const time   = qaTimeInput && qaTimeInput.value ? qaTimeInput.value : null;
    // We bypass the AI path here because the user already explicitly set
    // when/time/duration — pass directly to Store.add.
    const title = (qaTitleInput.value || "").trim();
    if (!title) {
      Rewards.toast({ text: "Type a task first.", icon: "info", tone: "warning" });
      return;
    }
    const t = Store.add(title, target, "p3", durMin || null, null, time);
    if (t) {
      const where = t.date ? Views.formatRelative(t.date) : "Sandbox";
      const at    = time ? " at " + Views.formatTime(time) : "";
      Rewards.toast({
        text: "Added <strong>" + escapeHTML(t.title) + "</strong> · " +
              escapeHTML(where) + escapeHTML(at),
        icon: "add_task",
        tone: "info",
      });
      closeQuickAdd();
    }
  });

  // ---- Settings overflow menu (replaces the old footer) ----------------
  function exportAll() {
    const blob = new Blob([Store.exportJSON()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "signal-tasks-" + Store.todayISO() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    Rewards.toast({ text: "JSON exported.", icon: "download", tone: "info" });
  }
  function clearAll() {
    if (confirm("Delete all tasks? This cannot be undone.")) {
      Store.clearAll();
      Rewards.toast({ text: "All tasks cleared.", icon: "delete_sweep", tone: "danger" });
    }
  }
  if (settingsBtn) {
    settingsBtn.addEventListener("click", (e) => {
      // Direct listeners fire before document delegates — stop the click from
      // bubbling so the global "close on outside click" handler doesn't
      // immediately close the menu we just opened.
      e.stopPropagation();
      Dropdown.menu({
        anchor: settingsBtn,
        ariaLabel: "More options",
        options: [
          { value: "export", label: "Export JSON",     icon: "download" },
          { value: "refresh-quote", label: "New quote", icon: "format_quote" },
          { divider: true },
          { value: "clear",  label: "Clear all data",  icon: "delete_sweep" },
        ],
        onChange: (v) => {
          if (v === "export") exportAll();
          else if (v === "clear") clearAll();
          else if (v === "refresh-quote") loadQuote({ fresh: true });
        },
      });
    });
  }

  // ---- Clock — updates every 30s ----------------------------------------
  function updateClock() {
    if (!clockEl) return;
    const d = new Date();
    clockEl.textContent =
      String(d.getHours()).padStart(2, "0") + ":" +
      String(d.getMinutes()).padStart(2, "0");
  }
  updateClock();
  setInterval(updateClock, 30 * 1000);

  // ---- Keyboard (Escape closes overlays) -------------------------------
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && qaOverlay.dataset.open === "true") closeQuickAdd();
  });

  function escapeHTML(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // ---- Daily quote ------------------------------------------------------
  const quoteText    = $("quote-text");
  const quoteAttr    = $("quote-attr");
  const quoteAuthor  = $("quote-author");
  const quoteSource  = $("quote-source");
  const quoteRefresh = $("quote-refresh");

  function applyQuote(q) {
    if (!q) return;
    quoteText.textContent = "“" + q.quote + "”";
    quoteText.classList.remove("quote__text--loading");
    quoteAuthor.textContent = q.author;
    quoteSource.textContent = q.source || "";
    quoteAttr.hidden = false;
  }

  function setQuoteLoading(isLoading) {
    if (quoteRefresh) {
      if (isLoading) quoteRefresh.dataset.loading = "true";
      else delete quoteRefresh.dataset.loading;
    }
  }

  async function loadQuote(opts) {
    setQuoteLoading(true);
    try {
      // Render immediate fallback / cached, then await the (possibly fresh) result.
      if (!opts || !opts.fresh) {
        const initial = Quotes.getInitial();
        applyQuote(initial);
      }
      const q = await Quotes.getToday(opts || {});
      applyQuote(q);
    } catch (err) {
      console.warn("[quote] render failed:", err);
    } finally {
      setQuoteLoading(false);
    }
  }

  if (quoteRefresh) {
    quoteRefresh.addEventListener("click", () => {
      loadQuote({ fresh: true });
    });
  }

  // ---- Boot — wire dropdowns AFTER scripts are loaded ------------------
  whenDropdown = Dropdown.attach($("qa-when-dropdown"), {
    options: whenOptions,
    value: "today",
    ariaLabel: "When",
  });
  durationDropdown = Dropdown.attach($("qa-duration-dropdown"), {
    options: durationOptions,
    value: "0",
    ariaLabel: "Duration",
  });

  Store.subscribe(render);
  render();

  // Kick off the daily quote (non-blocking; uses cached value first).
  loadQuote();
})();
