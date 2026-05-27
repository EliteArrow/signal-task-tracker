/**
 * store.js — localStorage-backed task store
 *
 * Schema (persisted at localStorage["task-tracker.v1"]):
 *   { version: 1, tasks: Task[] }
 *
 * Task:
 *   id:        string            "t_<timestamp>_<rand>"
 *   title:     string
 *   done:      boolean
 *   date:      "YYYY-MM-DD"|null null == sandbox (unassigned)
 *   priority:  "p1"|"p2"|"p3"|"p4"  default "p3"
 *   createdAt: ISO string
 *   updatedAt: ISO string
 *
 * Exposed on window.Store (no module system; we're build-step-free).
 */
(function () {
  "use strict";

  const STORAGE_KEY = "task-tracker.v1";
  const CURRENT_VERSION = 1;

  // ---- date helpers ------------------------------------------------------
  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  const toISODate = (d) =>
    d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const fromISODate = (s) => {
    // Local-time midnight (avoid the JS "ISO string parsed as UTC" gotcha)
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const todayISO = () => toISODate(new Date());
  const addDaysISO = (s, days) => {
    const d = fromISODate(s);
    d.setDate(d.getDate() + days);
    return toISODate(d);
  };
  // Monday-start week
  const weekRange = (refISO) => {
    const d = fromISODate(refISO);
    const dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    const out = [];
    for (let i = 0; i < 7; i++) {
      const x = new Date(d);
      x.setDate(d.getDate() + i);
      out.push(toISODate(x));
    }
    return out;
  };
  // 6x7 = 42 cell calendar grid starting on the Monday before the 1st
  const monthGrid = (refISO) => {
    const d = fromISODate(refISO);
    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    const dow = (first.getDay() + 6) % 7;
    first.setDate(first.getDate() - dow);
    const out = [];
    for (let i = 0; i < 42; i++) {
      const x = new Date(first);
      x.setDate(first.getDate() + i);
      out.push(toISODate(x));
    }
    return out;
  };

  // ---- persistence -------------------------------------------------------
  const emptyState = () => ({ version: CURRENT_VERSION, tasks: [] });

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.tasks))
        return emptyState();
      migrate(parsed);
      return parsed;
    } catch (err) {
      console.warn("[store] failed to parse, starting fresh", err);
      return emptyState();
    }
  }

  // ---- migrations --------------------------------------------------------
  // v1:    `completedAt` (backfilled from updatedAt).
  // v0.7:  `estimateMinutes` (default null).
  // v0.10: `description` (default null).
  // v0.11: `subtasks` (default []).
  // v0.12: `time` (default null) — "HH:MM" 24h, optional clock time.
  function migrate(state) {
    for (const t of state.tasks) {
      if (t.done && !t.completedAt) t.completedAt = t.updatedAt || new Date().toISOString();
      if (!t.done && t.completedAt) t.completedAt = null;
      if (t.estimateMinutes === undefined) t.estimateMinutes = null;
      if (t.description === undefined)     t.description = null;
      if (!Array.isArray(t.subtasks))      t.subtasks = [];
      if (t.time === undefined)            t.time = null;
    }
  }

  function isValidTime(s) {
    return typeof s === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(s);
  }
  function save(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }
    catch (err) { console.error("[store] failed to save", err); }
  }

  let state = load();

  const uid = () => "t_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const nowISO = () => new Date().toISOString();

  const listeners = new Set();
  const notify = () => { for (const fn of listeners) fn(); };
  const commit = () => { save(state); notify(); };

  // ---- public API --------------------------------------------------------
  const Store = {
    // date helpers
    todayISO, toISODate, fromISODate, addDaysISO, weekRange, monthGrid,

    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getAll() { return state.tasks.slice(); },
    getForDate(iso)   { return state.tasks.filter(t => t.date === iso); },
    getInRange(a, b)  { return state.tasks.filter(t => t.date && t.date >= a && t.date <= b); },
    getSandbox()      { return state.tasks.filter(t => t.date === null); },

    add(title, target, priority, estimateMinutes, description, time) {
      const trimmed = (title || "").trim();
      if (!trimmed) return null;

      let date = null;
      if (target === "today")    date = todayISO();
      else if (target === "tomorrow") date = addDaysISO(todayISO(), 1);
      else if (target === "this-week") date = todayISO();
      else if (target === "sandbox" || target == null) date = null;
      else if (/^\d{4}-\d{2}-\d{2}$/.test(target)) date = target;

      const t = {
        id: uid(),
        title: trimmed,
        description: description && typeof description === "string"
          ? description.trim().slice(0, 1000) : null,
        done: false,
        date,
        time: isValidTime(time) ? time : null,
        priority: priority || "p3",
        estimateMinutes: typeof estimateMinutes === "number" ? estimateMinutes : null,
        subtasks: [],
        createdAt: nowISO(),
        updatedAt: nowISO(),
        completedAt: null,
      };
      state.tasks.push(t);
      commit();
      return t;
    },

    setTime(id, time) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      t.time = isValidTime(time) ? time : null;
      t.updatedAt = nowISO();
      commit();
    },

    setEstimate(id, minutes) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      t.estimateMinutes = typeof minutes === "number" && minutes >= 0 ? minutes : null;
      t.updatedAt = nowISO();
      commit();
    },

    setDescription(id, description) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      t.description = description && typeof description === "string"
        ? description.trim().slice(0, 1000) : null;
      t.updatedAt = nowISO();
      commit();
    },

    setTitle(id, title) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      const trimmed = (title || "").trim();
      if (!trimmed) return;
      t.title = trimmed.slice(0, 240);
      t.updatedAt = nowISO();
      commit();
    },

    setPriority(id, priority) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      if (!["p1","p2","p3","p4"].includes(priority)) return;
      t.priority = priority;
      t.updatedAt = nowISO();
      commit();
    },

    // ---- Subtasks (v0.11) ------------------------------------------------
    addSubtask(taskId, title) {
      const t = state.tasks.find(x => x.id === taskId);
      if (!t) return null;
      const trimmed = (title || "").trim();
      if (!trimmed) return null;
      const s = {
        id: "s_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        title: trimmed.slice(0, 200),
        done: false,
      };
      t.subtasks.push(s);
      t.updatedAt = nowISO();
      commit();
      return s;
    },

    toggleSubtask(taskId, subtaskId) {
      const t = state.tasks.find(x => x.id === taskId);
      if (!t) return;
      const s = t.subtasks.find(x => x.id === subtaskId);
      if (!s) return;
      s.done = !s.done;
      t.updatedAt = nowISO();
      commit();
    },

    setSubtaskTitle(taskId, subtaskId, title) {
      const t = state.tasks.find(x => x.id === taskId);
      if (!t) return;
      const s = t.subtasks.find(x => x.id === subtaskId);
      if (!s) return;
      const trimmed = (title || "").trim();
      if (!trimmed) return;
      s.title = trimmed.slice(0, 200);
      t.updatedAt = nowISO();
      commit();
    },

    removeSubtask(taskId, subtaskId) {
      const t = state.tasks.find(x => x.id === taskId);
      if (!t) return;
      const i = t.subtasks.findIndex(x => x.id === subtaskId);
      if (i === -1) return;
      t.subtasks.splice(i, 1);
      t.updatedAt = nowISO();
      commit();
    },

    toggleDone(id) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      t.done = !t.done;
      t.updatedAt = nowISO();
      t.completedAt = t.done ? nowISO() : null;
      commit();
    },

    assign(id, dateOrNull) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      t.date = dateOrNull;
      t.updatedAt = nowISO();
      commit();
    },

    rename(id, title) {
      const trimmed = (title || "").trim();
      if (!trimmed) return;
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      t.title = trimmed;
      t.updatedAt = nowISO();
      commit();
    },

    setPriority(id, priority) {
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      if (!["p1","p2","p3","p4"].includes(priority)) return;
      t.priority = priority;
      t.updatedAt = nowISO();
      commit();
    },

    remove(id) {
      const i = state.tasks.findIndex(x => x.id === id);
      if (i === -1) return;
      state.tasks.splice(i, 1);
      commit();
    },

    clearAll() { state = emptyState(); commit(); },

    exportJSON() { return JSON.stringify(state, null, 2); },
    importJSON(json) {
      try {
        const parsed = JSON.parse(json);
        if (!parsed || !Array.isArray(parsed.tasks)) return false;
        state = { version: CURRENT_VERSION, tasks: parsed.tasks };
        commit();
        return true;
      } catch { return false; }
    },
  };

  window.Store = Store;
})();
