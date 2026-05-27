/**
 * views.js — renderers for every view in the app.
 *
 * Flat list (no Active/Done section split).
 * Each function returns { count, done }.
 * Renderers accept an optional filter:
 *   filter = { priorities: Set<"p1"|"p2"|"p3"|"p4">, hideDone?: boolean }
 */
(function () {
  "use strict";

  const DOW_SHORT = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const DOW_LONG  = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const MONTHS    = ["January","February","March","April","May","June",
                     "July","August","September","October","November","December"];
  function formatDuration(minutes) {
    if (!minutes || minutes <= 0) return null;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return m + "m";
    if (m === 0) return h + "h";
    return h + "h " + m + "m";
  }

  // 12-hour clock format. "15:00" → "3:00 PM"
  function formatTime(time) {
    if (!time || !/^\d{2}:\d{2}$/.test(time)) return null;
    const [hh, mm] = time.split(":").map(Number);
    const period = hh >= 12 ? "PM" : "AM";
    const h12 = ((hh + 11) % 12) + 1;
    return h12 + ":" + String(mm).padStart(2, "0") + " " + period;
  }

  // Date + optional time. "Today, 3:00 PM" or just "Today"
  function formatWhen(iso, time) {
    const date = formatRelative(iso);
    if (!iso || !time) return date;
    const t = formatTime(time);
    return t ? date + ", " + t : date;
  }

  function dowIndex(iso) { return (Store.fromISODate(iso).getDay() + 6) % 7; }
  function formatHumanDate(iso) {
    const d = Store.fromISODate(iso);
    return DOW_LONG[dowIndex(iso)] + ", " + MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  }
  function formatRelative(iso) {
    if (!iso) return "Sandbox";
    const today = Store.todayISO();
    if (iso === today) return "Today";
    if (iso === Store.addDaysISO(today,  1)) return "Tomorrow";
    if (iso === Store.addDaysISO(today, -1)) return "Yesterday";
    return formatHumanDate(iso);
  }

  function applyFilter(tasks, filter) {
    if (!filter) return tasks;
    let out = tasks;
    if (filter.priorities && filter.priorities.size < 4) {
      out = out.filter(t => filter.priorities.has(t.priority || "p3"));
    }
    if (filter.hideDone) out = out.filter(t => !t.done);
    return out;
  }

  function sortTasks(tasks) {
    // Strict creation order — done tasks stay where they are; never reorder.
    // (User feedback v0.6: "completed task moving to bottom, keep it as same location".)
    return tasks.slice().sort((a, b) => a.createdAt < b.createdAt ? -1 : 1);
  }
  function countDone(tasks) { return tasks.reduce((n, t) => n + (t.done ? 1 : 0), 0); }

  // ---- task card ---------------------------------------------------------
  // ctx: optional { hideDate?: boolean } — when true, suppress the date chip.
  // The duration chip is a callout button on the right side of the card.
  function buildTaskCard(task, ctx) {
    const tmpl = document.getElementById("task-card-template");
    const node = tmpl.content.firstElementChild.cloneNode(true);
    node.dataset.taskId = task.id;
    node.dataset.done = String(task.done);
    node.dataset.prio = task.priority || "p3";
    node.draggable = true;          // DnD source — works in any list/view

    const checkbox = node.querySelector(".check__input");
    checkbox.checked = task.done;
    const titleId = "task-title-" + task.id;
    checkbox.setAttribute("aria-describedby", titleId);

    const title = node.querySelector(".task-title");
    title.id = titleId;
    title.textContent = task.title;

    // Description — only shown when set
    const desc = node.querySelector(".task-description");
    if (desc) {
      if (task.description && task.description.trim()) {
        desc.textContent = task.description;
        desc.hidden = false;
      } else {
        desc.hidden = true;
      }
    }

    // Duration callout — switches between "set" and "unset" states.
    const durChip = node.querySelector("[data-duration-chip]");
    const durLbl  = node.querySelector("[data-duration-label]");
    const dur = formatDuration(task.estimateMinutes);
    if (durChip) {
      if (dur) {
        durLbl.textContent = dur;
        durChip.classList.remove("task-duration--unset");
        durChip.setAttribute("aria-label", "Duration: " + dur + ". Click to change.");
      } else {
        durLbl.textContent = "Set time";
        durChip.classList.add("task-duration--unset");
        durChip.setAttribute("aria-label", "No duration. Click to set.");
      }
    }

    // When chip — hidden when the view already announces the date (Today)
    // unless a specific time is set (then show "3:00 PM" only).
    const whenChip = node.querySelector("[data-when-chip]");
    const whenLbl  = node.querySelector("[data-when-label]");
    if (ctx && ctx.hideDate) {
      if (task.time && whenChip) {
        whenChip.hidden = false;
        whenLbl.textContent = formatTime(task.time);
      } else if (whenChip) {
        whenChip.hidden = true;
      }
    } else {
      if (whenChip) whenChip.hidden = false;
      if (whenLbl)  whenLbl.textContent = formatWhen(task.date, task.time);
    }

    // Subtask chip + progress bar + inline expansion list
    const subChip   = node.querySelector("[data-subtasks-chip]");
    const subLbl    = node.querySelector("[data-subtasks-label]");
    const subBar    = node.querySelector("[data-subtasks-bar]");
    const subFill   = node.querySelector("[data-subtasks-fill]");
    const subList   = node.querySelector("[data-subtasks-list]");
    const subtasks  = Array.isArray(task.subtasks) ? task.subtasks : [];

    // data-has-subtasks drives the always-visible expand chevron
    node.dataset.hasSubtasks = subtasks.length > 0 ? "true" : "false";

    if (subtasks.length > 0) {
      const done = subtasks.filter(s => s.done).length;
      if (subChip) { subChip.hidden = false; subLbl.textContent = done + " / " + subtasks.length; }
      if (subBar)  {
        subBar.hidden = false;
        subFill.style.width = ((done / subtasks.length) * 100).toFixed(0) + "%";
      }
    } else {
      if (subChip) subChip.hidden = true;
      if (subBar)  subBar.hidden  = true;
    }

    // Render the inline subtask list (always present in DOM, hidden via
    // .task-expansion max-height unless expanded).
    if (subList) {
      subList.innerHTML = "";
      for (const s of subtasks) {
        subList.appendChild(buildSubtaskLi(task.id, s));
      }
    }

    return node;
  }

  // ----- Inline subtask <li> -----
  function buildSubtaskLi(taskId, s) {
    const li = document.createElement("li");
    li.className = "task-subtask";
    li.dataset.subtaskId = s.id;
    if (s.done) li.dataset.done = "true";

    // SVG checkbox (small)
    const label = document.createElement("label");
    label.className = "task-subtask__check";
    label.setAttribute("aria-label", "Toggle subtask");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = s.done;
    cb.className = "task-subtask__input";  // distinct from main .check__input
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 18 18");
    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", "1"); rect.setAttribute("y", "1");
    rect.setAttribute("width", "16"); rect.setAttribute("height", "16");
    rect.setAttribute("rx", "4");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M4 9 l3 3 7 -7");
    svg.append(rect, path);
    label.append(cb, svg);

    // Editable title
    const titleEl = document.createElement("input");
    titleEl.type = "text";
    titleEl.className = "task-subtask__title";
    titleEl.value = s.title;
    titleEl.dataset.subtaskTitleInput = "";

    // Delete button
    const del = document.createElement("button");
    del.type = "button";
    del.className = "task-subtask__delete";
    del.dataset.action = "subtask-delete";
    del.setAttribute("aria-label", "Remove subtask");
    const delIcon = document.createElement("span");
    delIcon.className = "material-symbols-rounded";
    delIcon.textContent = "close";
    del.appendChild(delIcon);

    li.append(label, titleEl, del);
    return li;
  }

  function emptyState({ icon, title, hint }) {
    const wrap = document.createElement("div");
    wrap.className = "day-empty";
    const i = document.createElement("span");
    i.className = "material-symbols-rounded";
    i.setAttribute("aria-hidden", "true");
    i.textContent = icon;
    const t = document.createElement("p");
    t.className = "day-empty__title";
    t.textContent = title;
    const h = document.createElement("p");
    h.className = "day-empty__hint";
    h.textContent = hint;
    wrap.append(i, t, h);
    return wrap;
  }

  // ---- daily (flat list) -------------------------------------------------
  function renderDaily(container, refISO, filter) {
    container.innerHTML = "";
    // The daily container is itself a drop zone — drops here assign to refISO.
    container.dataset.iso = refISO;
    container.setAttribute("data-drop-zone", "");
    const all = sortTasks(Store.getForDate(refISO));
    const filtered = applyFilter(all, filter);

    if (!filtered.length) {
      container.appendChild(emptyState({
        icon: "wb_sunny",
        title: "Nothing on the calendar.",
        hint: "Add a task above, or assign one from the Sandbox.",
      }));
      return { count: 0, done: 0 };
    }

    const list = document.createElement("ol");
    list.className = "task-list";
    list.setAttribute("aria-label", "Tasks for " + formatHumanDate(refISO));
    // Hide the date chip — the page title already announces the day.
    for (const t of filtered) list.appendChild(buildTaskCard(t, { hideDate: true }));
    container.appendChild(list);

    return { count: filtered.length, done: countDone(filtered) };
  }

  // ---- weekly grid -------------------------------------------------------
  function renderWeekly(container, refISO, filter) {
    container.innerHTML = "";
    const days = Store.weekRange(refISO);
    const today = Store.todayISO();
    let total = 0, doneCnt = 0;

    const grid = document.createElement("div");
    grid.className = "week-grid";
    grid.setAttribute("role", "list");
    grid.setAttribute("aria-label", "Week view");

    for (let i = 0; i < 7; i++) {
      const iso = days[i];
      const d = Store.fromISODate(iso);
      const all = sortTasks(Store.getForDate(iso));
      const dayTasks = applyFilter(all, filter);
      total += dayTasks.length;
      doneCnt += countDone(dayTasks);

      const cell = document.createElement("section");
      cell.className = "day-cell" + (iso === today ? " day-cell--today" : "");
      cell.setAttribute("role", "listitem");
      cell.setAttribute("aria-label", formatHumanDate(iso) + " — " + dayTasks.length + " tasks");
      cell.dataset.iso = iso;
      cell.setAttribute("data-drop-zone", "");    // Generic drop target

      const header = document.createElement("header");
      header.className = "day-cell__header";

      const headLeft = document.createElement("div");
      headLeft.className = "day-cell__head-left";
      const dow = document.createElement("span");
      dow.className = "day-cell__dow";
      dow.textContent = DOW_SHORT[i];
      const dateEl = document.createElement("span");
      dateEl.className = "day-cell__date";
      dateEl.textContent = String(d.getDate());
      headLeft.append(dow, dateEl);

      // + button — adds a task to THIS day
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "day-cell__add";
      addBtn.dataset.action = "add-here";
      addBtn.setAttribute("aria-label", "Add task for " + formatHumanDate(iso));
      const addIcon = document.createElement("span");
      addIcon.className = "material-symbols-rounded";
      addIcon.setAttribute("aria-hidden", "true");
      addIcon.textContent = "add";
      addBtn.appendChild(addIcon);

      header.append(headLeft, addBtn);
      cell.appendChild(header);

      const list = document.createElement("ul");
      list.className = "day-cell__tasks";
      const visible = dayTasks.slice(0, 10);   // more tasks per cell (was 4)
      for (const t of visible) {
        const li = document.createElement("li");
        li.className = "day-cell__task" + (t.done ? " day-cell__task--done" : "");
        li.dataset.prio = t.priority || "p3";
        li.dataset.taskId = t.id;     // For DnD
        li.draggable = true;          // Native HTML5 drag-and-drop
        li.title = t.title;
        const dot = document.createElement("span");
        dot.className = "day-cell__task-dot";
        dot.setAttribute("aria-hidden", "true");
        const text = document.createElement("span");
        text.className = "day-cell__task-text";
        text.textContent = t.title;
        li.append(dot, text);
        list.appendChild(li);
      }
      if (dayTasks.length > visible.length) {
        const more = document.createElement("li");
        more.className = "day-cell__more";
        more.textContent = "+" + (dayTasks.length - visible.length) + " more";
        list.appendChild(more);
      }
      if (!dayTasks.length) {
        const dash = document.createElement("li");
        dash.className = "day-cell__more";
        dash.textContent = "—";
        list.appendChild(dash);
      }
      cell.appendChild(list);
      grid.appendChild(cell);
    }

    container.appendChild(grid);
    return { count: total, done: doneCnt };
  }

  // ---- monthly grid ------------------------------------------------------
  function renderMonthly(container, refISO, filter) {
    container.innerHTML = "";
    const ref = Store.fromISODate(refISO);
    const refMonth = ref.getMonth();
    const days = Store.monthGrid(refISO);
    const today = Store.todayISO();
    let total = 0, doneCnt = 0;

    const grid = document.createElement("div");
    grid.className = "month-grid";
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", "Month view for " + MONTHS[refMonth] + " " + ref.getFullYear());

    for (const lbl of DOW_SHORT) {
      const cell = document.createElement("div");
      cell.className = "month-grid__dow";
      cell.setAttribute("role", "columnheader");
      cell.textContent = lbl;
      grid.appendChild(cell);
    }

    for (const iso of days) {
      const d = Store.fromISODate(iso);
      const inMonth = d.getMonth() === refMonth;
      const isToday = iso === today;
      const all = sortTasks(Store.getForDate(iso));
      const dayTasks = applyFilter(all, filter);
      if (inMonth) { total += dayTasks.length; doneCnt += countDone(dayTasks); }

      const cls = "month-cell"
        + (inMonth ? "" : " month-cell--other-month")
        + (isToday ? " month-cell--today" : "");

      const cell = document.createElement("div");
      cell.className = cls;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", formatHumanDate(iso) + ": " + dayTasks.length + " tasks");
      cell.dataset.iso = iso;
      // Only current-month cells are drop targets; other-month cells are read-only context.
      if (inMonth) cell.setAttribute("data-drop-zone", "");

      const head = document.createElement("div");
      head.className = "month-cell__head";
      const dateLabel = document.createElement("span");
      dateLabel.className = "month-cell__date";
      dateLabel.textContent = String(d.getDate());
      head.appendChild(dateLabel);

      // + button (only for current-month cells — other-month is grayed out)
      if (inMonth) {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "month-cell__add";
        addBtn.dataset.action = "add-here";
        addBtn.setAttribute("aria-label", "Add task for " + formatHumanDate(iso));
        const addIcon = document.createElement("span");
        addIcon.className = "material-symbols-rounded";
        addIcon.setAttribute("aria-hidden", "true");
        addIcon.textContent = "add";
        addBtn.appendChild(addIcon);
        head.appendChild(addBtn);
      }
      cell.appendChild(head);

      if (dayTasks.length) {
        const dots = document.createElement("div");
        dots.className = "month-cell__dots";
        const visible = dayTasks.slice(0, 8);
        for (const t of visible) {
          const dot = document.createElement("span");
          dot.className = "month-cell__dot";
          dot.dataset.prio = t.priority || "p3";
          if (t.done) dot.dataset.done = "true";
          dot.setAttribute("aria-hidden", "true");
          dots.appendChild(dot);
        }
        if (dayTasks.length > visible.length) {
          const more = document.createElement("span");
          more.className = "month-cell__more";
          more.textContent = "+" + (dayTasks.length - visible.length);
          dots.appendChild(more);
        }
        cell.appendChild(dots);
      }
      grid.appendChild(cell);
    }

    container.appendChild(grid);
    return { count: total, done: doneCnt };
  }

  // ---- sandbox side panel list ------------------------------------------
  function renderSandboxList(container, emptyMsg, countEl) {
    container.innerHTML = "";
    const tasks = sortTasks(Store.getSandbox());
    if (countEl) countEl.textContent = String(tasks.length);
    if (!tasks.length) { if (emptyMsg) emptyMsg.hidden = false; return; }
    if (emptyMsg) emptyMsg.hidden = true;
    for (const t of tasks) container.appendChild(buildTaskCard(t));
  }

  // ---- view title --------------------------------------------------------
  function viewTitle(view, refISO, summary) {
    const sumText = summary && summary.count > 0
      ? " · " + summary.count + " task" + (summary.count === 1 ? "" : "s")
        + (summary.done > 0 ? " · " + summary.done + " done" : "")
      : "";

    if (view === "daily") {
      return {
        title: formatRelative(refISO),
        subtitle: formatHumanDate(refISO) + sumText,
      };
    }
    if (view === "weekly") {
      const week = Store.weekRange(refISO);
      const today = Store.todayISO();
      const isThis = today >= week[0] && today <= week[6];
      return {
        title: isThis ? "This week" : "Week of " + formatHumanDate(week[0]),
        subtitle: formatHumanDate(week[0]) + " → " + formatHumanDate(week[6]) + sumText,
      };
    }
    if (view === "monthly") {
      const d = Store.fromISODate(refISO);
      return {
        title: MONTHS[d.getMonth()] + " " + d.getFullYear(),
        subtitle: "By day" + sumText,
      };
    }
    if (view === "timeline") {
      const today = Store.todayISO();
      const isToday = refISO === today;
      return {
        title: isToday ? "Today" : formatRelative(refISO),
        subtitle: formatHumanDate(refISO) + "  ·  Timeline view" + sumText,
      };
    }
    return { title: "", subtitle: "" };
  }

  // ============================================================================
  // Timeline view — Structured-style hourly day timeline.
  // Renders an hour grid (6 AM – 11 PM by default), positions task blocks at
  // their start time with height = duration, shows a live "now" marker, and
  // lists unscheduled tasks below the timeline.
  // ============================================================================
  const TIMELINE_START_HOUR = 6;
  const TIMELINE_END_HOUR   = 23;
  const TIMELINE_HOUR_HEIGHT = 64;       // px per hour
  const TIMELINE_TOTAL_HEIGHT = (TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1) * TIMELINE_HOUR_HEIGHT;
  const PIXELS_PER_MINUTE = TIMELINE_HOUR_HEIGHT / 60;

  function timelineHourLabel(h) {
    const period = h >= 12 ? "PM" : "AM";
    const h12 = ((h + 11) % 12) + 1;
    return h12 + " " + period;
  }

  function renderTimeline(container, refISO, opts) {
    opts = opts || {};
    container.innerHTML = "";
    const today = Store.todayISO();
    const isToday = refISO === today;
    const all = Store.getForDate(refISO);

    const scheduled = all.filter(t => t.time && /^\d{2}:\d{2}$/.test(t.time));
    const unscheduled = all.filter(t => !t.time);

    // ---- Timeline grid ----
    const wrap = document.createElement("div");
    wrap.className = "timeline";

    const grid = document.createElement("div");
    grid.className = "timeline__grid";
    grid.style.height = TIMELINE_TOTAL_HEIGHT + "px";

    for (let h = TIMELINE_START_HOUR; h <= TIMELINE_END_HOUR; h++) {
      const row = document.createElement("div");
      row.className = "timeline__hour";
      row.style.top = (h - TIMELINE_START_HOUR) * TIMELINE_HOUR_HEIGHT + "px";
      const lbl = document.createElement("span");
      lbl.className = "timeline__hour-label";
      lbl.textContent = timelineHourLabel(h);
      row.appendChild(lbl);
      grid.appendChild(row);
    }

    // ---- Now line (only on Today) ----
    if (isToday) {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const startMin = TIMELINE_START_HOUR * 60;
      if (nowMin >= startMin && nowMin <= (TIMELINE_END_HOUR + 1) * 60) {
        const line = document.createElement("div");
        line.className = "timeline__now";
        line.style.top = ((nowMin - startMin) * PIXELS_PER_MINUTE) + "px";
        const label = document.createElement("span");
        label.className = "timeline__now-label";
        const h12 = ((now.getHours() + 11) % 12) + 1;
        label.textContent = h12 + ":" + String(now.getMinutes()).padStart(2, "0");
        line.appendChild(label);
        grid.appendChild(line);
      }
    }

    // ---- Scheduled blocks ----
    for (const t of scheduled) {
      const [hh, mm] = t.time.split(":").map(Number);
      const startMin = hh * 60 + mm;
      const tStartMin = TIMELINE_START_HOUR * 60;
      if (startMin < tStartMin - 60) continue;     // before timeline window — skip

      const topPx = (startMin - tStartMin) * PIXELS_PER_MINUTE;
      const dur = Math.max(15, t.estimateMinutes || 30);  // min visible height
      const heightPx = Math.max(28, dur * PIXELS_PER_MINUTE);

      const block = document.createElement("button");
      block.type = "button";
      block.className = "timeline__block";
      if (t.done) block.dataset.done = "true";
      block.dataset.prio = t.priority || "p3";
      block.dataset.taskId = t.id;
      block.style.top = topPx + "px";
      block.style.height = heightPx + "px";

      const title = document.createElement("p");
      title.className = "timeline__block-title";
      title.textContent = t.title;

      const meta = document.createElement("p");
      meta.className = "timeline__block-meta";
      const durText = formatDuration(t.estimateMinutes);
      meta.textContent = formatTime(t.time) + (durText ? "  ·  " + durText : "");

      block.append(title, meta);
      grid.appendChild(block);
    }

    // Click on empty space in the grid → create a task at that time.
    // (Ignores clicks on existing blocks.)
    if (typeof opts.onCreateAt === "function") {
      grid.addEventListener("click", (e) => {
        if (e.target.closest(".timeline__block")) return;
        const rect = grid.getBoundingClientRect();
        const offsetY = e.clientY - rect.top;
        if (offsetY < 0) return;
        const minutesFromTop = offsetY / PIXELS_PER_MINUTE;
        const absMin = TIMELINE_START_HOUR * 60 + minutesFromTop;
        // Snap to 15-minute increments
        const snap = Math.max(0, Math.round(absMin / 15) * 15);
        const hh = Math.floor(snap / 60);
        const mm = snap % 60;
        if (hh < 0 || hh > 23) return;
        const time = String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
        opts.onCreateAt(refISO, time);
      });
      grid.style.cursor = "copy";
    }

    wrap.appendChild(grid);

    // ---- Unscheduled tasks (no time set) ----
    if (unscheduled.length > 0) {
      const section = document.createElement("section");
      section.className = "timeline__unscheduled";
      const head = document.createElement("h3");
      head.className = "timeline__unscheduled-title";
      head.textContent = "Unscheduled · " + unscheduled.length;
      section.appendChild(head);
      const list = document.createElement("ol");
      list.className = "task-list";
      list.setAttribute("aria-label", "Unscheduled tasks");
      for (const t of sortTasks(unscheduled)) {
        list.appendChild(buildTaskCard(t, { hideDate: true }));
      }
      section.appendChild(list);
      wrap.appendChild(section);
    }

    container.appendChild(wrap);
    return { count: all.length, done: countDone(all) };
  }

  window.Views = {
    renderDaily, renderWeekly, renderMonthly, renderTimeline,
    renderSandboxList,
    viewTitle, formatHumanDate, formatRelative, formatDuration, formatTime, formatWhen,
  };
})();
