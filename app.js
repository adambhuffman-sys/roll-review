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

const SHORT_LABEL = {
  "oddities-bingo": "Oddities Bingo",
  "mosi-skywatch": "MOSI SkyWatch",
  "seminole-heights-night-market": "Night Market",
  "carrollwood-players-schtick": "Mel Brooks revue",
  "carrollwood-players-prescription-murder": "Prescription: Murder",
  "contra-dance-jan-9": "Contra dance",
  "boyd-hill-astronomy-night": "Boyd Hill",
  "childrens-gasparilla-night-air-invasion": "Gasparilla night show",
  "chicken-yoga-ybor": "Chicken Yoga",
  "cultura-marti-maceo": "Cultura",
  "torpedo-room-swing": "Torpedo Room",
  "third-thursday-kress": "Kress",
  "great-gatsby-straz": "Gatsby",
  "jobsite-much-ado": "Much Ado",
  "dali-late-thursday": "The Dalí",
  "tampa-museum-art-thursdays": "Tampa Museum",
  "ybor-saturday-market": "Ybor Saturday Market",
  "ybor-day-combo": "Ybor Sunday",
  "black-flag-fire-flow": "Fire & Flow",
  "keel-farms-line-dancing": "Keel Farms",
  "obriens-line-dancing": "O'Brien's",
  "tango-fundamentals-carrollwood": "Tango fundamentals",
  "tarpon-epiphany-cross-dive": "Epiphany",
  "busch-gardens-kanes-promo": "Busch Gardens",
  "launch-oncall-boarding-pass": "Launch boarding pass",
  "pixels-on-pathfinder": "Pixels on Pathfinder",
  "hellas-greek-bakery-tarpon": "Greek bakery",
  "tarpon-sponge-docks-boat": "Sponge docks",
  "ybor-portrait-tour": "Ybor portrait tour",
};

const ALIASES = [
  ["Carrollwood Players Mel Brooks revue", "carrollwood-players-schtick"],
  ["Carrollwood Players' Prescription: Murder", "carrollwood-players-prescription-murder"],
  ["Prescription: Murder", "carrollwood-players-prescription-murder"],
  ["Seminole Heights Night Market", "seminole-heights-night-market"],
  ["Carrollwood Players revue", "carrollwood-players-schtick"],
  ["Gasparilla night show", "childrens-gasparilla-night-air-invasion"],
  ["Nighttime Air Invasion", "childrens-gasparilla-night-air-invasion"],
  ["Ybor Saturday Market", "ybor-saturday-market"],
  ["Kress Third Thursday", "third-thursday-kress"],
  ["Third Thursday", "third-thursday-kress"],
  ["MOSI SkyWatch", "mosi-skywatch"],
  ["Oddities Bingo", "oddities-bingo"],
  ["Night Market", "seminole-heights-night-market"],
  ["Chicken Yoga", "chicken-yoga-ybor"],
  ["Torpedo Room", "torpedo-room-swing"],
  ["Greek bakery", "hellas-greek-bakery-tarpon"],
  ["sponge docks", "tarpon-sponge-docks-boat"],
  ["Ybor Sunday", "ybor-day-combo"],
  ["Mel Brooks", "carrollwood-players-schtick"],
  ["Boyd Hill", "boyd-hill-astronomy-night"],
  ["contra dance", "contra-dance-jan-9"],
  ["Much Ado", "jobsite-much-ado"],
  ["SkyWatch", "mosi-skywatch"],
  ["Epiphany", "tarpon-epiphany-cross-dive"],
  ["Cultura", "cultura-marti-maceo"],
  ["Gatsby", "great-gatsby-straz"],
  ["Kress", "third-thursday-kress"],
  ["Carrollwood Players", "carrollwood"],
].sort((a, b) => b[0].length - a[0].length);

let items = [];
let calendar = [];
let dropped = [];
let decisions = {};
let sortMode = "date";
let categoryFilter = "";
let wildcardFilter = false;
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
  return decisions[id] || { choice: null, note: "", dates: [], date_wildcard: false };
}

