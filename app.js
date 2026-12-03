// app.js — connects the page to the engine (engine/plan.js and engine/ics.js).
//
// It reads the form, shows errors, draws the plan cards, and runs the
// buttons. All the rules live in plan.js and ics.js; this file only handles
// what the user sees and clicks.

const byId = (id) => document.getElementById(id);

// The form fields. Each has an <input>/<select> with this id, and a
// <p id="[name]-error"> under it for its error message.
const FIELDS = [
  "interviewDate", "interviewTime", "company", "role",
  "interviewStage", "prepTime", "prepMinutes",
];

const DAY_LABELS = { prep: "Prep", dayBefore: "Day before", interview: "Interview day" };

let currentPlan = null;    // the plan on screen, kept for the download button


// ─── 1. Setting up the form ────────────────────────────────────────────────

function setUpForm() {
  // Interview stage options come from tasks.js, so the wording lives in one place.
  const stageSelect = byId("interviewStage");
  for (const [value, label] of Object.entries(TASK_TEXT.interviewStages)) {
    stageSelect.append(new Option(label, value));
  }

  setUpRoleSuggestions();

  updateDateMin();
  showZone();
  updateMode();
  applyCalendarLayout(isAppleDevice());
}

// Stop the date picker offering past days. "Today" depends on the time zone.
// (validate() still checks it, because some browsers let you type a past date.)
function updateDateMin() {
  byId("interviewDate").min = toDateString(new Date(), selectedZone);
}


// ─── 1a. Role suggestions ──────────────────────────────────────────────────
// The Role field stays free text. As you type, a list under it shows matching
// roles from engine/roles.js, grouped by family. It follows the standard
// accessible "combobox" pattern:
//   ↓ / ↑     move through the suggestions (↓ also opens the list)
//   Enter     use the highlighted suggestion
//   Escape    close the list (Tab closes it too)
// Screen readers hear which suggestion is highlighted (aria-activedescendant).

let roleOptions = [];        // the option elements currently in the list
let roleActive = -1;         // which one is highlighted (-1 = none)

function setUpRoleSuggestions() {
  const input = byId("role");
  input.addEventListener("input", () => {
    if (document.activeElement === input) openRoleList(input.value);   // only while the user types
  });
  input.addEventListener("keydown", onRoleKey);
  input.addEventListener("blur", () => setTimeout(closeRoleList, 0));
  const toggle = byId("role-toggle");
  toggle.addEventListener("mousedown", (event) => event.preventDefault());   // keep focus in the field
  toggle.addEventListener("click", () => {
    if (!byId("role-listbox").hidden) { closeRoleList(); return; }
    input.focus();
    openRoleList("");                                // the button shows every suggestion
  });
}

// Roles containing the typed text (any case), grouped by family.
function roleMatches(text) {
  const wanted = text.trim().toLowerCase();
  return ROLE_SUGGESTIONS
    .map((group) => ({ family: group.family, roles: group.roles.filter((r) => r.toLowerCase().includes(wanted)) }))
    .filter((group) => group.roles.length > 0);
}

