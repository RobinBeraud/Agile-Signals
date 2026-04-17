// Agile Signals — app.js (FR/EN UI switch + pretty modal + Ask AI V2)
// Expected files:
// - index.html, style.css, app.js
// - data.json
// - metrics-library.json
// - i18n/fr.json and i18n/en.json (in ./i18n/)
// In index.html, the modal must include: <button id="ask-ai" ...>Ask AI</button>

const listView = document.getElementById("list-view");
const detailView = document.getElementById("detail-view");

// New views
const libraryView = document.getElementById("library-view");
const guidedView  = document.getElementById("guided-view");
const retroView   = document.getElementById("retro-view");

// Top nav
const navSignalsBtn = document.getElementById("nav-signals");
const navLibraryBtn = document.getElementById("nav-library");
const navGuidedBtn  = document.getElementById("nav-guided");
const navRetroBtn   = document.getElementById("nav-retro");

const problemList = document.getElementById("problem-list");
const searchInput = document.getElementById("search");
const clearBtn = document.getElementById("clear-search");
const countEl = document.getElementById("count");

// Header blocks we toggle depending on the mode
const headerSearchWrap = document.querySelector(".search-wrap");
const headerFiltersWrap = document.querySelector(".filters");

// Library view elements
const metricSearchInput = document.getElementById("metric-search");
const clearMetricSearchBtn = document.getElementById("clear-metric-search");
const libraryCountEl = document.getElementById("library-count");
const metricListEl = document.getElementById("metric-list");
const dimensionFilterEl = document.getElementById("dimension-filter");
const categoryFilterEl = document.getElementById("category-filter");
const onlyMetricFavsEl = document.getElementById("only-metric-favs");
const onlyInPlanEl = document.getElementById("only-in-plan");
const planListEl = document.getElementById("plan-list");
const planClearBtn = document.getElementById("plan-clear");

// Guided view elements
const guidedEntryProblemBtn = document.getElementById("guided-entry-problem");
const guidedEntryIntentBtn = document.getElementById("guided-entry-intent");
const guidedEntryMetricBtn = document.getElementById("guided-entry-metric");
const guidedStepEl = document.getElementById("guided-step");

const backBtn = document.getElementById("back");
const favBtn = document.getElementById("fav-btn");
const categoryBadge = document.getElementById("category-badge");

const problemTitle = document.getElementById("problem-title");
const metricsUl = document.getElementById("metrics");
const hypothesisP = document.getElementById("hypothesis");
const actionP = document.getElementById("action");
const actionsToTestUl = document.getElementById("actions-to-test");
const workshopsSection = document.getElementById("workshops-section");
const workshopsList = document.getElementById("workshops-list");

// Optional headings ids (present in your latest index.html)
const labelHypothesis = document.getElementById("label-hypothesis");
const labelAction = document.getElementById("label-action");

// Modal elements
const modalOverlay = document.getElementById("modal-overlay");
const metricModal = document.getElementById("metric-modal");
const modalClose = document.getElementById("modal-close");
const modalOk = document.getElementById("modal-ok");

// Ask AI button (must exist in index.html modal-actions)
const askAiBtn = document.getElementById("ask-ai");

const modalTitle = document.getElementById("modal-title");
const modalDefinition = document.getElementById("modal-definition");
const modalOutcome = document.getElementById("modal-outcome");
const modalImpact = document.getElementById("modal-impact");
const modalIfNotMoving = document.getElementById("modal-if-not-moving");
const modalLabelIfNotMoving = document.getElementById("modal-label-if-not-moving");

const modalLabelDefinition = document.getElementById("modal-label-definition");
const modalLabelOutcome = document.getElementById("modal-label-outcome");
const modalLabelImpact = document.getElementById("modal-label-impact");

// Extra modal fields (new)
const modalMetaBadges  = document.getElementById("modal-meta");
const modalUsageWrap   = document.getElementById("modal-usage-wrap");
const modalUsageEl     = document.getElementById("modal-usage");
const modalAntipWrap   = document.getElementById("modal-antipatterns-wrap");
const modalAntipEl     = document.getElementById("modal-antipatterns");
const modalSeoLink     = document.getElementById("modal-seo-link");

let allSignals = [];
let filteredSignals = [];
let currentSignal = null;

// Keep current metric shown in the modal (for Ask AI)
let currentMetricForAI = null;

// Metrics library indexed by metric id
let metricsLibrary = {}; // metricsLibrary["cycle_time"] => { ... }

// Keep the original library metadata for filters
let metricsDimensions = []; // [{id,label,objective}]
let metricsCategories = []; // [{id,dimension,label}]
let metricsList = []; // full list for rendering/search


// Intentions library (intentions-library.json)
let intentionsLibrary = {}; // intentionsLibrary["improve_flow"] => { ... }
let intentionsList = []; // full list for rendering
let intentionsGroups = []; // [{id, label_fr, label_en, order}]

// Inverse index: metricId -> signals using it
let metricToSignals = {}; // { metricId: [signal, ...] }

// Workshops library indexed by workshop id
let workshopsLibrary = {}; // workshopsLibrary["moving-motivators"] => { ... }

// -------- i18n (UI only) --------
let i18n = {};
let currentLang =
  localStorage.getItem("lang") ||
  (navigator.language && navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en");

function setText(selectorOrEl, value) {
  const el = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
  if (el) el.textContent = value ?? "";
}

function setPlaceholder(el, value) {
  if (el) el.placeholder = value ?? "";
}

// -------- v3 text helpers (string | i18n object | nested label object) --------
function deepText(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    // i18n shape: {fr,en}
    if ("fr" in value || "en" in value) {
      const pick = value[currentLang] ?? value.fr ?? value.en;
      return deepText(pick);
    }
    // nested action shape: {label,intent}
    if ("label" in value) return deepText(value.label);
    if ("text" in value) return deepText(value.text);
    if ("title" in value) return deepText(value.title);
    return "";
  }
  return String(value);
}

function getSignalCategoryText(signal) {
  if (!signal) return "";
  if (typeof signal.category === "string") return signal.category;
  const d = signal.dimension;
  if (d && typeof d === "object") {
    return deepText(d.label_fr ?? d.label_en ?? d.id);
  }
  return "";
}

function getSignalProblemText(signal) {
  return deepText(signal?.problem);
}

function getSignalHypothesisText(signal) {
  return deepText(signal?.hypothesis);
}

function getSignalPrimaryActionText(signal) {
  // legacy
  const legacy = deepText(signal?.action);
  if (legacy) return legacy;

  // v3: actions[0].title
  const a0 = signal?.actions?.[0];
  if (!a0) return "";
  return deepText(a0.title);
}

function getMetricEntriesForSignal(signal) {
  // v3: metrics: [{ref,label,role}]
  const m = signal?.metrics;
  if (Array.isArray(m) && m.length && typeof m[0] === "object" && m[0] && ("ref" in m[0] || "label" in m[0])) {
    return m
      .map(x => ({ ref: x.ref || null, label: deepText(x.label) || x.ref || "", role: x.role || null }))
      .filter(x => x.label || x.ref);
  }

  // legacy: metrics[] labels + metric_refs[]
  const labels = Array.isArray(signal?.metrics) ? signal.metrics : [];
  const refs = Array.isArray(signal?.metric_refs) ? signal.metric_refs : [];
  const out = [];
  const n = Math.max(labels.length, refs.length);
  for (let i = 0; i < n; i++) {
    const ref = refs[i] || null;
    const label = deepText(labels[i]) || ref || "";
    if (label || ref) out.push({ ref, label, role: null });
  }
  return out;
}

function getMetricsTextForSearch(signal) {
  return getMetricEntriesForSignal(signal).map(m => m.label).join(" ");
}

function normalizeActionsToTest(signal) {
  // Legacy format: actions_to_test can be strings or {intent,label}
  const src = signal?.actions_to_test;
  if (Array.isArray(src) && src.length) {
    return src.map(a => {
      if (typeof a === "string") return { intent: "", label: a };
      if (a && typeof a === "object") return { intent: deepText(a.intent), label: deepText(a.label) || deepText(a) };
      return { intent: "", label: "" };
    }).filter(x => x.label);
  }

  // v3 fallback: use actions[] (secondary actions) as "actions to test"
  const acts = signal?.actions;
  if (Array.isArray(acts) && acts.length) {
    return acts.map(a => ({ intent: "", label: deepText(a?.title) })).filter(x => x.label);
  }

  return [];
}
// ---------------------------------------------------------------------------

function applyAccentForFilter(filterKey) {
  // Explicit mapping => predictable behavior, low regression risk.
  // Uses CSS palette variables already defined in style.css (UX ENHANCEMENTS section).
  const map = {
    all: { accent: "var(--accent)", border: "rgba(0, 122, 255, 0.35)", ring: "rgba(0, 122, 255, 0.10)" },
    Delivery: { accent: "var(--cat-delivery)", border: "rgba(34, 197, 94, 0.35)", ring: "rgba(34, 197, 94, 0.12)" },
    Flow: { accent: "var(--cat-flow)", border: "rgba(56, 189, 248, 0.35)", ring: "rgba(56, 189, 248, 0.12)" },
    "Qualité": { accent: "var(--cat-qualite)", border: "rgba(245, 158, 11, 0.35)", ring: "rgba(245, 158, 11, 0.12)" },
    "Produit": { accent: "var(--cat-produit)", border: "rgba(168, 85, 247, 0.35)", ring: "rgba(168, 85, 247, 0.12)" },
    Management: { accent: "var(--cat-management)", border: "rgba(244, 63, 94, 0.35)", ring: "rgba(244, 63, 94, 0.12)" },
    Collaboration: { accent: "var(--cat-collaboration)", border: "rgba(99, 102, 241, 0.35)", ring: "rgba(99, 102, 241, 0.12)" }
    // Note: other filters (e.g., Organisation, Amélioration continue) fall back to default accent.
  };

  const cfg = map[filterKey] || map.all;
  const root = document.documentElement;

  root.style.setProperty("--accent-dynamic", cfg.accent);
  root.style.setProperty("--accent-dynamic-border", cfg.border);
  root.style.setProperty("--accent-dynamic-ring", cfg.ring);
}


