/**
 * generate-workshops-pages.js
 * Génère le répertoire /ateliers/ à partir de workshops-library.json
 * Usage : node scripts/generate-workshops-pages.js
 */

const fs   = require("fs");
const path = require("path");

const ROOT          = path.resolve(__dirname, "..");
const INPUT_JSON    = path.join(ROOT, "workshops-library.json");
const OUT_DIR       = path.join(ROOT, "ateliers");
const SITEMAP_PATH  = path.join(ROOT, "sitemap.xml");
const BASE_URL      = "https://coach-agile.com/agile-signals";

// ─── Helpers ────────────────────────────────────────────────────────────────

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function difficultyLabel(d) {
  return { facile: "Facile", intermediaire: "Intermédiaire", avance: "Avancé" }[d] || d || "—";
}

function difficultyColor(d) {
  return {
    facile:        "rgba(52,199,89,.12)",
    intermediaire: "rgba(255,159,10,.12)",
    avance:        "rgba(255,59,48,.12)",
  }[d] || "rgba(100,100,100,.08)";
}

function difficultyTextColor(d) {
  return {
    facile:        "rgba(30,160,50,.9)",
    intermediaire: "rgba(200,110,0,.9)",
    avance:        "rgba(200,40,30,.9)",
  }[d] || "var(--muted)";
}

function difficultyBorder(d) {
  return {
    facile:        "rgba(52,199,89,.3)",
    intermediaire: "rgba(255,159,10,.3)",
    avance:        "rgba(255,59,48,.3)",
  }[d] || "rgba(100,100,100,.2)";
}

function typeLabel(t) {
  return { atelier: "Atelier", ressource: "Ressource", serious_game: "Serious Game" }[t] || t || "—";
}

function typeEmoji(t) {
  return { atelier: "🎯", ressource: "📖", serious_game: "🎲" }[t] || "🎯";
}

