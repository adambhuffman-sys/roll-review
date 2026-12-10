"use strict";

const BUDGET_CAP = 800;
const STORAGE_KEY = "roll-review-v1";
const TIME_ZONE = "America/New_York";

const CATEGORY_LABELS = {
  weird_offbeat: "Weird and offbeat",
  arts_museums: "Arts and museums",
  live_theater: "Live theater",
  dancing: "Dancing",
  nature_wildlife: "Nature and wildlife",
  rocket_launch: "Rocket launch",
  photo: "Photo",
  food_drink: "Food and drink",
  day_trips: "Day trips",
  dog_gift: "Dog gift",
  video_message: "Video message",
  at_home_free: "At home",
  advent_day: "Advent",
  stuffers: "Stocking stuffers",
  tokens_paper: "Paper tokens",
  reveal_packaging: "Packaging",
};

const TYPE_LABELS = {
  real_event: "Real event",
  real_place: "Real place",
  real_service: "Real service",
  product: "Product",
  idea: "Idea",
};

const BASIS_LABELS = {
  verified: "Verified",
  estimate: "Estimate",
  unknown: "Unknown",
  "n/a": "N/A",
};

const CHOICE_LABEL = {
  yes: "Yes, as is",
  feedback: "Yes, with feedback",
  no: "No",
};

const STATUS_OPTIONS = [
  ["", "All"],
  ["undecided", "Undecided"],
  ["yes", "Yes, as is"],
  ["feedback", "Yes, with feedback"],
  ["no", "No"],
];

let items = [];
let calendar = [];
let dropped = [];
let decisions = {};
const noteOpen = new Set();
let byId = new Map();
let indexById = new Map();

function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key === "text") node.textContent = String(value);
      else if (key === "class") node.className = String(value);
      else node.setAttribute(key, value === true ? "" : String(value));
    }
  }
  for (const child of children) {
    if (child != null) node.append(child);
  }
  return node;
}

function categoryLabel(category) {
  return CATEGORY_LABELS[category] || String(category || "").replaceAll("_", " ");
}

function calendarOwner(value) {
  const name = String(value || "");
  if (name.includes("adambhuffman")) return "Adam";
  if (name.includes("samantha")) return "Sam";
  return name || "Calendar";
}

function ymdToUTC(value) {
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUTCDate(date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatAllDay(start, end) {
  const first = ymdToUTC(start);
  const last = ymdToUTC(end);
  last.setUTCDate(last.getUTCDate() - 1);
  const a = formatUTCDate(first);
  const b = formatUTCDate(last);
  return a === b ? `${a} · all day` : `${a}–${b} · all day`;
}

function formatTimed(start, end) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const dayFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timeFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  });
  const dayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  if (dayKey.format(startDate) === dayKey.format(endDate)) {
    return `${dayFormat.format(startDate)} · ${timeFormat.format(startDate)}–${timeFormat.format(endDate)}`;
  }
  return `${dayFormat.format(startDate)} ${timeFormat.format(startDate)}–${dayFormat.format(endDate)} ${timeFormat.format(endDate)}`;
}

function hostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Link";
  }
}

function costLine(item) {
  if (item.cost_low == null) return "No price";
  const line = `Counts as $${item.cost_low}`;
  return item.price_basis === "estimate" ? `${line}, estimate` : line;
}

function decisionOf(id) {
  return decisions[id] || { choice: null, note: "", dates: [] };
}

function tally() {
  const totals = {
    yes: 0,
    feedback: 0,
    no: 0,
    undecided: 0,
    budget: 0,
    unpriced: 0,
    estimateCount: 0,
    total: items.length,
  };
  for (const item of items) {
    const choice = decisionOf(item.id).choice;
    if (choice === "yes") totals.yes += 1;
    else if (choice === "feedback") totals.feedback += 1;
    else if (choice === "no") totals.no += 1;
    else totals.undecided += 1;
    if (choice === "yes" || choice === "feedback") {
      if (item.cost_low == null) totals.unpriced += 1;
      else {
        totals.budget += item.cost_low;
        if (item.price_basis === "estimate") totals.estimateCount += 1;
      }
    }
  }
  totals.reviewed = totals.yes + totals.feedback + totals.no;
  return totals;
}

