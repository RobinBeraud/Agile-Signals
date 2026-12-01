# Agile Signals

Start from the problem your team actually has. Leave with the few metrics worth watching and the workshop to run next.

Most metric catalogues start with the metrics. Agile Signals starts with what you observe ("we never finish what we start", "nobody dares to disagree") and walks you to a hypothesis, the metrics that would confirm it, and what to do if they do not move.

**[▶ Try it online](https://coach-agile.com/agile-signals/)**: no install, no account. French and English.

## Four ways in

| Entry point | You start from... |
|---|---|
| 🔍 Problems | a signal you observe in your team (50 signals) |
| 🧭 Intentions | what you want to improve (30 intentions) |
| 📏 Metrics | the full library (200 metrics, each with definition, expected impact, what to check if it does not move, and anti-patterns) |
| 🔄 Retros | a retrospective to plan (131 activities across the phases of a retrospective, 168 workshops) |

## How it is built

A static site: no backend, no build step, no tracking.

- `index.html`, `app.js`, `retro-engine.js`, `style.css`: the application.
- `data.json`, `metrics-library.json`, `intentions-library.json`, `workshops-library.json`, `activities.v3.json`, `metric_to_signals.json`: the content, as plain JSON.
- `metrics/`, `ateliers/`: one static page per metric and per workshop, generated from the libraries.
- `scripts/`: the generators.

## Run it locally

The app loads its JSON files over HTTP, so serve the folder instead of opening the file:

```bash
npx serve .
# or
python -m http.server 8000
```

To regenerate the metric and workshop pages after editing a library:

```bash
node scripts/generate-metrics-pages.js
node scripts/generate-workshops-pages.js
```

Set `BASE_URL` at the top of each script to your own domain first.

## Contributing

Issues and pull requests are welcome. The most useful contributions are on the content: a sharper definition, a missing anti-pattern, a signal you meet in real teams, a workshop that works. Edit the JSON library, regenerate the pages, open a pull request.

## Licenses

- **MIT** ([LICENSE](LICENSE)): the code, and the content written for this project: the signals (`data.json`), the intentions, the workshop library and the retrospective activities.
- **Metric library** (`metrics-library.json` and the pages in `metrics/`): the metrics themselves, their names and formulas, are common industry knowledge and free to use. About two thirds of the definitions reuse the wording of *Le guide ultime des métriques agiles* by Jean-Christophe Pagès, included as `guide-metrique.pdf` and published under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Those texts keep the terms of the guide: reuse them with attribution, not for commercial purposes.
- **EBM entries**: the metrics tagged `[EBM]` quote or adapt the *Evidence-Based Management Guide* © Scrum.org, included as a PDF and published under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

---

🇫🇷 Agile Signals part des problèmes de ton équipe pour t’amener aux bonnes métriques et au bon atelier. Gratuit, en ligne sur [coach-agile.com](https://coach-agile.com/agile-signals/). Maintenu par [Robin Béraud-Sudreau](https://github.com/RobinBeraud), avec les métriques du guide de Jean-Christophe Pagès ([Corporate Mavericks](https://corporatemavericks.com)).
