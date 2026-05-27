/**
 * config.local.example.js — template for local secrets.
 *
 * Copy this file to config.local.js (same directory) and fill in your key.
 * config.local.js is git-ignored and must never be committed.
 */
(function () {
  "use strict";

  window.SignalConfigLocal = {
    // Your OpenAI API key. Leave empty to disable all AI network calls.
    OPENAI_API_KEY: "",
    // Optional model override.
    OPENAI_MODEL: "gpt-4o-mini",
  };
})();
