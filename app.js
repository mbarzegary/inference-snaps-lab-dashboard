// Local dashboard for the lab results (design, "Local dashboard").
// Reads the `results` branch of the lab tests repository with a read-only token. Never
// writes. The token lives only in the variable below (this tab), never in the address, a
// file, storage or a log. Everything from the results is shown with textContent, never as
// HTML, because reports are written by an LLM.
"use strict";

const API = "https://api.github.com";
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/;
const RUN_FILE_RE = /^runs\/\d{4}\/\d{2}\/[A-Za-z0-9._-]+\.json$/;
const SUMMARY_FILE_RE = /^summaries\/(daily|weekly|monthly)\/[A-Za-z0-9._-]+\.(md|json)$/;
const ALL = "";

let token = "";
let repo = "";
let runs = [];
const records = new Map();

const $ = (id) => document.getElementById(id);

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

function show(id, visible) { $(id).hidden = !visible; }

async function fetchFile(path) {
  const url = `${API}/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=results`;
  const response = await fetch(url, {
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github.raw+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  if (response.status === 401) throw new Error("GitHub refused the token (401): wrong or expired.");
  if (response.status === 403 || response.status === 429) throw new Error("GitHub refused the request (rate limit or missing permission).");
  if (response.status === 404) throw new Error(`Not found: ${path} (wrong repository, no access, or not written yet).`);
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}.`);
  return response.text();
}

// --- login ------------------------------------------------------------------------------

$("repo").value = localStorage.getItem("lab-dashboard-repo") || "";

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("login-error").textContent = "";
  const wantedRepo = $("repo").value.trim();
  if (!REPO_RE.test(wantedRepo)) {
    $("login-error").textContent = "The repository must look like owner/name.";
    return;
  }
  repo = wantedRepo;
  token = $("token").value.trim();
  $("token").value = "";
  try {
    const index = JSON.parse(await fetchFile("index.json"));
    runs = (Array.isArray(index.runs) ? index.runs : []).filter((r) => r && typeof r === "object");
    runs.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  } catch (error) {
    token = "";
    $("login-error").textContent = error.message;
    return;
  }
  localStorage.setItem("lab-dashboard-repo", repo);
  show("login", false);
  show("tabs", true);
  fillFilters();
  render();
  openTab("runs");
});

$("forget").addEventListener("click", () => {
  token = "";
  runs = [];
  records.clear();
  for (const id of ["tabs", "view-runs", "view-summaries", "detail", "summary-text"]) show(id, false);
  show("login", true);
});

// --- tabs -------------------------------------------------------------------------------

function openTab(name) {
  for (const button of document.querySelectorAll("#tabs button[data-tab]")) {
    button.classList.toggle("active", button.dataset.tab === name);
  }
  show("view-runs", name === "runs");
  show("view-summaries", name === "summaries");
  if (name === "summaries") loadSummaries();
}

for (const button of document.querySelectorAll("#tabs button[data-tab]")) {
  button.addEventListener("click", () => openTab(button.dataset.tab));
}

// --- filters and run list ---------------------------------------------------------------

const FILTERS = {
  snap: { select: "f-snap", values: (r) => [r.snap] },
  machine: { select: "f-machine", values: (r) => [r.machine] },
  engine: { select: "f-engine", values: (r) => (Array.isArray(r.engines) && r.engines.length ? r.engines : ["(none)"]) },
  outcome: { select: "f-outcome", values: (r) => [r.outcome] },
};

function fillFilters() {
  for (const [name, filter] of Object.entries(FILTERS)) {
    const select = $(filter.select);
    const values = [...new Set(runs.flatMap(filter.values).filter(Boolean))].sort();
    select.replaceChildren(new Option(`All ${name}s`, ALL), ...values.map((v) => new Option(v, v)));
  }
}

function filtered() {
  const from = $("f-from").value;
  const to = $("f-to").value;
  return runs.filter((run) => {
    for (const filter of Object.values(FILTERS)) {
      const wanted = $(filter.select).value;
      if (wanted !== ALL && !filter.values(run).includes(wanted)) return false;
    }
    const day = String(run.date).slice(0, 10);
    return (!from || day >= from) && (!to || day <= to);
  });
}

function duration(seconds) {
  const s = Number(seconds) || 0;
  return s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : `${Math.floor(s / 60)} min`;
}

function render() {
  const list = filtered();
  const passed = list.filter((r) => r.outcome === "pass").length;
  const failed = list.filter((r) => r.outcome === "fail").length;
  const rate = passed + failed ? `${Math.round(100 * passed / (passed + failed))}%` : "-";
  $("count").textContent = `${list.length} of ${runs.length} run(s), pass rate ${rate} (pass / (pass + fail)).`;
  const body = document.querySelector("#runs tbody");
  body.replaceChildren(...list.map((run) => {
    const row = document.createElement("tr");
    const issues = (run.issues || []).map((i) => `#${i.number}`).join(" ");
    row.append(
      el("td", String(run.date).replace("T", " ").replace("Z", "")),
      el("td", [run.snap, run.revision ? `rev ${run.revision}` : ""].filter(Boolean).join(" ")),
      el("td", run.machine),
      el("td", (run.engines || []).join(", ")),
      el("td", run.outcome, run.outcome),
      el("td", run.errors ?? 0, "num"),
      el("td", run.warnings ?? 0, "num"),
      el("td", issues),
      el("td", duration(run.total_seconds), "num"),
    );
    row.addEventListener("click", () => openRun(run, row));
    return row;
  }));
}

