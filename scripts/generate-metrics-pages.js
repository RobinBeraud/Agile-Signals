const fs   = require("fs");
const path = require("path");

const ROOT         = path.resolve(__dirname, "..");
const INPUT_JSON   = path.join(ROOT, "metrics-library.json");
const OUT_DIR      = path.join(ROOT, "metrics");
const SITEMAP_PATH = path.join(ROOT, "sitemap.xml");
const BASE_URL     = "https://coach-agile.com/agile-signals"; // ← adapte ton domaine ici

// ─── Helpers ────────────────────────────────────────────────────────────────

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toText(v) {
  const s = (v ?? "").toString().trim();
  return s.length ? s : "—";
}

function bullets(list, extraClass = "") {
  if (!Array.isArray(list) || !list.length) return `<p class="muted-text">—</p>`;
  const cls = extraClass ? ` class="${extraClass}"` : ' class="bullets"';
  return `<ul${cls}>${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
}

function metricPills(ids, allMetrics) {
  if (!Array.isArray(ids) || !ids.length) return `<p class="muted-text">—</p>`;
  return `<div class="pill-row">` + ids.map(mid => {
    const m = allMetrics[mid];
    const label = m ? m.name : mid;
    return `<a class="pill" href="./${encodeURIComponent(mid)}.html"><span class="dot"></span>${esc(label)}</a>`;
  }).join("") + `</div>`;
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

// ─── Page template ──────────────────────────────────────────────────────────

function pageTemplate(metric, allDimensions, allCategories, allMetrics) {
  const {
    id, name, dimension: dimId, category: catId,
    definition, target_outcome, expected_impact,
    usage_note, antipatterns, if_not_moving,
  } = metric;

  const dim = allDimensions.find(d => d.id === dimId);
  const cat = allCategories.find(c => c.id === catId);

  const shortDesc = (definition || "").slice(0, 160).replace(/\s+/g, " ").trim() || "Fiche métrique Agile Signals.";
  const pageUrl   = `${BASE_URL}/metrics/${encodeURIComponent(id)}.html`;

  const antipHtml = Array.isArray(antipatterns) && antipatterns.length
    ? bullets(antipatterns)
    : `<p class="muted-text">—</p>`;

  const meaningHtml  = bullets(if_not_moving?.meaning);
  const actionsHtml  = bullets(if_not_moving?.try_actions);
  const checkHtml    = metricPills(if_not_moving?.check_metrics || [], allMetrics);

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
  <title>${esc(name)} — Métrique Agile | Agile Signals</title>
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
    /* ── Layout page métrique ─────────────────────────────── */
    .mp-wrap   { max-width: 820px; margin: 0 auto; padding: 16px 16px 40px; }
    .mp-hero   { margin-bottom: 20px; }
    .mp-kicker { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; }
    .mp-h1     { margin: 0 0 10px; font-size: clamp(22px, 4vw, 32px); line-height: 1.2; }
    .mp-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .mp-badge-dim { background: rgba(0,122,255,.08); color: rgba(0,100,220,.9); border: 1px solid rgba(0,122,255,.2); padding: 5px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .mp-badge-cat { background: rgba(100,100,100,.06); color: var(--muted); border: 1px solid rgba(100,100,100,.15); padding: 5px 10px; border-radius: 999px; font-size: 12px; }

    .mp-grid { display: grid; gap: 14px; margin-top: 14px; }
    @media (min-width: 600px) { .mp-grid { grid-template-columns: 1fr 1fr; } }

    .mp-section { border-top: 1px dashed var(--line); padding-top: 16px; margin-top: 16px; }
    .mp-section h2 { font-size: 14px; margin: 0 0 10px; }
    .mp-section p  { margin: 0; line-height: 1.6; font-size: 14px; }

    .usage-tip { display:flex; gap:8px; align-items:flex-start; background:rgba(255,204,0,.08); border:1px solid rgba(255,200,0,.25); border-radius:12px; padding:10px 12px; font-size:13px; line-height:1.5; }
    .usage-tip-icon { font-size:15px; flex-shrink:0; margin-top:1px; }

    .ifnm-sub { font-size: 12px; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin: 14px 0 6px; }

    .muted-text { color: var(--muted); font-size:13px; margin:0; }

    .back-link { text-decoration:none; font-weight:700; color:var(--accent); font-size:14px; }
    .back-link:hover { text-decoration:underline; }

    .breadcrumb { font-size: 12px; color: var(--muted); margin-bottom: 18px; }
    .breadcrumb a { color: var(--muted); text-decoration: none; }
    .breadcrumb a:hover { color: var(--text); }
    .breadcrumb span { margin: 0 5px; }

    .cta-card { text-align: center; padding: 24px 20px; margin-top: 20px; }
    .cta-card p { margin: 0 0 14px; color: var(--muted); font-size: 14px; }
    .cta-btn { display: inline-block; background: var(--accent); color: #fff; font-weight: 800; padding: 12px 22px; border-radius: 14px; text-decoration: none; font-size: 15px; }
    .cta-btn:hover { filter: brightness(.93); }

    /* Pills pour les métriques liées */
    .pill { text-decoration: none; }
    .pill .dot { display:inline-block; width:7px; height:7px; border-radius:999px; background:var(--accent); }

    /* header override for pages métriques */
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
        <p class="subtitle">Métriques pour équipes agiles</p>
      </div>
    </div>
    <nav class="header-nav">
      <a class="back-link" href="../index.html">← Retour à l'app</a>
    </nav>
  </div>
</header>

<!-- ── Main ────────────────────────────────────────────────────────────────── -->
<main class="mp-wrap">

  <!-- Breadcrumb -->
  <nav class="breadcrumb" aria-label="Fil d'Ariane">
    <a href="../index.html">Agile Signals</a><span>›</span>
    <a href="./index.html">Métriques</a><span>›</span>
    ${esc(name)}
  </nav>

  <!-- Hero card -->
  <div class="card mp-hero">
    <div class="mp-kicker">📏 Métrique</div>
    <h2 class="mp-h1">${esc(name)}</h2>

    <div class="mp-badges">
      ${dim ? `<span class="mp-badge-dim">${esc(dim.label)}</span>` : ""}
      ${cat ? `<span class="mp-badge-cat">${esc(cat.label)}</span>` : ""}
      <span class="mp-badge-cat">id: ${esc(id)}</span>
    </div>

    <!-- Définition -->
    <div class="mp-section">
      <h2>🧭 Définition</h2>
      <p>${esc(toText(definition))}</p>
    </div>

    <!-- 2 colonnes : résultat + impact -->
    <div class="mp-grid">
      <div class="mp-section">
        <h2>🎯 Résultat ciblé</h2>
        <p>${esc(toText(target_outcome))}</p>
      </div>
      <div class="mp-section">
        <h2>📈 Impact attendu</h2>
        <p>${esc(toText(expected_impact))}</p>
      </div>
    </div>

    ${usage_note ? `
    <!-- Usage note -->
    <div class="mp-section">
      <div class="usage-tip">
        <span class="usage-tip-icon">💡</span>
        <span>${esc(usage_note)}</span>
      </div>
    </div>` : ""}

    ${Array.isArray(antipatterns) && antipatterns.length ? `
    <!-- Anti-patterns -->
    <div class="mp-section">
      <h2>⚠️ Anti-patterns à éviter</h2>
      ${antipHtml}
    </div>` : ""}

    <!-- Si ça ne bouge pas -->
    <div class="mp-section">
      <h2>🧠 Si ça ne bouge pas…</h2>

      <p class="ifnm-sub">Ce que ça peut vouloir dire</p>
      ${meaningHtml}

      <p class="ifnm-sub">Actions à tester</p>
      ${actionsHtml}

      <p class="ifnm-sub">Autres métriques à vérifier</p>
      ${checkHtml}
    </div>
  </div>

  <!-- CTA -->
  <div class="card cta-card">
    <p>Découvre les problèmes d'équipe liés à cette métrique dans l'outil Agile Signals.</p>
    <a class="cta-btn" href="../index.html">Ouvrir Agile Signals →</a>
  </div>

</main>
</body>
</html>`;
}

