/**
 * heatmap.js — render the contribution heatmap.
 *
 * Emits three direct children of .heatmap that map to the CSS Grid layout:
 *   .heatmap__months     — top row, col 2 (month labels, absolutely positioned)
 *   .heatmap__day-labels — left col, row 2 (Mon..Sun, with hidden empties)
 *   .heatmap__weeks      — flex container of 53 .heatmap__week columns
 *
 * Render API:
 *   Heatmap.render(container, { weeks, totalEl, onSelect })
 */
(function () {
  "use strict";

  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const DAYS_SHORT = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

  let tooltipEl = null;
  function ensureTooltip() {
    if (tooltipEl) return tooltipEl;
    tooltipEl = document.createElement("div");
    tooltipEl.className = "heatmap-tooltip";
    tooltipEl.setAttribute("role", "tooltip");
    document.body.appendChild(tooltipEl);
    return tooltipEl;
  }

  function format(iso) {
    const d = Store.fromISODate(iso);
    return MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  }

  function render(container, opts) {
    const o = opts || {};
    const weeksN = o.weeks || 53;
    const today = Store.todayISO();
    const grid = Stats.heatmapWeeks(today, weeksN);
    const counts = Stats.completionsByDate(Store.getAll());

    container.innerHTML = "";

    const wrapper = document.createElement("div");
    wrapper.className = "heatmap";

    // ----- 1) Months row (top-right) -----
    const months = document.createElement("div");
    months.className = "heatmap__months";

    // ----- 2) Day labels column (left) -----
    const dayLabels = document.createElement("div");
    dayLabels.className = "heatmap__day-labels";
    for (const lbl of DAYS_SHORT) {
      const s = document.createElement("span");
      s.textContent = lbl;
      dayLabels.appendChild(s);
    }

    // ----- 3) Weeks grid (bottom-right) -----
    const weeksEl = document.createElement("div");
    weeksEl.className = "heatmap__weeks";

    let lastMonth = -1;

    for (let wi = 0; wi < grid.length; wi++) {
      const week = grid[wi];

      const weekEl = document.createElement("div");
      weekEl.className = "heatmap__week";

      for (let di = 0; di < 7; di++) {
        const iso = week[di];
        const isFuture = iso > today;
        const count = counts.get(iso) || 0;
        const level = Stats.heatmapLevel(count);

        const cell = document.createElement("div");
        cell.className = "heatmap__cell";
        cell.dataset.level = String(level);
        if (isFuture) cell.dataset.future = "true";
        if (iso === today) cell.dataset.today = "true";
        cell.dataset.iso = iso;
        cell.dataset.count = String(count);
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label",
          isFuture
            ? format(iso) + " — future"
            : format(iso) + ": " + count + " task" + (count === 1 ? "" : "s") + " completed");

        attachHover(cell, iso, count, isFuture);
        if (!isFuture) {
          cell.addEventListener("click", () => {
            if (typeof o.onSelect === "function") o.onSelect(iso);
          });
        }
        weekEl.appendChild(cell);
      }

      weeksEl.appendChild(weekEl);

      // Month label — placed at the first column where the month changes.
      // Position by percentage (since week columns are flex: 1).
      const firstDay = Store.fromISODate(week[0]);
      if (firstDay.getMonth() !== lastMonth) {
        const ml = document.createElement("span");
        ml.className = "heatmap__month-label";
        ml.textContent = MONTHS[firstDay.getMonth()];
        ml.style.left = ((wi / weeksN) * 100).toFixed(3) + "%";
        months.appendChild(ml);
        lastMonth = firstDay.getMonth();
      }
    }

    wrapper.append(months, dayLabels, weeksEl);
    container.appendChild(wrapper);

    if (o.totalEl) {
      const totals = Stats.heatmapTotals(Store.getAll(), today, weeksN);
      o.totalEl.innerHTML =
        "<strong>" + totals.total + "</strong> completed · <strong>" +
        totals.days + "</strong> active day" + (totals.days === 1 ? "" : "s");
    }
  }

  function attachHover(cell, iso, count, isFuture) {
    cell.addEventListener("mouseenter", () => {
      const t = ensureTooltip();
      t.textContent = isFuture
        ? format(iso) + " — future"
        : count === 0
          ? format(iso) + " — no completions"
          : format(iso) + " · " + count + " completed";
      const r = cell.getBoundingClientRect();
      t.style.left = (r.left + r.width / 2 - 60) + "px";
      t.style.top  = (r.top - 28) + "px";
      t.dataset.show = "true";
    });
    cell.addEventListener("mouseleave", () => {
      if (tooltipEl) tooltipEl.dataset.show = "false";
    });
  }

  window.Heatmap = { render };
})();