for (const id of ["f-snap", "f-machine", "f-engine", "f-outcome", "f-from", "f-to"]) $(id).addEventListener("change", render);
$("f-reset").addEventListener("click", () => {
  $("filters").reset();
  render();
});

// --- run detail -------------------------------------------------------------------------

function pairs(title, object) {
  const entries = Object.entries(object || {}).filter(([, v]) => v !== "" && v !== null && typeof v !== "object");
  const box = document.createDocumentFragment();
  if (!entries.length) return box;
  box.append(el("h3", title));
  const table = document.createElement("table");
  for (const [key, value] of entries) {
    const row = document.createElement("tr");
    row.append(el("th", key), el("td", value));
    table.append(row);
  }
  box.append(table);
  return box;
}

function renderDetail(run, record) {
  const box = $("detail");
  box.replaceChildren(el("h2", `${record.snap} on ${record.machine}: ${record.outcome}`));
  box.append(el("p", `${record.date}, revision ${record.revision || "?"}, channel ${record.channel || "?"}, ${duration(record.total_seconds)}. ${record.note || ""}`));
  if (/^https:\/\/github\.com\//.test(record.run_url || "")) {
    const link = el("a", "Workflow run on GitHub");
    link.href = record.run_url;
    link.rel = "noopener noreferrer";
    link.target = "_blank";
    const paragraph = el("p");
    paragraph.append(link);
    box.append(paragraph);
  }

  const stages = document.createElement("table");
  const head = document.createElement("tr");
  for (const name of ["Stage", "Status", "Category", "Seconds", "Detail"]) head.append(el("th", name));
  stages.append(head);
  for (const stage of record.stages || []) {
    const row = document.createElement("tr");
    row.append(el("td", stage.stage), el("td", stage.status, stage.status), el("td", stage.category),
      el("td", stage.seconds, "num"), el("td", stage.detail));
    stages.append(row);
  }
  box.append(el("h3", "Stages"), stages);

  for (const agent of record.agents || []) {
    box.append(el("h3", `Agent on ${agent.engine || "?"} (${agent.kind || "?"}): ${agent.verdict || "no verdict"}`));
    box.append(el("pre", agent.summary || "(no summary)"));
    for (const finding of agent.findings || []) {
      box.append(el("h3", `${finding.severity || "?"}: ${finding.title || "(no title)"}`));
      box.append(el("pre", [finding.description, finding.observed && `Observed: ${finding.observed}`,
        finding.expected && `Expected: ${finding.expected}`, finding.reproduction && `Reproduce:\n${finding.reproduction}`]
        .filter(Boolean).join("\n\n")));
    }
  }

  const issues = (record.issues || []).map((i) => `#${i.number} ${i.action || ""} ${i.title || ""}`.trim());
  if (issues.length) box.append(el("h3", "Issues"), el("pre", issues.join("\n")));
  box.append(pairs("Facts", record.facts));
  box.append(pairs("Tokens", record.tokens));

  const raw = document.createElement("details");
  raw.append(el("summary", "Full record (JSON)"), el("pre", JSON.stringify(record, null, 2)));
  box.append(raw);
  box.hidden = false;
  box.scrollIntoView({ block: "nearest" });
}