function unpricedPhrase(count) {
  return count === 1 ? "1 yes item has no price" : `${count} yes items have no price`;
}

function moneyClause(totals) {
  let text = `$${totals.budget} of $${BUDGET_CAP}`;
  const extras = [];
  if (totals.budget > BUDGET_CAP) extras.push(`over by $${totals.budget - BUDGET_CAP}`);
  if (totals.estimateCount > 0) extras.push("includes estimates");
  if (extras.length) text += `, ${extras.join(", ")}`;
  return `${text} · ${unpricedPhrase(totals.unpriced)}`;
}

function summaryLine(totals) {
  const yes = totals.yes + totals.feedback;
  return `Reviewed ${totals.reviewed} of ${totals.total} · Yes ${yes} (as-is ${totals.yes}, with feedback ${totals.feedback}) · No ${totals.no} · Undecided ${totals.undecided} · Budget ${moneyClause(totals)}`;
}

function formatItem(item, decision, noteLabel) {
  const lines = [`${item.id} | ${item.title}`];
  for (const date of decision.dates || []) lines.push(`  dates: ${date}`);
  const note = (decision.note || "").trim();
  if (note) {
    note.split("\n").forEach((line, index) => {
      lines.push(index === 0 ? `  ${noteLabel}: ${line}` : `  ${line}`);
    });
  }
  return lines.join("\n");
}

function buildLog() {
  const totals = tally();
  const lines = ["ROLL REVIEW", summaryLine(totals), ""];
  const groups = [
    ["YES, AS IS", (decision) => decision.choice === "yes", "note"],
    ["YES, WITH FEEDBACK", (decision) => decision.choice === "feedback", "feedback"],
    ["NO", (decision) => decision.choice === "no", "note"],
    ["UNDECIDED", (decision) => !decision.choice, "note"],
  ];
  for (const [title, predicate, noteLabel] of groups) {
    lines.push(title, "");
    const group = items.filter((item) => predicate(decisionOf(item.id)));
    if (!group.length) {
      lines.push("(none)", "");
      continue;
    }
    for (const item of group) {
      lines.push(formatItem(item, decisionOf(item.id), noteLabel), "");
    }
  }
  return lines.join("\n").replace(/\n+$/, "\n");
}

function exportDecisions() {
  const out = {};
  for (const item of items) {
    const decision = decisions[item.id];
    if (!decision) continue;
    if (!decision.choice && !(decision.note || "").trim() && decision.dates.length === 0) continue;
    out[item.id] = {
      choice: decision.choice,
      note: decision.note || "",
      dates: decision.dates.slice(),
    };
  }
  return out;
}

function buildExportObject() {
  const totals = tally();
  return {
    app: "roll-review",
    version: 1,
    exported_at: new Date().toISOString(),
    summary: {
      reviewed: totals.reviewed,
      total: totals.total,
      yes: totals.yes + totals.feedback,
      yes_as_is: totals.yes,
      yes_with_feedback: totals.feedback,
      no: totals.no,
      undecided: totals.undecided,
      budget: totals.budget,
      budget_cap: BUDGET_CAP,
      yes_unpriced: totals.unpriced,
      includes_estimates: totals.estimateCount > 0,
    },
    decisions: exportDecisions(),
    log: buildLog(),
  };
}

