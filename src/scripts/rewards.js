/**
 * rewards.js — Signal DS reward primitives (subtle tier).
 *
 * Exposes window.Rewards with:
 *   toast({ text, icon, tone, duration })   show a transient toast
 *   confettiBurst(originEl, count)          fire mini confetti from an element
 *   ringPulse(originEl)                     expanding mint ring at element center
 *
 * Each helper is best-effort and never throws — the UI must keep working
 * even if the particle layer is missing or the page has no focus.
 *
 * Respect for prefers-reduced-motion is handled in CSS (rewards.css):
 * confetti is hidden and the ring-pulse collapses to ~0ms. Toasts always
 * animate in/out but each animation is < 240ms.
 */
(function () {
  "use strict";

  // Strict palette — only red + teal + white.
  const REWARD_COLORS = [
    "var(--teal-300)", "var(--teal-400)", "var(--teal-500)",
    "var(--red-400)",  "var(--red-600)",
    "#FFFFFF",
  ];

  // --- toast ------------------------------------------------------------
  function toast({ text, icon, tone, duration } = {}) {
    const region = document.getElementById("toast-region");
    if (!region) return;

    const node = document.createElement("div");
    node.className = "toast" + (tone ? " toast--" + tone : "");
    node.setAttribute("role", "status");

    if (icon) {
      const i = document.createElement("span");
      i.className = "material-symbols-rounded";
      i.setAttribute("aria-hidden", "true");
      i.textContent = icon;
      node.appendChild(i);
    }
    const label = document.createElement("span");
    // Allow inline <strong> by accepting HTML — safe because callers pass
    // their own literal text plus a single <strong> wrapping a derived value.
    label.innerHTML = String(text);
    node.appendChild(label);

    region.appendChild(node);

    const ttl = duration ?? 2400;
    setTimeout(() => {
      node.classList.add("toast--out");
      setTimeout(() => node.remove(), 200);
    }, ttl);
  }

  // --- confetti ---------------------------------------------------------
  function confettiBurst(originEl, count) {
    const layer = document.getElementById("particles");
    if (!layer) return;

    const rect = originEl && originEl.getBoundingClientRect
      ? originEl.getBoundingClientRect()
      : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const n = count || 12;

    for (let i = 0; i < n; i++) {
      const c = document.createElement("span");
      c.className = "confetti";
      const angle = (Math.PI * 2 * i) / n + Math.random() * 0.6 - 0.3;
      const speed = 120 + Math.random() * 140;
      const dx = Math.cos(angle) * speed;
      const dy = Math.sin(angle) * speed - 40; // slight upward bias
      const dur = 700 + Math.random() * 500;
      const rot = (Math.random() * 720 - 360) | 0;
      c.style.left = cx + "px";
      c.style.top  = cy + "px";
      c.style.background = REWARD_COLORS[i % REWARD_COLORS.length];
      c.style.setProperty("--dx", dx + "px");
      c.style.setProperty("--dy", (dy + 240) + "px");
      c.style.setProperty("--rot", rot + "deg");
      c.style.setProperty("--dur", dur + "ms");
      layer.appendChild(c);
      setTimeout(() => c.remove(), dur + 50);
    }
  }

  // --- ring pulse -------------------------------------------------------
  function ringPulse(originEl) {
    const layer = document.getElementById("particles");
    if (!layer || !originEl) return;
    const rect = originEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const ring = document.createElement("span");
    ring.className = "ring-pulse";
    ring.style.left = cx + "px";
    ring.style.top  = cy + "px";
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 1500);
  }

  window.Rewards = { toast, confettiBurst, ringPulse };
})();
