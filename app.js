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

  updateDateMin();
  showZone();
  updateMode();
}

// Stop the date picker offering past days. "Today" depends on the time zone.
// (validate() still checks it, because some browsers let you type a past date.)
function updateDateMin() {
  byId("interviewDate").min = toDateString(new Date(), selectedZone);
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

function renderPlan(plan, today) {
  byId("plan-heading").textContent = plan.heading;

  const offset = zoneOffset(plan.timeZone);
  byId("plan-zone").textContent =
    `All times are ${zoneCity(plan.timeZone)} time${offset ? ` (${offset})` : ""}.`;

  const note = byId("plan-note");
  note.textContent = plan.note || "";
  note.hidden = !plan.note;

  // Same day: the checklist on screen is the main thing, so the calendar
  // button steps back to a secondary style (SPEC 2.7).
  byId("download-button").className = "button " + (plan.sameDay ? "secondary" : "primary");

  const list = byId("plan-days");
  list.replaceChildren(...plan.days.map((day) => renderDay(day, today)));
}

// One card: the date, a label or two, then each event with its time, title and "how".
function renderDay(day, today) {
  const card = el("li", "day" + (day.kind === "interview" ? " day--interview" : ""));

  const head = el("div", "day-head");
  head.append(el("h2", "day-date", formatDay(day.date)));
  const tags = el("div", "tags");
  if (day.date === today) tags.append(el("span", "tag tag--today", "Today"));
  tags.append(el("span", "tag", DAY_LABELS[day.kind]));
  head.append(tags);
  card.append(head);

  const items = el("ul", "items");
  for (const item of day.items) {
    // Same day: "You're done preparing at … Take a break until …" is one short line.
    if (item.kind === "break") {
      const row = el("li", "item item--break");
      row.append(el("p", "item-break", item.title));
      items.append(row);
      continue;
    }

    const row = el("li", "item");
    row.append(el("p", "item-time", timeSlot(item)));
    row.append(el("p", "item-title", item.title));
    row.append(el("p", "item-how", item.how));
    items.append(row);
  }
  card.append(items);
  return card;
}


// ─── 5. Switching screens ──────────────────────────────────────────────────
// Both screens are in index.html; we just hide one and show the other.
// Moving focus to the new heading helps keyboard and screen-reader users.

function showScreen(name) {
  byId("form-screen").hidden = name !== "form";
  byId("plan-screen").hidden = name !== "plan";
  window.scrollTo(0, 0);
  byId(name === "plan" ? "plan-heading" : "form-title").focus();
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

  // A prep session = a day with prep tasks on it (not counting the day
  // before, unless tasks were moved onto it, or interview day).
  const sessions = plan.days.filter((day) =>
    day.kind !== "interview" && day.items.some((item) => item.id !== "dayBefore")).length;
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

// "Change details": back to the form. The values are still filled in.
byId("change-button").addEventListener("click", () => showScreen("form"));


// ─── 7. Self-test ──────────────────────────────────────────────────────────
// Opening index.html?check loads form-check.js, which fills in this form,
// presses the buttons and shows ✓/✗ results at the top of the page.
// Normal visitors never see it.
if (new URLSearchParams(location.search).has("check")) {
  const script = document.createElement("script");
  script.src = "form-check.js";
  document.body.append(script);
}