function durationLabel(min) {
  if (!min) return "—";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

function tagsPills(arr) {
  if (!Array.isArray(arr) || !arr.length) return "";
  return arr.map(t =>
    `<span class="wp-tag">${esc(t)}</span>`
  ).join("");
}

function intentPills(arr) {
  if (!Array.isArray(arr) || !arr.length) return `<p class="muted-text">—</p>`;
  return `<div class="wp-pill-row">${arr.map(i =>
    `<span class="wp-intent-pill">${esc(i.replaceAll("_", " "))}</span>`
  ).join("")}</div>`;
}

// ─── Page atelier ───────────────────────────────────────────────────────────

function pageTemplate(w) {
  const { id, name, type, intent, description_short, when_to_use,
          duration_min, group_size, difficulty, tags, url } = w;

  const shortDesc  = (description_short || "").slice(0, 160).replace(/\s+/g, " ").trim() || "Fiche atelier Agile Signals.";
  const pageUrl    = `${BASE_URL}/ateliers/${encodeURIComponent(id)}.html`;
  const emoji      = typeEmoji(type);
  const typeLib    = typeLabel(type);
  const diffLib    = difficultyLabel(difficulty);
  const diffBg     = difficultyColor(difficulty);
  const diffColor  = difficultyTextColor(difficulty);
  const diffBorder = difficultyBorder(difficulty);
  const durLabel   = durationLabel(duration_min);
  const hasUrl     = url && url !== "https://coach-agile.com/";

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type":    "Article",
    "name":     name,
    "description": shortDesc,
    "url":      pageUrl,
    "publisher": {
      "@type": "Organization",
      "name":  "Agile Signals",
      "url":   BASE_URL
    }
  });

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${esc(name)} — Atelier Agile | Agile Signals</title>
  <meta name="description" content="${esc(shortDesc)}"/>
  <meta name="robots" content="index, follow"/>
  <link rel="canonical" href="${pageUrl}"/>

  <!-- Open Graph -->
  <meta property="og:title"       content="${esc(name)} — Agile Signals"/>
  <meta property="og:description" content="${esc(shortDesc)}"/>
  <meta property="og:type"        content="article"/>
  <meta property="og:url"         content="${pageUrl}"/>

  <!-- Structured data -->
  <script type="application/ld+json">${jsonLd}</script>

  <link rel="stylesheet" href="../style.css"/>
  <style>
    /* ── Layout page atelier ─────────────────────────────── */
    .wp-wrap   { max-width: 820px; margin: 0 auto; padding: 16px 16px 40px; }
    .wp-hero   { margin-bottom: 20px; }
    .wp-kicker { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; }
    .wp-h1     { margin: 0 0 10px; font-size: clamp(22px, 4vw, 32px); line-height: 1.2; }
    .wp-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }

    .wp-badge-type  { background: rgba(88,86,214,.08); color: rgba(70,65,200,.9); border: 1px solid rgba(88,86,214,.2); padding: 5px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .wp-badge-diff  { padding: 5px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .wp-badge-meta  { background: rgba(100,100,100,.06); color: var(--muted); border: 1px solid rgba(100,100,100,.15); padding: 5px 10px; border-radius: 999px; font-size: 12px; }

    .wp-grid { display: grid; gap: 14px; margin-top: 14px; }
    @media (min-width: 600px) { .wp-grid { grid-template-columns: 1fr 1fr; } }

    .wp-section { border-top: 1px dashed var(--line); padding-top: 16px; margin-top: 16px; }
    .wp-section h2 { font-size: 14px; margin: 0 0 10px; }
    .wp-section p  { margin: 0; line-height: 1.6; font-size: 14px; }

    .wp-tip { display:flex; gap:8px; align-items:flex-start; background:rgba(88,86,214,.06); border:1px solid rgba(88,86,214,.18); border-radius:12px; padding:10px 12px; font-size:13px; line-height:1.5; }
    .wp-tip-icon { font-size:15px; flex-shrink:0; margin-top:1px; }

    .wp-pill-row { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }
    .wp-intent-pill { background:rgba(88,86,214,.08); color:rgba(70,65,200,.9); border:1px solid rgba(88,86,214,.18); padding:4px 9px; border-radius:999px; font-size:12px; }
    .wp-tag { background:rgba(100,100,100,.06); color:var(--muted); border:1px solid rgba(100,100,100,.12); padding:4px 9px; border-radius:999px; font-size:12px; }
    .wp-tags-row { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }

    .wp-link { display:inline-flex; align-items:center; gap:6px; color:rgba(88,86,214,.9); font-weight:700; font-size:14px; text-decoration:none; }
    .wp-link:hover { text-decoration:underline; }

    .muted-text { color: var(--muted); font-size:13px; margin:0; }
    .back-link  { text-decoration:none; font-weight:700; color:var(--accent); font-size:14px; }
    .back-link:hover { text-decoration:underline; }

    .breadcrumb { font-size: 12px; color: var(--muted); margin-bottom: 18px; }
    .breadcrumb a { color: var(--muted); text-decoration: none; }
    .breadcrumb a:hover { color: var(--text); }
    .breadcrumb span { margin: 0 5px; }

    .cta-card { text-align: center; padding: 24px 20px; margin-top: 20px; }
    .cta-card p { margin: 0 0 14px; color: var(--muted); font-size: 14px; }
    .cta-btn { display: inline-block; background: var(--accent); color: #fff; font-weight: 800; padding: 12px 22px; border-radius: 14px; text-decoration: none; font-size: 15px; }
    .cta-btn:hover { filter: brightness(.93); }

    .header .header-top { max-width: 820px; margin: 0 auto; }
    .header-nav { display:flex; align-items:center; gap:14px; margin-left:auto; }
  </style>
</head>
<body>

<!-- ── Header ──────────────────────────────────────────────────────────────── -->
<header class="header">
  <div class="header-top">
    <div class="brand">
      <img class="logo" src="../logo.png" alt="Agile Signals"/>
      <div>
        <h1>Agile Signals</h1>
        <p class="subtitle">Ateliers &amp; Serious Games</p>
      </div>
    </div>
    <nav class="header-nav">
      <a class="back-link" href="../index.html">← Retour à l'app</a>
    </nav>
  </div>
</header>

<!-- ── Main ────────────────────────────────────────────────────────────────── -->
<main class="wp-wrap">

  <!-- Breadcrumb -->
  <nav class="breadcrumb" aria-label="Fil d'Ariane">
    <a href="../index.html">Agile Signals</a><span>›</span>
    <a href="./index.html">Ateliers</a><span>›</span>
    ${esc(name)}
  </nav>

  <!-- Hero card -->
  <div class="card wp-hero">
    <div class="wp-kicker">${emoji} ${esc(typeLib)}</div>
    <h2 class="wp-h1">${esc(name)}</h2>

    <div class="wp-badges">
      <span class="wp-badge-type">${esc(typeLib)}</span>
      <span class="wp-badge-diff" style="background:${diffBg};color:${diffColor};border:1px solid ${diffBorder};">${esc(diffLib)}</span>
      ${durLabel !== "—" ? `<span class="wp-badge-meta">⏱ ${esc(durLabel)}</span>` : ""}
      ${group_size ? `<span class="wp-badge-meta">👥 ${esc(group_size)}</span>` : ""}
    </div>

    <!-- Description -->
    <div class="wp-section">
      <h2>🧭 Description</h2>
      <p>${esc(description_short || "—")}</p>
    </div>

    <!-- Quand l'utiliser -->
    ${when_to_use ? `
    <div class="wp-section">
      <div class="wp-tip">
        <span class="wp-tip-icon">💡</span>
        <span><strong>Quand l'utiliser :</strong> ${esc(when_to_use)}</span>
      </div>
    </div>` : ""}

    <!-- 2 colonnes : intents + tags -->
    <div class="wp-grid">
      <div class="wp-section">
        <h2>🎯 Intentions</h2>
        ${intentPills(intent)}
      </div>
      <div class="wp-section">
        <h2>🏷️ Tags</h2>
        <div class="wp-tags-row">${tagsPills(tags) || '<p class="muted-text">—</p>'}</div>
      </div>
    </div>

    <!-- Lien source -->
    ${hasUrl ? `
    <div class="wp-section">
      <h2>🔗 Ressource</h2>
      <a class="wp-link" href="${esc(url)}" target="_blank" rel="noopener">
        Voir l'atelier complet ↗
      </a>
    </div>` : ""}
  </div>

  <!-- CTA -->
  <div class="card cta-card">
    <p>Découvre tous les ateliers et métriques agiles dans l'outil Agile Signals.</p>
    <a class="cta-btn" href="../index.html">Ouvrir Agile Signals →</a>
  </div>

</main>
</body>
</html>`;
}

// ─── Index ateliers ──────────────────────────────────────────────────────────

function indexTemplate(items) {
  const rows = items.map(w => {
    const emoji    = typeEmoji(w.type);
    const diffBg   = difficultyColor(w.difficulty);
    const diffCol  = difficultyTextColor(w.difficulty);
    const diffBdr  = difficultyBorder(w.difficulty);
    const diffLib  = difficultyLabel(w.difficulty);
    const durLabel = durationLabel(w.duration_min);
    const intSlice = (w.intent || []).slice(0, 3);

    return `
    <div class="card wi-card" data-diff="${esc(w.difficulty || "")}" data-type="${esc(w.type || "")}" data-intent="${esc((w.intent || []).join(" "))}">
      <div class="wi-card-top">
        <div class="wi-card-title">
          <span class="wi-emoji">${emoji}</span>
          <a class="wi-link" href="./${encodeURIComponent(w.id)}.html">${esc(w.name)}</a>
        </div>
        <div class="wi-badges">
          <span class="wi-badge-diff" style="background:${diffBg};color:${diffCol};border:1px solid ${diffBdr};">${esc(diffLib)}</span>
          ${durLabel !== "—" ? `<span class="wi-badge-meta">⏱ ${esc(durLabel)}</span>` : ""}
          ${w.group_size ? `<span class="wi-badge-meta">👥 ${esc(w.group_size)}</span>` : ""}
        </div>
      </div>
      <p class="wi-desc">${esc(w.description_short || "")}</p>
      <div class="wi-intents">${intSlice.map(i => `<span class="wi-intent">${esc(i.replaceAll("_", " "))}</span>`).join("")}</div>
    </div>`;
  }).join("\n");

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>Ateliers &amp; Serious Games Agile — Agile Signals</title>
  <meta name="description" content="Bibliothèque de ${items.length} ateliers et serious games agiles : rétrospectives, discovery, priorisation, coaching, team building et plus."/>
  <meta name="robots" content="index, follow"/>
  <link rel="canonical" href="${BASE_URL}/ateliers/index.html"/>
  <link rel="stylesheet" href="../style.css"/>
  <style>
    .wi-wrap   { max-width: 960px; margin: 0 auto; padding: 16px 16px 40px; }
    .wi-header { margin-bottom: 20px; }
    .wi-title  { margin: 0 0 6px; font-size: clamp(20px,4vw,28px); }
    .wi-sub    { color: var(--muted); font-size:14px; margin:0; }

    /* Filters */
    .wi-filters { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:20px; align-items:center; }
    .wi-filter-label { font-size:12px; font-weight:800; color:var(--muted); text-transform:uppercase; letter-spacing:.06em; }
    .wi-filter-btn { background:rgba(100,100,100,.06); border:1px solid rgba(100,100,100,.15); color:var(--text); padding:5px 12px; border-radius:999px; font-size:12px; cursor:pointer; font-weight:600; transition:all .15s; }
    .wi-filter-btn:hover, .wi-filter-btn.active { background:rgba(88,86,214,.1); border-color:rgba(88,86,214,.35); color:rgba(70,65,200,.9); }
    .wi-search { flex:1; min-width:180px; max-width:300px; padding:7px 12px; border:1px solid var(--line); border-radius:12px; font-size:13px; background:var(--bg); color:var(--text); }
    .wi-count  { font-size:13px; color:var(--muted); margin-left:auto; }

    /* Grid */
    .wi-grid { display:grid; gap:12px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }

    .wi-card { padding:14px 16px; transition:transform .15s; }
    .wi-card:hover { transform:translateY(-2px); }
    .wi-card.hidden { display:none; }

    .wi-card-top { display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px; }
    .wi-card-title { display:flex; align-items:center; gap:8px; }
    .wi-emoji { font-size:16px; flex-shrink:0; }
    .wi-link { font-weight:700; font-size:14px; color:var(--text); text-decoration:none; }
    .wi-link:hover { color:rgba(88,86,214,.9); text-decoration:underline; }

    .wi-badges { display:flex; flex-wrap:wrap; gap:4px; flex-shrink:0; }
    .wi-badge-diff { padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700; }
    .wi-badge-meta { background:rgba(100,100,100,.06); color:var(--muted); border:1px solid rgba(100,100,100,.12); padding:3px 8px; border-radius:999px; font-size:11px; }

    .wi-desc   { font-size:13px; color:var(--muted); margin:0 0 8px; line-height:1.5; }
    .wi-intents { display:flex; flex-wrap:wrap; gap:4px; }
    .wi-intent { background:rgba(88,86,214,.07); color:rgba(70,65,200,.85); border:1px solid rgba(88,86,214,.15); padding:3px 8px; border-radius:999px; font-size:11px; }

    .muted-text { color:var(--muted); font-size:13px; margin:0; }
    .back-link  { text-decoration:none; font-weight:700; color:var(--accent); font-size:14px; }
    .back-link:hover { text-decoration:underline; }
    .header .header-top { max-width: 960px; margin: 0 auto; }
    .header-nav { display:flex; align-items:center; gap:14px; margin-left:auto; }
  </style>
</head>
<body>

<header class="header">
  <div class="header-top">
    <div class="brand">
      <img class="logo" src="../logo.png" alt="Agile Signals"/>
      <div>
        <h1>Agile Signals</h1>
        <p class="subtitle">Ateliers &amp; Serious Games</p>
      </div>
    </div>
    <nav class="header-nav">
      <a class="back-link" href="../index.html">← Retour à l'app</a>
    </nav>
  </div>
</header>

<main class="wi-wrap">
  <div class="wi-header">
    <h2 class="wi-title">🎯 Bibliothèque d'ateliers</h2>
    <p class="wi-sub">${items.length} ateliers, serious games et ressources agiles</p>
  </div>

  <!-- Filtres -->
  <div class="wi-filters">
    <span class="wi-filter-label">Type :</span>
    <button class="wi-filter-btn active" data-filter-type="">Tous</button>
    <button class="wi-filter-btn" data-filter-type="atelier">🎯 Atelier</button>
    <button class="wi-filter-btn" data-filter-type="serious_game">🎲 Serious Game</button>
    <button class="wi-filter-btn" data-filter-type="ressource">📖 Ressource</button>

    <span class="wi-filter-label" style="margin-left:8px;">Niveau :</span>
    <button class="wi-filter-btn active" data-filter-diff="">Tous</button>
    <button class="wi-filter-btn" data-filter-diff="facile">Facile</button>
    <button class="wi-filter-btn" data-filter-diff="intermediaire">Intermédiaire</button>
    <button class="wi-filter-btn" data-filter-diff="avance">Avancé</button>

    <input class="wi-search" id="wi-search" type="search" placeholder="Rechercher un atelier…" aria-label="Rechercher"/>
    <span class="wi-count" id="wi-count">${items.length} résultats</span>
  </div>

  <!-- Grille -->
  <div class="wi-grid" id="wi-grid">
${rows}
  </div>
</main>

<script>
(function() {
  const grid    = document.getElementById("wi-grid");
  const counter = document.getElementById("wi-count");
  const search  = document.getElementById("wi-search");
  let activeType = "";
  let activeDiff = "";

  function applyFilters() {
    const q = search.value.toLowerCase().trim();
    let visible = 0;
    grid.querySelectorAll(".wi-card").forEach(card => {
      const matchType = !activeType || card.dataset.type === activeType;
      const matchDiff = !activeDiff || card.dataset.diff === activeDiff;
      const matchQ    = !q || card.textContent.toLowerCase().includes(q);
      const show      = matchType && matchDiff && matchQ;
      card.classList.toggle("hidden", !show);
      if (show) visible++;
    });
    counter.textContent = visible + " résultat" + (visible > 1 ? "s" : "");
  }

  document.querySelectorAll("[data-filter-type]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeType = btn.dataset.filterType;
      document.querySelectorAll("[data-filter-type]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      applyFilters();
    });
  });

  document.querySelectorAll("[data-filter-diff]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeDiff = btn.dataset.filterDiff;
      document.querySelectorAll("[data-filter-diff]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      applyFilters();
    });
  });

  search.addEventListener("input", applyFilters);
})();
</script>
</body>
</html>`;
}

// ─── Sitemap update ──────────────────────────────────────────────────────────

function updateSitemap(items) {
  const newUrls = [
    `  <url><loc>${BASE_URL}/ateliers/index.html</loc></url>`,
    ...items.map(i =>
      `  <url><loc>${BASE_URL}/ateliers/${encodeURIComponent(i.id)}.html</loc></url>`
    )
  ].join("\n");

  if (!fs.existsSync(SITEMAP_PATH)) {
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${BASE_URL}/</loc></url>
${newUrls}
</urlset>`;
    writeFile(SITEMAP_PATH, sitemap);
    return;
  }

  let existing = fs.readFileSync(SITEMAP_PATH, "utf8");
  // Évite les doublons : supprime les entrées /ateliers/ déjà présentes
  existing = existing.replace(/\s*<url><loc>[^<]*\/ateliers\/[^<]*<\/loc><\/url>/g, "");
  // Injecte avant </urlset>
  existing = existing.replace("</urlset>", `${newUrls}\n</urlset>`);
  fs.writeFileSync(SITEMAP_PATH, existing, "utf8");
}

// ─── Generate ────────────────────────────────────────────────────────────────

function generate() {
  if (!fs.existsSync(INPUT_JSON)) {
    console.error("Fichier introuvable :", INPUT_JSON);
    process.exit(1);
  }

  const library  = JSON.parse(fs.readFileSync(INPUT_JSON, "utf8"));
  const workshops = library.workshops || [];

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const items = [];
  for (const w of workshops) {
    if (!w?.id || !w?.name) continue;
    items.push(w);
    const html = pageTemplate(w);
    writeFile(path.join(OUT_DIR, `${w.id}.html`), html);
  }

  // Index trié alphabétiquement
  items.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  writeFile(path.join(OUT_DIR, "index.html"), indexTemplate(items));

  // Sitemap
  updateSitemap(items);

  console.log(`✅  ${items.length} pages ateliers → /ateliers/`);
  console.log(`✅  /ateliers/index.html (avec filtres type / difficulté / recherche)`);
  console.log(`✅  sitemap.xml mis à jour`);
}

generate();