function applyI18n() {
  setText(".subtitle", i18n.subtitle);
  setPlaceholder(searchInput, i18n.search_placeholder);

  const map = {
    all: i18n.filters_all,
    Delivery: i18n.filters_delivery,
    Flow: i18n.filters_flow,
    "Qualité": i18n.filters_quality,
    "Produit": i18n.filters_product,
    "Amélioration continue": i18n.filters_improvement,
    Collaboration: i18n.filters_collaboration,
    Management: i18n.filters_management,
    Organisation: i18n.filters_org
  };

  Object.keys(map).forEach(filterKey => {
    const btn = document.querySelector(`[data-filter="${filterKey}"]`);
    if (btn && map[filterKey]) {
      const label = btn.querySelector(".chip-label");
      if (label) label.textContent = map[filterKey];
      else btn.textContent = map[filterKey];
    }
  });

  if (clearBtn && i18n.clear) clearBtn.textContent = i18n.clear;
  if (backBtn && i18n.back) backBtn.textContent = `← ${i18n.back}`;

  const hint = document.querySelector(".hint");
  if (hint && i18n.metrics_tip) hint.textContent = `💡 ${i18n.metrics_tip}`;

  if (labelHypothesis && i18n.hypothesis) labelHypothesis.textContent = `🧠 ${i18n.hypothesis}`;
  if (labelAction && i18n.action) labelAction.textContent = `🛠️ ${i18n.action}`;

  if (modalLabelDefinition && i18n.modal_definition) modalLabelDefinition.textContent = i18n.modal_definition;
  if (modalLabelOutcome && i18n.modal_outcome) modalLabelOutcome.textContent = i18n.modal_outcome;
  if (modalLabelImpact && i18n.modal_impact) modalLabelImpact.textContent = i18n.modal_impact;

  // Ask AI label (optional)
  if (askAiBtn) askAiBtn.textContent = i18n.ask_ai || "Ask AI";

  document.querySelectorAll(".lang-switch button").forEach(b => {
    b.classList.toggle("active", b.dataset.lang === currentLang);
  });

  // Keep accent aligned with active filter (after any UI text rewrites)
  applyAccentForFilter(document.querySelector(".chip.is-active")?.dataset.filter || "all");

  // Re-render count line using current strings (if any)
  renderList(filteredSignals.length ? filteredSignals : allSignals);
}