function canWildcard(item) {
  return (item.dates || []).length >= 3;
}

function isWildcard(item) {
  return canWildcard(item) && decisionOf(item.id).date_wildcard === true;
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

function wildcardYesItems() {
  return items.filter((item) => {
    const decision = decisionOf(item.id);
    return isWildcard(item) && (decision.choice === "yes" || decision.choice === "feedback");
  });
}

function formatItem(item, decision, noteLabel) {
  const lines = [`${item.id} | ${item.title}`];
  if (decision.date_wildcard && canWildcard(item)) {
    lines.push("  Dates: WILDCARD (decide later)");
  } else {
    for (const date of decision.dates || []) lines.push(`  dates: ${date}`);
  }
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
  const wildcards = wildcardYesItems();
  lines.push("Wildcard dates", "");
  if (!wildcards.length) lines.push("(none)", "");
  else {
    for (const item of wildcards) lines.push(`${item.id} | ${item.title}`, "");
  }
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
    if (!decision.choice && !(decision.note || "").trim() && decision.dates.length === 0 && !decision.date_wildcard) continue;
    out[item.id] = {
      choice: decision.choice,
      note: decision.note || "",
      dates: decision.dates.slice(),
      date_wildcard: decision.date_wildcard === true,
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
      wildcard_dates: wildcardYesItems().map((item) => ({ id: item.id, title: item.title })),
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
  const date_wildcard = raw.date_wildcard === true && (item.dates || []).length >= 3;
  if (!choice && !note && dates.length === 0 && !date_wildcard) return null;
  return { choice, note, dates, date_wildcard };
}

function readStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw || raw.v !== 1 || !raw.decisions || typeof raw.decisions !== "object" || Array.isArray(raw.decisions)) {
      return { decisions: {}, sort: "date" };
    }
    return {
      decisions: raw.decisions,
      sort: raw.sort === "category" ? "category" : "date",
    };
  } catch {
    return { decisions: {}, sort: "date" };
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, decisions, sort: sortMode }));
  } catch {
    setStatus("Could not save in this browser.");
  }
}

function ensure(id) {
  if (!decisions[id]) decisions[id] = { choice: null, note: "", dates: [], date_wildcard: false };
  if (decisions[id].date_wildcard == null) decisions[id].date_wildcard = false;
  return decisions[id];
}

function cleanup(id) {
  const decision = decisions[id];
  if (!decision) return;
  if (!decision.choice && !decision.note && decision.dates.length === 0 && !decision.date_wildcard) delete decisions[id];
}

function cardSelector(id) {
  return `article[data-id="${String(id).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;
}

const DATE_ONE = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(Jan|Dec)\s+(\d{1,2}),\s+(2026|2027)(?:,\s*(\d{1,2}):(\d{2})\s*(AM|PM))?/i;

function parseDay(raw) {
  const match = String(raw).match(DATE_ONE);
  if (!match) return null;
  const month = match[2].toLowerCase() === "dec" ? 12 : 1;
  const day = Number(match[3]);
  const year = Number(match[4]);
  let minutes = null;
  if (match[5]) {
    let hour = Number(match[5]);
    const minute = Number(match[6]);
    const ap = match[7].toUpperCase();
    if (ap === "PM" && hour !== 12) hour += 12;
    if (ap === "AM" && hour === 12) hour = 0;
    minutes = hour * 60 + minute;
  }
  const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { key, year, month, day, minutes };
}

function annotateItems() {
  for (const item of items) {
    item._days = (item.dates || []).map(parseDay).filter(Boolean);
    item._earliest = item._days.length
      ? item._days.slice().sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : (a.minutes ?? 9999) - (b.minutes ?? 9999)))[0]
      : null;
  }
}

function timeOn(item, key) {
  const hits = item._days.filter((day) => day.key === key && day.minutes != null);
  if (!hits.length) return 9999;
  return Math.min(...hits.map((day) => day.minutes));
}

function categoryOrder() {
  const seen = [];
  for (const item of items) {
    if (!seen.includes(item.category)) seen.push(item.category);
  }
  return seen;
}

function shortLabel(item) {
  return SHORT_LABEL[item.id] || item.title;
}

function formatMinutes(minutes) {
  if (minutes == null) return "";
  let hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const ap = hour >= 12 ? "PM" : "AM";
  hour %= 12;
  if (hour === 0) hour = 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${ap}`;
}