function openRoleList(text) {
  const list = byId("role-listbox");
  const groups = roleMatches(text);
  roleOptions = [];
  roleActive = -1;
  list.replaceChildren(...groups.map((group, g) => {
    const box = el("div", "combobox-group");
    box.setAttribute("role", "group");
    const heading = el("div", "combobox-heading", group.family);
    heading.id = `role-group-${g}`;
    box.setAttribute("aria-labelledby", heading.id);
    box.append(heading);
    for (const role of group.roles) {
      const option = el("div", "combobox-option", role);
      option.id = `role-option-${roleOptions.length}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.addEventListener("mousedown", (event) => event.preventDefault());   // keep focus in the field
      option.addEventListener("click", () => chooseRole(role));
      roleOptions.push(option);
      box.append(option);
    }
    return box;
  }));
  if (roleOptions.length === 0) { closeRoleList(); return; }   // nothing matches: just keep typing
  list.hidden = false;
  list.scrollTop = 0;
  byId("role").setAttribute("aria-expanded", "true");
  byId("role").removeAttribute("aria-activedescendant");
}

function closeRoleList() {
  byId("role-listbox").hidden = true;
  byId("role").setAttribute("aria-expanded", "false");
  byId("role").removeAttribute("aria-activedescendant");
  roleActive = -1;
}

function setRoleActive(index) {
  roleOptions.forEach((option, i) => {
    option.classList.toggle("is-active", i === index);
    option.setAttribute("aria-selected", String(i === index));
  });
  roleActive = index;
  const option = roleOptions[index];
  byId("role").setAttribute("aria-activedescendant", option.id);
  option.scrollIntoView({ block: "nearest" });       // keep it in view inside the list
}

function chooseRole(role) {
  const input = byId("role");
  input.value = role;
  input.dispatchEvent(new Event("change", { bubbles: true }));   // clears any "Enter the role" error
  closeRoleList();
}

function onRoleKey(event) {
  const open = !byId("role-listbox").hidden;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    if (!open) openRoleList(byId("role").value);
    if (roleOptions.length) setRoleActive(Math.min(roleActive + 1, roleOptions.length - 1));
  } else if (event.key === "ArrowUp" && open) {
    event.preventDefault();
    setRoleActive(Math.max(roleActive - 1, 0));
  } else if (event.key === "Enter" && open && roleActive >= 0) {
    event.preventDefault();                          // pick the suggestion, don't send the form
    chooseRole(roleOptions[roleActive].textContent);
  } else if (event.key === "Escape" && open) {
    event.preventDefault();
    closeRoleList();
  } else if (event.key === "Tab") {
    closeRoleList();
  }
}


// ─── 1b. Time zone ─────────────────────────────────────────────────────────
// We start with the zone the device reports. The user can change it with
// "Change", which shows every time zone the browser knows about (about 400,
// worldwide), grouped by region. The list and each zone's daylight-saving
// rules come from the browser itself, so we don't keep our own copy.

let selectedZone = browserTimeZone();

const REGIONS = ["Africa", "America", "Antarctica", "Asia", "Atlantic",
                 "Australia", "Europe", "Indian", "Pacific"];

function isValidZone(zone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// Every zone the browser knows, e.g. "Asia/Karachi". "Etc/GMT+5"-style
// entries are left out: their signs are backwards and they confuse people.
function allTimeZones() {
  let zones = [];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    // Older browsers can't list zones; the user's own zone and UTC still work.
  }
  zones = zones.filter((zone) => !zone.startsWith("Etc/"));
  for (const extra of [selectedZone, "UTC"]) {
    if (!zones.includes(extra)) zones.push(extra);
  }
  return zones;
}

// The zone's current difference from UTC, e.g. "GMT-7" or "GMT+5:30".
function zoneOffset(zone) {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part ? part.value : "";
  } catch {
    return "";
  }
}

// Some browsers still list a few cities under old names. The zone itself is
// correct; we only show the name people use today.
const CURRENT_CITY_NAMES = {
  "Calcutta": "Kolkata", "Kiev": "Kyiv", "Saigon": "Ho Chi Minh City",
  "Katmandu": "Kathmandu", "Rangoon": "Yangon", "Godthab": "Nuuk",
  "Asmera": "Asmara", "Faeroe": "Faroe", "Truk": "Chuuk", "Ponape": "Pohnpei",
  "Enderbury": "Kanton", "Coral Harbour": "Atikokan",
};

// "America/Argentina/Buenos_Aires" → "Buenos Aires (Argentina)",
// "Asia/Calcutta" → "Kolkata", "Asia/Karachi" → "Karachi"
function zoneCity(zone) {
  const parts = zone.split("/").map((p) => p.replace(/_/g, " "));
  const last = parts[parts.length - 1];
  const city = CURRENT_CITY_NAMES[last] || last;
  return parts.length > 2 ? `${city} (${parts[1]})` : city;
}

// "Karachi (GMT+5)"
function zoneLabel(zone) {
  const offset = zoneOffset(zone);
  return offset ? `${zoneCity(zone)} (${offset})` : zoneCity(zone);
}

// Builds the dropdown the first time "Change" is pressed (not on page load,
// because working out ~400 labels takes a moment).
function fillZoneList() {
  const select = byId("timeZone");
  if (select.options.length > 0) return;

  const groups = new Map([...REGIONS, "Other"].map((region) => [region, []]));
  for (const zone of allTimeZones()) {
    const region = REGIONS.includes(zone.split("/")[0]) ? zone.split("/")[0] : "Other";
    groups.get(region).push({ zone, label: zoneLabel(zone) });
  }

  for (const [region, zones] of groups) {
    if (zones.length === 0) continue;
    const group = document.createElement("optgroup");   // a labelled section in the list
    group.label = region;
    zones.sort((a, b) => a.label.localeCompare(b.label));
    for (const { zone, label } of zones) group.append(new Option(label, zone));
    select.append(group);
  }
  select.value = selectedZone;
}

// "Time zone: Los Angeles (GMT-8)" above the button.
function showZone() {
  byId("zone-text").replaceChildren("Time zone: ", el("strong", null, zoneLabel(selectedZone)));
}


// ─── 1c. Same-day mode (SPEC 2.7) ──────────────────────────────────────────
// When the interview date is today, "Daily prep time" is swapped for "How
// much time can you spend preparing?" with 15 / 30 / 60 minutes. Options that
// can't finish 10 minutes before the interview are greyed out, with a reason.
// This re-checks whenever the date, time or zone changes, and every 30
// seconds, because the clock keeps moving.

let sameDayChoice = null;        // what the user picked, if anything
let lastChoicesKey = "";         // so we only redraw the choices when they change

function isSameDay() {
  const date = byId("interviewDate").value;
  return isValidDate(date) && date === toDateString(new Date(), selectedZone);
}

function updateMode() {
  const sameDay = isSameDay();
  byId("prep-field").hidden = sameDay;
  byId("sameday-field").hidden = !sameDay;
  if (sameDay) {
    renderSameDayChoices(sameDayOptions(byId("interviewTime").value, new Date(), selectedZone));
  }
}

function renderSameDayChoices(options) {
  const fitting = options.filter((o) => o.fits).map((o) => o.minutes);

  // Keep the user's pick if it still fits. Otherwise use 30, or the largest
  // smaller option that fits (SPEC 2.7).
  let selected = sameDayChoice;
  if (!fitting.includes(selected)) {
    selected = fitting.filter((m) => m <= SAME_DAY_DEFAULT).pop() ?? null;
  }

  const key = JSON.stringify([fitting, selected]);
  if (key === lastChoicesKey) return;      // nothing changed: don't disturb the user
  lastChoicesKey = key;

  byId("sameDayMinutes").replaceChildren(...options.map(({ minutes, fits }) => {
    const row = el("div", "choice-row");
    const label = el("label", "choice");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "sameDayMinutes";
    radio.value = String(minutes);
    radio.disabled = !fits;
    radio.checked = minutes === selected;
    radio.addEventListener("change", () => {
      sameDayChoice = minutes;
      setFieldError("sameDayMinutes", "");
    });
    label.append(radio, el("span", null, `${minutes} minutes`));
    row.append(label);

    if (!fits) {
      const reason = el("p", "choice-reason", TASK_TEXT.notes.notEnoughTime);
      reason.id = `sameday-reason-${minutes}`;
      radio.setAttribute("aria-describedby", reason.id);   // read out with the option
      row.append(reason);
    }
    return row;
  }));

  byId("sameday-none").hidden = fitting.length > 0;
}


// ─── 2. Reading the form and showing errors ────────────────────────────────

function readForm() {
  const input = {};
  for (const name of FIELDS) input[name] = byId(name).value;
  if (isSameDay()) {
    const checked = document.querySelector('input[name="sameDayMinutes"]:checked');
    input.sameDayMinutes = checked ? checked.value : "";
  }
  return input;
}

// Puts each message under its field and marks the field as invalid, so
// screen readers announce it too. Fields with no error are cleared.
function showErrors(errors) {
  for (const name of FIELDS) setFieldError(name, errors[name] || "");
}

function setFieldError(name, message) {
  byId(name + "-error").textContent = message;
  if (message) byId(name).setAttribute("aria-invalid", "true");
  else byId(name).removeAttribute("aria-invalid");
}


// ─── 3. Formatting dates and times for the cards ───────────────────────────
// The plan already stores each time as clock minutes in the user's zone, so
// the cards just print those. No time zone conversion happens on screen;
// that only happens once, in ics.js, when writing UTC for the calendar.

// "2026-11-19" → "Thu 19 Nov"
function formatDay(dateString) {
  return formatDate(dateString, { weekday: "short", day: "numeric", month: "short" });
}

// An event → "6:00 pm – 6:45 pm". A same-day step → "10:05 am · 5 min".
function timeSlot(item) {
  if (item.kind === "step") return `${formatMinutes(item.startMinutes)} · ${item.minutes} min`;
  return `${formatMinutes(item.startMinutes)} – ${formatMinutes(item.startMinutes + item.minutes)}`;
}


// ─── 4. Drawing the plan ───────────────────────────────────────────────────
// We build elements with textContent rather than writing HTML strings, so a
// company name like "<b>Acme</b>" is shown exactly as typed, never run as HTML.

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// The plan screen has a summary card (left on wide screens) and the days
// (right): one day at a time with a strip of day chips, or the whole plan
// as a list.

let shownPlan = { plan: null, days: [], today: "" };   // what the day strip and panel are showing
let selectedDay = 0;
let progressTicks = new Set();     // ticked tasks of the plan on screen (progress.js)

// Prep sessions and total prep time, counted from the finished plan. A
// session is a day with prep tasks (the day before, with only logistics,
// and interview day don't count). Prep time adds up the prep tasks only.
function prepTotals(plan) {
  const isPrep = (item) => (item.kind === "prep" && item.id !== "dayBefore") || item.kind === "step";
  const sessions = plan.days.filter((day) => day.kind !== "interview" || plan.sameDay)
    .filter((day) => day.items.some(isPrep)).length;
  const minutes = plan.days.flatMap((day) => day.items).filter(isPrep)
    .reduce((sum, item) => sum + item.minutes, 0);
  return { sessions, minutes };
}

// 45 → "45 minutes", 585 → "about 10 hours", 150 → "about 2½ hours"
// (to the nearest half hour once it's an hour or more).
function prepTimeText(minutes) {
  if (minutes < 60) return `${minutes} minutes`;
  const halves = Math.round(minutes / 30);
  const hours = Math.floor(halves / 2);
  const half = halves % 2 ? "½" : "";
  return `about ${hours}${half} hour${hours === 1 && !half ? "" : "s"}`;
}

function renderPlan(plan, today) {
  // Summary card
  byId("plan-heading").textContent = `${plan.company} · ${plan.role}`;

  const stage = byId("plan-stage");
  stage.textContent = plan.interviewStage ? TASK_TEXT.interviewStages[plan.interviewStage] : "Stage not chosen";
  stage.className = "stage-badge" + (plan.interviewStage ? "" : " stage-badge--none");

  renderCountdown(plan, today);
  const { sessions, minutes } = prepTotals(plan);
  byId("plan-sessions").textContent = sessions === 0
    ? "No prep time before your interview"
    : `${sessions} session${sessions === 1 ? "" : "s"} · ${prepTimeText(minutes)}`;

  const offset = zoneOffset(plan.timeZone);
  byId("plan-zone").textContent =
    `All times are ${zoneCity(plan.timeZone)} time${offset ? ` (${offset})` : ""}.`;

  const note = byId("plan-note");
  note.textContent = plan.note || "";
  note.hidden = !plan.note;

  // A new plan: clear any earlier Google Calendar message, and get Google's
  // sign-in script ready for the button (it must be loaded before the click).
  setGoogleStatus("", "");
  loadGoogleIdentity();

  // The days: the strip and the selected day, plus the full list (hidden
  // until "See full plan as a list").
  shownPlan = { plan, days: plan.days, today };
  progressTicks = loadTicks(plan);               // same company + role + date: earlier ticks come back
  renderStrip();
  const todayIndex = plan.days.findIndex((day) => day.date === today);
  selectDay(todayIndex === -1 ? 0 : todayIndex);   // today, or the first day if the plan starts later
  byId("plan-days").replaceChildren(...plan.days.map((day) => renderDay(day, today)));
  showListView(false);
  hideMoment();
  updateProgress(planProgress(plan, progressTicks, today));
}

// ── Countdown, progress and ticks ──

const PROGRESS_MESSAGES = {
  dayDone: "Day {n} done. Nice work.",
  halfway: "Halfway there.",
  allDone: "You're ready. Rest well before the big day.",
  reset: "Progress reset.",
  confirmReset: "Clear the ticks for this plan?",
};
const MOMENT_MS = 3000;                          // how long a message stays
const RING_LENGTH = 339.29;                      // the ring's circumference (2 × π × 54)
let momentTimer = null;

// The big number: "20" + "days to go", or words on the last two days.
function renderCountdown(plan, today) {
  const number = byId("countdown-number");
  let big = String(plan.daysLeft);
  let small = "days to go";
  if (plan.daysLeft === 0) { big = "Interview day ★"; small = ""; }
  else if (plan.daysLeft === 1) { big = "Tomorrow!"; small = ""; }
  else {
    const startsIn = daysBetween(today, plan.planStartDate);
    if (startsIn > 0) small += ` · prep starts in ${startsIn}`;
  }
  number.textContent = big;
  number.classList.toggle("is-words", plan.daysLeft <= 1);

  // "days to go", and "prep starts in 14" on its own line. Screen readers
  // hear one sentence: "28 days to go · prep starts in 14".
  const [main, later] = small.split(" · ");
  const unit = byId("countdown-unit");
  unit.replaceChildren(main || "");
  if (later) unit.append(el("span", "visually-hidden", " · "), el("span", "countdown-later", later));
}

// Ring, bar, "3 of 13 sessions done", streak, chip ✓s and the reset link.
function updateProgress(progress) {
  const { total, done, streak, days } = progress;
  const fraction = total ? done / total : 0;
  byId("ring-fill").style.strokeDashoffset = String(RING_LENGTH * (1 - fraction));
  byId("plan-progress-fill").style.width = `${fraction * 100}%`;

  const text = total
    ? `${done} of ${total} session${total === 1 ? "" : "s"} done`
    : "No prep sessions in this plan";
  byId("progress-text").textContent = text;
  const bar = byId("plan-progress");
  bar.setAttribute("aria-valuemax", String(Math.max(total, 1)));
  bar.setAttribute("aria-valuenow", String(done));
  bar.setAttribute("aria-valuetext", text);

  const streakLine = byId("streak");
  streakLine.textContent = streak > 0 ? `🔥 ${streak}-day streak` : "";
  streakLine.hidden = streak === 0;              // no streak, no message (never a guilt message)

  days.forEach((day) => {
    const check = byId(`day-chip-${day.index}`)?.querySelector(".chip-check");
    if (check) check.hidden = !(day.isSession && day.done);
  });
  byId("reset-progress").hidden = progressTicks.size === 0;
}

// A tick or untick, from a checkbox in the day panel or the list view.
function setTick(key, checked) {
  const { plan, today } = shownPlan;
  const before = planProgress(plan, progressTicks, today);
  if (checked) progressTicks.add(key);
  else progressTicks.delete(key);
  saveTicks(plan, progressTicks);

  // The same task can be on screen twice (day panel and list): keep both in step.
  document.querySelectorAll(`input[data-key="${CSS.escape(key)}"]`).forEach((box) => {
    box.checked = checked;
    box.closest(".item").classList.toggle("is-done", checked);
  });

  const after = planProgress(plan, progressTicks, today);
  updateProgress(after);
  if (checked) celebrate(before, after, key);
}

// Small moments: all done, halfway, or a day finished (most important first).
function celebrate(before, after, key) {
  const day = after.days.find((d) => d.keys.includes(key));
  const half = Math.ceil(after.total / 2);
  let message = "";
  if (after.total > 0 && after.done === after.total && before.done < after.total) {
    message = PROGRESS_MESSAGES.allDone;
  } else if (after.total >= 2 && before.done < half && after.done >= half) {
    message = PROGRESS_MESSAGES.halfway;
  } else if (day && day.done && !before.days[day.index].done) {
    message = PROGRESS_MESSAGES.dayDone.replace("{n}", String(day.index + 1));
  }
  if (!message) return;
  showMoment(message);
  const ring = byId("countdown");                // a gentle grow-and-glow, once
  ring.classList.remove("is-celebrating");
  void ring.offsetWidth;                         // restart the animation
  ring.classList.add("is-celebrating");
}

function showMoment(message) {
  const moment = byId("progress-moment");
  moment.textContent = message;
  moment.hidden = false;
  clearTimeout(momentTimer);
  momentTimer = setTimeout(hideMoment, MOMENT_MS);
}
function hideMoment() {
  clearTimeout(momentTimer);
  byId("progress-moment").hidden = true;
  byId("progress-moment").textContent = "";
}

// "Reset progress": clears this plan's ticks (after a quick confirm).
function resetProgress() {
  if (!progressTicks.size || !window.confirm(PROGRESS_MESSAGES.confirmReset)) return;
  const { plan, today } = shownPlan;
  progressTicks = new Set();
  saveTicks(plan, progressTicks);
  document.querySelectorAll("input[data-key]").forEach((box) => {
    box.checked = false;
    box.closest(".item").classList.remove("is-done");
  });
  updateProgress(planProgress(plan, progressTicks, today));
  showMoment(PROGRESS_MESSAGES.reset);
  byId("progress-text").focus();                 // the reset link just hid itself: keep focus nearby
}

// The tasks of one day: a checkbox (for prep tasks), then time, title and "how".
function renderItems(day) {
  const keys = dayTaskKeys(day);
  return day.items.map((item, i) => {
    // Same day: "You're done preparing at … Take a break until …" is one short line.
    if (item.kind === "break") {
      const row = el("li", "item item--break");
      row.append(el("p", "item-break", item.title));
      return row;
    }
    const row = el("li", "item");
    let body = row;
    const key = keys[i];
    if (key) {
      // A real checkbox, labelled for screen readers with the task's title.
      const done = progressTicks.has(key);
      row.classList.add("has-check");
      row.classList.toggle("is-done", done);
      const label = el("label", "task-check");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.dataset.key = key;
      box.checked = done;
      box.addEventListener("change", () => setTick(key, box.checked));
      label.append(box, el("span", "visually-hidden", `Done: ${item.title}`));
      body = el("div", "item-body");
      row.append(label, body);
    }
    body.append(el("p", "item-time", timeSlot(item)));
    body.append(el("p", "item-title", item.title));
    body.append(el("p", "item-how", item.how));
    return row;
  });
}

// "Today" and "Prep" / "Day before" / "Interview day" tags.
function dayTags(day, today) {
  const tags = [];
  if (day.date === today) tags.push(el("span", "tag tag--today", "Today"));
  tags.push(el("span", "tag", DAY_LABELS[day.kind]));
  return tags;
}

// One card in the full list: the date, its tags, then its tasks.
function renderDay(day, today) {
  const card = el("li", "day" + (day.kind === "interview" ? " day--interview" : ""));
  const head = el("div", "day-head");
  head.append(el("h3", "day-date", formatDay(day.date)));
  const tags = el("div", "tags");
  tags.append(...dayTags(day, today));
  head.append(tags);
  const items = el("ul", "items");
  items.append(...renderItems(day));
  card.append(head, items);
  return card;
}

// ── Day strip and selected day ──
// The strip follows the standard "tabs" pattern: each chip is a tab, the
// selected day is the tab panel. Left/Right arrows move between chips,
// Home/End jump to the first/last; only the selected chip is in the Tab order.

const CHIP_LABELS = { prep: "Prep", dayBefore: "Day before", interview: "Interview" };

function renderStrip() {
  const { days, today } = shownPlan;
  byId("day-strip").replaceChildren(...days.map((day, i) => {
    const chip = el("button", "day-chip");
    chip.type = "button";
    chip.id = `day-chip-${i}`;
    chip.setAttribute("role", "tab");
    chip.setAttribute("aria-controls", "day-panel");
    if (day.kind === "interview") chip.classList.add("is-interview");
    if (day.date === today) chip.classList.add("is-today");

    const weekday = formatDate(day.date, { weekday: "short" });
    chip.append(el("span", "chip-weekday", day.date === today ? `${weekday} · Today` : weekday));
    chip.append(el("span", "chip-date", formatDate(day.date, { day: "numeric", month: "short" })));
    const label = el("span", "chip-label");
    if (day.kind === "interview") {
      const star = el("span", "chip-star", "★ ");
      star.setAttribute("aria-hidden", "true");
      label.append(star);
    }
    label.append(CHIP_LABELS[day.kind]);
    chip.append(label);

    // A small ✓ when every session that day is done (shown by updateProgress).
    const check = el("span", "chip-check");
    check.hidden = true;
    const mark = el("span", null, "✓");
    mark.setAttribute("aria-hidden", "true");
    check.append(mark, el("span", "visually-hidden", ", all done"));
    chip.append(check);

    chip.addEventListener("click", () => selectDay(i));
    chip.addEventListener("keydown", onChipKey);
    return chip;
  }));
  updateStripArrows();
}

function onChipKey(event) {
  const last = shownPlan.days.length - 1;
  const moves = { ArrowRight: selectedDay + 1, ArrowLeft: selectedDay - 1, Home: 0, End: last };
  if (!(event.key in moves)) return;
  event.preventDefault();
  selectDay(Math.min(last, Math.max(0, moves[event.key])), { focusChip: true });
}

// Shows day `index` in the panel and marks its chip as selected.
function selectDay(index, { focusChip = false } = {}) {
  const { days, today } = shownPlan;
  const day = days[index];
  selectedDay = index;

  byId("day-strip").querySelectorAll(".day-chip").forEach((chip, i) => {
    chip.setAttribute("aria-selected", String(i === index));
    chip.tabIndex = i === index ? 0 : -1;        // only the selected chip is in the Tab order
  });
  const chip = byId(`day-chip-${index}`);
  chip.scrollIntoView({ block: "nearest", inline: "nearest" });
  updateStripArrows();                           // straight away, not only on the next scroll event
  if (focusChip) chip.focus();

  const panel = byId("day-panel");
  panel.setAttribute("aria-labelledby", chip.id);
  panel.classList.toggle("day-panel--interview", day.kind === "interview");
  byId("day-panel-title").textContent = `${formatDay(day.date)} · Day ${index + 1} of ${days.length}`;
  byId("day-panel-tags").replaceChildren(...dayTags(day, today));
  byId("day-panel-items").replaceChildren(...renderItems(day));

  byId("day-prev").disabled = index === 0;
  byId("day-next").disabled = index === days.length - 1;
}

// Previous / Next day. If the button just used becomes disabled (first or
// last day), keyboard focus moves to the other one instead of being lost.
function stepDay(change) {
  selectDay(selectedDay + change);
  const used = byId(change > 0 ? "day-next" : "day-prev");
  if (used.disabled && document.activeElement === used) byId(change > 0 ? "day-prev" : "day-next").focus();
}

// The laptop arrows scroll the strip by most of its width; each greys out
// at its end.
function scrollStrip(direction) {
  const strip = byId("day-strip");
  strip.scrollBy({ left: direction * strip.clientWidth * 0.8, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
function updateStripArrows() {
  const strip = byId("day-strip");
  // A little slack for the strip's own padding: a chip that's fully in view
  // at the very end counts as "the end" (so no fade covers it).
  const slack = 16;
  byId("strip-back").disabled = strip.scrollLeft <= slack;
  const atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - slack;
  byId("strip-forward").disabled = atEnd;
  byId("strip-viewport").classList.toggle("at-end", atEnd);   // no fade once the last chip shows
}

// "See full plan as a list" ⇄ "See one day at a time"
function showListView(list) {
  byId("day-view").hidden = list;
  byId("plan-days").hidden = !list;
  byId("view-toggle").textContent = list ? "See one day at a time" : "See full plan as a list";
}


// ─── 5. Switching screens ──────────────────────────────────────────────────
// Both screens are in index.html; we just hide one and show the other.
// Moving focus to the new heading helps keyboard and screen-reader users.

function showScreen(name) {
  byId("form-screen").hidden = name !== "form";
  byId("plan-screen").hidden = name !== "plan";
  if (name === "plan") {
    // Now that the strip is visible it has a width: show the selected chip
    // and set the arrows.
    const chip = byId(`day-chip-${selectedDay}`);
    if (chip) chip.scrollIntoView({ block: "nearest", inline: "nearest" });
    updateStripArrows();
  }
  window.scrollTo(0, 0);
  byId(name === "plan" ? "plan-heading" : "form-title").focus();
}


// ─── 4b. "Add to Google Calendar" ──────────────────────────────────────────
// The sync itself is in google-calendar.js; this part runs the button and
// the status line under it.

const GOOGLE_MESSAGES = {
  local: "Google sync only works on the live site. Download the calendar file instead.",
  working: "Adding your plan…",
  success: "✓ Your plan is in Google Calendar.",
  notConnected: "Calendar not connected. This app is in testing, so only approved Google accounts can connect " +
    "for now. You can try again or download the calendar file.",
  testing: "This app is in testing, so only approved accounts can connect for now. Download the calendar file instead.",
  other: "Something went wrong adding your plan. Try again or download the file.",
};
let googleBusy = false;

// kind: "" (hidden), "info", "success" or "error".
function setGoogleStatus(kind, text, link) {
  const status = byId("google-status");
  status.hidden = !kind;
  status.className = "sync-status" + (kind ? ` is-${kind}` : "");
  status.replaceChildren(text);
  if (link) {
    const a = el("a", null, link.text);
    a.href = link.href;
    a.target = "_blank";
    a.rel = "noopener";
    status.append(" ", a);
  }
}

function setGoogleBusy(busy, text) {
  googleBusy = busy;
  byId("google-button").disabled = busy;
  byId("google-spinner").hidden = !busy;
  byId("google-button-text").textContent = busy ? text : "Add to Google Calendar";
}

// ── Which calendar button comes first ──
// Apple devices (iPhone, iPad, Mac) open the calendar file straight in Apple
// Calendar, so there "Add to Apple Calendar" (the .ics download) is the main
// button and Google is a small link. Everywhere else, Google is the main
// button and the file is the small link. (iPads report themselves as a Mac,
// which still gives the Apple layout.)

function isAppleDevice() {
  const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  return /mac|iphone|ipad|ipod/i.test(platform) || /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
}

function applyCalendarLayout(apple) {
  const googleBlock = byId("google-block");
  const fileBlock = byId("file-block");
  const [main, other] = apple ? [fileBlock, googleBlock] : [googleBlock, fileBlock];
  byId("calendar-actions").prepend(main, other);     // main first; "Change details" stays last
  main.classList.add("is-main");
  other.classList.remove("is-main");

  byId("google-button").className = apple ? "link-button" : "button primary full";
  byId("download-button").className = apple ? "button primary full" : "link-button";
  byId("download-button").textContent = apple ? "Add to Apple Calendar" : "Download the calendar file";
}

async function addToGoogleCalendar() {
  if (!currentPlan || googleBusy) return;
  if (isLocalPage()) {
    setGoogleStatus("info", GOOGLE_MESSAGES.local);
    return;
  }
  // Note: syncPlanToGoogle opens Google's pop-up straight away, still inside
  // this click, so browsers allow it.
  setGoogleStatus("", "");
  setGoogleBusy(true, GOOGLE_MESSAGES.working);
  try {
    await syncPlanToGoogle(currentPlan);
    setGoogleStatus("success", GOOGLE_MESSAGES.success,
      { text: "Open Google Calendar", href: "https://calendar.google.com" });
  } catch (error) {
    setGoogleStatus("error", GOOGLE_MESSAGES[error.kind] || GOOGLE_MESSAGES.other);
  } finally {
    setGoogleBusy(false);
  }
}


// ─── 5b. Loading overlay ───────────────────────────────────────────────────
// After "Make my plan" (with a valid form), an overlay dims the page and a
// card titled "Building your plan" shows a progress bar and the steps of
// building the plan: the current one with a small spinner, finished ones
// with a ✓. Then the plan appears. The plan is already built by then (it
// takes a fraction of a second); the steps use its real values, so each
// line says what the code actually did.
// Timing: about 1 second per step, plus a short pause on the last ✓
// (4 steps ≈ 4.5 s). With "reduce motion" on, all steps show at once,
// ticked, for a shorter time, with no animation.

const LOADING = { stepMs: 1000, endPauseMs: 500, reducedMotionMs: 1500 };   // form-check.js may speed these up
let loading = false;

// 45 → "45 minutes", 60 → "1 hour", 90 → "1½ hours", 120 → "2 hours"
function minutesText(minutes) {
  if (minutes === 60) return "1 hour";
  if (minutes === 90) return "1½ hours";
  if (minutes > 60 && minutes % 60 === 0) return `${minutes / 60} hours`;
  return `${minutes} minutes`;
}

// "Scheduling {count} prep sessions" + { count: 13 } → "Scheduling 13 prep sessions"
function fillIn(text, values) {
  return text.replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));
}

// The stage line, or null if no stage was chosen. It matches what the stage
// really changed in this plan (SPEC 2.8).
function stageStep(plan) {
  const t = TASK_TEXT.loading;
  const stage = plan.interviewStage;
  if (!stage) return null;
  const label = TASK_TEXT.interviewStages[stage];
  const ids = plan.days.flatMap((day) => day.items.map((item) => item.id));

  if (stage === "manager") return fillIn(t.stageStandard, { stage: label });
  if (stage === "unsure") {
    return ids.includes("confirm") || ids.includes("confirmName") ? t.stageRoundQuestion : t.stageUnchanged;
  }
  if (plan.sameDay && !plan.sameDayMinutes) return null;            // no prep steps to adjust
  if (plan.sameDay || plan.daysLeft <= 2) return fillIn(t.stageAdjusting, { stage: label });
  if (stage === "phone") return fillIn(t.stageLighter, { stage: label });
  const stageIds = (TASK_TEXT.stageTasks[stage] || []).map((task) => task.id);
  return fillIn(ids.some((id) => stageIds.includes(id)) ? t.stageAdding : t.stageNoRoom, { stage: label });
}

// The list of steps for this plan.
function loadingSteps(plan) {
  const t = TASK_TEXT.loading;
  const steps = [];

  if (plan.sameDay) {
    const items = plan.days[0].items;
    const interview = items.find((item) => item.kind === "interview");
    const checklist = items.find((item) => item.kind === "checklist");
    steps.push(fillIn(t.sameDayInterview, { time: formatMinutes(interview.startMinutes) }));
    steps.push(plan.sameDayMinutes
      ? fillIn(t.sameDayFitting, { minutes: minutesText(plan.sameDayMinutes) })
      : t.sameDayNoTime);
    const stage = stageStep(plan);
    if (stage) steps.push(stage);
    steps.push(fillIn(t.sameDayChecklist, { time: formatMinutes(checklist.startMinutes) }));
    return steps;
  }

  // A prep session = a day with prep tasks on it; the same count as the
  // summary card (prepTotals).
  const { sessions } = prepTotals(plan);
  steps.push(fillIn(t.countingDays, { days: daysText(plan.daysLeft) }));
  steps.push(fillIn(t.fitting, { daily: minutesText(plan.dailyMinutes) }));
  const stage = stageStep(plan);
  if (stage) steps.push(stage);
  steps.push(sessions === 1 ? t.schedulingOne : fillIn(t.scheduling, { count: sessions }));
  return steps;
}

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// One line in the card: a marker (empty circle, spinner, then ✓) and the text.
// state is "is-pending", "is-active" or "is-done".
function loadingStepItem(text, state) {
  const li = el("li", `loading-step ${state}`);
  const icon = el("span", "loading-icon");
  icon.setAttribute("aria-hidden", "true");        // the announcer speaks the steps instead
  li.append(icon, el("span", null, text));
  return li;
}

// Moves the progress bar: `done` of `total` steps finished.
function setProgress(done, total) {
  const bar = byId("loading-progress");
  bar.setAttribute("aria-valuemax", String(total));
  bar.setAttribute("aria-valuenow", String(done));
  bar.setAttribute("aria-valuetext", `${done} of ${total} steps done`);
  byId("loading-progress-fill").style.width = `${(done / total) * 100}%`;
}

// Opens the overlay, runs the steps, closes it, then resolves (a Promise)
// when it's time to show the plan.
function showLoadingSteps(steps) {
  return new Promise((resolve) => {
    const button = byId("make-plan-button");
    const card = byId("loading-card");
    const list = byId("loading-steps");
    const announcer = byId("loading-announcer");
    const page = document.querySelector("main");
    const say = (text) => announcer.append(el("p", null, text));   // queued for screen readers

    // Keep keyboard focus on the card: Tab has nowhere else to go while it's open.
    const keepFocus = (event) => {
      if (event.key === "Tab") {
        event.preventDefault();
        card.focus();
      }
    };

    loading = true;
    button.disabled = true;
    byId("details-form").setAttribute("aria-busy", "true");
    byId("loading-title").textContent = TASK_TEXT.loading.title;
    announcer.replaceChildren();

    // All steps are listed from the start; each waits its turn.
    const items = steps.map((text) => loadingStepItem(text, "is-pending"));
    list.replaceChildren(...items);
    setProgress(0, steps.length);

    // Open: dim the page, switch the page behind off (it can't be clicked,
    // focused or read until the overlay closes), and focus the card.
    page.inert = true;
    document.body.classList.add("has-overlay");
    byId("loading-overlay").hidden = false;
    card.focus();
    document.addEventListener("keydown", keepFocus);
    say(TASK_TEXT.loading.title);

    const finish = () => {
      document.removeEventListener("keydown", keepFocus);
      byId("loading-overlay").hidden = true;
      document.body.classList.remove("has-overlay");
      page.inert = false;
      loading = false;
      button.disabled = false;
      byId("details-form").removeAttribute("aria-busy");
      resolve();
    };

    if (prefersReducedMotion()) {
      items.forEach((li, i) => {
        li.className = "loading-step is-done";
        say(steps[i]);
      });
      setProgress(steps.length, steps.length);
      setTimeout(finish, LOADING.reducedMotionMs);
      return;
    }

    // One step at a time: spinner while it runs, then its ✓.
    let i = 0;
    const next = () => {
      if (i > 0) {
        items[i - 1].className = "loading-step is-done";
        say(steps[i - 1]);
        setProgress(i, steps.length);
      }
      if (i === steps.length) {
        setTimeout(finish, LOADING.endPauseMs);
        return;
      }
      items[i].className = "loading-step is-active";
      i++;
      setTimeout(next, LOADING.stepMs);
    };
    next();
  });
}


// ─── 6. Wiring up the events ───────────────────────────────────────────────

setUpForm();

// "Make my plan"
byId("details-form").addEventListener("submit", async (event) => {
  event.preventDefault();              // stop the browser reloading the page
  if (loading) return;                 // already making a plan: ignore a second click

  const input = readForm();
  const now = new Date();
  const timeZone = selectedZone;

  // The time zone is checked first: every other check needs a working zone.
  if (!isValidZone(timeZone)) {
    byId("zone-picker").hidden = false;
    setFieldError("timeZone", "Pick a time zone from the list.");
    byId("timeZone").focus();
    return;
  }

  const errors = validate(input, now, timeZone);
  showErrors(errors);
  setFieldError("sameDayMinutes", errors.sameDayMinutes || "");

  const firstProblem = FIELDS.find((name) => errors[name]);
  if (firstProblem) {
    byId(firstProblem).focus();        // take the user straight to the first error
    return;                            // no plan until everything is fixed
  }

  const plan = buildPlan(input, now, timeZone);
  await showLoadingSteps(loadingSteps(plan));
  currentPlan = plan;
  renderPlan(currentPlan, toDateString(now, timeZone));
  showScreen("plan");
});

// Clear a field's error as soon as the user changes it.
for (const name of FIELDS) {
  const clear = () => setFieldError(name, "");
  byId(name).addEventListener("input", clear);
  byId(name).addEventListener("change", clear);
}

// The date and interview time decide whether same-day mode is on, and
// which same-day options fit.
for (const name of ["interviewDate", "interviewTime"]) {
  byId(name).addEventListener("input", updateMode);
  byId(name).addEventListener("change", updateMode);
}

// The clock keeps moving, so re-check the same-day options every 30 seconds
// while the form is on screen.
setInterval(() => {
  if (!byId("form-screen").hidden) updateMode();
}, 30 * 1000);

// "Change" next to the time zone: show or hide the list.
byId("zone-change").addEventListener("click", () => {
  fillZoneList();
  const picker = byId("zone-picker");
  picker.hidden = !picker.hidden;
  byId("zone-change").setAttribute("aria-expanded", String(!picker.hidden));
  byId("zone-change").textContent = picker.hidden ? "Change" : "Done";
  if (!picker.hidden) byId("timeZone").focus();
});

// Picking a zone from the list.
byId("timeZone").addEventListener("change", (event) => {
  selectedZone = event.target.value;
  setFieldError("timeZone", "");
  showZone();
  updateDateMin();
  updateMode();                        // "today" may be a different date in the new zone
});

// "Add to calendar (.ics)"
byId("download-button").addEventListener("click", () => {
  if (currentPlan) downloadIcs(currentPlan);
});

// "Add to Google Calendar"
byId("google-button").addEventListener("click", addToGoogleCalendar);

// "Reset progress"
byId("reset-progress").addEventListener("click", resetProgress);

// "Change details": back to the form. The values are still filled in.
byId("change-button").addEventListener("click", () => showScreen("form"));

// The days: Previous / Next, the strip's arrows, and the list view toggle.
byId("day-prev").addEventListener("click", () => stepDay(-1));
byId("day-next").addEventListener("click", () => stepDay(1));
byId("strip-back").addEventListener("click", () => scrollStrip(-1));
byId("strip-forward").addEventListener("click", () => scrollStrip(1));
byId("day-strip").addEventListener("scroll", updateStripArrows);
window.addEventListener("resize", updateStripArrows);
byId("view-toggle").addEventListener("click", () => showListView(byId("plan-days").hidden));


// ─── 7. Self-test ──────────────────────────────────────────────────────────
// Opening index.html?check loads form-check.js, which fills in this form,
// presses the buttons and shows ✓/✗ results at the top of the page.
// Normal visitors never see it.
if (new URLSearchParams(location.search).has("check")) {
  const script = document.createElement("script");
  script.src = "form-check.js";
  document.body.append(script);
}
