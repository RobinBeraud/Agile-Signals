// retro-engine.js — Moteur RetroPilot porté en vanilla JS (sans ES modules)
// Expose une seule fonction globale : generateRetroPlan({ text, totalMinutes, remote, activities })

(function (global) {

  // ─── Dictionnaires thématiques ───────────────────────────────────────────────

  const THEME_DICT = {
    conflict:      ["tension", "conflit", "friction", "agacement", "non-dit", "toxique", "clash", "blame"],
    communication: ["communication", "feedback", "malentendu", "silence", "écoute", "transparence", "incompréhension"],
    delivery:      ["retard", "deadline", "délai", "qualité", "bug", "incident", "prod", "release", "stabilité", "vélocité", "velocity", "livraison"],
    process:       ["process", "workflow", "wip", "kanban", "scrum", "rituel", "définition", "dépendance", "impediment", "dette technique"],
    team_health:   ["fatigue", "moral", "burnout", "motivation", "cohésion", "stress", "charge", "turnover", "engagement"],
    alignment:     ["alignement", "priorité", "objectif", "vision", "stratégie", "direction", "roadmap", "backlog", "focus"]
  };

  const THEME_SCORE_WORDS = {
    conflict:      ["conflict", "tension", "blame", "safety", "non-dit", "friction", "toxique"],
    communication: ["communication", "feedback", "listen", "écoute", "align", "transparence"],
    delivery:      ["bug", "incident", "prod", "release", "quality", "retard", "deadline", "vélocité"],
    process:       ["process", "workflow", "wip", "done", "scrum", "kanban", "rituel"],
    team_health:   ["moral", "fatigue", "stress", "motivation", "cohésion", "burnout"],
    alignment:     ["vision", "objectif", "priorité", "strategy", "roadmap", "alignement"]
  };

  const THEME_LABELS_FR = {
    conflict:      "Conflit / Non-dits",
    communication: "Communication",
    delivery:      "Livraison / Qualité",
    process:       "Processus",
    team_health:   "Santé d'équipe",
    alignment:     "Alignement"
  };

  const PHASE_LABELS_FR = {
    0: "🎭 Set the Stage",
    1: "📊 Gather Data",
    2: "💡 Generate Insights",
    3: "✅ Decide What To Do",
    4: "🎯 Close"
  };

  const PHASE_WEIGHTS_BASE = { 0: 0.12, 1: 0.28, 2: 0.22, 3: 0.28, 4: 0.10 };

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  function has(text, arr) {
    const t = (text || "").toLowerCase();
    return arr.some(w => t.includes(w));
  }

  function detectThemes(text) {
    const out = [];
    for (const [theme, words] of Object.entries(THEME_DICT)) {
      if (has(text, words)) out.push(theme);
    }
    return out.length ? out : ["process"];
  }

  function detectIntensity(text) {
    if (has(text, ["grave", "bloqué", "toxique", "crise", "explosé", "ingérable"])) return "high";
    if (has(text, ["tension", "conflit", "fatigue", "retard", "incident", "burnout"])) return "medium";
    return "low";
  }

  function phaseWeights(themes) {
    const w = { ...PHASE_WEIGHTS_BASE };
    if (themes.includes("conflict"))   { w[0] += 0.06; w[3] -= 0.03; w[4] -= 0.03; }
    if (themes.includes("delivery"))   { w[1] += 0.05; w[2] += 0.02; w[0] -= 0.04; w[4] -= 0.03; }
    if (themes.includes("alignment"))  { w[3] += 0.05; w[1] -= 0.03; w[4] -= 0.02; }
    // normalize
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    for (const k of Object.keys(w)) w[k] = w[k] / sum;
    return w;
  }

  // ─── Scoring ─────────────────────────────────────────────────────────────────

  function activityText(a) {
    const i = a.i18n?.fr || a.i18n?.en || {};
    return [i.name, i.summary, i.description, ...(a.stage || []), ...(a.suitable || [])].join(" ").toLowerCase();
  }

  function scoreActivity(a, intent) {
    const t = activityText(a);
    let s = 0;

    for (const theme of intent.themes) {
      const words = THEME_SCORE_WORDS[theme] || [];
      if (words.some(w => t.includes(w))) s += 6;
    }

    if (intent.psychSafetyNeeded === "high") {
      if (t.includes("anonymous") || t.includes("anonyme")) s += 4;
      if (t.includes("working agreement") || t.includes("cadre") || t.includes("respect")) s += 3;
    }

    if (intent.remote) {
      if (t.includes("remote") || t.includes("online") || t.includes("virtuel") || t.includes("miro") || t.includes("mural")) s += 2;
    }

    if (a.phase === 3) {
      if (t.includes("action") || t.includes("next") || t.includes("owner") || t.includes("smart")) s += 3;
    }

    return s;
  }

  function pickBest(candidates, intent) {
    const ranked = candidates
      .map(a => ({ a, s: scoreActivity(a, intent) }))
      .sort((x, y) => y.s - x.s);

    const topK = ranked.slice(0, Math.min(6, ranked.length));
    // Slight determinism seeded by objective length (reproducible for same input)
    const seed = (intent.text || "").length;
    const idx = topK.length ? (seed % topK.length) : 0;
    return topK[idx]?.a || ranked[0]?.a;
  }

  // ─── Core plan builder ───────────────────────────────────────────────────────

  function buildPlan(activities, intent) {
    const byPhase = new Map();
    for (const a of activities) {
      if (!byPhase.has(a.phase)) byPhase.set(a.phase, []);
      byPhase.get(a.phase).push(a);
    }

    const chosen = [];
    for (const phaseId of [0, 1, 2, 3, 4]) {
      const candidates = byPhase.get(phaseId) || [];
      const picked = pickBest(candidates, intent);
      if (picked) chosen.push(picked);
    }
    return chosen;
  }

  function allocate(picked, intent) {
    const w = intent.weights;
    const alloc = picked.map(a => ({
      ...a,
      _min: Math.max(5, Math.round(intent.totalMinutes * (w[a.phase] || 0.15)))
    }));

    // Fix drift on DECIDE phase
    const total = alloc.reduce((s, a) => s + a._min, 0);
    const drift = intent.totalMinutes - total;
    const decide = alloc.find(a => a.phase === 3) || alloc[alloc.length - 1];
    if (decide) decide._min = Math.max(5, decide._min + drift);

    return alloc;
  }

  // ─── Main export ─────────────────────────────────────────────────────────────

  /**
   * generateRetroPlan({ text, totalMinutes, remote, activities })
   * Returns { intent, plan }
   *   intent : { themes, intensity, psychSafetyNeeded, prefersAnonymous, remote, totalMinutes, weights }
   *   plan   : array of activity objects with _min (allocated minutes)
   */
  function generateRetroPlan({ text, totalMinutes, remote, activities }) {
    const themes   = detectThemes(text);
    const intensity = detectIntensity(text);

    const psychSafetyNeeded =
      themes.includes("conflict")                            ? "high" :
      (themes.includes("team_health") && intensity !== "low") ? "high" :
      intensity === "high"                                   ? "high" : "medium";

    const intent = {
      text,
      themes,
      intensity,
      psychSafetyNeeded,
      prefersAnonymous: themes.includes("conflict") || intensity === "high",
      remote: !!remote,
      totalMinutes,
      weights: phaseWeights(themes)
    };

    const picked   = buildPlan(activities, intent);
    const plan     = allocate(picked, intent);

    return { intent, plan };
  }

  // Expose helpers for rendering
  global.retroEngine = {
    generateRetroPlan,
    THEME_LABELS_FR,
    PHASE_LABELS_FR,
    PHASE_WEIGHTS_BASE
  };

})(window);