// ─── Index template ──────────────────────────────────────────────────────────

function indexTemplate(items) {
  const rows = items.map(m => `
    <div class="card" style="margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
      <div>
        <h3 style="margin:0 0 4px; font-size:15px;">${esc(m.name)}</h3>
        <div class="muted-text">id: ${esc(m.id)}</div>
      </div>
      <a class="workshop-card__link" href="./${encodeURIComponent(m.id)}.html" style="white-space:nowrap;">Voir →</a>
    </div>`).join("\n");

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>Toutes les métriques — Agile Signals</title>
  <meta name="description" content="Index de toutes les métriques agile disponibles dans Agile Signals."/>
  <link rel="stylesheet" href="../style.css"/>
  <style>
    .mp-wrap { max-width: 820px; margin: 0 auto; padding: 16px 16px 40px; }
    .muted-text { color: var(--muted); font-size:13px; margin:0; }
    .header .header-top { max-width: 820px; margin: 0 auto; }
    .header-nav { display:flex; align-items:center; gap:14px; margin-left:auto; }
    .back-link { text-decoration:none; font-weight:700; color:var(--accent); font-size:14px; }
    .back-link:hover { text-decoration:underline; }
  </style>
</head>
<body>
<header class="header">
  <div class="header-top">
    <div class="brand">
      <img class="logo" src="../logo.png" alt="Agile Signals"/>
      <div>
        <h1>Agile Signals</h1>
        <p class="subtitle">Toutes les métriques (${items.length})</p>
      </div>
    </div>
    <nav class="header-nav">
      <a class="back-link" href="../index.html">← Retour à l'app</a>
    </nav>
  </div>
</header>
<main class="mp-wrap">
  ${rows}
</main>
</body>
</html>`;
}

// ─── Generate ─────────────────────────────────────────────────────────────────

function generate() {
  if (!fs.existsSync(INPUT_JSON)) {
    console.error("Cannot find metrics-library.json at:", INPUT_JSON);
    process.exit(1);
  }

  const library     = JSON.parse(fs.readFileSync(INPUT_JSON, "utf8"));
  const metrics     = library.metrics     || [];
  const dimensions  = library.dimensions  || [];
  const categories  = library.categories  || [];

  // Build lookup by id
  const metricMap = {};
  metrics.forEach(m => { if (m?.id) metricMap[m.id] = m; });

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const items = [];
  for (const m of metrics) {
    if (!m?.id || !m?.name) continue;
    items.push({ id: m.id, name: m.name });
    const html = pageTemplate(m, dimensions, categories, metricMap);
    writeFile(path.join(OUT_DIR, `${m.id}.html`), html);
  }

  // Index alphabétique
  items.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  writeFile(path.join(OUT_DIR, "index.html"), indexTemplate(items));

  // Sitemap
  const urls = items.map(i =>
    `  <url><loc>${BASE_URL}/metrics/${encodeURIComponent(i.id)}.html</loc></url>`
  ).join("\n");

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${BASE_URL}/</loc></url>
  <url><loc>${BASE_URL}/metrics/index.html</loc></url>
${urls}
</urlset>`;

  writeFile(SITEMAP_PATH, sitemap);

  console.log(`✅  ${items.length} pages métriques → /metrics/`);
  console.log(`✅  /metrics/index.html`);
  console.log(`✅  /sitemap.xml`);
  console.log(`ℹ️   Pense à mettre à jour BASE_URL dans ce script si besoin.`);
}

generate();