function loadLang(lang) {
  fetch(`i18n/${lang}.json`, { cache: "no-store" })
    .then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status} on i18n/${lang}.json`);
      return r.json();
    })
    .then(data => {
      i18n = data || {};
      currentLang = lang;
      localStorage.setItem("lang", lang);
      applyI18n();
    })
    .catch(err => {
      console.warn("i18n load failed:", err);
      // Keep minimal defaults
      i18n = i18n || {};
      currentLang = lang;
      localStorage.setItem("lang", lang);
      applyI18n();
    });
}
// --------------------------------

const FAV_KEY = "agile_signals_favs_v1";
const favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]"));

// Library: metric favorites + measurement plan
const METRIC_FAV_KEY = "agile_signals_metric_favs_v1";
const PLAN_KEY = "agile_signals_measurement_plan_v1";

const metricFavs = new Set(JSON.parse(localStorage.getItem(METRIC_FAV_KEY) || "[]"));
// Plan items: [{ id: "cycle_time", added_at: "2026-02-08T...", note?: ... }]
let measurementPlan = (() => {
  try { return JSON.parse(localStorage.getItem(PLAN_KEY) || "[]") || []; }
  catch { return []; }
})();

function saveMetricFavs() {
  localStorage.setItem(METRIC_FAV_KEY, JSON.stringify([...metricFavs]));
}

function savePlan() {
  localStorage.setItem(PLAN_KEY, JSON.stringify(measurementPlan));
}

function isMetricFav(id) {
  return metricFavs.has(String(id));
}

function isInPlan(id) {
  return measurementPlan.some(x => String(x?.id) === String(id));
}

function saveFavs() {
  localStorage.setItem(FAV_KEY, JSON.stringify([...favs]));
}

function isFav(id) {
  return favs.has(String(id));
}

function setFavButton(id) {
  if (!favBtn) return;
  favBtn.textContent = isFav(id) ? "★" : "☆";
}

function normalize(str) {
  // Lowercase + remove accents + collapse spaces + remove punctuation for search friendliness
  return (str || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // diacritics
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SEARCH_SYNONYMS = {
  fr: {
    "prod": ["production", "prod"],
    "bug": ["bug", "bugs", "incident", "incidents", "defaut", "defauts"],
    "wip": ["wip", "multitache", "multitaches", "parallele", "paralleles", "context", "context-switch", "switch"],
    "lead": ["lead", "leadtime", "lead-time", "delai"],
    "cycle": ["cycle", "cycletime", "cycle-time"],
    "deploy": ["deploiement", "deployer", "deploy", "release", "mise en prod", "mise-en-prod"],
    "qualite": ["qualite", "qualité", "tests", "test", "rework", "bug"],
    "retro": ["retro", "retrospective", "rétrospective"],
    "planning": ["planning", "sprint", "sprint planning", "planif"],
    "dependance": ["dependance", "dependances", "dependency", "handoff", "transfert"]
  },
  en: {
    "prod": ["production", "prod"],
    "bug": ["bug", "bugs", "incident", "incidents", "defect", "defects"],
    "wip": ["wip", "multitasking", "context", "context-switch"],
    "lead": ["lead", "leadtime", "lead-time"],
    "cycle": ["cycle", "cycletime", "cycle-time"],
    "deploy": ["deploy", "deployment", "release"],
    "quality": ["quality", "tests", "test", "rework", "bug"],
    "retro": ["retro", "retrospective"],
    "planning": ["planning", "sprint"],
    "dependency": ["dependency", "dependencies", "handoff", "transfer"]
  }
};

function expandQueryTerms(rawTerms) {
  const langKey = currentLang === "fr" ? "fr" : "en";
  const dict = SEARCH_SYNONYMS[langKey] || {};
  const expanded = new Set();

  rawTerms.forEach(t => {
    if (!t) return;
    expanded.add(t);
    if (dict[t]) dict[t].forEach(x => expanded.add(normalize(x)));
    Object.values(dict).forEach(arr => {
      if ((arr || []).map(normalize).includes(t)) {
        (arr || []).forEach(x => expanded.add(normalize(x)));
      }
    });
  });

  return Array.from(expanded).filter(Boolean);
}

function scoreSignalForQuery(signal, rawQuery) {
  const q = normalize(rawQuery);
  if (!q) return { score: 0, matchedAll: false };

  const rawTerms = q.split(" ").filter(Boolean);
  const terms = expandQueryTerms(rawTerms);

  const fields = {
    problem: normalize(getSignalProblemText(signal)),
    hypothesis: normalize(getSignalHypothesisText(signal)),
    action: normalize(getSignalPrimaryActionText(signal)),
    metrics: normalize(getMetricsTextForSearch(signal)),
    category: normalize(getSignalCategoryText(signal))
  };

  let score = 0;
  let matchedTerms = 0;

  rawTerms.forEach(term => {
    const inProblem = fields.problem.includes(term);
    const inMetrics = fields.metrics.includes(term);
    const inAction = fields.action.includes(term);
    const inHypo = fields.hypothesis.includes(term);
    const inCat = fields.category.includes(term);

    if (inProblem) score += 8;
    if (inMetrics) score += 5;
    if (inAction) score += 3;
    if (inHypo) score += 2;
    if (inCat) score += 1;

    if (inProblem || inMetrics || inAction || inHypo || inCat) matchedTerms += 1;
  });

  terms.forEach(term => {
    if (rawTerms.includes(term)) return;
    if (fields.problem.includes(term)) score += 2;
    else if (fields.metrics.includes(term)) score += 1;
  });

  const matchedAll = rawTerms.length > 0 && matchedTerms === rawTerms.length;
  if (matchedAll) score += 6;

  return { score, matchedAll };
}


function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderList(list) {
  if (!problemList) return;
  problemList.innerHTML = "";

  if (!Array.isArray(list) || !list.length) {
    problemList.innerHTML = `
      <div class="card">
        <p class="paragraph"><strong>${escapeHtml(i18n.no_results || (currentLang === "fr" ? "Aucun résultat." : "No results."))}</strong></p>
        <p class="small">${escapeHtml(i18n.no_results_hint || (currentLang === "fr" ? "Essaie un autre mot-clé ou change de catégorie." : "Try another keyword or change the category."))}</p>
      </div>
    `;
  } else {
    list.forEach(signal => {
      const card = document.createElement("div");
      card.className = "card problem-card";
      const catText = getSignalCategoryText(signal);
      if (catText) card.setAttribute("data-category", catText);
      card.setAttribute("role", "button");
      card.tabIndex = 0;

      const favMark = isFav(signal.id) ? "★" : "☆";

      card.innerHTML = `
        <h3 class="problem-title">${escapeHtml(getSignalProblemText(signal))}</h3>
        <div class="problem-meta">
          <span class="badge">${escapeHtml(getSignalCategoryText(signal) || "—")}</span>
          <span class="small">${favMark}</span>
        </div>
      `;

      card.onclick = () => showDetail(signal);
      card.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") showDetail(signal);
      };

      problemList.appendChild(card);
    });
  }

  const q = normalize(searchInput?.value);
  const activeFilter = document.querySelector(".chip.is-active")?.dataset.filter || "all";

  if (countEl) {
    const labelSignals =
      i18n.signals_label || (currentLang === "fr" ? "signaux" : "signals");
    const labelFilter =
      i18n.filter_label || (currentLang === "fr" ? "Filtre" : "Filter");
    const labelSearch =
      i18n.search_label || (currentLang === "fr" ? "Recherche" : "Search");

    countEl.textContent =
      `${list.length} ${labelSignals} • ${labelFilter}: ${activeFilter}` +
      (q ? ` • ${labelSearch}: “${q}”` : "");
  }

  if (clearBtn) clearBtn.hidden = !q;
}

function showList() {
  if (detailView) detailView.hidden = true;
  if (listView) listView.hidden = false;
  currentSignal = null;
}

// -------- MODE NAVIGATION (Signals / Library / Guided) --------
let currentMode = "signals"; // "signals" | "library" | "guided"

function setNavActive(mode) {
  const all = [
    { mode: "signals", btn: navSignalsBtn },
    { mode: "library", btn: navLibraryBtn },
    { mode: "guided",  btn: navGuidedBtn  },
    { mode: "retro",   btn: navRetroBtn   }
  ];
  all.forEach(x => {
    if (!x.btn) return;
    x.btn.classList.toggle("is-active", x.mode === mode);
  });
}

function showMode(mode) {
  currentMode = mode;
  setNavActive(mode);

  // Views
  if (listView)    listView.hidden    = mode !== "signals";
  if (detailView)  detailView.hidden  = true;
  if (libraryView) libraryView.hidden = mode !== "library";
  if (guidedView)  guidedView.hidden  = mode !== "guided";
  if (retroView)   retroView.hidden   = mode !== "retro";

  // Search + filters are now inside list-view and hidden automatically with it

  // Keep accent reasonable
  if (mode !== "signals") applyAccentForFilter("all");

  if (mode === "signals") {
    // restore list
    showList();
    applyFilters();
  }
  if (mode === "library") {
    renderLibrary();
    renderPlan();
  }
  if (mode === "guided") {
    renderGuidedIntentPicker();
  }
  if (mode === "retro") {
    // nothing extra needed — view is self-contained
  }
}

if (navSignalsBtn) navSignalsBtn.addEventListener("click", () => showMode("signals"));
if (navLibraryBtn) navLibraryBtn.addEventListener("click", () => showMode("library"));
if (navGuidedBtn)  navGuidedBtn.addEventListener("click",  () => showMode("guided"));
if (navRetroBtn)   navRetroBtn.addEventListener("click",   () => showMode("retro"));

// -------- MODAL (pretty) --------

function renderIfNotMoving(metric) {
  const data = metric?.if_not_moving;
  if (!data) return "";

  const t = (fr, en) => (currentLang === "fr" ? fr : en);

  // Titles
  const meaningTitle = t("Ce que ça peut vouloir dire", "What it may mean");
  const checkTitle = t("Autres signaux à regarder", "Other signals to check");
  const actionsTitle = t("Actions à tester", "Actions to try");
  const primaryTitle = t("Action prioritaire (small win)", "Primary action (small win)");
  const secondaryTitle = t("Autres actions possibles", "Other actions you can try");
  const checkHint = t(
    "Si l'action ne suffit pas (ou si ça ne bouge pas), regarde aussi :",
    "If this doesn’t move (or the action isn’t enough), also check:"
  );

  const esc = (s) => escapeHtml(String(s ?? ""));

  const list = (items, ordered = false, extraClass = "") => {
    if (!Array.isArray(items) || !items.length) return `<p class="small">—</p>`;
    const tag = ordered ? "ol" : "ul";
    return `<${tag}${extraClass ? ` class="${extraClass}"` : ""}>` +
      items.map(x => `<li>${esc(x)}</li>`).join("") +
    `</${tag}>`;
  };

  const pills = (metricIds) => {
    if (!Array.isArray(metricIds) || !metricIds.length) return `<p class="small">—</p>`;
    return `<div class="pill-row">` + metricIds.map(id => {
      const m = metricsLibrary?.[id];
      const label = m?.name || id;
      return `<span class="pill" role="button" tabindex="0" data-metric-ref="${esc(id)}"><span class="dot"></span>${esc(label)}</span>`;
    }).join("") + `</div>`;
  };

  const actions = Array.isArray(data.try_actions) ? data.try_actions.filter(Boolean) : [];
  const primaryAction = actions.length ? actions[0] : null;
  const otherActions = actions.length > 1 ? actions.slice(1) : [];

  return `
    <div class="ifnm">
      <h4>${esc(meaningTitle)}</h4>
      ${list(data.meaning, true, "ifnm-ol")}

      <div class="ifnm-actions">
        <h4>${esc(actionsTitle)}</h4>

        ${primaryAction ? `
          <div class="primary-action">
            <div class="primary-action__kicker">👉 ${esc(primaryTitle)}</div>
            <div class="primary-action__text">${esc(primaryAction)}</div>
          </div>
        ` : `<p class="small">—</p>`}

        ${otherActions.length ? `
          <div class="secondary-actions">
            <div class="secondary-actions__kicker">${esc(secondaryTitle)}</div>
            ${list(otherActions, false, "ifnm-ul")}
          </div>
        ` : ``}
      </div>

      <div class="ifnm-check">
        <h4>${esc(checkTitle)}</h4>
        <p class="small ifnm-hint">${esc(checkHint)}</p>
        ${pills(data.check_metrics)}
      </div>
    </div>
  `;
}

let ifNotMovingDelegationBound = false;

function bindIfNotMovingClicks() {
  if (!modalIfNotMoving || ifNotMovingDelegationBound) return;

  const openFromEl = (el) => {
    const ref = el?.getAttribute?.("data-metric-ref");
    const m = ref ? metricsLibrary?.[ref] : null;
    if (m) openMetricModal(m);
  };

  modalIfNotMoving.addEventListener("click", (e) => {
    const el = e.target.closest?.("[data-metric-ref]");
    if (!el) return;
    openFromEl(el);
  });

  modalIfNotMoving.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest?.("[data-metric-ref]");
    if (!el) return;
    e.preventDefault();
    openFromEl(el);
  });

  ifNotMovingDelegationBound = true;
}

function openMetricModal(metric) {
  if (!metricModal || !modalOverlay) return;

  currentMetricForAI = metric || null;
  const esc = (s) => escapeHtml(String(s ?? ""));
  const t = (fr, en) => currentLang === "fr" ? fr : en;

  // --- Title ---
  if (modalTitle) modalTitle.textContent = metric?.name || (i18n.metric || "Metric");

  // --- Dimension + Category badges ---
  if (modalMetaBadges) {
    const dim = metricsDimensions.find(d => d.id === metric?.dimension);
    const cat = metricsCategories.find(c => c.id === metric?.category);
    let badges = "";
    if (dim) badges += `<span class="badge badge-dim">${esc(dim.label)}</span>`;
    if (cat) badges += `<span class="badge badge-cat">${esc(cat.label)}</span>`;
    modalMetaBadges.innerHTML = badges;
  }

  // --- Core fields ---
  if (modalDefinition) modalDefinition.textContent = metric?.definition || "—";
  if (modalOutcome)    modalOutcome.textContent    = metric?.target_outcome || "—";
  if (modalImpact)     modalImpact.textContent     = metric?.expected_impact || "—";

  // --- Usage note ---
  if (modalUsageWrap && modalUsageEl) {
    const note = (metric?.usage_note || "").trim();
    modalUsageEl.textContent = note;
    modalUsageWrap.hidden = !note;
  }

  // --- Anti-patterns ---
  if (modalAntipWrap && modalAntipEl) {
    const ap = Array.isArray(metric?.antipatterns) ? metric.antipatterns.filter(Boolean) : [];
    if (ap.length) {
      modalAntipEl.innerHTML = `<ul class="bullets">${ap.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
      modalAntipWrap.hidden = false;
    } else {
      modalAntipEl.innerHTML = "";
      modalAntipWrap.hidden = true;
    }
  }

  // --- If it doesn't move ---
  if (modalIfNotMoving) {
    const html = renderIfNotMoving(metric);
    modalIfNotMoving.innerHTML = "";
    modalIfNotMoving.offsetHeight; // reflow
    modalIfNotMoving.innerHTML = html && html.trim().length ? html : '<p class="small">—</p>';
    try { modalIfNotMoving.scrollTop = 0; } catch (e) {}
    bindIfNotMovingClicks();
  }

  // --- SEO page link ---
  if (modalSeoLink && metric?.id) {
    modalSeoLink.href = `./metrics/${encodeURIComponent(metric.id)}.html`;
    modalSeoLink.hidden = false;
  } else if (modalSeoLink) {
    modalSeoLink.hidden = true;
  }

  modalOverlay.hidden = false;
  metricModal.hidden = false;

  try {
    metricModal.scrollTop = 0;
    const inner = metricModal.querySelector?.(".modal-content");
    if (inner) inner.scrollTop = 0;
  } catch (e) {}

  document.body.style.overflow = "hidden";
}

function closeMetricModal() {
  if (!metricModal || !modalOverlay) return;

  metricModal.hidden = true;
  modalOverlay.hidden = true;
  document.body.style.overflow = "";
}

if (modalOverlay) modalOverlay.addEventListener("click", closeMetricModal);
if (modalClose) modalClose.addEventListener("click", closeMetricModal);
if (modalOk) modalOk.addEventListener("click", closeMetricModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && metricModal && !metricModal.hidden) {
    closeMetricModal();
  }
});
// --------------------------------