function monthDay(day) {
  return `${day.month === 12 ? "Dec" : "Jan"} ${day.day}`;
}

function formatDayHeading(day) {
  const date = new Date(Date.UTC(day.year, day.month - 1, day.day));
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(date);
  const month = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short" }).format(date);
  return `${weekday} ${month} ${day.day}, ${day.year}`;
}

function isEvening(day) {
  return day.minutes != null && day.minutes >= 17 * 60;
}

function sharedDays(a, b) {
  const pairs = [];
  for (const left of a._days) {
    for (const right of b._days) {
      if (left.key === right.key) pairs.push({ left, right });
    }
  }
  return pairs;
}

function companionDetail(pairs) {
  const byKey = new Map();
  for (const pair of pairs) {
    if (!byKey.has(pair.right.key)) byKey.set(pair.right.key, pair);
  }
  const unique = [...byKey.values()];
  if (unique.length === 1) {
    const pair = unique[0];
    const when = monthDay(pair.right);
    const clock = formatMinutes(pair.right.minutes);
    return clock ? `${when}, ${clock}` : when;
  }
  return unique.map((pair) => monthDay(pair.right)).join(", ");
}

function companionsOf(item) {
  const night = [];
  const day = [];
  for (const other of items) {
    if (other.id === item.id) continue;
    const pairs = sharedDays(item, other).sort((a, b) => (
      a.right.key < b.right.key ? -1 : a.right.key > b.right.key ? 1 : (a.right.minutes ?? 9999) - (b.right.minutes ?? 9999)
    ));
    if (!pairs.length) continue;
    const row = {
      id: other.id,
      label: shortLabel(other),
      detail: companionDetail(pairs),
      sort: `${pairs[0].right.key}-${String(pairs[0].right.minutes ?? 9999).padStart(4, "0")}`,
    };
    const anyNight = pairs.some((pair) => isEvening(pair.left) && isEvening(pair.right));
    (anyNight ? night : day).push(row);
  }
  night.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : a.label.localeCompare(b.label)));
  day.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : a.label.localeCompare(b.label)));
  return { night, day };
}

function resolveAlias(target, item) {
  if (target !== "carrollwood") return target;
  const keys = new Set(item._days.map((day) => day.key));
  const schtick = byId.get("carrollwood-players-schtick");
  const murder = byId.get("carrollwood-players-prescription-murder");
  const hitsSchtick = schtick && schtick._days.some((day) => keys.has(day.key));
  const hitsMurder = murder && murder._days.some((day) => keys.has(day.key));
  if (hitsSchtick && !hitsMurder) return schtick.id;
  if (hitsMurder && !hitsSchtick) return murder.id;
  return null;
}

function leftEdge(text, index) {
  if (index <= 0) return true;
  return /[^\p{L}\p{N}]/u.test(text[index - 1]);
}

function rightEdge(text, index) {
  if (index >= text.length) return true;
  return /[^\p{L}\p{N}]/u.test(text[index]);
}

function linkify(item, text) {
  const parts = [];
  let index = 0;
  const source = String(text || "");
  while (index < source.length) {
    let best = null;
    for (const [phrase, target] of ALIASES) {
      if (source.slice(index, index + phrase.length).toLowerCase() !== phrase.toLowerCase()) continue;
      if (!leftEdge(source, index) || !rightEdge(source, index + phrase.length)) continue;
      const id = resolveAlias(target, item);
      if (!id || id === item.id || !byId.has(id)) continue;
      if (!best || phrase.length > best.phrase.length) best = { phrase, id };
    }
    if (best) {
      parts.push({ id: best.id, text: source.slice(index, index + best.phrase.length) });
      index += best.phrase.length;
    } else {
      const last = parts[parts.length - 1];
      if (last && !last.id) last.text += source[index];
      else parts.push({ text: source[index] });
      index += 1;
    }
  }
  return parts;
}

