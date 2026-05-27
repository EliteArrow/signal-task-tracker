/**
 * ai.js — AI-powered task parser.
 *
 * AI.parseTask(text) → Promise<ParsedTask>
 *
 * Sends a natural-language description to OpenAI and returns a structured
 * task: { title, description, target, estimateMinutes, priority }.
 *
 * Failure modes (network, CORS, rate limit, malformed JSON) are bubbled up.
 * Callers should catch and fall back to the local regex parser.
 *
 * Uses the shared key in window.SignalConfig (see src/scripts/config.js).
 */
(function () {
  "use strict";

  const CFG = window.SignalConfig || {};
  const OPENAI_API_KEY = CFG.OPENAI_API_KEY || "";
  const MODEL          = CFG.OPENAI_MODEL    || "gpt-4o-mini";
  const ENDPOINT       = CFG.OPENAI_ENDPOINT || "https://api.openai.com/v1/chat/completions";

  function todayISO() {
    const d = new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function buildSystemPrompt() {
    return [
      "You are a task-management assistant. Parse natural-language input into a structured task. JSON ONLY.",
      "",
      "Today is " + todayISO() + " (" + new Date().toLocaleDateString(undefined, { weekday:'long' }) + "). Use this for relative-date resolution.",
      "",
      "Extract these fields:",
      "- title: short, action-oriented, ideally starting with a verb. 8–60 chars. Strip filler.",
      "- description: longer details from the input, or null if there are none beyond the title.",
      "INFERENCE RULE — when a field is not explicit, INFER a sensible value from",
      "the task type and context. Don't return null lazily; only use null when no",
      "reasonable inference applies. The user expects a fully populated task.",
      "",
      "- date: must be one of:",
      "    * \"today\" — default; when user means today or context suggests immediate action",
      "    * \"tomorrow\" — when user says tomorrow",
      "    * \"sandbox\" — when user defers / \"later\" / \"someday\" / aspirational",
      "    * \"YYYY-MM-DD\" — explicit/relative (\"this Saturday\", \"next Tuesday\", \"in 3 days\")",
      "",
      "- time: \"HH:MM\" 24-hour. INFER reasonable time-of-day from context.",
      "    * Explicit: \"at 3pm\" → \"15:00\", \"10:30am\" → \"10:30\"",
      "    * Inferred patterns:",
      "       - standup/scrum/daily check-in → \"09:00\"",
      "       - lunch (anything) → \"12:00\"",
      "       - dinner / evening meal → \"19:00\"",
      "       - coffee chat → \"10:00\"",
      "       - meditation / journal → \"07:00\" (morning) or \"22:00\" (evening) — pick one",
      "       - workout / gym / run → \"07:00\" or \"18:00\"",
      "       - call (no specifics) → \"15:00\" (mid-afternoon)",
      "       - meeting (generic) → \"14:00\"",
      "       - reading / book → \"21:00\" (evening reading)",
      "       - \"morning\" → \"09:00\", \"afternoon\" → \"14:00\", \"evening\" → \"19:00\"",
      "    * null only if there's truly no reasonable hint",
      "",
      "- estimateMinutes: INFER from task type, even when not stated.",
      "    * Explicit: \"30 min\" → 30, \"1h\" → 60",
      "    * Inferred by task type:",
      "       - standup / daily check-in → 15",
      "       - quick call / short anything → 10–15",
      "       - call (regular) → 20–30",
      "       - email / inbox triage → 15",
      "       - review PR / code review → 30",
      "       - meeting (generic) → 30–45",
      "       - lunch → 45–60",
      "       - workout / gym → 45–60",
      "       - reading session → 30–60",
      "       - writing / drafting → 60–90",
      "       - deep work / focus block → 90",
      "    * null only if the task is open-ended (\"think about X\")",
      "",
      "- priority: \"p1\" | \"p2\" | \"p3\" | \"p4\". INFER urgency from words AND domain.",
      "    * p1 (urgent): \"urgent\", \"asap\", \"blocking\", \"production\", \"fix\", \"critical\", \"now\"",
      "    * p2 (high):   \"important\", \"soon\", \"prep for\" something happening today/tomorrow",
      "    * p3 (medium): default",
      "    * p4 (low):    \"someday\", \"nice to have\", \"whenever\", \"if time\"",
      "",
      "EXAMPLES (note how missing fields are inferred):",
      "Input: \"remind me to call mom this saturday at 3pm\"",
      "Output: {\"title\":\"Call mom\",\"description\":null,\"date\":\"<saturday's ISO>\",\"time\":\"15:00\",\"estimateMinutes\":20,\"priority\":\"p3\"}",
      "",
      "Input: \"team standup\"",
      "Output: {\"title\":\"Team standup\",\"description\":null,\"date\":\"today\",\"time\":\"09:00\",\"estimateMinutes\":15,\"priority\":\"p3\"}",
      "",
      "Input: \"fix the production bug\"",
      "Output: {\"title\":\"Fix production bug\",\"description\":\"Production incident — needs immediate attention.\",\"date\":\"today\",\"time\":null,\"estimateMinutes\":60,\"priority\":\"p1\"}",
      "",
      "Input: \"lunch with sarah\"",
      "Output: {\"title\":\"Lunch with Sarah\",\"description\":null,\"date\":\"today\",\"time\":\"12:00\",\"estimateMinutes\":60,\"priority\":\"p3\"}",
      "",
      "Input: \"read Alchemist tonight\"",
      "Output: {\"title\":\"Read The Alchemist\",\"description\":null,\"date\":\"today\",\"time\":\"21:00\",\"estimateMinutes\":45,\"priority\":\"p3\"}",
      "",
      "Input: \"URGENT — review PR #234, blocking deploy\"",
      "Output: {\"title\":\"Review PR #234\",\"description\":\"Blocking deploy — review urgently.\",\"date\":\"today\",\"time\":null,\"estimateMinutes\":30,\"priority\":\"p1\"}",
      "",
      "Input: \"someday: read Sapiens\"",
      "Output: {\"title\":\"Read Sapiens\",\"description\":null,\"date\":\"sandbox\",\"time\":null,\"estimateMinutes\":60,\"priority\":\"p4\"}",
      "",
      "JSON ONLY. No commentary, no markdown."
    ].join("\n");
  }

  async function parseTask(text) {
    if (!OPENAI_API_KEY) throw new Error("AI disabled (no API key)");
    if (!text || typeof text !== "string") throw new Error("Empty input");

    const response = await fetch(ENDPOINT, {
      method: "POST",
      mode: "cors",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + OPENAI_API_KEY,
      },
      body: JSON.stringify({
        model: MODEL,
        response_format: { type: "json_object" },
        temperature: 0.3,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          { role: "user",   content: text },
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error("OpenAI " + response.status + ": " + body.slice(0, 200));
    }
    const data = await response.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      && data.choices[0].message.content;
    if (!content) throw new Error("Empty response from AI");

    let parsed;
    try { parsed = JSON.parse(content); }
    catch (e) { throw new Error("AI returned non-JSON"); }

    return normalize(parsed, text);
  }

  // Coerce + validate the AI's response. Always returns a usable object.
  function normalize(raw, originalText) {
    const out = {};
    out.title = (raw.title && typeof raw.title === "string" && raw.title.trim().length >= 3)
      ? raw.title.trim().slice(0, 240)
      : originalText.trim().slice(0, 240);

    out.description = (raw.description && typeof raw.description === "string" && raw.description.trim())
      ? raw.description.trim().slice(0, 1000)
      : null;

    out.target = (function () {
      const d = raw.date;
      if (typeof d !== "string") return "today";
      const lower = d.toLowerCase();
      if (lower === "today" || lower === "tomorrow" || lower === "sandbox" || lower === "this-week") return lower;
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
      return "today";
    })();

    out.estimateMinutes = (typeof raw.estimateMinutes === "number" && raw.estimateMinutes > 0)
      ? Math.round(raw.estimateMinutes)
      : null;

    out.priority = ["p1","p2","p3","p4"].includes(raw.priority) ? raw.priority : "p3";

    out.time = (typeof raw.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time))
      ? raw.time : null;

    return out;
  }

  window.AI = { parseTask };
})();
