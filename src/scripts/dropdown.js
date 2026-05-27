/**
 * dropdown.js — Netflix-style dropdown.
 *
 * Two surface APIs:
 *
 *   Dropdown.attach(el, { options, value, onChange })
 *     Given a wrapper element with `data-dropdown`, build a trigger button +
 *     menu inside it. Returns { get, set, destroy }.
 *
 *   Dropdown.menu({ anchor, options, value, onChange, onClose })
 *     One-shot menu anchored next to an existing button. Returns a `close()`.
 *     Useful for "Assign to date" on task cards.
 *
 * Options shape:
 *   { value: string, label: string, icon?: string, hint?: string, divider?: true }
 *
 * Notes:
 *   - Click-outside and Escape close the menu.
 *   - When open, the trigger's `aria-expanded` is set to "true".
 *   - The selected option has `aria-selected="true"` and shows a check mark.
 */
(function () {
  "use strict";

  let activeMenu = null;       // The currently open .dropdown__menu element
  let activeCloseFn = null;    // The cleanup function for the open menu

  // ----- helpers -----
  function el(tag, attrs = {}, kids = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "dataset") Object.assign(n.dataset, v);
      else if (k === "html") n.innerHTML = v;
      else if (k === "onclick") n.addEventListener("click", v);
      else if (k.startsWith("aria-") || k === "role" || k === "type" || k === "id" || k === "tabindex") n.setAttribute(k, v);
      else n[k] = v;
    }
    for (const c of [].concat(kids)) {
      if (c == null) continue;
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return n;
  }

  function closeActive() {
    if (activeCloseFn) {
      const fn = activeCloseFn;
      activeMenu = null;
      activeCloseFn = null;
      fn();
    }
  }

  // Global listeners installed once.
  document.addEventListener("click", (e) => {
    if (!activeMenu) return;
    if (activeMenu.contains(e.target)) return;
    if (e.target.closest("[data-dropdown-trigger]")) return;
    closeActive();
  });
  document.addEventListener("keydown", (e) => {
    if (!activeMenu) return;
    if (e.key === "Escape") { closeActive(); e.preventDefault(); }
  });

  // ----- build a menu element -----
  function buildMenu(options, value, onPick, ariaLabel) {
    const menu = el("ul", { class: "dropdown__menu", role: "listbox", "aria-label": ariaLabel || "Options" });

    for (const opt of options) {
      if (opt.divider) {
        menu.appendChild(el("li", { class: "dropdown__divider", "aria-hidden": "true" }));
        continue;
      }
      const isSel = String(opt.value) === String(value);
      const item = el("li", {});
      const btn = el("button", {
        class: "dropdown__option",
        type: "button",
        role: "option",
        "aria-selected": String(isSel),
        dataset: { value: String(opt.value) },
      });
      if (opt.icon) {
        btn.appendChild(el("span", {
          class: "material-symbols-rounded dropdown__icon",
          "aria-hidden": "true",
        }, opt.icon));
      }
      const labelWrap = el("span", { class: "dropdown__label" }, opt.label);
      btn.appendChild(labelWrap);
      if (opt.hint) {
        btn.appendChild(el("span", { class: "dropdown__hint" }, opt.hint));
      }
      btn.appendChild(el("span", {
        class: "material-symbols-rounded dropdown__check",
        "aria-hidden": "true",
      }, "check"));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        onPick(opt.value, opt);
      });
      item.appendChild(btn);
      menu.appendChild(item);
    }
    return menu;
  }

  // ============================================================================
  // attach() — inline trigger + menu inside a wrapper element
  // ============================================================================
  function attach(host, { options, value, onChange, placeholder, ariaLabel }) {
    host.innerHTML = "";
    host.classList.add("dropdown");
    host.dataset.open = "false";

    let current = value;

    // Trigger button
    const triggerLabel = el("span", { class: "dropdown__trigger-label" }, "");
    const trigger = el("button", {
      class: "dropdown__trigger",
      type: "button",
      dataset: { dropdownTrigger: "" },
      "aria-haspopup": "listbox",
      "aria-expanded": "false",
      "aria-label": ariaLabel || "Choose an option",
    }, [
      triggerLabel,
      el("span", { class: "material-symbols-rounded dropdown__chevron", "aria-hidden": "true" }, "expand_more"),
    ]);

    const updateTrigger = () => {
      const found = options.find(o => !o.divider && String(o.value) === String(current));
      triggerLabel.textContent = found ? found.label : (placeholder || "Select…");
      // Add icon if option had one — replace any existing icon
      const existingIcon = trigger.querySelector(".dropdown__trigger-icon");
      if (existingIcon) existingIcon.remove();
      if (found && found.icon) {
        const ic = el("span", { class: "material-symbols-rounded dropdown__trigger-icon", "aria-hidden": "true" }, found.icon);
        trigger.insertBefore(ic, triggerLabel);
      }
    };

    let menuEl = null;
    const open = () => {
      if (host.dataset.open === "true") return;
      closeActive();  // Close any other open dropdown
      menuEl = buildMenu(options, current, (val) => {
        current = val;
        updateTrigger();
        close();
        if (typeof onChange === "function") onChange(val);
      }, ariaLabel);
      host.appendChild(menuEl);
      host.dataset.open = "true";
      trigger.setAttribute("aria-expanded", "true");
      activeMenu = menuEl;
      activeCloseFn = close;
      // Focus first option
      requestAnimationFrame(() => {
        const first = menuEl.querySelector(".dropdown__option");
        if (first) first.focus();
      });
    };
    const close = () => {
      if (menuEl && menuEl.parentNode) menuEl.remove();
      menuEl = null;
      host.dataset.open = "false";
      trigger.setAttribute("aria-expanded", "false");
    };

    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (host.dataset.open === "true") close();
      else open();
    });

    host.appendChild(trigger);
    updateTrigger();

    return {
      get: () => current,
      set: (v) => { current = v; updateTrigger(); },
      destroy: () => { close(); host.innerHTML = ""; host.classList.remove("dropdown"); },
    };
  }

  // ============================================================================
  // menu() — one-shot floating menu anchored next to a given element
  // ============================================================================
  function menu({ anchor, options, value, onChange, onClose, ariaLabel }) {
    closeActive();
    const m = buildMenu(options, value, (val) => {
      close(true);
      if (typeof onChange === "function") onChange(val);
    }, ariaLabel);
    m.classList.add("dropdown__menu--floating");

    document.body.appendChild(m);

    // Position below the anchor; flip up if no room below.
    const a = anchor.getBoundingClientRect();
    const menuRect = m.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    let top = a.bottom + 6;
    if (top + menuRect.height > viewportH - 12) {
      top = Math.max(12, a.top - menuRect.height - 6);
    }
    let left = a.left;
    if (left + menuRect.width > viewportW - 12) {
      left = Math.max(12, viewportW - menuRect.width - 12);
    }
    m.style.top = top + "px";
    m.style.left = left + "px";

    activeMenu = m;
    const close = (picked) => {
      activeMenu = null;
      activeCloseFn = null;
      if (m.parentNode) m.remove();
      if (typeof onClose === "function") onClose(picked);
    };
    activeCloseFn = () => close(false);

    requestAnimationFrame(() => {
      const first = m.querySelector(".dropdown__option");
      if (first) first.focus();
    });

    return close;
  }

  window.Dropdown = { attach, menu };
})();