function appendLinkedText(parent, item, text) {
  for (const part of linkify(item, text)) {
    if (part.id) {
      parent.append(el("a", {
        href: `#item-${part.id}`,
        class: "jump",
        "data-jump": part.id,
        text: part.text,
      }));
    } else {
      parent.append(document.createTextNode(part.text));
    }
  }
}

function companionLine(label, rows) {
  if (!rows.length) return null;
  const line = el("p", { class: "same" });
  line.append(document.createTextNode(`${label} `));
  rows.forEach((row, index) => {
    if (index) line.append(document.createTextNode(", "));
    line.append(el("a", { href: `#item-${row.id}`, class: "jump", "data-jump": row.id, text: row.label }));
    if (row.detail) line.append(document.createTextNode(` (${row.detail})`));
  });
  return line;
}

function visibleItems() {
  const status = document.getElementById("status").value;
  return items.filter((item) => {
    if (categoryFilter && item.category !== categoryFilter) return false;
    if (wildcardFilter && !isWildcard(item)) return false;
    const choice = decisionOf(item.id).choice || "";
    if (status === "undecided") return !choice;
    if (status) return choice === status;
    return true;
  });
}

function ordered(list) {
  if (sortMode === "category") {
    const rank = new Map(categoryOrder().map((name, index) => [name, index]));
    return list.slice().sort((a, b) => {
      const category = rank.get(a.category) - rank.get(b.category);
      if (category) return category;
      return indexById.get(a.id) - indexById.get(b.id);
    });
  }
  return list.slice().sort((a, b) => {
    if (a._earliest && !b._earliest) return -1;
    if (!a._earliest && b._earliest) return 1;
    if (a._earliest && b._earliest && a._earliest.key !== b._earliest.key) {
      return a._earliest.key < b._earliest.key ? -1 : 1;
    }
    if (a._earliest && b._earliest) {
      const time = timeOn(a, a._earliest.key) - timeOn(b, b._earliest.key);
      if (time) return time;
    }
    if (!a._earliest && !b._earliest && a.category !== b.category) {
      const rank = new Map(categoryOrder().map((name, index) => [name, index]));
      return rank.get(a.category) - rank.get(b.category);
    }
    return indexById.get(a.id) - indexById.get(b.id);
  });
}

