/**
 * stats.js — derived metrics for the HUD.
 *
 * Pure functions, no DOM. All values are derived from Store data plus a small
 * in-memory log of recent completions for the combo meter (combos reset on
 * page reload, which is intentional).
 */
(function () {
  "use strict";

  const PRIORITY_XP = { p1: 50, p2: 30, p3: 20, p4: 10 };
  const COMBO_WINDOW_MS = 60_000;

  // In-memory: timestamps of recent completion events for the combo meter.
  // Not persisted — combo resets on refresh.
  const recentCompletions = [];

  function recordCompletion(now) {
    const t = now ?? Date.now();
    recentCompletions.push(t);
    // Trim anything older than the window
    const cutoff = t - COMBO_WINDOW_MS;
    while (recentCompletions.length && recentCompletions[0] < cutoff) {
      recentCompletions.shift();
    }
  }

  function currentCombo() {
    const cutoff = Date.now() - COMBO_WINDOW_MS;
    return recentCompletions.filter(t => t >= cutoff).length;
  }

  // ---- XP & Level --------------------------------------------------------
  // Level curve: level N requires N*N*50 XP cumulative.
  //   L0: 0,  L1: 50,  L2: 200,  L3: 450,  L4: 800,  L5: 1250 …
  function totalXP(tasks) {
    return tasks.reduce((sum, t) => sum + (t.done ? (PRIORITY_XP[t.priority] || 20) : 0), 0);
  }

  function levelFromXP(xp) {
    return Math.floor(Math.sqrt(xp / 50));
  }
  function xpForLevel(n) { return n * n * 50; }

  function levelInfo(tasks) {
    const xp = totalXP(tasks);
    const level = levelFromXP(xp);
    const floor = xpForLevel(level);
    const ceil  = xpForLevel(level + 1);
    const into  = xp - floor;
    const span  = ceil - floor;
    return {
      xp,
      level,
      progress: span > 0 ? into / span : 0,
      into,
      span,
      nextLevelAt: ceil,
    };
  }

  // ---- Streak ------------------------------------------------------------
  // Count consecutive days (looking back from today) on which at least one
  // task was completed. Uses `completedAt` (added in v0.3); falls back to
  // `updatedAt` for tasks migrated from older versions.
  function streak(tasks) {
    const doneDays = new Set();
    for (const t of tasks) {
      if (!t.done) continue;
      const iso = (t.completedAt || t.updatedAt || "").slice(0, 10);
      if (!iso) continue;
      doneDays.add(iso); // YYYY-MM-DD
    }
    if (!doneDays.size) return 0;

    let count = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; ; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      if (doneDays.has(iso)) {
        count++;
      } else if (i === 0) {
        // Today doesn't count → look at yesterday for an active streak.
        continue;
      } else {
        break;
      }
      if (count > 999) break; // safety
    }
    return count;
  }

  // ---- Today progress ----------------------------------------------------
  function todayProgress(tasks, todayISO) {
    const t = tasks.filter(x => x.date === todayISO);
    const done = t.filter(x => x.done).length;
    return {
      total: t.length,
      done,
      progress: t.length === 0 ? 0 : done / t.length,
    };
  }

  // ---- Streak tier (mirrors tokens.gamification.streak.tiers) -----------
  // Strict palette: only red, teal, white.
  function streakTier(days) {
    if (days >= 30) return { label: "Inferno", color: "var(--red-600)",  emoji: "💥", intensity: "legendary" };
    if (days >= 7)  return { label: "Blaze",   color: "var(--red-400)",  emoji: "🔥", intensity: "spectacle" };
    if (days >= 3)  return { label: "Flame",   color: "var(--teal-300)", emoji: "🔥", intensity: "playful"   };
    if (days >= 1)  return { label: "Spark",   color: "var(--teal-300)", emoji: "✨", intensity: "subtle"    };
    return null;
  }

  function comboTier(count) {
    if (count >= 12) return { label: "LEGENDARY",   color: "var(--red-600)"  };
    if (count >= 8)  return { label: "Unstoppable", color: "var(--red-400)"  };
    if (count >= 5)  return { label: "On fire!",    color: "var(--teal-300)" };
    if (count >= 3)  return { label: "Streak!",     color: "var(--teal-400)" };
    if (count >= 2)  return { label: "Nice!",       color: "var(--teal-500)" };
    return null;
  }

  // ---- Aggregate snapshot -----------------------------------------------
  function snapshot() {
    const tasks = Store.getAll();
    const today = Store.todayISO();
    const lvl   = levelInfo(tasks);
    const s     = streak(tasks);
    const tp    = todayProgress(tasks, today);
    const c     = currentCombo();
    return {
      xp: lvl.xp,
      level: lvl.level,
      levelProgress: lvl.progress,
      levelInto: lvl.into,
      levelSpan: lvl.span,
      streak: s,
      streakTier: streakTier(s),
      today: tp,
      combo: c,
      comboTier: comboTier(c),
    };
  }

  // ---- Heatmap data ------------------------------------------------------
  // Returns Map<"YYYY-MM-DD", count> for completed tasks.
  function completionsByDate(tasks) {
    const map = new Map();
    for (const t of tasks) {
      if (!t.done) continue;
      const iso = (t.completedAt || t.updatedAt || "").slice(0, 10);
      if (!iso) continue;
      map.set(iso, (map.get(iso) || 0) + 1);
    }
    return map;
  }

  // Returns an array of weeks, where each week is an array of 7 ISO dates
  // (Mon..Sun). The final week is the week containing today; we step back
  // `weeks - 1` weeks from there.
  function heatmapWeeks(todayISO, weeks) {
    const w = weeks || 53;
    const today = Store.fromISODate(todayISO);
    const dow = (today.getDay() + 6) % 7; // Mon=0
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() - dow);
    const start = new Date(thisMonday);
    start.setDate(thisMonday.getDate() - (w - 1) * 7);

    const out = [];
    for (let wi = 0; wi < w; wi++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(start);
        day.setDate(start.getDate() + wi * 7 + d);
        week.push(Store.toISODate(day));
      }
      out.push(week);
    }
    return out;
  }

  function heatmapLevel(count) {
    if (!count)        return 0;
    if (count === 1)   return 1;
    if (count <= 3)    return 2;
    if (count <= 6)    return 3;
    return 4;
  }

  function heatmapTotals(tasks, todayISO, weeks) {
    const grid = heatmapWeeks(todayISO, weeks);
    const map = completionsByDate(tasks);
    let total = 0, days = 0;
    for (const week of grid) {
      for (const iso of week) {
        const c = map.get(iso) || 0;
        if (c > 0) { total += c; days++; }
      }
    }
    return { total, days, gridLength: grid.length * 7 };
  }

  window.Stats = {
    PRIORITY_XP,
    snapshot,
    recordCompletion,
    levelInfo,
    streak,
    streakTier,
    todayProgress,
    currentCombo,
    comboTier,
    completionsByDate,
    heatmapWeeks,
    heatmapLevel,
    heatmapTotals,
  };
})();