// -------- Ask AI V2 (no backend) --------
// Opens ChatGPT with prefilled prompt (or copies prompt if popup is blocked)
function buildAiPrompt() {
  const lang = currentLang || "en";
  const problem = getSignalProblemText(currentSignal) || "";
  const metric = currentMetricForAI || {};

  const instructionFR =
`Tu es un coach agile senior. Aide-moi à utiliser cette métrique de façon saine (signal, pas objectif).
Contexte :
- Problème d’équipe : ${problem || "(non spécifié)"}
- Métrique : ${metric.name || "(non spécifié)"}
- Définition : ${metric.definition || "—"}
- Résultat ciblé : ${metric.target_outcome || "—"}
- Impact attendu : ${metric.expected_impact || "—"}

- Et si ça ne bouge pas ?
  - Ce que ça peut vouloir dire : ${metric.if_not_moving?.meaning?.join(' | ') || '—'}
  - Autres signaux : ${metric.if_not_moving?.check_metrics?.map(id => (metricsLibrary[id]?.name || id)).join(' | ') || '—'}
  - Actions à tester : ${metric.if_not_moving?.try_actions?.join(' | ') || '—'}

Je veux :
1) Une explication simple en 5 lignes (niveau Scrum Master débutant).
2) 3 façons concrètes de la mesurer (outils / données / fréquence).
3) 3 pièges / anti-patterns (Goodhart, vanity metrics, etc.).
4) 3 actions concrètes à tester sur 2 sprints + comment vérifier si ça marche.
5) Une version “message Slack” (5 lignes) pour l’équipe.
Réponds en français.`;

  const instructionEN =
`You are a senior Agile coach. Help me use this metric in a healthy way (signal, not a target).
Context:
- Team problem: ${problem || "(not specified)"}
- Metric: ${metric.name || "(not specified)"}
- Definition: ${metric.definition || "—"}
- Target outcome: ${metric.target_outcome || "—"}
- Expected impact: ${metric.expected_impact || "—"}

- If it doesn't move:
  - What it may mean: ${metric.if_not_moving?.meaning?.join(' | ') || '—'}
  - Other signals: ${metric.if_not_moving?.check_metrics?.map(id => (metricsLibrary[id]?.name || id)).join(' | ') || '—'}
  - Actions to try: ${metric.if_not_moving?.try_actions?.join(' | ') || '—'}

I want:
1) A simple explanation in 5 lines (beginner Scrum Master level).
2) 3 concrete ways to measure it (tools / data / frequency).
3) 3 pitfalls / anti-patterns (Goodhart, vanity metrics, etc.).
4) 3 practical experiments to try for 2 sprints + how to validate success.
5) A “Slack message” version (5 lines) for the team.
Answer in English.`;

  return lang === "fr" ? instructionFR : instructionEN;
}

async function openAskAI() {
  // Need a metric context; otherwise do nothing
  if (!currentMetricForAI) {
    alert(currentLang === "fr"
      ? "Ouvre d’abord une métrique (clique sur une métrique)."
      : "Open a metric first (tap a metric)."
    );
    return;
  }

  const prompt = buildAiPrompt();

  // Some browsers accept ?q=... (best-effort). If blocked, we copy to clipboard.
  const url = "https://chat.openai.com/?q=" + encodeURIComponent(prompt);
  const win = window.open(url, "_blank");

  if (!win) {
    try {
      await navigator.clipboard.writeText(prompt);
      alert(currentLang === "fr"
        ? "Le prompt a été copié. Colle-le dans ChatGPT."
        : "Prompt copied. Paste it into ChatGPT."
      );
    } catch (e) {
      // worst case: show prompt so the user can copy manually
      alert(prompt);
    }
  }
}

if (askAiBtn) {
  askAiBtn.addEventListener("click", openAskAI);
}
// --------------------------------


function renderWorkshopsForSignal(signal) {
  if (!workshopsSection || !workshopsList) return;

  const refs = signal?.workshop_refs;
  if (!Array.isArray(refs) || refs.length === 0) {
    workshopsSection.hidden = true;
    workshopsList.innerHTML = "";
    return;
  }

  const titleEl = workshopsSection.querySelector("h3");
  if (titleEl) {
    // Optional i18n key if you add it later
    const label = i18n.workshops_label || (currentLang === "fr" ? "🎯 Ateliers recommandés" : "🎯 Recommended workshops");
    titleEl.textContent = label;
  }

  workshopsList.innerHTML = "";

  refs.forEach(ref => {
    const w = workshopsLibrary?.[ref];
    if (!w) return;

    const card = document.createElement("div");
    card.className = "workshop-card";

    const metaParts = [];
    if (w.duration_min != null) metaParts.push(`${w.duration_min} min`);
    if (w.difficulty) metaParts.push(w.difficulty);
    if (w.group_size) metaParts.push(w.group_size);

    const meta = metaParts.length ? ` <span class="small">(${escapeHtml(metaParts.join(" · "))})</span>` : "";

    const desc = w.description_short ? `<p class="small">${escapeHtml(w.description_short)}</p>` : "";
    const url = w.url || "https://coach-agile.com/";

    const linkLabel = currentLang === "fr" ? "Voir l’atelier →" : "Open workshop →";

    card.innerHTML = `
      <div class="workshop-card__head">
        <h4 class="workshop-card__title">${escapeHtml(w.name || ref)}${meta}</h4>
      </div>
      ${desc}
      <a class="workshop-card__link" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(linkLabel)}</a>
    `;

    workshopsList.appendChild(card);
  });

  // If none resolved (bad refs), hide
  workshopsSection.hidden = workshopsList.children.length === 0;
}



function renderActionsToTestForSignal(signal) {
  if (!actionsToTestUl) return;

  const actions = normalizeActionsToTest(signal);

  // Always reset
  actionsToTestUl.innerHTML = "";

  if (!Array.isArray(actions) || actions.length === 0) {
    // Hide if you want; keeping empty is safe even if CSS/HTML doesn't support hidden
    actionsToTestUl.hidden = true;
    return;
  }

  actionsToTestUl.hidden = false;

  actions.forEach(a => {
    const li = document.createElement("li");
    li.className = "action-item";

    const intent = a?.intent ? escapeHtml(deepText(a.intent)) : "";
    const label = escapeHtml(deepText(a?.label || ""));

    li.innerHTML = intent
      ? `<span class="action-intent">${intent}</span> ${label}`
      : `${label}`;

    actionsToTestUl.appendChild(li);
  });
}

function showDetail(signal) {
  currentSignal = signal;

  if (listView) listView.hidden = true;
  if (detailView) {
    detailView.hidden = false;
    const catText = getSignalCategoryText(signal);
    if (catText) detailView.setAttribute("data-category", catText);
  }

  if (problemTitle) problemTitle.textContent = getSignalProblemText(signal);
  if (categoryBadge) categoryBadge.textContent = getSignalCategoryText(signal) || "—";
  if (hypothesisP) hypothesisP.textContent = getSignalHypothesisText(signal) || "";
  if (actionP) actionP.textContent = getSignalPrimaryActionText(signal) || "";
  renderActionsToTestForSignal(signal);

  if (metricsUl) metricsUl.innerHTML = "";

  (getMetricEntriesForSignal(signal) || []).forEach((mEntry, index) => {
    const li = document.createElement("li");
    li.textContent = mEntry.label;

    const ref = mEntry.ref || signal.metric_refs?.[index];
    const metricObj = ref ? metricsLibrary[ref] : null;

    if (metricObj) {
      li.style.cursor = "pointer";
      li.style.textDecoration = "underline dotted";
      li.title = i18n.metric_tip_title || (currentLang === "fr"
        ? "Touchez pour voir définition & impact"
        : "Tap to see definition & impact"
      );
      li.onclick = () => openMetricModal(metricObj);
    }

    metricsUl.appendChild(li);
  });

  renderWorkshopsForSignal(signal);

  // Wire "Préparer une rétro" CTA
  const retroCta = document.getElementById("detail-retro-btn");
  if (retroCta) {
    retroCta.onclick = () => showRetroFromSignal(signal);
  }

  setFavButton(signal.id);
}

function applyFilters() {
  const rawQ = (searchInput?.value || "");
  const activeFilter = document.querySelector(".chip.is-active")?.dataset.filter || "all";

  const scored = allSignals.map(s => {
    const { score } = scoreSignalForQuery(s, rawQ);
    return { s, score };
  });

  filteredSignals = scored
    .filter(({ s, score }) => {
      const matchesText = !normalize(rawQ) || score > 0;

      const matchesCategory =
        (activeFilter === "all") || (normalize(getSignalCategoryText(s)) === normalize(activeFilter));

      return matchesText && matchesCategory;
    })
    .sort((a, b) => {
      const favDiff = Number(isFav(b.s.id)) - Number(isFav(a.s.id));
      if (favDiff !== 0) return favDiff;
      const scoreDiff = (b.score || 0) - (a.score || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (a.s.id || 0) - (b.s.id || 0);
    })
    .map(({ s }) => s);

  renderList(filteredSignals);
}

// -------------------------------
// Library view
// -------------------------------

function populateLibraryFilters() {
  if (!dimensionFilterEl || !categoryFilterEl) return;

  // Dimensions
  if (dimensionFilterEl.options.length <= 1) {
    metricsDimensions.forEach(d => {
      const opt = document.createElement("option");
      opt.value = d.id;
      opt.textContent = d.label || d.id;
      dimensionFilterEl.appendChild(opt);
    });
  }

  // Categories (we fill all, and we’ll narrow down dynamically)
  if (categoryFilterEl.options.length <= 1) {
    metricsCategories.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.setAttribute("data-dimension", c.dimension || "");
      opt.textContent = c.label || c.id;
      categoryFilterEl.appendChild(opt);
    });
  }
}

function syncCategoryOptionsToDimension(selectedDimension) {
  if (!categoryFilterEl) return;
  const dim = selectedDimension || (dimensionFilterEl?.value || "all");

  [...categoryFilterEl.options].forEach(opt => {
    if (opt.value === "all") return;
    const optDim = opt.getAttribute("data-dimension") || "";
    opt.hidden = (dim !== "all" && optDim !== dim);
  });

  // If current category is no longer visible, reset
  const selectedOpt = categoryFilterEl.options[categoryFilterEl.selectedIndex];
  if (selectedOpt && selectedOpt.hidden) categoryFilterEl.value = "all";
}

