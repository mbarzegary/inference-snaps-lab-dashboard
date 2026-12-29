# inference-snaps-lab-dashboard

Local web page for the lab results. Plain HTML, CSS and JavaScript: no framework, build
step or server code. It only reads the `results` branch of `inference-snaps-lab-tests`
with a read-only token and never writes to GitHub. This repository contains no results.

Source of the data: `index.json` (one line per run), `runs/...` (the full record, loaded
when a run is opened) and `summaries/...` (written by the "Summary" workflow).

## Run it

Hosted: <https://mbarzegary.github.io/inference-snaps-lab-dashboard/> (GitHub Pages from `main`).
This repository is public on purpose: it holds only the page code, no results and no
secrets. The page shows nothing without a token, and the token never leaves the tab.

Locally:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://localhost:8000>, enter the repository (`owner/inference-snaps-lab-tests`, remembered
in this browser) and the `lab-dashboard-read` token (fine-grained, only that repository,
Contents: read-only). Creating the token: `docs/setup.md` 7.3 in `inference-snaps-lab-tests`.

- **Runs:** filters for snap, machine, engine, outcome and date (UTC); click a run for its
  stages, agent report, findings, issues, facts and the full record.
- **Summaries:** the daily, weekly and monthly summaries, newest first.
- **Forget token:** clears the token from the tab. It is never in the address, a file, the
  browser storage or a log, and it is gone when the tab closes or the page reloads.

Report text is written by an LLM, so it is shown as plain text only. The page loads no
script, style or font from other sites (a Content Security Policy in `index.html` enforces
it) and only contacts `api.github.com`.