function normalize(id, raw) {
  const item = byId.get(id);
  if (!item || !raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const choice = raw.choice == null ? null : raw.choice;
  if (choice !== null && choice !== "yes" && choice !== "feedback" && choice !== "no") return null;
  if (raw.note != null && typeof raw.note !== "string") return null;
  const note = raw.note || "";
  const dates = [];
  if (Array.isArray(raw.dates)) {
    for (const date of item.dates || []) {
      if (raw.dates.includes(date)) dates.push(date);
    }
  }
  if (!choice && !note && dates.length === 0) return null;
  return { choice, note, dates };
}

function readStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw || raw.v !== 1 || !raw.decisions || typeof raw.decisions !== "object" || Array.isArray(raw.decisions)) {
      return {};
    }
    return raw.decisions;
  } catch {
    return {};
  }
}

function hydrate(saved) {
  const next = {};
  for (const [id, raw] of Object.entries(saved || {})) {
    const normalized = normalize(id, raw);
    if (normalized) next[id] = normalized;
  }
  decisions = next;
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, decisions }));
  } catch {
    setStatus("Could not save in this browser.");
  }
}

function ensure(id) {
  if (!decisions[id]) decisions[id] = { choice: null, note: "", dates: [] };
  return decisions[id];
}

function cleanup(id) {
  const decision = decisions[id];
  if (!decision) return;
  if (!decision.choice && !decision.note && decision.dates.length === 0) delete decisions[id];
}

