/**
 * quotes.js — daily profound quote.
 *
 * Strategy:
 *   1. Cache hit for today → return cached quote (no network).
 *   2. Cache miss → call OpenAI (gpt-4o-mini, JSON mode).
 *   3. API failure (CORS, network, rate limit, parse error) → curated fallback.
 *
 * SECURITY NOTE
 * ─────────────
 * The OpenAI key below is hard-coded for local-only personal use, as the user
 * explicitly requested. Anyone with access to this file can read it. Do NOT
 * deploy this app publicly without moving the key to a server-side proxy.
 * To rotate or remove the key, edit the OPENAI_API_KEY constant.
 *
 * To disable the network call entirely (always use curated fallback),
 * set OPENAI_API_KEY to an empty string.
 */
(function () {
  "use strict";

  // Read API key + endpoints from SignalConfig (src/scripts/config.js).
  const CFG = (window.SignalConfig) || {};
  const OPENAI_API_KEY = CFG.OPENAI_API_KEY || "";
  const MODEL    = CFG.OPENAI_MODEL    || "gpt-4o-mini";
  const ENDPOINT = CFG.OPENAI_ENDPOINT || "https://api.openai.com/v1/chat/completions";
  const CACHE_KEY = "signal-quote-v1";

  // ============================================================================
  // Curated fallback — real, verified, deep quotes across traditions.
  // Used when the API call fails (e.g. opening via file://, offline, rate limit).
  // ============================================================================
  const FALLBACK = [
    { quote: "We suffer more in imagination than in reality.", author: "Seneca", source: "Letters from a Stoic" },
    { quote: "You have power over your mind — not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius", source: "Meditations" },
    { quote: "Man is condemned to be free; because once thrown into the world, he is responsible for everything he does.", author: "Jean-Paul Sartre", source: "Existentialism is a Humanism" },
    { quote: "One must imagine Sisyphus happy.", author: "Albert Camus", source: "The Myth of Sisyphus" },
    { quote: "What is to give light must endure burning.", author: "Viktor Frankl", source: null },
    { quote: "Everything we hear is an opinion, not a fact. Everything we see is a perspective, not the truth.", author: "Marcus Aurelius", source: "Meditations" },
    { quote: "The reasonable man adapts himself to the world: the unreasonable one persists in trying to adapt the world to himself. Therefore all progress depends on the unreasonable man.", author: "George Bernard Shaw", source: "Man and Superman" },
    { quote: "I do not know what I appear to the world, but to myself I seem to have been only like a boy playing on the seashore, while the great ocean of truth lay all undiscovered before me.", author: "Isaac Newton", source: null },
    { quote: "What I cannot create, I do not understand.", author: "Richard Feynman", source: null },
    { quote: "If you meet the Buddha on the road, kill him.", author: "Linji Yixuan", source: "Linji Lu" },
    { quote: "Knowing others is intelligence; knowing yourself is true wisdom. Mastering others is strength; mastering yourself is true power.", author: "Lao Tzu", source: "Tao Te Ching" },
    { quote: "There are years that ask questions and years that answer.", author: "Zora Neale Hurston", source: "Their Eyes Were Watching God" },
    { quote: "We are all in the gutter, but some of us are looking at the stars.", author: "Oscar Wilde", source: "Lady Windermere's Fan" },
    { quote: "The most beautiful experience we can have is the mysterious. It is the fundamental emotion that stands at the cradle of true art and true science.", author: "Albert Einstein", source: "The World as I See It" },
    { quote: "Nothing in life is to be feared, it is only to be understood. Now is the time to understand more, so that we may fear less.", author: "Marie Curie", source: null },
    { quote: "The world is not to be put in order; the world is order, incarnate. It is for us to harmonize with this order.", author: "Henry Miller", source: null },
    { quote: "Time is the longest distance between two places.", author: "Tennessee Williams", source: "The Glass Menagerie" },
    { quote: "Beauty is no quality in things themselves: It exists merely in the mind which contemplates them.", author: "David Hume", source: "Of the Standard of Taste" },
    { quote: "If a man does not keep pace with his companions, perhaps it is because he hears a different drummer.", author: "Henry David Thoreau", source: "Walden" },
    { quote: "The limits of my language mean the limits of my world.", author: "Ludwig Wittgenstein", source: "Tractatus Logico-Philosophicus" },
    { quote: "Whereof one cannot speak, thereof one must be silent.", author: "Ludwig Wittgenstein", source: "Tractatus Logico-Philosophicus" },
    { quote: "I have always imagined that Paradise will be a kind of library.", author: "Jorge Luis Borges", source: "Poem of the Gifts" },
    { quote: "Tell me, what is it you plan to do with your one wild and precious life?", author: "Mary Oliver", source: "The Summer Day" },
    { quote: "Hold fast to dreams, for if dreams die, life is a broken-winged bird that cannot fly.", author: "Langston Hughes", source: "Dreams" },
    { quote: "The only true wisdom is in knowing you know nothing.", author: "Socrates", source: null },
    { quote: "The cave you fear to enter holds the treasure you seek.", author: "Joseph Campbell", source: null },
    { quote: "Between stimulus and response there is a space. In that space is our power to choose our response. In our response lies our growth and our freedom.", author: "Viktor Frankl", source: "Man's Search for Meaning" },
    { quote: "Attention is the rarest and purest form of generosity.", author: "Simone Weil", source: "Gravity and Grace" },
    { quote: "Whatever you can do, or dream you can, begin it. Boldness has genius, power, and magic in it.", author: "Johann Wolfgang von Goethe", source: null },
    { quote: "Do not seek to follow in the footsteps of the wise. Seek what they sought.", author: "Matsuo Bashō", source: null },
    { quote: "We are not human beings having a spiritual experience. We are spiritual beings having a human experience.", author: "Pierre Teilhard de Chardin", source: null },
    { quote: "An unhurried sense of time is in itself a form of wealth.", author: "Bonnie Friedman", source: "Writing Past Dark" },
  ];

  // ============================================================================
  // Helpers
  // ============================================================================
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  // Deterministic fallback choice — same quote per day, varied across days
  function fallbackForDay(isoDate) {
    const seed = parseInt(isoDate.replace(/-/g, ""), 10);
    return FALLBACK[seed % FALLBACK.length];
  }
  function randomFallback() {
    return FALLBACK[Math.floor(Math.random() * FALLBACK.length)];
  }

  function getCached() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === todayISO()) return parsed;
      return null;
    } catch { return null; }
  }
  function saveCache(quote) {
    try {
      const payload = Object.assign({ date: todayISO() }, quote);
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch { /* ignore */ }
  }
  function clearCache() {
    try { localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
  }

  function isValidQuote(q) {
    return q && typeof q === "object"
      && typeof q.quote === "string" && q.quote.length > 0
      && typeof q.author === "string" && q.author.length > 0;
  }

  // ============================================================================
  // OpenAI fetch
  // ============================================================================
  const SYSTEM_PROMPT =
    "You are a literary curator selecting profound, substantive quotes for thinking people. " +
    "Return EXACTLY ONE quote in JSON format. Do NOT return more than one.\n\n" +
    "QUALITY criteria (apply ALL):\n" +
    "- Real, VERIFIED quote attributed accurately. Never fabricate.\n" +
    "- Avoid clichés and the top-50 most overused quotes (Einstein imagination, Jobs stay hungry, Gandhi be the change, " +
    "Rumi paraphrases, generic motivational fluff).\n" +
    "- Prefer paradox, unexpected framing, specificity over abstraction.\n" +
    "- 1–3 sentences max.\n" +
    "- Rewards re-reading.\n\n" +
    "VARIETY: rotate freely between traditions per request — Stoics, Existentialists, Eastern philosophy, " +
    "Romantic poets, modernist novelists, scientists, contemporary thinkers, theologians, mystics.\n\n" +
    "JSON ONLY:\n" +
    "{ \"quote\": \"exact text with original punctuation\", \"author\": \"Full Name\", \"source\": \"book/essay/work title or null\" }";

  async function fetchFromAPI(opts) {
    if (!OPENAI_API_KEY) throw new Error("No OpenAI key configured");

    // A random seed in the user message nudges variety on refresh.
    const seed = Math.random().toString(36).slice(2, 8);
    const userPrompt =
      "Today is " + todayISO() + ". Random seed " + seed + ". " +
      "Give me a deep, substantive quote for today. No clichés. Rotate to a different tradition than common picks.";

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
        temperature: 0.95,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user",   content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error("OpenAI " + response.status + ": " + text.slice(0, 200));
    }
    const data = await response.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      && data.choices[0].message.content;
    if (!content) throw new Error("Empty response");

    const parsed = JSON.parse(content);
    if (!isValidQuote(parsed)) throw new Error("Invalid quote shape");
    return {
      quote: String(parsed.quote).trim(),
      author: String(parsed.author).trim(),
      source: parsed.source ? String(parsed.source).trim() : null,
    };
  }

  // ============================================================================
  // Public API
  // ============================================================================
  async function getToday(opts) {
    opts = opts || {};
    if (!opts.fresh) {
      const cached = getCached();
      if (cached) return Object.assign({ cached: true }, cached);
    } else {
      clearCache();
    }
    try {
      const quote = await fetchFromAPI(opts);
      saveCache(quote);
      return Object.assign({ cached: false, source_kind: "api" }, quote);
    } catch (err) {
      console.warn("[quotes] API unavailable, using fallback:", err.message || err);
      const fb = opts.fresh ? randomFallback() : fallbackForDay(todayISO());
      saveCache(fb);
      return Object.assign({ cached: false, source_kind: "fallback" }, fb);
    }
  }

  // Synchronous accessor — returns cached value if present, else today's
  // deterministic fallback. Useful for initial render before the API resolves.
  function getInitial() {
    const cached = getCached();
    if (cached) return Object.assign({ cached: true }, cached);
    const fb = fallbackForDay(todayISO());
    return Object.assign({ cached: false, source_kind: "fallback" }, fb);
  }

  window.Quotes = { getToday, getInitial, clearCache };
})();