function renderLibrary() {
  if (!metricListEl) return;

  populateLibraryFilters();
  syncCategoryOptionsToDimension(dimensionFilterEl?.value || "all");

  const q = normalize(metricSearchInput?.value || "");
  const dim = dimensionFilterEl?.value || "all";
  const cat = categoryFilterEl?.value || "all";
  const onlyFavs = !!onlyMetricFavsEl?.checked;
  const onlyPlan = !!onlyInPlanEl?.checked;

  const dimLabel = (id) => metricsDimensions.find(x => x.id === id)?.label || id;
  const catLabel = (id) => metricsCategories.find(x => x.id === id)?.label || id;

  const list = metricsList
    .filter(m => {
      if (!m || !m.id) return false;
      if (dim !== "all" && m.dimension !== dim) return false;
      if (cat !== "all" && m.category !== cat) return false;
      if (onlyFavs && !isMetricFav(m.id)) return false;
      if (onlyPlan && !isInPlan(m.id)) return false;

      if (!q) return true;
      const blob = normalize(`${m.name || ""} ${m.definition || ""} ${m.id || ""}`);
      return blob.includes(q);
    })
    .sort((a, b) => {
      const favDiff = Number(isMetricFav(b.id)) - Number(isMetricFav(a.id));
      if (favDiff !== 0) return favDiff;
      const planDiff = Number(isInPlan(b.id)) - Number(isInPlan(a.id));
      if (planDiff !== 0) return planDiff;
      return (a.name || a.id).localeCompare(b.name || b.id);
    });

  metricListEl.innerHTML = "";

  if (!list.length) {
    metricListEl.innerHTML = `
      <div class="card">
        <p class="paragraph"><strong>${escapeHtml(currentLang === "fr" ? "Aucune métrique." : "No metrics.")}</strong></p>
        <p class="small">${escapeHtml(currentLang === "fr" ? "Essaie une autre recherche ou change tes filtres." : "Try another search or change your filters.")}</p>
      </div>
    `;
  } else {
    list.forEach(m => {
      const card = document.createElement("div");
      card.className = "card problem-card metric-card";

      const favMark = isMetricFav(m.id) ? "★" : "☆";
      const inPlanMark = isInPlan(m.id) ? (currentLang === "fr" ? "✓ Plan" : "✓ Plan") : "";

      card.innerHTML = `
        <h3 class="problem-title">${escapeHtml(m.name || m.id)}</h3>
        <div class="problem-meta">
          <span class="badge">${escapeHtml(dimLabel(m.dimension || "—"))}</span>
          <span class="badge">${escapeHtml(catLabel(m.category || "—"))}</span>
          <span class="small">${favMark}</span>
        </div>
        ${inPlanMark ? `<div class="small" style="margin-top:6px; color: var(--muted)">${escapeHtml(inPlanMark)}</div>` : ""}
        <div class="card-actions">
          <button class="small-btn" data-metric-open="${escapeHtml(m.id)}" type="button">${escapeHtml(currentLang === "fr" ? "Ouvrir" : "Open")}</button>
          <button class="small-btn" data-metric-fav="${escapeHtml(m.id)}" type="button">${escapeHtml(currentLang === "fr" ? "Favori" : "Favorite")}</button>
          <button class="small-btn primary" data-metric-plan="${escapeHtml(m.id)}" type="button">${escapeHtml(currentLang === "fr" ? "Ajouter au plan" : "Add to plan")}</button>
        </div>
      `;

      metricListEl.appendChild(card);
    });
  }

  if (libraryCountEl) {
    const label = currentLang === "fr" ? "métriques" : "metrics";
    libraryCountEl.textContent = `${list.length} ${label}`;
  }

  if (clearMetricSearchBtn) clearMetricSearchBtn.hidden = !q;
}

function toggleMetricFav(id) {
  const key = String(id);
  if (metricFavs.has(key)) metricFavs.delete(key);
  else metricFavs.add(key);
  saveMetricFavs();
}

function addToPlan(id) {
  const key = String(id);
  if (isInPlan(key)) return;
  measurementPlan.push({ id: key, added_at: new Date().toISOString() });
  savePlan();
}

function removeFromPlan(id) {
  const key = String(id);
  measurementPlan = measurementPlan.filter(x => String(x?.id) !== key);
  savePlan();
}

function renderPlan() {
  if (!planListEl) return;
  const items = measurementPlan.slice().reverse();
  planListEl.innerHTML = "";

  if (!items.length) {
    planListEl.innerHTML = `<p class="small">${escapeHtml(currentLang === "fr" ? "Ajoute quelques métriques pour constituer ton plan de mesure." : "Add a few metrics to build your measurement plan.")}</p>`;
    return;
  }

  items.forEach(x => {
    const m = metricsLibrary?.[x.id];
    const row = document.createElement("div");
    row.className = "plan-item";
    row.innerHTML = `
      <div>
        <div style="font-weight:800">${escapeHtml(m?.name || x.id)}</div>
        <div class="small">${escapeHtml(currentLang === "fr" ? "Ajouté" : "Added")}: ${escapeHtml((x.added_at || "").slice(0,10))}</div>
      </div>
      <div class="card-actions" style="margin:0">
        <button class="small-btn" data-plan-open="${escapeHtml(x.id)}" type="button">${escapeHtml(currentLang === "fr" ? "Ouvrir" : "Open")}</button>
        <button class="small-btn" data-plan-remove="${escapeHtml(x.id)}" type="button">${escapeHtml(currentLang === "fr" ? "Retirer" : "Remove")}</button>
      </div>
    `;
    planListEl.appendChild(row);
  });
}

// Library UI events (delegation)
if (metricListEl) {
  metricListEl.addEventListener("click", (e) => {
    const openId = e.target.closest?.("[data-metric-open]")?.getAttribute?.("data-metric-open");
    const favId = e.target.closest?.("[data-metric-fav]")?.getAttribute?.("data-metric-fav");
    const planId = e.target.closest?.("[data-metric-plan]")?.getAttribute?.("data-metric-plan");

    if (openId) {
      const m = metricsLibrary?.[openId];
      if (m) openMetricModal(m);
      return;
    }
    if (favId) {
      toggleMetricFav(favId);
      renderLibrary();
      return;
    }
    if (planId) {
      addToPlan(planId);
      renderPlan();
      renderLibrary();
    }
  });
}

if (metricSearchInput) metricSearchInput.addEventListener("input", renderLibrary);
if (clearMetricSearchBtn) clearMetricSearchBtn.addEventListener("click", () => {
  if (!metricSearchInput) return;
  metricSearchInput.value = "";
  renderLibrary();
  metricSearchInput.focus();
});

if (dimensionFilterEl) dimensionFilterEl.addEventListener("change", () => {
  syncCategoryOptionsToDimension(dimensionFilterEl.value);
  renderLibrary();
});
if (categoryFilterEl) categoryFilterEl.addEventListener("change", renderLibrary);
if (onlyMetricFavsEl) onlyMetricFavsEl.addEventListener("change", renderLibrary);
if (onlyInPlanEl) onlyInPlanEl.addEventListener("change", renderLibrary);

if (planClearBtn) planClearBtn.addEventListener("click", () => {
  measurementPlan = [];
  savePlan();
  renderPlan();
  renderLibrary();
});

if (planListEl) {
  planListEl.addEventListener("click", (e) => {
    const openId = e.target.closest?.("[data-plan-open]")?.getAttribute?.("data-plan-open");
    const removeId = e.target.closest?.("[data-plan-remove]")?.getAttribute?.("data-plan-remove");
    if (openId) {
      const m = metricsLibrary?.[openId];
      if (m) openMetricModal(m);
      return;
    }
    if (removeId) {
      removeFromPlan(removeId);
      renderPlan();
      renderLibrary();
    }
  });
}

// -------------------------------
// Guided view
// -------------------------------

function resetGuided() {
  if (!guidedStepEl) return;
  guidedStepEl.hidden = true;
  guidedStepEl.innerHTML = "";
}

function metricPills(ids) {
  const esc = (s) => escapeHtml(String(s ?? ""));
  const unique = [...new Set((ids || []).filter(Boolean))].slice(0, 3);
  if (!unique.length) return `<p class="small">—</p>`;
  return `<div class="pill-row">` + unique.map(id => {
    const m = metricsLibrary?.[id];
    const label = m?.name || id;
    return `<span class="pill" role="button" tabindex="0" data-guided-metric="${esc(id)}"><span class="dot"></span>${esc(label)}</span>`;
  }).join("") + `</div>`;
}

function renderMiniPlan({ title, metricIds = [], actions = [], follow = [] }) {
  if (!guidedStepEl) return;
  const esc = (s) => escapeHtml(String(s ?? ""));
  guidedStepEl.hidden = false;

  const actionLis = (actions || []).filter(Boolean).slice(0, 2).map(a => `<li>${esc(a)}</li>`).join("");
  const followLis = (follow || []).filter(Boolean).map(a => `<li>${esc(a)}</li>`).join("");

  guidedStepEl.innerHTML = `
    <div class="guided-kicker">Mini plan</div>
    <h3 style="margin:6px 0 8px">${esc(title)}</h3>

    <div class="guided-grid">
      <div>
        <div class="guided-kicker">3 métriques recommandées</div>
        ${metricPills(metricIds)}
        <div style="margin-top:10px">
          <button class="small-btn primary" id="guided-add-to-plan" type="button">${esc(currentLang === "fr" ? "Ajouter ces métriques à mon plan" : "Add these metrics to my plan")}</button>
        </div>
      </div>

      <div class="guided-actions">
        <div>
          <div class="guided-kicker">2 actions</div>
          <ul class="bullets" style="margin-top:8px">${actionLis || `<li>—</li>`}</ul>
        </div>
      </div>
    </div>

    <div class="guided-follow">
      <div class="guided-kicker">Suivi sprint+1</div>
      <ul class="bullets" style="margin-top:8px">${followLis || `<li>${esc(currentLang === "fr" ? "À la fin du prochain sprint, regarde la tendance (pas le chiffre) + décide : continuer / ajuster / arrêter." : "At the end of the next sprint, look at the trend (not the number) and decide: continue / adjust / stop.")}</li>`}</ul>
    </div>
  `;

  // pill clicks
  guidedStepEl.querySelectorAll("[data-guided-metric]").forEach(el => {
    el.addEventListener("click", () => {
      const id = el.getAttribute("data-guided-metric");
      const m = metricsLibrary?.[id];
      if (m) openMetricModal(m);
    });
  });

  const addBtn = guidedStepEl.querySelector("#guided-add-to-plan");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      (metricIds || []).slice(0, 3).forEach(id => addToPlan(id));
      renderPlan();
      if (navLibraryBtn) {
        showMode("library");
        // Pre-fill search with something helpful
        if (metricSearchInput) metricSearchInput.value = "";
        renderLibrary();
      }
    });
  }
}

