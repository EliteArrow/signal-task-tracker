/**
 * task-edit.js — Jira-style task detail editor.
 *
 * Open with: TaskEdit.open(taskId)
 *
 * Renders a <dialog> with: title, description, priority, due date, duration,
 * subtasks list. Save commits all fields atomically. Delete removes the task.
 *
 * Uses the shared Dropdown for priority/date/duration pickers and the
 * existing Store API for persistence.
 */
(function () {
  "use strict";

  let currentTaskId = null;
  let dlg, titleInput, descInput, timeInput,
      subtaskListEl, subtaskAddInput, subtaskAddForm,
      subtaskProgressEl, priorityHost, dateHost, durationHost,
      saveBtn, deleteBtn, closeBtn;

  let priorityDropdown, dateDropdown, durationDropdown;

  // ----- Helpers -----
  const PRIORITY_OPTIONS = [
    { value: "p1", label: "Urgent (P1)",  icon: "priority_high" },
    { value: "p2", label: "High (P2)",    icon: "warning"        },
    { value: "p3", label: "Normal (P3)",  icon: "flag"           },
    { value: "p4", label: "Low (P4)",     icon: "outlined_flag"  },
  ];

  function buildDateOptions(currentISO) {
    const today = Store.todayISO();
    return [
      { value: "sandbox", label: "Sandbox (no date)", icon: "inbox" },
      { divider: true },
      { value: today, label: "Today", icon: "today" },
      { value: Store.addDaysISO(today, 1), label: "Tomorrow", icon: "event" },
      { value: Store.addDaysISO(today, 2), label: Views.formatHumanDate(Store.addDaysISO(today, 2)), icon: "event" },
      { value: Store.addDaysISO(today, 7), label: "In one week", icon: "event_repeat" },
    ];
  }

  const DURATION_OPTIONS = [
    { value: "0",   label: "No estimate",   icon: "schedule" },
    { value: "15",  label: "15 minutes",    icon: "timer",     hint: "15m" },
    { value: "30",  label: "30 minutes",    icon: "timer",     hint: "30m" },
    { value: "45",  label: "45 minutes",    icon: "timer",     hint: "45m" },
    { value: "60",  label: "1 hour",        icon: "schedule",  hint: "1h"  },
    { value: "90",  label: "1 hour 30 min", icon: "schedule",  hint: "1h30m" },
    { value: "120", label: "2 hours",       icon: "schedule",  hint: "2h"  },
    { value: "240", label: "4 hours",       icon: "schedule",  hint: "4h"  },
  ];

  function init() {
    dlg            = document.getElementById("task-edit-dialog");
    if (!dlg) return false;
    titleInput     = document.getElementById("te-title");
    descInput      = document.getElementById("te-description");
    timeInput      = document.getElementById("te-time");
    subtaskListEl  = document.getElementById("te-subtask-list");
    subtaskAddInput= document.getElementById("te-subtask-add");
    subtaskAddForm = document.getElementById("te-subtask-add-form");
    subtaskProgressEl = document.getElementById("te-subtask-progress");
    priorityHost   = document.getElementById("te-priority");
    dateHost       = document.getElementById("te-date");
    durationHost   = document.getElementById("te-duration");
    saveBtn        = document.getElementById("te-save");
    deleteBtn      = document.getElementById("te-delete");
    closeBtn       = document.getElementById("te-close");

    closeBtn.addEventListener("click", () => close(false));
    deleteBtn.addEventListener("click", onDelete);
    saveBtn.addEventListener("click", onSave);

    dlg.addEventListener("close", () => { currentTaskId = null; });
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) close(false);
    });

    // Subtask add — works on form submit (both Enter on input AND click on +)
    subtaskAddForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = subtaskAddInput.value.trim();
      if (!v || !currentTaskId) return;
      Store.addSubtask(currentTaskId, v);
      subtaskAddInput.value = "";
      renderSubtasks();
      subtaskAddInput.focus();
    });

    return true;
  }

  function open(taskId) {
    if (!dlg && !init()) return;
    const task = Store.getAll().find(t => t.id === taskId);
    if (!task) return;
    currentTaskId = taskId;

    titleInput.value = task.title || "";
    descInput.value  = task.description || "";
    timeInput.value  = task.time || "";

    // Re-create dropdowns each open so they reflect the current task's values.
    priorityHost.innerHTML = "";
    dateHost.innerHTML     = "";
    durationHost.innerHTML = "";

    priorityDropdown = Dropdown.attach(priorityHost, {
      options: PRIORITY_OPTIONS,
      value: task.priority || "p3",
      ariaLabel: "Priority",
    });
    const currentDate = task.date || "sandbox";
    dateDropdown = Dropdown.attach(dateHost, {
      options: buildDateOptions(currentDate),
      value: currentDate,
      ariaLabel: "Due date",
    });
    durationDropdown = Dropdown.attach(durationHost, {
      options: DURATION_OPTIONS,
      value: String(task.estimateMinutes || 0),
      ariaLabel: "Time estimate",
    });

    renderSubtasks();

    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
    setTimeout(() => titleInput.focus(), 50);
  }

  function close(_committed) {
    if (typeof dlg.close === "function") dlg.close();
    else dlg.removeAttribute("open");
    currentTaskId = null;
  }

  function onSave() {
    if (!currentTaskId) return;
    const newTitle = titleInput.value.trim();
    if (!newTitle) {
      titleInput.focus();
      return;
    }
    Store.setTitle(currentTaskId, newTitle);
    Store.setDescription(currentTaskId, descInput.value.trim() || null);
    Store.setPriority(currentTaskId, priorityDropdown.get());
    const dateVal = dateDropdown.get();
    Store.assign(currentTaskId, dateVal === "sandbox" ? null : dateVal);
    const durVal = parseInt(durationDropdown.get(), 10) || 0;
    Store.setEstimate(currentTaskId, durVal > 0 ? durVal : null);
    Store.setTime(currentTaskId, timeInput.value || null);

    if (window.Rewards) {
      Rewards.toast({ text: "Task updated.", icon: "check_circle", tone: "info" });
    }
    close(true);
  }

  function onDelete() {
    if (!currentTaskId) return;
    if (!confirm("Delete this task? This cannot be undone.")) return;
    Store.remove(currentTaskId);
    if (window.Rewards) {
      Rewards.toast({ text: "Task deleted.", icon: "delete", tone: "danger" });
    }
    close(true);
  }

  // ---- Subtasks render ----
  function renderSubtasks() {
    if (!currentTaskId) return;
    const task = Store.getAll().find(t => t.id === currentTaskId);
    if (!task) return;

    subtaskListEl.innerHTML = "";
    const total = task.subtasks.length;
    const done  = task.subtasks.filter(s => s.done).length;
    subtaskProgressEl.textContent = total > 0 ? (done + " / " + total) : "—";

    for (const s of task.subtasks) {
      const li = document.createElement("li");
      li.className = "subtask";
      li.dataset.subtaskId = s.id;
      if (s.done) li.dataset.done = "true";

      // Animated mini SVG checkbox
      const check = document.createElement("label");
      check.className = "subtask__check";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = s.done;
      cb.setAttribute("aria-label", "Toggle subtask");
      cb.addEventListener("change", () => {
        Store.toggleSubtask(currentTaskId, s.id);
        renderSubtasks();
      });
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 18 18");
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", "1"); rect.setAttribute("y", "1");
      rect.setAttribute("width", "16"); rect.setAttribute("height", "16");
      rect.setAttribute("rx", "4");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M4 9 l3 3 7 -7");
      svg.append(rect, path);
      check.append(cb, svg);

      // Editable title
      const titleEl = document.createElement("input");
      titleEl.type = "text";
      titleEl.className = "subtask__title";
      titleEl.value = s.title;
      titleEl.addEventListener("blur", () => {
        if (titleEl.value.trim() && titleEl.value.trim() !== s.title) {
          Store.setSubtaskTitle(currentTaskId, s.id, titleEl.value.trim());
        } else if (!titleEl.value.trim()) {
          titleEl.value = s.title;  // revert
        }
      });
      titleEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); titleEl.blur(); }
        if (e.key === "Escape") { titleEl.value = s.title; titleEl.blur(); }
      });

      // Delete button
      const del = document.createElement("button");
      del.type = "button";
      del.className = "subtask__delete";
      del.setAttribute("aria-label", "Remove subtask");
      const delIcon = document.createElement("span");
      delIcon.className = "material-symbols-rounded";
      delIcon.textContent = "close";
      del.appendChild(delIcon);
      del.addEventListener("click", () => {
        Store.removeSubtask(currentTaskId, s.id);
        renderSubtasks();
      });

      li.append(check, titleEl, del);
      subtaskListEl.appendChild(li);
    }
  }

  window.TaskEdit = { open };
})();
