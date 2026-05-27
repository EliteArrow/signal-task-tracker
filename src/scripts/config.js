/**
 * config.js — runtime configuration (loaded before all other scripts).
 *
 * No secrets live in this file. To enable AI features (quote generation and
 * task parsing), provide an OpenAI key locally:
 *
 *   1. Copy config.local.example.js to config.local.js
 *   2. Put your key in config.local.js (it is git-ignored)
 *
 * If no local key is provided, OPENAI_API_KEY is an empty string and both AI
 * modules fall back to local-only behaviour automatically.
 */
(function () {
  "use strict";

  const LOCAL = window.SignalConfigLocal || {};
  const OPENAI_API_KEY = LOCAL.OPENAI_API_KEY || "";

  window.SignalConfig = Object.freeze({
    OPENAI_API_KEY,
    OPENAI_MODEL:    LOCAL.OPENAI_MODEL || "gpt-4o-mini",
    OPENAI_ENDPOINT: "https://api.openai.com/v1/chat/completions",
  });
})();