function pickSignalMetrics(signal) {
  // v3: metrics as objects {ref,label}
  const v3 = Array.isArray(signal?.metrics) ? signal.metrics : [];
  if (v3.length && typeof v3[0] === "object") {
    const refs = v3.map(x => x?.ref).filter(Boolean);
    if (refs.length) return refs.slice(0, 3);
  }

  // Prefer metric_refs (legacy), fall back to matching by name
  const refs = Array.isArray(signal?.metric_refs) ? signal.metric_refs.filter(Boolean) : [];
  if (refs.length) return refs.slice(0, 3);

  const labels = Array.isArray(signal?.metrics) ? signal.metrics : [];
  const labelNormToId = (label) => {
    const n = normalize(deepText(label));
    const match = metricsList.find(m => normalize(m.name) === n);
    return match?.id;
  };
  return labels.map(labelNormToId).filter(Boolean).slice(0, 3);
}

function buildGuidedFromSignal(signal) {
  if (!signal) return;
  const metricIds = pickSignalMetrics(signal);

  // Collect up to 2 concrete actions (string) from multiple possible shapes
  const actions = [];
  const pushAction = (v) => {
    const txt = deepText(v);
    if (!txt) return;
    if (!actions.includes(txt)) actions.push(txt);
  };

  // Legacy single action
  pushAction(signal.action);

  // Legacy actions_to_test can be strings OR objects (sometimes {label,intent})
  if (Array.isArray(signal.actions_to_test)) {
    signal.actions_to_test.forEach(a => {
      // If a is {label:...} prefer label, else deepText handles it
      if (a && typeof a === "object" && "label" in a) pushAction(a.label);
      else pushAction(a);
    });
  }

  // v3 actions: [{title:{fr/en or label}, ...}]
  if (Array.isArray(signal.actions)) {
    signal.actions.forEach(a => {
      if (a && typeof a === "object" && "title" in a) pushAction(a.title);
      else pushAction(a);
    });
  }

  // If still missing 2nd action, fallback from first metric card
  if (actions.length < 2) {
    const firstMetric = metricsLibrary?.[metricIds[0]];
    const alt = firstMetric?.if_not_moving?.try_actions?.[0];
    pushAction(alt);
  }

  const follow = [
    currentLang === "fr"
      ? "À la fin du sprint suivant : compare la tendance avant/après (graph simple), et note 1 apprentissage."
      : "At the end of the next sprint: compare the before/after trend (simple chart), and write down 1 learning.",
    currentLang === "fr"
      ? "Si ça ne bouge pas : ouvre la fiche d’une métrique et utilise la section “If it doesn’t move”."
      : "If it doesn’t move: open a metric card and use the “If it doesn’t move” section."
  ];

  renderMiniPlan({
    title: getSignalProblemText(signal) || (currentLang === "fr" ? "Problème" : "Problem"),
    metricIds,
    actions: actions.slice(0, 2),
    follow
  });
}

function renderGuidedProblemPicker() {
  if (!guidedStepEl) return;
  guidedStepEl.hidden = false;

  const esc = (s) => escapeHtml(String(s ?? ""));
  const cards = allSignals.slice().sort((a,b) => (a.id||0) - (b.id||0)).slice(0, 30);

  guidedStepEl.innerHTML = `
    <div class="guided-kicker">Étape 1</div>
    <h3 style="margin:6px 0 8px">${esc(currentLang === "fr" ? "Quel problème constates-tu ?" : "What problem are you noticing?")}</h3>
    <p class="small">${esc(currentLang === "fr" ? "Choisis un signal, et je te propose un mini plan." : "Pick a signal and I’ll propose a mini plan.")}</p>
    <div class="guided-grid" id="guided-problem-list"></div>
  `;

  const host = guidedStepEl.querySelector("#guided-problem-list");
  if (!host) return;
  cards.forEach(s => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "small-btn";
    b.style.textAlign = "left";
    b.textContent = `${s.id}. ${getSignalProblemText(s)}`;
    b.addEventListener("click", () => buildGuidedFromSignal(s));
    host.appendChild(b);
  });
}

// Fallback for guided landing (now unused but kept for safety)
function renderGuidedLanding() {
  renderGuidedIntentPicker();
}