async function openRun(run, row) {
  for (const open of document.querySelectorAll("#runs tr.open")) open.classList.remove("open");
  row.classList.add("open");
  const box = $("detail");
  box.hidden = false;
  if (!RUN_FILE_RE.test(String(run.file))) {
    box.replaceChildren(el("p", "This index line has an unexpected file name.", "error"));
    return;
  }
  try {
    if (!records.has(run.file)) {
      box.replaceChildren(el("p", "Loading..."));
      records.set(run.file, JSON.parse(await fetchFile(run.file)));
    }
    renderDetail(run, records.get(run.file));
  } catch (error) {
    box.replaceChildren(el("p", error.message, "error"));
  }
}

// --- summaries --------------------------------------------------------------------------

async function loadSummaries() {
  const list = $("summaries-list");
  $("summaries-note").textContent = "Loading...";
  try {
    const index = JSON.parse(await fetchFile("summaries/index.json"));
    const items = (Array.isArray(index.summaries) ? index.summaries : []).filter((s) => SUMMARY_FILE_RE.test(String(s.file)));
    $("summaries-note").textContent = items.length ? "Newest first. Click one to read it." : "No summaries yet.";
    list.replaceChildren(...items.map((s) => {
      const item = document.createElement("li");
      const button = el("button", `${s.period} ${s.label}`);
      button.type = "button";
      button.addEventListener("click", () => openSummary(s.file));
      item.append(button, el("span", `: ${s.runs} run(s), pass rate ${s.pass_rate === null || s.pass_rate === undefined ? "-" : Math.round(s.pass_rate * 100) + "%"}`));
      return item;
    }));
  } catch (error) {
    $("summaries-note").textContent = error.message;
    list.replaceChildren();
  }
}

async function openSummary(file) {
  const box = $("summary-text");
  box.hidden = false;
  box.replaceChildren(el("p", "Loading..."));
  try {
    box.replaceChildren(renderMarkdown(await fetchFile(file)));
  } catch (error) {
    box.replaceChildren(el("p", error.message, "error"));
  }
}

// Renders only what scripts/summary.py writes: ## and ### headings, tables, "- " lists,
// paragraphs, **bold** and `code`. Every piece of text goes in with textContent, so nothing
// from the results is ever read as HTML.
function inline(parent, text) {
  for (const part of text.split(/(\*\*[^*]+\*\*|`[^`]+`)/)) {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) parent.append(el("strong", part.slice(2, -2)));
    else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) parent.append(el("code", part.slice(1, -1)));
    else if (part) parent.append(part);
  }
  return parent;
}

function tableCells(line) {
  return line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

function renderMarkdown(text) {
  const out = document.createDocumentFragment();
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const heading = /^(#{2,3}) (.*)$/.exec(line);
    if (heading) {
      out.append(inline(el(heading[1].length === 2 ? "h2" : "h3"), heading[2]));
    } else if (line.startsWith("|")) {
      const table = document.createElement("table");
      let first = true;
      for (; i < lines.length && lines[i].startsWith("|"); i++) {
        if (/^\|[\s:|-]+\|$/.test(lines[i])) continue;
        const row = document.createElement("tr");
        for (const cell of tableCells(lines[i])) row.append(inline(el(first ? "th" : "td"), cell));
        table.append(row);
        first = false;
      }
      i--;
      out.append(table);
    } else if (line.startsWith("- ")) {
      const list = document.createElement("ul");
      for (; i < lines.length && lines[i].startsWith("- "); i++) list.append(inline(el("li"), lines[i].slice(2)));
      i--;
      out.append(list);
    } else if (line.trim()) {
      out.append(inline(el("p"), line));
    }
  }
  return out;
}