function cardSelector(id) {
  return `article[data-id="${String(id).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;
}

function visibleItems() {
  const category = document.getElementById("category").value;
  const status = document.getElementById("status").value;
  return items.filter((item) => {
    if (category && item.category !== category) return false;
    const choice = decisionOf(item.id).choice || "";
    if (status === "undecided") return !choice;
    if (status) return choice === status;
    return true;
  });
}

function renderCard(item) {
  const decision = decisionOf(item.id);
  const index = indexById.get(item.id) || 0;
  const card = el("article", {
    class: "card",
    "data-id": item.id,
    "data-state": decision.choice || "",
  });
  const meta = el("p", { class: "meta" });
  meta.append(el("span", { class: "idx", text: String(index + 1) }));
  meta.append(el("span", { class: "cat", text: categoryLabel(item.category) }));
  if (item.flexible) meta.append(el("span", { class: "tag", text: "Flexible" }));
  if (!item.source_verified) meta.append(el("span", { class: "tag unverified", text: "Unverified" }));
  if (decision.choice) meta.append(el("span", { class: "tag state", text: CHOICE_LABEL[decision.choice] }));
  card.append(meta, el("h3", { text: item.title }), el("p", { class: "desc", text: item.description }));

  card.append(el("p", { class: "k", text: "Dates" }));
  if (!item.dates || !item.dates.length) {
    card.append(el("p", { class: "quiet body", text: "No fixed date." }));
  } else {
    card.append(el("p", { class: "quiet body", text: "Check the dates you want." }));
    const list = el("ul", { class: "dates" });
    item.dates.forEach((date, dateIndex) => {
      const box = el("input", { type: "checkbox", "data-date-index": String(dateIndex) });
      box.checked = decision.dates.includes(date);
      const label = el("label", { class: "date" }, box, el("span", { text: date }));
      list.append(el("li", null, label));
    });
    card.append(list);
  }

  card.append(
    el("p", { class: "k", text: "Cost" }),
    el("p", { class: "body", text: item.cost_estimate }),
    el("p", { class: "quiet body", text: costLine(item) })
  );

  const choices = el("div", { class: "choices" });
  for (const [value, label] of [["yes", "Yes, as is"], ["feedback", "Yes, with feedback"], ["no", "No"]]) {
    const button = el("button", { type: "button", class: "choice", "data-choice": value, text: label });
    button.setAttribute("aria-pressed", decision.choice === value ? "true" : "false");
    choices.append(button);
  }
  card.append(choices);

  const showNote = decision.choice === "feedback" || noteOpen.has(item.id) || Boolean(decision.note);
  if (showNote) {
    const field = el("label", { class: "note-field" });
    field.append(el("span", { text: decision.choice === "feedback" ? "Feedback" : "Note" }));
    const area = el("textarea", { "data-note": "", rows: "3", placeholder: "Optional" });
    area.value = decision.note || "";
    field.append(area);
    card.append(field);
  } else if (decision.choice === "yes" || decision.choice === "no") {
    card.append(el("button", { type: "button", class: "textish", "data-add-note": "", text: "Add note" }));
  }

  card.append(
    el("p", { class: "k", text: "Roll" }),
    el("p", { class: "body", text: item.roll_format }),
    el("p", { class: "k", text: "Calendar" }),
    el("p", { class: "body", text: item.calendar_note })
  );
  if (item.url) {
    card.append(
      el("p", { class: "k", text: "Link" }),
      el("a", {
        class: "out",
        href: item.url,
        target: "_blank",
        rel: "noopener noreferrer",
        text: hostLabel(item.url),
      })
    );
  }

  const details = el("details", { class: "more" });
  details.append(el("summary", { text: "Details" }));
  details.append(detailField("Type", TYPE_LABELS[item.item_type] || item.item_type || ""));
  details.append(detailField("Price basis", BASIS_LABELS[item.price_basis] || item.price_basis || ""));
  details.append(detailField("Verification", item.verification_note || ""));
  if (item.dropped_dates && item.dropped_dates.length) {
    const wrap = el("div");
    wrap.append(el("p", { class: "k", text: "Dropped dates" }));
    const list = el("ul", { class: "dropped-dates" });
    for (const droppedDate of item.dropped_dates) {
      list.append(el("li", null,
        el("span", { class: "when", text: droppedDate.date || "" }),
        el("span", { class: "why", text: droppedDate.reason || "" })
      ));
    }
    wrap.append(list);
    details.append(wrap);
  }
  card.append(details);
  return card;
}

function detailField(label, text) {
  return el("div", { class: "field" },
    el("p", { class: "k", text: label }),
    el("p", { text })
  );
}

function renderList() {
  const list = document.getElementById("list");
  const rows = visibleItems();
  if (!rows.length) {
    list.replaceChildren(el("p", { class: "quiet", text: "Nothing in this filter." }));
  } else {
    const fragment = document.createDocumentFragment();
    for (const item of rows) fragment.append(renderCard(item));
    list.replaceChildren(fragment);
  }
  const filtered = Boolean(document.getElementById("category").value || document.getElementById("status").value);
  document.getElementById("shown").textContent = filtered ? `Showing ${rows.length}` : `${rows.length} items`;
}

function renderCalendar() {
  const events = calendar.slice().sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const root = document.getElementById("calendar");
  root.replaceChildren();
  for (const event of events) {
    const when = event.all_day ? formatAllDay(event.start, event.end) : formatTimed(event.start, event.end);
    const flag = event.transparency === "transparent" ? "free" : "busy";
    const block = el("article", { class: "event" },
      el("div", { class: "ttl", text: event.title || "(untitled)" }),
      el("div", { class: "when", text: `${when} · ${calendarOwner(event.calendar)} · ${flag}` })
    );
    if (event.location) block.append(el("div", { class: "loc", text: event.location }));
    root.append(block);
  }
  document.getElementById("cal-count").textContent = `${events.length} events`;
}

function renderDropped() {
  const list = document.getElementById("dropped");
  list.replaceChildren();
  for (const item of dropped) {
    const entry = el("li", { class: "drop-item" });
    if (item.url) {
      entry.append(el("a", {
        href: item.url,
        target: "_blank",
        rel: "noopener noreferrer",
        text: item.title || "Untitled",
      }));
    } else {
      entry.append(el("p", { text: item.title || "Untitled" }));
    }
    entry.append(el("p", { text: item.reason || "" }));
    list.append(entry);
  }
  document.getElementById("leftout-label").textContent = `Left out (${dropped.length})`;
}

function fillFilters() {
  const counts = new Map();
  const seen = [];
  for (const item of items) {
    counts.set(item.category, (counts.get(item.category) || 0) + 1);
    if (!seen.includes(item.category)) seen.push(item.category);
  }
  const category = document.getElementById("category");
  category.replaceChildren(el("option", { value: "", text: `All (${items.length})` }));
  for (const name of seen) {
    category.append(el("option", { value: name, text: `${categoryLabel(name)} (${counts.get(name)})` }));
  }
  const status = document.getElementById("status");
  status.replaceChildren();
  for (const [value, label] of STATUS_OPTIONS) status.append(el("option", { value, text: label }));
}

function updateChrome() {
  const totals = tally();
  document.getElementById("progress").textContent = `${totals.reviewed} of ${totals.total} reviewed`;
  const budget = document.getElementById("budget");
  budget.textContent = moneyClause(totals);
  budget.classList.toggle("over", totals.budget > BUDGET_CAP);
  const meter = document.getElementById("meter");
  meter.setAttribute("aria-valuenow", String(totals.reviewed));
  meter.setAttribute("aria-valuemax", String(totals.total));
  meter.setAttribute("aria-label", `${totals.reviewed} of ${totals.total} reviewed`);
  document.getElementById("meter-bar").style.width = totals.total ? `${(totals.reviewed / totals.total) * 100}%` : "0";
}

function setStatus(text) {
  document.getElementById("status").textContent = text;
}

function setDialogStatus(text) {
  document.getElementById("dialog-status").textContent = text;
}

function fillExport() {
  const text = buildLog();
  document.getElementById("log").value = text;
  document.getElementById("export-summary").textContent = summaryLine(tally());
}

function onChoice(id, choice) {
  const decision = ensure(id);
  decision.choice = decision.choice === choice ? null : choice;
  cleanup(id);
  persist();
  setStatus("");
  renderList();
  updateChrome();
  if (decisions[id] && decisions[id].choice === "feedback") {
    const area = document.querySelector(`${cardSelector(id)} textarea[data-note]`);
    if (area) area.focus();
  }
}

function onAddNote(id) {
  noteOpen.add(id);
  renderList();
  const area = document.querySelector(`${cardSelector(id)} textarea[data-note]`);
  if (area) area.focus();
}

function onDate(id, index, checked) {
  const item = byId.get(id);
  if (!item || !item.dates || !item.dates[index]) return;
  const decision = ensure(id);
  const chosen = new Set(decision.dates);
  if (checked) chosen.add(item.dates[index]);
  else chosen.delete(item.dates[index]);
  decision.dates = item.dates.filter((date) => chosen.has(date));
  cleanup(id);
  persist();
}

function onNote(id, value) {
  const decision = ensure(id);
  decision.note = value;
  cleanup(id);
  persist();
}

function parseImport(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("shape");
  if (data.app != null && data.app !== "roll-review") throw new Error("shape");
  if (data.version != null && data.version !== 1) throw new Error("shape");
  if (!data.decisions || typeof data.decisions !== "object" || Array.isArray(data.decisions)) throw new Error("shape");
  const next = {};
  let kept = 0;
  let skipped = 0;
  for (const [id, raw] of Object.entries(data.decisions)) {
    const normalized = normalize(id, raw);
    if (!normalized) {
      skipped += 1;
      continue;
    }
    next[id] = normalized;
    kept += 1;
  }
  return { decisions: next, kept, skipped };
}

function hasProgress() {
  return Object.keys(decisions).length > 0;
}

async function importFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    setDialogStatus("Could not read that file.");
    return;
  }
  let parsed;
  try {
    parsed = parseImport(data);
  } catch {
    setDialogStatus("That file is not a review export.");
    return;
  }
  if (hasProgress() && !confirm("Replace the decisions on this device with this file?")) {
    setDialogStatus("Import canceled.");
    return;
  }
  decisions = parsed.decisions;
  noteOpen.clear();
  persist();
  renderList();
  updateChrome();
  fillExport();
  const skipped = parsed.skipped ? ` ${parsed.skipped} skipped.` : "";
  setDialogStatus(`Imported ${parsed.kept} decisions.${skipped}`);
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = el("a", { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function copyLog() {
  const text = buildLog();
  const log = document.getElementById("log");
  const button = document.getElementById("copy-log");
  log.value = text;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
    setDialogStatus("Copied.");
  } catch {
    log.focus();
    log.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    button.textContent = ok ? "Copied" : "Copy to clipboard";
    setDialogStatus(ok ? "Copied." : "Select the log and copy it.");
  }
  setTimeout(() => { button.textContent = "Copy to clipboard"; }, 1600);
}

function wire() {
  document.getElementById("category").addEventListener("change", renderList);
  document.getElementById("status").addEventListener("change", renderList);

  const list = document.getElementById("list");
  list.addEventListener("click", (event) => {
    const choice = event.target.closest("button[data-choice]");
    if (choice) {
      const card = choice.closest("article[data-id]");
      if (card) onChoice(card.dataset.id, choice.dataset.choice);
      return;
    }
    const add = event.target.closest("button[data-add-note]");
    if (add) {
      const card = add.closest("article[data-id]");
      if (card) onAddNote(card.dataset.id);
    }
  });
  list.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches("input[data-date-index]")) return;
    const card = input.closest("article[data-id]");
    if (!card) return;
    onDate(card.dataset.id, Number(input.dataset.dateIndex), input.checked);
  });
  list.addEventListener("input", (event) => {
    const area = event.target;
    if (!(area instanceof HTMLTextAreaElement) || !area.matches("textarea[data-note]")) return;
    const card = area.closest("article[data-id]");
    if (!card) return;
    onNote(card.dataset.id, area.value);
  });

  document.getElementById("reset").addEventListener("click", () => {
    if (!confirm("Clear every decision on this device?")) return;
    decisions = {};
    noteOpen.clear();
    persist();
    renderList();
    updateChrome();
    setStatus("Cleared.");
  });

  document.getElementById("export-open").addEventListener("click", () => {
    fillExport();
    setDialogStatus("");
    document.getElementById("export-dialog").showModal();
  });
  document.getElementById("export-close").addEventListener("click", () => {
    document.getElementById("export-dialog").close();
  });
  document.getElementById("copy-log").addEventListener("click", () => { copyLog(); });
  document.getElementById("download-txt").addEventListener("click", () => {
    const text = buildLog();
    document.getElementById("log").value = text;
    download("roll-review.txt", text, "text/plain;charset=utf-8");
  });
  document.getElementById("download-json").addEventListener("click", () => {
    download("roll-review.json", `${JSON.stringify(buildExportObject(), null, 2)}\n`, "application/json;charset=utf-8");
  });
  document.getElementById("import-open").addEventListener("click", () => {
    document.getElementById("import-file").click();
  });
  document.getElementById("import-file").addEventListener("change", () => {
    const input = document.getElementById("import-file");
    const file = input.files && input.files[0];
    input.value = "";
    if (file) importFile(file);
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    hydrate(readStore());
    noteOpen.clear();
    renderList();
    updateChrome();
  });
}

async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

async function init() {
  wire();
  try {
    const [recommendations, conflicts, leftOut] = await Promise.all([
      getJSON("data/recommendations.json"),
      getJSON("data/calendar-conflicts.json"),
      getJSON("data/dropped-items.json"),
    ]);
    if (!Array.isArray(recommendations) || !Array.isArray(conflicts) || !Array.isArray(leftOut)) {
      throw new Error("unexpected data shape");
    }
    items = recommendations;
    calendar = conflicts;
    dropped = leftOut;
    byId = new Map(items.map((item) => [item.id, item]));
    indexById = new Map(items.map((item, index) => [item.id, index]));
    hydrate(readStore());
    persist();
    fillFilters();
    renderCalendar();
    renderDropped();
    renderList();
    updateChrome();
    document.getElementById("export-open").disabled = false;
    document.getElementById("reset").disabled = false;
  } catch (error) {
    console.error(error);
    document.getElementById("list").replaceChildren(el("p", { class: "quiet", text: "Could not load the review data." }));
  }
}

init();