function renderGuidedIntentPicker() {
  if (!guidedStepEl) return;
  guidedStepEl.hidden = false;

  const esc = (s) => escapeHtml(String(s ?? ""));

  // If intentions are not loaded yet, show a lightweight loading state and fetch them.
  const useIntentions = (items) => {
    const intents = Array.isArray(items) ? items : [];
    if (!intents.length) {
      guidedStepEl.innerHTML = `
        <div class="guided-kicker">${esc(currentLang === "fr" ? "Intentions" : "Intentions")}</div>
        <h3 style="margin:6px 0 8px">${esc(currentLang === "fr" ? "Quelle est ton intention ?" : "What is your intention?")}</h3>
        <p class="muted" style="margin:0">${esc(currentLang === "fr"
          ? "Aucune intention n’est disponible pour le moment. Vérifie que intentions-library.json est présent."
          : "No intentions available yet. Make sure intentions-library.json is present.")}</p>
      `;
      return;
    }

    // Render buttons
    guidedStepEl.innerHTML = `
      <div class="guided-kicker">${esc(currentLang === "fr" ? "Intentions" : "Intentions")}</div>
      <h3 style="margin:6px 0 8px">${esc(currentLang === "fr" ? "Quelle est ton intention ?" : "What is your intention?")}</h3>
      <p class="muted" style="margin:0 0 10px">${esc(currentLang === "fr"
        ? "Choisis une intention : je te propose ensuite 3 métriques pour démarrer."
        : "Pick an intention: I’ll suggest 3 starter metrics.")}</p>
      <div class="grid" id="guided-intent-grid" style="margin-top:12px"></div>
    `;

    const grid = guidedStepEl.querySelector("#guided-intent-grid");

    // Sort by group order then label (stable UX)
    const labelFor = (it) => (currentLang === "fr" ? (it.label_fr || it.label_en || it.id) : (it.label_en || it.label_fr || it.id));
    const groupLabelFor = (it) => {
      const groupId = it.group_fr || it.group_en || it.group || "";
      // Look up readable label from intentionsGroups
      const groupDef = intentionsGroups.find(g => g.id === groupId);
      if (groupDef) return currentLang === "fr" ? (groupDef.label_fr || groupDef.label_en || groupId) : (groupDef.label_en || groupDef.label_fr || groupId);
      return groupId;
    };
    // For sort ordering, use group.order if available
    const groupOrderFor = (it) => {
      const groupId = it.group_fr || it.group_en || it.group || "";
      const groupDef = intentionsGroups.find(g => g.id === groupId);
      return groupDef ? (groupDef.order ?? 99) : 99;
    };
    const groupFor = (it) => groupLabelFor(it);

    const sorted = intents.slice().sort((a,b) => {
      const oa = groupOrderFor(a);
      const ob = groupOrderFor(b);
      if (oa !== ob) return oa - ob;
      // Within same group, sort by intention order if present, then label
      const ia = a.order ?? 99;
      const ib = b.order ?? 99;
      if (ia !== ib) return ia - ib;
      const la = labelFor(a).toLowerCase();
      const lb = labelFor(b).toLowerCase();
      return la.localeCompare(lb);
    });

    let lastGroup = null;
    sorted.forEach(it => {
      const g = groupFor(it);
      if (g && g !== lastGroup) {
        const h = document.createElement("div");
        h.className = "muted";
        h.style.margin = "10px 0 0";
        h.style.fontWeight = "600";
        h.style.gridColumn = "1 / -1";
        h.textContent = g;
        grid.appendChild(h);
        lastGroup = g;
      }

      const btn = document.createElement("div");
      btn.className = "card problem-card guided-intent-card";
      btn.setAttribute("role","button");
      btn.tabIndex = 0;
      btn.innerHTML = `<div class="problem-title">${esc(labelFor(it))}</div>`;
      btn.addEventListener("click", () => {
        const metricIds = (it.recommended_metric_refs || []).filter(Boolean).slice(0, 3);

        // Actions: prefer explicit actions on the intention, otherwise fallback from metrics "if_not_moving.try_actions"
        const intentActions = (currentLang === "fr"
          ? (it.actions_fr || it.actions || [])
          : (it.actions_en || it.actions || [])
        );

        const fallbackActions = metricIds.flatMap(id => {
          const m = metricsLibrary?.[id];
          const arr = m?.if_not_moving?.try_actions;
          return Array.isArray(arr) ? arr : [];
        });

        const actions = (Array.isArray(intentActions) && intentActions.length ? intentActions : fallbackActions)
          .filter(Boolean)
          .slice(0, 2);

        // Follow-up (Sprint+1): optional in intentions library
        const intentFollow = (currentLang === "fr"
          ? (it.follow_fr || it.follow || [])
          : (it.follow_en || it.follow || [])
        );

        const follow = (Array.isArray(intentFollow) ? intentFollow : []).filter(Boolean).slice(0, 3);

        renderMiniPlan({
          title: labelFor(it),
          metricIds,
          actions,
          follow
        });
      });

      btn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          btn.click();
        }
      });
      grid.appendChild(btn);
    });
  };

  // Use cached intentions if available
  if (Array.isArray(intentionsList) && intentionsList.length) {
    useIntentions(intentionsList);
    return;
  }

  // Otherwise fetch now (non-blocking, but we render immediately after)
  guidedStepEl.innerHTML = `
    <div class="guided-kicker">${esc(currentLang === "fr" ? "Étape 1" : "Step 1")}</div>
    <h3 style="margin:6px 0 8px">${esc(currentLang === "fr" ? "Quelle est ton intention ?" : "What is your intention?")}</h3>
    <p class="muted" style="margin:0">${esc(currentLang === "fr" ? "Chargement des intentions…" : "Loading intentions…")}</p>
  `;

  fetch("intentions-library.json", { cache: "no-store" })
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status} on intentions-library.json`);
      return res.json();
    })
    .then(lib => {
      const intents = Array.isArray(lib.intentions) ? lib.intentions : [];
      // Cache
      intentionsList = intents;
      intentionsLibrary = {};
      intents.forEach(it => {
        if (it && it.id) intentionsLibrary[it.id] = it;
      });

      useIntentions(intentionsList);
    })
    .catch(err => {
      console.warn("intentions-library.json not loaded:", err);
      guidedStepEl.innerHTML = `
        <div class="guided-kicker">${esc(currentLang === "fr" ? "Étape 1" : "Step 1")}</div>
        <h3 style="margin:6px 0 8px">${esc(currentLang === "fr" ? "Quelle est ton intention ?" : "What is your intention?")}</h3>
        <p class="muted" style="margin:0">${esc(currentLang === "fr"
          ? "Impossible de charger intentions-library.json. Vérifie le fichier et l’URL."
          : "Could not load intentions-library.json. Check the file and URL.")}</p>
      `;
    });
}

function renderGuidedMetricPicker() {
  if (!guidedStepEl) return;
  guidedStepEl.hidden = false;
  const esc = (s) => escapeHtml(String(s ?? ""));

  guidedStepEl.innerHTML = `
    <div class="guided-kicker">Étape 1</div>
    <h3 style="margin:6px 0 8px">${esc(currentLang === "fr" ? "Tu pars d’une métrique : laquelle ?" : "Start from a metric: which one?")}</h3>
    <input id="guided-metric-search" type="text" placeholder="${esc(currentLang === "fr" ? "Ex: Cycle Time" : "E.g. Cycle Time")}" style="width:100%; padding:12px 14px; border-radius:14px; border:1px solid rgba(0,0,0,0.10)" />
    <div class="guided-grid" id="guided-metric-results"></div>
  `;

  const input = guidedStepEl.querySelector("#guided-metric-search");
  const results = guidedStepEl.querySelector("#guided-metric-results");
  if (!input || !results) return;

  const render = () => {
    const q = normalize(input.value);
    results.innerHTML = "";
    const list = metricsList
      .filter(m => !q || normalize(`${m.name} ${m.definition} ${m.id}`).includes(q))
      .slice(0, 12);
    list.forEach(m => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "small-btn";
      b.style.textAlign = "left";
      b.textContent = m.name || m.id;
      b.addEventListener("click", () => {
        const relatedSignals = (metricToSignals?.[m.id] || []).slice(0, 3);
        const actions = [
          currentLang === "fr" ? "Choisis 1 décision que cette métrique doit éclairer (pas juste mesurer)." : "Pick 1 decision this metric should support (not just measure).",
          currentLang === "fr" ? "Ajoute une “check metric” pour éviter la vision tunnel." : "Add a check metric to avoid tunnel vision."
        ];
        const follow = [
          currentLang === "fr" ? "Sprint+1 : est-ce que la métrique t’a aidé à décider ? (oui/non + pourquoi)." : "Sprint+1: did this metric help you decide? (yes/no + why).",
          currentLang === "fr" ? "Si besoin : ouvre un signal lié pour un plan d’action." : "If needed: open a related signal for an action plan."
        ];

        renderMiniPlan({
          title: m.name || m.id,
          metricIds: [m.id, ...(m.if_not_moving?.check_metrics || []).slice(0, 2)],
          actions,
          follow
        });

        // Append related signals list below
        if (guidedStepEl) {
          const box = document.createElement("div");
          box.className = "guided-follow";
          box.innerHTML = `<div class="guided-kicker">${escapeHtml(currentLang === "fr" ? "Signaux associés" : "Related signals")}</div>` +
            (relatedSignals.length
              ? `<ul class="bullets" style="margin-top:8px">${relatedSignals.map(s => `<li><button type="button" class="link-btn" data-guided-signal="${escapeHtml(s.id)}">${escapeHtml(getSignalProblemText(s))}</button></li>`).join("")}</ul>`
              : `<p class="small" style="margin-top:8px">${escapeHtml(currentLang === "fr" ? "Aucun signal associé trouvé." : "No related signals found.")}</p>`);
          guidedStepEl.appendChild(box);

          box.querySelectorAll("[data-guided-signal]").forEach(btn => {
            btn.addEventListener("click", () => {
              const id = btn.getAttribute("data-guided-signal");
              const s = allSignals.find(x => String(x.id) === String(id));
              if (s) {
                showMode("signals");
                showDetail(s);
              }
            });
          });
        }
      });
      results.appendChild(b);
    });
  };

  input.addEventListener("input", render);
  render();
}

if (guidedEntryProblemBtn) guidedEntryProblemBtn.addEventListener("click", renderGuidedProblemPicker);
if (guidedEntryIntentBtn) guidedEntryIntentBtn.addEventListener("click", renderGuidedIntentPicker);
if (guidedEntryMetricBtn) guidedEntryMetricBtn.addEventListener("click", renderGuidedMetricPicker);

function setActiveChip(btn) {
  document.querySelectorAll(".chip").forEach(b => b.classList.remove("is-active"));
  btn.classList.add("is-active");
}

// UI events
if (searchInput) searchInput.addEventListener("input", applyFilters);

if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    if (!searchInput) return;
    searchInput.value = "";
    applyFilters();
    searchInput.focus();
  });
}

document.querySelectorAll(".chip").forEach(btn => {
  btn.addEventListener("click", () => {
    setActiveChip(btn);
    applyAccentForFilter(btn.dataset.filter || "all");
    applyFilters();
  });
});

// Initialize accent to match the currently active filter (defaults to "all")
applyAccentForFilter(document.querySelector(".chip.is-active")?.dataset.filter || "all");

if (backBtn) backBtn.addEventListener("click", showList);

if (favBtn) {
  favBtn.addEventListener("click", () => {
    if (!currentSignal) return;
    const id = String(currentSignal.id);

    if (favs.has(id)) favs.delete(id);
    else favs.add(id);

    saveFavs();
    setFavButton(id);

    applyFilters();
  });
}

// Lang switch events
document.querySelectorAll(".lang-switch button").forEach(btn => {
  btn.addEventListener("click", () => loadLang(btn.dataset.lang));
});

// Load signals (data.json)
fetch("data.json", { cache: "no-store" })
  .then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status} on data.json`);
    return res.json();
  })
  .then(data => {
    allSignals = Array.isArray(data) ? data : [];
    filteredSignals = allSignals.slice();

    // Rebuild inverse index for guided entry "by metric"
    metricToSignals = {};
    allSignals.forEach(s => {
      (s.metric_refs || []).forEach(ref => {
        if (!ref) return;
        metricToSignals[ref] = metricToSignals[ref] || [];
        metricToSignals[ref].push({ id: s.id, problem: getSignalProblemText(s), category: getSignalCategoryText(s) || s.category || "" });
      });
    });

    applyFilters();
  })
  .catch(err => {
    console.error("data.json load error", err);
    if (problemList) {
      problemList.innerHTML = `
        <div class="card">
          <p class="paragraph"><strong>${escapeHtml(i18n.data_error_title || (currentLang === "fr" ? "Impossible de charger data.json" : "Unable to load data.json"))}</strong></p>
          <p class="small">${escapeHtml(i18n.data_error_hint || (currentLang === "fr" ? "Vérifie que data.json est au même niveau que index.html." : "Make sure data.json is in the same folder as index.html."))}</p>
        </div>
      `;
    }
  });

// Load metrics library (metrics-library.json) (non-blocking)
fetch("metrics-library.json", { cache: "no-store" })
  .then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status} on metrics-library.json`);
    return res.json();
  })
  .then(lib => {
    const metrics = Array.isArray(lib.metrics) ? lib.metrics : [];
    const map = {};
    metrics.forEach(m => {
      if (m && m.id) map[m.id] = m;
    });
    metricsLibrary = map;
    metricsList = metrics;
    metricsDimensions = Array.isArray(lib.dimensions) ? lib.dimensions : [];
    metricsCategories = Array.isArray(lib.categories) ? lib.categories : [];

    // Build inverse index: metricId -> signals that reference it
    // (rebuilt again when signals load, but we can do a first pass here)
    metricToSignals = {};
    (allSignals || []).forEach(s => {
      (s.metric_refs || []).forEach(ref => {
        if (!ref) return;
        metricToSignals[ref] = metricToSignals[ref] || [];
        metricToSignals[ref].push({ id: s.id, problem: getSignalProblemText(s), category: getSignalCategoryText(s) || s.category || "" });
      });
    });

    // If user is already on library view, refresh now
    if (currentMode === "library") {
      renderLibrary();
      renderPlan();
    }
  })
  .catch(err => {
    console.warn("metrics-library.json not loaded:", err);
  });



// Load intentions library (intentions-library.json) (non-blocking)
fetch("intentions-library.json", { cache: "no-store" })
  .then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status} on intentions-library.json`);
    return res.json();
  })
  .then(lib => {
    const intents = Array.isArray(lib.intentions) ? lib.intentions : [];
    const map = {};
    intents.forEach(it => {
      if (it && it.id) map[it.id] = it;
    });
    intentionsLibrary = map;
    intentionsList = intents;
    intentionsGroups = Array.isArray(lib.groups) ? lib.groups : [];

    // If user is already on guided view, refresh the intent picker now that data is loaded
    if (currentMode === "guided") {
      renderGuidedIntentPicker();
    }
  })
  .catch(err => {
    console.warn("intentions-library.json not loaded:", err);
  });