function renderCard(item, place) {
  const decision = decisionOf(item.id);
  const card = el("article", {
    class: "card",
    id: `item-${item.id}`,
    "data-id": item.id,
    "data-state": decision.choice || "",
  });
  const meta = el("p", { class: "meta" });
  meta.append(el("span", { class: "idx", text: String(place) }));
  meta.append(el("span", { class: "cat", text: categoryLabel(item.category) }));
  if (item.flexible) meta.append(el("span", { class: "tag", text: "Flexible" }));
  if (!item.source_verified) meta.append(el("span", { class: "tag unverified", text: "Unverified" }));
  if (decision.choice) meta.append(el("span", { class: "tag state", text: CHOICE_LABEL[decision.choice] }));
  if (isWildcard(item)) meta.append(el("span", { class: "tag wildcard", text: "Wildcard" }));
  card.append(meta, el("h3", { text: item.title }), el("p", { class: "desc", text: item.description }));

  card.append(el("p", { class: "k", text: "Dates" }));
  if (!item.dates || !item.dates.length) {
    card.append(el("p", { class: "quiet body", text: "No fixed date." }));
  } else {
    if (canWildcard(item)) {
      const toggle = el("label", { class: "date wildcard-toggle" });
      const box = el("input", { type: "checkbox", "data-wildcard": "true" });
      box.checked = decision.date_wildcard === true;
      toggle.append(box, el("span", { text: "Wildcard — pick a date later" }));
      card.append(toggle);
    }
    card.append(el("p", { class: "quiet body", text: isWildcard(item) ? "Date checks are saved and ignored until Wildcard is off." : "Check the dates you want." }));
    const list = el("ul", { class: isWildcard(item) ? "dates held" : "dates" });
    item.dates.forEach((date, dateIndex) => {
      const box = el("input", { type: "checkbox", "data-date-index": String(dateIndex) });
      box.checked = decision.dates.includes(date);
      box.disabled = isWildcard(item);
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
    el("p", { class: "k", text: "Calendar" })
  );
  const note = el("p", { class: "body" });
  appendLinkedText(note, item, item.calendar_note);
  card.append(note);
  const company = companionsOf(item);
  const nightLine = companionLine("Same night as:", company.night);
  const dayLine = companionLine("Same day as:", company.day);
  if (nightLine) card.append(nightLine);
  if (dayLine) card.append(dayLine);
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

function dayHeading(day, group) {
  const row = el("div", { class: "day-row", id: `day-${day.key}` });
  const top = el("div", { class: "day-top" });
  top.append(el("h2", { text: formatDayHeading(day) }), el("span", { class: "quiet", text: String(group.length) }));
  row.append(top);
  if (group.length > 1) {
    const roster = el("p", { class: "roster" });
    group.forEach((item, index) => {
      if (index) roster.append(document.createTextNode(" · "));
      roster.append(el("a", { href: `#item-${item.id}`, class: "jump", "data-jump": item.id, text: shortLabel(item) }));
    });
    row.append(roster);
  }
  return row;
}

function renderList() {
  const list = document.getElementById("list");
  const rows = visibleItems();
  const place = new Map(ordered(items).map((item, index) => [item.id, index + 1]));
  if (!rows.length) {
    list.replaceChildren(el("p", { class: "quiet", text: "Nothing in this filter." }));
  } else {
    const fragment = document.createDocumentFragment();
    if (sortMode === "date") appendDateGroups(fragment, rows, place);
    else appendCategoryGroups(fragment, rows, place);
    list.replaceChildren(fragment);
  }
  const filtered = Boolean(categoryFilter || wildcardFilter || document.getElementById("status").value);
  document.getElementById("shown").textContent = filtered ? `Showing ${rows.length}` : `${rows.length} items`;
  syncHeaderOffset();
}

function appendDateGroups(fragment, rows, place) {
  const dated = ordered(rows.filter((item) => item._earliest));
  const undated = ordered(rows.filter((item) => !item._earliest));
  let key = "";
  let bucket = [];
  const flush = () => {
    if (!bucket.length) return;
    fragment.append(dayHeading(bucket[0]._earliest, bucket));
    for (const item of bucket) fragment.append(renderCard(item, place.get(item.id)));
    bucket = [];
  };
  for (const item of dated) {
    if (item._earliest.key !== key) {
      flush();
      key = item._earliest.key;
    }
    bucket.push(item);
  }
  flush();
  if (!undated.length) return;
  const section = el("div", { class: "day-row", id: "section-undated" });
  const top = el("div", { class: "day-top" });
  top.append(el("h2", { text: "No fixed date" }), el("span", { class: "quiet", text: String(undated.length) }));
  section.append(top);
  fragment.append(section);
  for (const category of categoryOrder()) {
    const group = undated.filter((item) => item.category === category);
    if (!group.length) continue;
    fragment.append(el("p", { class: "subhead", text: categoryLabel(category) }));
    for (const item of group) fragment.append(renderCard(item, place.get(item.id)));
  }
}

function appendCategoryGroups(fragment, rows, place) {
  const sorted = ordered(rows);
  for (const category of categoryOrder()) {
    const group = sorted.filter((item) => item.category === category);
    if (!group.length) continue;
    const row = el("div", { class: "day-row", id: `cat-${category}` });
    const top = el("div", { class: "day-top" });
    top.append(el("h2", { text: categoryLabel(category) }), el("span", { class: "quiet", text: String(group.length) }));
    row.append(top);
    fragment.append(row);
    for (const item of group) fragment.append(renderCard(item, place.get(item.id)));
  }
}

function syncHeaderOffset() {
  const top = document.querySelector(".top");
  if (!top) return;
  document.documentElement.style.setProperty("--header", `${top.offsetHeight + 8}px`);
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
  for (const item of items) counts.set(item.category, (counts.get(item.category) || 0) + 1);
  const chips = document.getElementById("chips");
  chips.replaceChildren(chipButton("", `All (${items.length})`));
  for (const name of categoryOrder()) {
    chips.append(chipButton(name, `${categoryLabel(name)} (${counts.get(name)})`));
  }
  const status = document.getElementById("status");
  const current = status.value;
  status.replaceChildren();
  for (const [value, label] of STATUS_OPTIONS) status.append(el("option", { value, text: label }));
  if (current) status.value = current;
  paintSort();
}

function chipButton(value, label) {
  const button = el("button", { type: "button", "data-category": value, text: label });
  button.setAttribute("aria-pressed", value === categoryFilter ? "true" : "false");
  return button;
}

function paintSort() {
  document.getElementById("sort-date").setAttribute("aria-pressed", sortMode === "date" ? "true" : "false");
  document.getElementById("sort-category").setAttribute("aria-pressed", sortMode === "category" ? "true" : "false");
  const chips = document.getElementById("chips");
  for (const button of chips.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.dataset.category === categoryFilter ? "true" : "false");
  }
  if (!categoryFilter) chips.scrollLeft = 0;
  const wildcardButton = document.getElementById("wildcard-filter");
  if (wildcardButton) wildcardButton.setAttribute("aria-pressed", wildcardFilter ? "true" : "false");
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

function onWildcard(id, on) {
  const item = byId.get(id);
  if (!item || !canWildcard(item)) return;
  const decision = ensure(id);
  decision.date_wildcard = on === true;
  cleanup(id);
  persist();
  renderList();
}

function onDate(id, index, checked) {
  const item = byId.get(id);
  if (!item || !item.dates || !item.dates[index] || isWildcard(item)) return;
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

function revealAndScroll(id) {
  if (!document.getElementById(`item-${id}`)) {
    categoryFilter = "";
    wildcardFilter = false;
    document.getElementById("status").value = "";
    paintSort();
    renderList();
  }
  const target = document.getElementById(`item-${id}`);
  if (!target) return;
  target.classList.add("landed");
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(() => target.classList.remove("landed"), 1600);
}

function wire() {
  document.getElementById("status").addEventListener("change", renderList);
  document.getElementById("sort-date").addEventListener("click", () => {
    sortMode = "date";
    paintSort();
    persist();
    renderList();
  });
  document.getElementById("sort-category").addEventListener("click", () => {
    sortMode = "category";
    paintSort();
    persist();
    renderList();
  });
  document.getElementById("chips").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-category]");
    if (!button) return;
    categoryFilter = button.dataset.category;
    paintSort();
    renderList();
  });
  window.addEventListener("resize", syncHeaderOffset);

  const list = document.getElementById("list");
  list.addEventListener("click", (event) => {
    const jump = event.target.closest("a.jump");
    if (jump) {
      event.preventDefault();
      revealAndScroll(jump.dataset.jump);
      return;
    }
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
  document.getElementById("wildcard-filter").addEventListener("click", () => {
    wildcardFilter = !wildcardFilter;
    paintSort();
    renderList();
  });
  list.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const card = input.closest("article[data-id]");
    if (!card) return;
    if (input.matches("input[data-wildcard]")) {
      onWildcard(card.dataset.id, input.checked);
      return;
    }
    if (!input.matches("input[data-date-index]")) return;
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
    const saved = readStore();
    sortMode = saved.sort;
    hydrate(saved.decisions);
    noteOpen.clear();
    paintSort();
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
    annotateItems();
    const saved = readStore();
    sortMode = saved.sort;
    hydrate(saved.decisions);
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