// Load workshops library (workshops-library.json) (non-blocking)
// Expected structure: { "workshops": [ { "id": "...", "name": "...", "url": "...", ... } ] }
fetch("workshops-library.json", { cache: "no-store" })
  .then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status} on workshops-library.json`);
    return res.json();
  })
  .then(lib => {
    const items = Array.isArray(lib.workshops) ? lib.workshops : [];
    const map = {};
    items.forEach(w => {
      if (w && w.id) map[w.id] = w;
    });
    workshopsLibrary = map;

    // If we are currently on a detail view, re-render workshops now that we have the library
    if (currentSignal) renderWorkshopsForSignal(currentSignal);
  })
  .catch(err => {
    console.warn("workshops-library.json not loaded:", err);
  });


// Finally load language (UI)
loadLang(currentLang);

// Close modal when page is restored from bfcache (browser back/forward)
window.addEventListener("pageshow", () => {
  closeMetricModal();
});

// ─────────────────────────────────────────────────────────────────────────────
// RETRO PLANNER
// ─────────────────────────────────────────────────────────────────────────────

let retroActivities = [];        // loaded from activities.v3.json
let retroPrefillMetricIds = [];  // metric IDs from the originating signal

// ── Load activities library ──────────────────────────────────────────────────
fetch("activities.v3.json", { cache: "no-store" })
  .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .then(data => {
    retroActivities = Array.isArray(data.activities) ? data.activities : [];
  })
  .catch(() => {
    console.warn("activities.v3.json not loaded — retro planner will be unavailable.");
  });

// ── Entry point from a Signal ────────────────────────────────────────────────
function showRetroFromSignal(signal) {
  const problemText = getSignalProblemText(signal) || "";
  const metricIds   = pickSignalMetrics(signal);
  showRetroView(problemText, metricIds);
}

// ── Main function to open retro view with optional pre-fill ──────────────────
function showRetroView(prefillText, prefillMetricIds) {
  retroPrefillMetricIds = prefillMetricIds || [];
  showMode("retro");

  const objEl = document.getElementById("retro-objective");
  if (objEl && prefillText) objEl.value = prefillText;

  // Show metrics card if there are metrics
  renderRetroMetricsCard(retroPrefillMetricIds);

  // If we have a prefill text → auto-generate
  if (prefillText && retroActivities.length) {
    setTimeout(() => triggerRetroGenerate(), 50);
  }
}

// ── Render "Métriques à suivre" card ─────────────────────────────────────────
function renderRetroMetricsCard(metricIds) {
  const card  = document.getElementById("retro-metrics-card");
  const list  = document.getElementById("retro-metrics-list");
  if (!card || !list) return;

  const ids = (metricIds || []).filter(Boolean);
  if (!ids.length) { card.hidden = true; return; }

  list.innerHTML = "";
  const pillRow = document.createElement("div");
  pillRow.className = "pill-row";

  ids.forEach(id => {
    const m = metricsLibrary?.[id];
    if (!m) return;
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.setAttribute("role", "button");
    pill.tabIndex = 0;
    pill.innerHTML = `<span class="dot"></span>${escapeHtml(m.name || id)}`;
    pill.addEventListener("click", () => openMetricModal(m));
    pillRow.appendChild(pill);
  });

  list.appendChild(pillRow);
  card.hidden = false;

  const addBtn = document.getElementById("retro-add-metrics-btn");
  if (addBtn) {
    addBtn.onclick = () => {
      ids.forEach(id => addToPlan(id));
      renderPlan();
      showMode("library");
    };
  }
}

// ── Generate plan ─────────────────────────────────────────────────────────────
function triggerRetroGenerate() {
  const text     = (document.getElementById("retro-objective")?.value || "").trim();
  const minutes  = parseInt(document.getElementById("retro-duration")?.value || "90", 10);
  const remote   = !!document.getElementById("retro-remote")?.checked;
  const outputEl = document.getElementById("retro-plan-output");

  if (!outputEl) return;

  if (!text) {
    outputEl.innerHTML = `<div class="card" style="color:var(--muted);padding:14px">Décris l'objectif de la rétro pour générer un plan.</div>`;
    outputEl.hidden = false;
    return;
  }

  if (!retroActivities.length) {
    outputEl.innerHTML = `<div class="card" style="color:var(--muted);padding:14px">Chargement des activités en cours…</div>`;
    outputEl.hidden = false;
    return;
  }

  const { intent, plan } = retroEngine.generateRetroPlan({
    text, totalMinutes: minutes, remote, activities: retroActivities
  });

  // Encode plan in URL for sharing
  const retroIds = plan.map(a => a.id).join("-");
  const urlParams = new URLSearchParams();
  urlParams.set("retro", retroIds);
  urlParams.set("min", minutes);
  if (remote) urlParams.set("remote", "1");
  history.replaceState(null, "", "?" + urlParams.toString());

  renderRetroPlan(intent, plan, outputEl);
}

// ── Render generated plan ─────────────────────────────────────────────────────
function renderRetroPlan(intent, plan, container) {
  const esc  = escapeHtml;
  const LABELS = retroEngine.PHASE_LABELS_FR;
  const THEME_LABELS = retroEngine.THEME_LABELS_FR;

  // Source key → human label
  const SOURCE_NAMES = {
    "source_agileRetrospectives": "Agile Retrospectives",
    "source_findingMarbles":      "Finding Marbles",
    "source_innovationGames":     "Innovation Games",
    "source_kalnin":              "Thorsten Kalnin",
    "source_skycoach":            "Skycoach",
    "source_unknown":             null
  };

  // Theme badges
  const themeHtml = intent.themes.map(t =>
    `<span class="retro-theme-badge">${esc(THEME_LABELS[t] || t)}</span>`
  ).join("");

  // Phase cards
  const phaseHtml = plan.map(a => {
    const info       = a.i18n?.fr || a.i18n?.en || {};
    const label      = LABELS[a.phase] || "Phase";
    const name       = info.name  || "—";
    const summary    = info.summary || "";
    const desc       = info.description || "";
    const durDetail  = a.duration?.fr?.detail || a.duration?.en?.detail || "";
    const mins       = a._min || 0;

    // Build source string (may contain HTML links)
    let rawSource = a.source?.fr || a.source?.en || "";
    let sourceHtml = "";
    if (rawSource && rawSource !== "source_unknown") {
      // Replace known source_ keys with pretty names
      for (const [key, val] of Object.entries(SOURCE_NAMES)) {
        if (val) rawSource = rawSource.replace(key, val);
      }
      sourceHtml = `<div class="retro-activity-source">📚 Source : ${rawSource}</div>`;
    }

    // Expandable details block
    const detailsHtml = desc ? `
      <details class="retro-activity-details">
        <summary class="retro-activity-details-summary">Voir le déroulé ▸</summary>
        <div class="retro-activity-desc">${desc}</div>
        ${durDetail ? `<div class="retro-activity-timing">⏱ Durée estimée : ${durDetail} min</div>` : ""}
        ${sourceHtml}
      </details>` : "";

    return `
      <div class="retro-phase-card card">
        <div class="retro-phase-header">
          <span class="retro-phase-label">${esc(label)}</span>
          <span class="retro-phase-time badge">${mins} min</span>
        </div>
        <div class="retro-activity-name">${esc(name)}</div>
        ${summary ? `<div class="retro-activity-summary">${esc(summary)}</div>` : ""}
        ${detailsHtml}
      </div>`;
  }).join("");

  // Total check
  const totalAllocated = plan.reduce((s, a) => s + (a._min || 0), 0);

  container.innerHTML = `
    <div class="retro-plan-header card">
      <div class="retro-plan-meta">
        <span class="modal-kicker">Plan généré</span>
        <strong style="display:block;font-size:16px;margin:4px 0">${intent.totalMinutes} min · ${intent.remote ? "Remote 🖥️" : "Présentiel"}</strong>
        <div style="margin-top:6px">
          <span style="font-size:12px;color:var(--muted);margin-right:6px">Thèmes :</span>
          ${themeHtml}
        </div>
        ${intent.psychSafetyNeeded === "high" ? `<div class="retro-safety-note">⚠️ Contexte sensible — le plan favorise la sécurité psychologique</div>` : ""}
      </div>
      <button class="retro-share-btn" onclick="copyRetroLink()" title="Copier le lien de ce plan">🔗 Partager</button>
    </div>
    ${phaseHtml}
    <div class="retro-total-badge">Total : ${totalAllocated} min</div>
  `;
  container.hidden = false;
}

// ── Toast helper ──────────────────────────────────────────────────────────────
function showToast(msg) {
  let el = document.getElementById("app-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "app-toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("app-toast--visible");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("app-toast--visible"), 2200);
}

// ── Copy retro share link ─────────────────────────────────────────────────────
function copyRetroLink() {
  navigator.clipboard.writeText(window.location.href).then(() => {
    showToast("Lien copié !");
  }).catch(() => {
    showToast("Impossible de copier le lien.");
  });
}

// ── Restore plan from URL params (?retro=22-65-58-63-60&min=90&remote=1) ──────
function checkRetroFromUrl() {
  const params    = new URLSearchParams(window.location.search);
  const retroParam = params.get("retro");
  if (!retroParam) return;

  const ids     = retroParam.split("-").map(Number).filter(Boolean);
  const minutes = parseInt(params.get("min") || "90", 10);
  const remote  = params.get("remote") === "1";

  function restore() {
    if (!retroActivities.length) { setTimeout(restore, 150); return; }

    const weights = retroEngine.PHASE_WEIGHTS_BASE || { 0: 0.12, 1: 0.28, 2: 0.22, 3: 0.28, 4: 0.10 };
    const plan = ids.map(id => {
      const a = retroActivities.find(x => x.id === id);
      if (!a) return null;
      return { ...a, _min: Math.max(5, Math.round(minutes * (weights[a.phase] || 0.15))) };
    }).filter(Boolean);

    if (!plan.length) return;

    // Fix drift so total == minutes
    const drift = minutes - plan.reduce((s, a) => s + a._min, 0);
    const decide = plan.find(a => a.phase === 3) || plan[plan.length - 1];
    if (decide) decide._min = Math.max(5, decide._min + drift);

    // Pre-fill form
    const durationEl = document.getElementById("retro-duration");
    if (durationEl) durationEl.value = minutes;
    const remoteEl = document.getElementById("retro-remote");
    if (remoteEl) remoteEl.checked = remote;

    // Switch to retro view
    showMode("retro");

    const intent = { themes: [], totalMinutes: minutes, remote, psychSafetyNeeded: "medium" };
    const outputEl = document.getElementById("retro-plan-output");
    if (outputEl) renderRetroPlan(intent, plan, outputEl);
  }

  restore();
}

// Trigger URL restore on load
checkRetroFromUrl();

// ── Wire generate button ──────────────────────────────────────────────────────
const retroGenerateBtn = document.getElementById("retro-generate");
if (retroGenerateBtn) {
  retroGenerateBtn.addEventListener("click", triggerRetroGenerate);
}

// Allow Enter in textarea to NOT submit but Ctrl+Enter to generate
const retroObjectiveEl = document.getElementById("retro-objective");
if (retroObjectiveEl) {
  retroObjectiveEl.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      triggerRetroGenerate();
    }
  });
}