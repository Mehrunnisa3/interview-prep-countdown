// plan.js — works out which task goes on which day.
//
// This file only does calculations. It never touches the page, so it is easy
// to test: give it form values, a "now" and a time zone, and check what
// comes back. It needs tasks.js to be loaded first (for TASK_TEXT).
// Section numbers like "SPEC 2.3" point to the matching rule in SPEC.md.

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_PLAN_DAYS = 14;          // plan never starts more than 14 days out
const MAX_MOCKS = 2;               // mock interviews allowed in one plan
const CONFIRM_MINUTES = 5;         // "Confirm who you're meeting" event length
const DAY_BEFORE_MAX_MINUTES = 30; // the day-before event is never longer than this
const SAME_DAY_OPTIONS = [15, 30, 60];
const SAME_DAY_DEFAULT = 30;
const SAME_DAY_BUFFER = 10;        // same-day prep must end this many minutes before the interview
const MIN_BREAK_MINUTES = 5;       // same day: shorter gaps than this don't get a "take a break" line
const LATEST_END = 22 * 60 + 30;   // a late start today never runs past 10:30 pm (SPEC 2.6)
const STORY_TASK_IDS = ["stories", "combinedStories", "moreStories"];   // get double time on their day (SPEC 2.3)
const MORE_STORIES_FROM = 7;       // prep days needed before a spare day becomes "Write 1–2 more stories"
const DEFAULTS = {
  interviewTime: "09:00",
  interviewStage: "",              // "" = question skipped: the standard plan
  prepTime: "18:00",
  prepMinutes: 45,
};

// Daily time budget (SPEC 2.3). "from" is the smallest daily length in
// minutes for that row; the last row that fits wins. storyCount is the
// fewest stories the plan prepares, used by the "Before your interview" checklist.
const TIERS = [
  { from: 0,   maxTasks: 1, stories: "2–3", storyCount: 2, short: true,  extraPractice: false },
  { from: 30,  maxTasks: 1, stories: "3–4", storyCount: 3, short: false, extraPractice: false },
  { from: 60,  maxTasks: 2, stories: "5–6", storyCount: 5, short: false, extraPractice: false },
  { from: 120, maxTasks: 3, stories: "6–8", storyCount: 6, short: false, extraPractice: true },
];

// How each interview stage changes the plan (SPEC 2.8). The extra tasks
// themselves are in TASK_TEXT.stageTasks.
//   drop:       task ids left out of the plan
//   pitch:      the 2-minute pitch takes the place of "Tell me about yourself"
//   stories:    a fixed story target instead of the daily-time one
//   extraMock:  false = no "Another mock interview" on spare days
//   askWhatRoundIncludes: add "Also ask what this round includes." to Confirm
// Short plans (1–2 days left), from TASK_TEXT.stageShort:
//   shortSwap:  task id → replacement wording
//   shortAddOn: a sentence added to the combined task's "how"
//   shortReview: what the checklist asks to review instead of stories
// Same day, from TASK_TEXT.stageSameDay (keyed by 15 / 30 / 60 minutes):
//   sameDaySwap: { 15: [step id, replacement], ... } (keeps that step's minutes)
//   sameDayAdd:  { step, after: { 15: step id, ... } } (no "after" = at the end)
//   sameDayHow:  step id → replacement "how"
const STAGES = {
  "":        {},                                       // skipped: standard plan
  manager:   {},                                       // the standard plan
  phone:     {
    drop: ["product", "dread", "mock"], pitch: true, stories: "1–2", storyCount: 1, extraMock: false,
    shortSwap: { oneDay: "phoneOneDay", merged: "phoneMerged", combinedStories: "phoneCombinedStories" },
    shortReview: "pitch",
    sameDaySwap: { 15: ["aboutMe", "pitch"], 30: ["oneStory", "pitch"], 60: ["twoStories", "pitch"] },
    sameDayHow: { practiseAnswers: "practiseAnswersPhone" },
    sameDayReview: "pitch",
  },
  technical: {
    shortAddOn: "technical",
    sameDaySwap: { 15: ["lookupInterviewer", "problem"], 30: ["keywords", "problem"], 60: ["companyResearch", "problem"] },
  },
  panel:     {
    shortAddOn: "panel",
    sameDayAdd: { step: "teamwork", after: { 15: "aboutMe", 30: "oneStory", 60: "twoStories" } },
  },
  final:     {
    shortAddOn: "final",
    sameDayAdd: { step: "salary" },
  },
  unsure:    { askWhatRoundIncludes: true },
};

// How the checklist's review line matches the number of stories prepared.
function reviewFor(storyCount) {
  const review = TASK_TEXT.checklist.review;
  if (storyCount >= 3) return review.three;
  if (storyCount === 2) return review.two;
  if (storyCount === 1) return review.one;
  return review.none;
}

function tierFor(dailyMinutes) {
  return TIERS.filter((tier) => dailyMinutes >= tier.from).pop();
}


// ─── 1. Time zones ─────────────────────────────────────────────────────────
// Every clock time in this app ("6:00 pm", "today") belongs to ONE named time
// zone, such as "America/Vancouver". By default that's the zone the browser
// reports, but it's passed around explicitly, so:
//   - every part of the app uses the same zone (nothing quietly mixes the
//     browser's zone with UTC or with another zone), and
//   - plan-check.html can test any zone, whatever zone this computer is in.
// All conversions go through Intl.DateTimeFormat, the browser's built-in
// time zone database, which knows each zone's daylight-saving rules.

// The browser's own time zone, e.g. "America/Vancouver".
function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// What a zone's clock shows at a given moment:
// zonedParts(moment, "Asia/Karachi") → { year, month, day, hour, minute, second }
const partsFormatters = new Map();   // building a formatter is slow, so keep one per zone
function zonedParts(date, timeZone) {
  if (!partsFormatters.has(timeZone)) {
    partsFormatters.set(timeZone, new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",     // h23 = hours 0–23, never "24"
      year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric",
    }));
  }
  const parts = {};
  for (const { type, value } of partsFormatters.get(timeZone).formatToParts(date)) {
    parts[type] = Number(value);
  }
  return parts;
}

// Today's date in the given zone, as "YYYY-MM-DD".
function toDateString(date, timeZone = browserTimeZone()) {
  const p = zonedParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

// The time of day in the given zone, as minutes after midnight (6:30 pm → 1110).
function minutesOfDay(date, timeZone = browserTimeZone()) {
  const p = zonedParts(date, timeZone);
  return p.hour * 60 + p.minute;
}

// The opposite direction: "6:00 pm on 2026-11-20 in America/Vancouver" → the
// exact moment (a Date). This is what goes into the calendar file as UTC.
//
// How it works: first pretend the clock time is UTC. Then ask the zone how far
// its clock is from UTC (its "offset") and correct by that. Near a clock change
// the offset can differ by an hour between the guess and the answer, so we
// check the offset once more at the corrected moment.
function zonedDateTime(dateString, minutes, timeZone = browserTimeZone()) {
  const [y, m, d] = dateString.split("-").map(Number);
  const clockAsUtc = Date.UTC(y, m - 1, d, 0, minutes);   // minutes past 1440 roll into the next day

  const offsetAt = (moment) => {
    const p = zonedParts(new Date(moment), timeZone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - moment;
  };

  const firstGuess = clockAsUtc - offsetAt(clockAsUtc);
  return new Date(clockAsUtc - offsetAt(firstGuess));
}

// 540 → "9:00 am", 1110 → "6:30 pm". Clock times are stored as minutes, so
// showing them needs no time zone maths at all.
function formatMinutes(minutes) {
  const total = ((minutes % 1440) + 1440) % 1440;           // wrap past midnight
  const hours = Math.floor(total / 60);
  const mins = String(total % 60).padStart(2, "0");
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${mins} ${hours < 12 ? "am" : "pm"}`;
}

// 607 → 610: rounds a clock time up to the next whole 5 minutes.
function roundUpTo5(minutes) {
  return Math.ceil(minutes / 5) * 5;
}


// ─── 2. Date helpers ───────────────────────────────────────────────────────
// Calendar dates are stored as plain text "YYYY-MM-DD" (the same format an
// <input type="date"> gives us). A date on its own has no time zone, so for
// counting days we use UTC: it has no daylight saving, every UTC day is
// exactly 24 hours, and dividing by MS_PER_DAY always gives a whole number.

// "2026-11-20" → a day number (days since 1 Jan 1970).
function dayNumber(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / MS_PER_DAY;
}

// How many calendar days from one date to another (negative if b is earlier).
function daysBetween(a, b) {
  return dayNumber(b) - dayNumber(a);
}

// "2026-11-20" plus 3 → "2026-11-23". Handles month and year ends for us.
function addDays(dateString, n) {
  const [y, m, d] = dateString.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// True for real dates only. "2026-02-30" fails because adding 0 days to it
// rolls over to "2026-03-02", which no longer matches.
function isValidDate(dateString) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString) && addDays(dateString, 0) === dateString;
}

// "18:30" → 1110 (minutes after midnight). Returns null if not a valid time.
function timeToMinutes(time) {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

// 1 → "1 day", 5 → "5 days". Use this anywhere a number of days is shown.
function daysText(n) {
  return n === 1 ? "1 day" : `${n} days`;
}

// Shows a "YYYY-MM-DD" date in words. A date has no time of day, so we
// format it as UTC on purpose: that way no time zone can shift it by a day.
function formatDate(dateString, options) {
  const [y, m, d] = dateString.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
}

// "2026-11-22" → "Sunday 22 November", for messages on the plan screen.
function formatLongDate(dateString) {
  return formatDate(dateString, { weekday: "long", day: "numeric", month: "long" });
}


// ─── 3. Same-day options (SPEC 2.7) ────────────────────────────────────────
// Which of 15 / 30 / 60 minutes fit before today's interview? An option fits
// when, starting now (rounded up to 5 minutes), it ends at least
// SAME_DAY_BUFFER minutes before the interview. Used by the form (to grey out
// options) and by buildPlan.
//   → [ { minutes: 15, fits: true }, { minutes: 30, fits: false }, ... ]

function sameDayOptions(interviewTime, now = new Date(), timeZone = browserTimeZone()) {
  const interviewStart = timeToMinutes(interviewTime || DEFAULTS.interviewTime);
  const start = roundUpTo5(minutesOfDay(now, timeZone));
  return SAME_DAY_OPTIONS.map((minutes) => ({
    minutes,
    fits: interviewStart !== null && start + minutes <= interviewStart - SAME_DAY_BUFFER,
  }));
}


// The same-day steps for 15 / 30 / 60 minutes, adjusted for the interview
// stage (SPEC 2.8): one step swapped (keeping its minutes) or one small step
// added. If an added step would go over the chosen time, the longest step
// gives up the extra minutes, so the list always fits.
function sameDaySteps(minutes, stage = {}) {
  let steps = TASK_TEXT.sameDay[minutes].map((step) => ({ ...step }));

  if (stage.sameDaySwap) {
    const [id, key] = stage.sameDaySwap[minutes];
    steps = steps.map((s) => (s.id === id ? { ...TASK_TEXT.stageSameDay[key], minutes: s.minutes } : s));
  }
  for (const [id, key] of Object.entries(stage.sameDayHow || {})) {
    steps = steps.map((s) => (s.id === id ? { ...s, how: TASK_TEXT.stageSameDay[key] } : s));
  }
  if (stage.sameDayAdd) {
    const added = { ...TASK_TEXT.stageSameDay[stage.sameDayAdd.step] };
    const afterId = stage.sameDayAdd.after && stage.sameDayAdd.after[minutes];
    const at = afterId ? steps.findIndex((s) => s.id === afterId) + 1 : steps.length;
    steps.splice(at, 0, added);
  }

  const over = steps.reduce((sum, s) => sum + s.minutes, 0) - minutes;
  if (over > 0) {
    const longest = steps.reduce((a, b) => (b.minutes > a.minutes ? b : a));
    longest.minutes -= over;
  }
  return steps;
}


// ─── 4. Checking the form ──────────────────────────────────────────────────
// Returns an object of error messages keyed by field name, e.g.
// { company: "Enter the company name." }. An empty object means all good.

function validate(input, now = new Date(), timeZone = browserTimeZone()) {
  const errors = {};
  const today = toDateString(now, timeZone);

  const date = input.interviewDate || "";
  if (!isValidDate(date)) {
    errors.interviewDate = "Pick the date of your interview.";
  } else if (daysBetween(today, date) < 0) {
    errors.interviewDate = "Pick today or a later date.";
  }

  const textFields = { company: "Enter the company name.", role: "Enter the role." };
  for (const [field, emptyMessage] of Object.entries(textFields)) {
    const value = (input[field] || "").trim();
    // [...value] counts characters properly, even emoji (which .length counts as 2).
    const length = [...value].length;
    if (length === 0) errors[field] = emptyMessage;
    else if (length > 80) errors[field] = "Keep this to 80 characters or fewer.";
  }

  // Optional fields: only checked if the user filled them in.
  if (input.interviewTime && timeToMinutes(input.interviewTime) === null) {
    errors.interviewTime = "Pick a valid time.";
  }
  if (input.prepTime && timeToMinutes(input.prepTime) === null) {
    errors.prepTime = "Pick a valid time.";
  }
  if (input.interviewStage && !(input.interviewStage in STAGES)) {
    errors.interviewStage = "Choose one of the listed stages.";
  }
  if (input.prepMinutes !== undefined && input.prepMinutes !== "") {
    const mins = Number(input.prepMinutes);
    if (!Number.isInteger(mins) || mins < 15 || mins > 240) {
      errors.prepMinutes = "Choose between 15 and 240 minutes.";
    }
  }
  if (input.sameDayMinutes !== undefined && input.sameDayMinutes !== "" &&
      !SAME_DAY_OPTIONS.includes(Number(input.sameDayMinutes))) {
    errors.sameDayMinutes = "Choose 15, 30 or 60 minutes.";
  }

  // Interview today: its time must still be ahead (SPEC 5).
  if (!errors.interviewDate && !errors.interviewTime && date === today) {
    const start = timeToMinutes(input.interviewTime || DEFAULTS.interviewTime);
    if (start <= minutesOfDay(now, timeZone)) {
      errors.interviewTime = TASK_TEXT.notes.timePassed;
    }
  }

  return errors;
}


// ─── 5. Choosing and placing tasks ─────────────────────────────────────────
// fitTasks takes the task list (in plan order, without "confirm"), the number
// of prep days and the daily tier, and returns one array per day, e.g.
// [[task1, task2], [task3], ...]. Pure logic: no dates or times here.

// When even the priority-1 tasks don't fit (SPEC 2.6), pair them up:
// stories + "Tell me about yourself" → one task, research + questions → one task.
// Each combined task takes the place of the first of its pair.
function pairPriorityOne(tasks) {
  return tasks
    .filter((task) => !["intro", "pitch", "questions"].includes(task.id))
    .map((task) => {
      if (task.id === "stories") return TASK_TEXT.combined.stories;
      if (task.id === "research") return TASK_TEXT.combined.research;
      return task;
    });
}

// Step 1: which tasks make it into the plan.
function chooseTasks(tasks, capacity) {
  let list = tasks;
  if (list.filter((t) => t.priority === 1).length > capacity) {
    list = pairPriorityOne(list);
  }

  // Two separate orders matter here:
  //  - WHICH tasks survive is decided by rank (the spec's priority order).
  //  - WHERE they go is the order of the list (SPEC 2.4).
  // So: sort a copy by rank to choose, then keep the chosen ones in list order.
  const byRank = [...list].sort((a, b) => a.rank - b.rank);
  let room = Math.max(0, capacity - list.filter((t) => t.priority === 1).length);
  const chosen = new Set();          // a Set is a collection with fast "is X in it?" checks
  for (const task of byRank) {
    if (task.priority === 1) {
      chosen.add(task);
    } else if (room > 0) {
      chosen.add(task);
      room--;
    }
  }
  return list.filter((task) => chosen.has(task));
}

// Step 2: spread them over the days, at most tier.maxTasks a day. If there
// are more tasks than days, the busiest days come first.
function spreadOverDays(kept, prepDays, maxPerDay) {
  const days = Array.from({ length: prepDays }, () => []);
  let extra = Math.max(0, kept.length - prepDays);   // tasks beyond one per day
  let next = 0;
  for (const day of days) {
    if (next >= kept.length) break;
    const take = 1 + Math.min(maxPerDay - 1, extra);
    extra -= take - 1;
    day.push(...kept.slice(next, next + take));
    next += take;
  }
  return days;
}

// Step 3: "Look up your interviewers" should be at least 1 day after
// "Confirm who you're meeting" (which is on day 1). If it landed on day 1
// and day 2 has room, move it; otherwise it stays later on day 1 (SPEC 2.4).
function keepLookupAfterConfirm(days, maxPerDay) {
  const index = days[0] ? days[0].findIndex((t) => t.id === "lookup") : -1;
  if (index >= 0 && days.length > 1 && days[1].length < maxPerDay) {
    const [lookup] = days[0].splice(index, 1);
    days[1].unshift(lookup);
  }
}

// Step 4: fill the spare days (days with no task) and, for 2 hours or more a
// day, add extra practice (SPEC 2.6). Spare days go in this order:
//   1. "Write 1–2 more stories", if there are 7 or more prep days.
//   2. "Refine your stories", if at least one practice day comes after it,
//      so people practise the improved versions.
//   3. Practice: the practice versions take turns, so none repeats twice in
//      a row. The second practice slot after the main mock interview is
//      "Another mock interview" (at most MAX_MOCKS mocks in the plan).
// Extra practice uses step 3 only, and only from the day of the stories task
// onwards, so nobody practises stories they haven't written yet.
// extraMock: false (First round / Phone screen) means no extra mock interview.
function fillSpareDays(days, prepDays, tier, extraMock = true) {
  const spareDayCount = days.filter((day) => day.length === 0).length;
  const spareFirst = [];
  if (prepDays >= MORE_STORIES_FROM && spareDayCount > 0) spareFirst.push(TASK_TEXT.spare.moreStories);
  if (spareDayCount - spareFirst.length >= 2) spareFirst.push(TASK_TEXT.spare.refine);

  const storiesDay = days.findIndex((day) => day.some((t) => STORY_TASK_IDS.includes(t.id)));
  const mainMockDay = days.findIndex((day) => day.some((t) => t.isMock));
  let mockCount = days.flat().filter((t) => t.isMock).length;
  let practiceSlots = 0;
  let nextVersion = 0;
  const nextPractice = (dayIndex) => {
    practiceSlots++;
    const mockAllowed = extraMock && mockCount < MAX_MOCKS &&
      (mainMockDay === -1 || dayIndex > mainMockDay);
    if (practiceSlots >= 2 && mockAllowed) {
      mockCount++;
      return TASK_TEXT.spare.mock;
    }
    const versions = TASK_TEXT.spare.practise;
    return versions[nextVersion++ % versions.length];
  };

  let spareUsed = 0;
  days.forEach((day, i) => {
    if (day.length === 0) {
      day.push(spareUsed < spareFirst.length ? spareFirst[spareUsed] : nextPractice(i));
      spareUsed++;
    }
    if (tier.extraPractice && day.length < tier.maxTasks && i >= storiesDay) day.push(nextPractice(i));
  });
}

// "Confirm who you're meeting" is always in a multi-day plan, so "Look up
// your interviewers" must be too (SPEC 2.4). If it wasn't chosen as its own
// task, the questions task takes it on: "Look up your interviewers on
// LinkedIn, then prepare 3 questions". (When the tasks are paired, the
// combined research task already includes it.)
function keepLookupInPlan(kept) {
  if (kept.some((t) => t.id === "lookup")) return kept;
  return kept.map((t) => (t.id === "questions" ? { ...t, ...t.withLookup } : t));
}

function fitTasks(tasks, prepDays, tier, extraMock = true) {
  const kept = keepLookupInPlan(chooseTasks(tasks, prepDays * tier.maxTasks));
  const days = spreadOverDays(kept, prepDays, tier.maxTasks);
  keepLookupAfterConfirm(days, tier.maxTasks);
  fillSpareDays(days, prepDays, tier, extraMock);
  return days;
}


// ─── 6. Building the whole plan ────────────────────────────────────────────
// Input: the form values, the current moment, and the user's time zone.
// Output: everything the page and the calendar need:
// {
//   heading: "Fieldstone · Senior PM · 6 days to go",
//   note: null, or "Your plan starts on ..." when it starts after today,
//   timeZone: "America/Vancouver",
//   daysLeft: 6,
//   sameDay: false,          true when the interview is today
//   sameDayMinutes: null,    15 / 30 / 60 when same-day steps are included
//   dailyMinutes: 45, tier: { maxTasks, stories, ... },
//   days: [ { date: "2026-11-16", kind: "prep", items: [ ...events ] }, ... ]
// }
// Each event (item) looks like:
//   { id, kind, title, how, date, startMinutes, minutes, reminderMinutes }
// plus moved: true if a late start pushed it to the next day (SPEC 2.6).
// kind is "prep", "step" (same-day), "break" (same-day gap, screen only),
// "checklist" or "interview".
// startMinutes is the clock time in plan.timeZone, as minutes after midnight
// (1080 = 6:00 pm).

function buildPlan(input, now = new Date(), timeZone = browserTimeZone()) {
  const errors = validate(input, now, timeZone);
  if (Object.keys(errors).length > 0) {
    throw new Error("buildPlan was given invalid input: " + JSON.stringify(errors));
  }

  // Fill in defaults for anything left blank.
  const form = {
    interviewDate: input.interviewDate,
    company: input.company.trim(),
    role: input.role.trim(),
    interviewTime: input.interviewTime || DEFAULTS.interviewTime,
    interviewStage: input.interviewStage || DEFAULTS.interviewStage,
    prepTime: input.prepTime || DEFAULTS.prepTime,
    prepMinutes: Number(input.prepMinutes) || DEFAULTS.prepMinutes,
  };

  // "Today" and "the time now" as the user's clock shows them.
  const today = toDateString(now, timeZone);
  const nowMinutes = minutesOfDay(now, timeZone);
  const daysLeft = daysBetween(today, form.interviewDate);
  const prepStart = timeToMinutes(form.prepTime);
  const interviewStart = timeToMinutes(form.interviewTime);
  const tier = tierFor(form.prepMinutes);
  const stage = STAGES[form.interviewStage];

  // How many stories to aim for: from the daily time, unless the stage sets
  // its own (First round / Phone screen: 1–2).
  const storiesText = stage.stories || tier.stories;
  const storyCount = stage.storyCount ?? tier.storyCount;

  // What the "Before your interview" checklist asks the user to review. It
  // matches how many stories the plan prepared (SPEC 2.2); set below.
  let review = reviewFor(storyCount);

  // Swap the placeholders for the real values. We pass a function rather
  // than a plain string because in a plain replacement string, "$&" and
  // similar have special meanings, which would break a name like "Ca$&h".
  const fill = (text) => text
    .replaceAll("{company}", () => form.company)
    .replaceAll("{role}", () => form.role)
    .replaceAll("{stories}", () => storiesText)
    .replaceAll("{review}", () => review);

  // "Not sure" adds "Also ask what this round includes." to Confirm (SPEC 2.8).
  const withRoundQuestion = (text) => (stage.askWhatRoundIncludes
    ? { ...text, how: `${text.how} ${TASK_TEXT.notes.askWhatRoundIncludes}` }
    : text);

  // Short plans (1–2 days left): the stage swaps a combined task's wording,
  // or adds one sentence to its "how" (SPEC 2.8).
  const forShortPlan = (text) => {
    if (stage.shortSwap && stage.shortSwap[text.id]) return TASK_TEXT.stageShort[stage.shortSwap[text.id]];
    if (!stage.shortAddOn) return text;
    const addOn = TASK_TEXT.stageShort[stage.shortAddOn];
    return { ...text, how: `${text.how} ${addOn}`, shortHow: text.shortHow && `${text.shortHow} ${addOn}` };
  };

  // Make one calendar event from a TASK_TEXT entry. Short days use the
  // short "how" when there is one (SPEC 2.3).
  const makeItem = (kind, text, date, startMinutes, minutes, reminderMinutes) => ({
    id: text.id,
    kind,
    title: fill(text.title),
    how: fill((tier.short && text.shortHow) || text.how || ""),
    date, startMinutes, minutes, reminderMinutes,
  });

  // One prep-style day. Its tasks share `length` minutes, back to back,
  // starting at the daily prep time (SPEC 2.3):
  //  - "Confirm who you're meeting" takes a fixed 5 minutes first.
  //  - The rest share what's left, but a stories task counts double, so it
  //    gets about twice the time of the others. Each is rounded down to
  //    whole 5 minutes. (2 hours: Confirm 5, stories 55, others 25 each.)
  // If the day is today and the prep time has already passed, it starts 30
  // minutes from now instead, rounded up to 5 minutes, and is marked "late"
  // so anything after 10:30 pm can be moved (see below).
  const prepDay = (date, texts, kind = "prep", length = form.prepMinutes) => {
    let start = prepStart;
    let late = false;
    if (date === today && start <= nowMinutes) {
      start = roundUpTo5(nowMinutes + 30);
      late = true;
    }

    const items = [];
    let remaining = length;
    let rest = texts;
    if (rest[0] && rest[0].id === "confirm") {
      items.push(makeItem("prep", rest[0], date, start, CONFIRM_MINUTES, 15));
      start += CONFIRM_MINUTES;
      remaining -= CONFIRM_MINUTES;
      rest = rest.slice(1);
    }
    const weights = rest.map((text) => (STORY_TASK_IDS.includes(text.id) ? 2 : 1));
    const unit = remaining / weights.reduce((sum, w) => sum + w, 0);
    rest.forEach((text, i) => {
      const minutes = Math.max(5, Math.floor((unit * weights[i]) / 5) * 5);
      items.push(makeItem("prep", text, date, start, minutes, 15));
      start += minutes;
    });
    return { date, kind, items, late };
  };

  // A late start today must end by 10:30 pm (SPEC 2.6). Tasks that would run
  // past it move to the start of the next day in the plan, which may then
  // run longer than the daily length. In a 1-day plan the next day is the
  // interview itself, so the task moves to that morning, ending as "Before
  // your interview" starts. Moved items are marked moved: true.
  const moveLateTasks = () => {
    const first = days[0];
    if (!first || !first.late) return;
    const keep = [];
    const carry = [];
    for (const item of first.items) {
      const fits = carry.length === 0 && item.startMinutes + item.minutes <= LATEST_END;
      (fits ? keep : carry).push(item);
    }
    if (carry.length === 0) return;

    first.items = keep;
    const next = days[1];
    for (const item of carry) {
      item.moved = true;
      item.date = next.date;
    }
    if (next.kind === "interview") {
      const checklistStart = next.items.find((i) => i.kind === "checklist").startMinutes;
      let t = Math.max(0, checklistStart - carry.reduce((sum, i) => sum + i.minutes, 0));
      for (const item of carry) { item.startMinutes = t; t += item.minutes; }
      next.items.unshift(...carry);
    } else {
      let t = next.items[0].startMinutes;
      next.items = [...carry, ...next.items];
      for (const item of next.items) { item.startMinutes = t; t += item.minutes; }
    }
    if (first.items.length === 0) days.shift();      // nothing left today
  };

  const confirmTask = withRoundQuestion(TASK_TEXT.prep.find((t) => t.id === "confirm"));
  const days = [];
  let sameDayMinutes = null;

  if (daysLeft >= 2) {
    // How many days the plan covers (at most 14), and the first day of it.
    const span = Math.min(daysLeft, MAX_PLAN_DAYS);
    const prepDays = span - 1;                       // the day before is fixed
    const firstDate = addDays(form.interviewDate, -span);

    let groups;
    if (prepDays === 1) {
      // 2 days left (SPEC 2.5, 2.6): stories first, or one merged task.
      if (tier.maxTasks === 1) {
        groups = [[forShortPlan(TASK_TEXT.twoDaysOneTask)]];
        review = reviewFor(2);                       // the merged task writes 2 stories
      } else {
        groups = [[forShortPlan(TASK_TEXT.combined.stories), TASK_TEXT.combined.research]];
      }
      if (tier.extraPractice) groups[0].push(TASK_TEXT.spare.practise[0]);
      if (stage.shortReview) review = TASK_TEXT.checklist.review[stage.shortReview];
    } else {
      // The task list in plan order, without "confirm" (it's added below),
      // shaped by the interview stage (SPEC 2.8).
      let tasks = TASK_TEXT.prep.filter((t) => t.id !== "confirm" && !(stage.drop || []).includes(t.id));
      if (stage.pitch) tasks = tasks.map((t) => (t.id === "intro" ? TASK_TEXT.phonePitch : t));

      // Stage tasks go before the mock interview, or at the end if there's none.
      const stageTasks = TASK_TEXT.stageTasks[form.interviewStage] || [];
      const mockIndex = tasks.findIndex((t) => t.isMock);
      tasks.splice(mockIndex === -1 ? tasks.length : mockIndex, 0, ...stageTasks);

      // 3 days or less: stories before research (SPEC 2.5). Research hasn't
      // happened yet, so the stories "how" points to the job posting instead.
      if (daysLeft <= 3) {
        const original = tasks.find((t) => t.id === "stories");
        const stories = { ...original, how: original.firstHow, shortHow: original.firstHow };
        tasks = tasks.filter((t) => t !== original);
        tasks.splice(tasks.findIndex((t) => t.id === "research"), 0, stories);
      }
      groups = fitTasks(tasks, prepDays, tier, stage.extraMock !== false);

      // "Write 1–2 more stories" grows the story count (SPEC 2.2, 2.6).
      if (groups.flat().some((t) => t.id === "moreStories")) review = reviewFor(storyCount + 1);
    }

    // "Confirm who you're meeting" always starts the first prep day.
    groups[0].unshift(confirmTask);

    groups.forEach((group, i) => days.push(prepDay(addDays(firstDate, i), group)));
    days.push(prepDay(addDays(form.interviewDate, -1), [TASK_TEXT.dayBefore], "dayBefore",
      Math.min(form.prepMinutes, DAY_BEFORE_MAX_MINUTES)));
  } else if (daysLeft === 1) {
    days.push(prepDay(today, [forShortPlan(TASK_TEXT.oneDayLeft)], "dayBefore"));
    review = stage.shortReview
      ? TASK_TEXT.checklist.review[stage.shortReview]
      : reviewFor(2);                                // the 1-day task writes 2 stories
  }

  if (daysLeft === 0) {
    // Same-day mode (SPEC 2.7): steps from now, then the checklist and interview.
    const items = [];
    const wanted = Number(input.sameDayMinutes) || SAME_DAY_DEFAULT;
    const options = sameDayOptions(form.interviewTime, now, timeZone);
    // Use the chosen option if it fits; if not, the largest smaller one that does.
    const option = options.filter((o) => o.fits && o.minutes <= wanted).pop();

    let prepEnd = null;
    if (option) {
      sameDayMinutes = option.minutes;
      let t = roundUpTo5(nowMinutes);
      for (const step of sameDaySteps(option.minutes, stage)) {
        const text = step.id === "confirmName" ? withRoundQuestion(step) : step;
        items.push(makeItem("step", text, today, t, step.minutes, 0));
        t += step.minutes;
      }
      prepEnd = t;
    }
    // 15 minutes prepares an "about me" (no STAR story), 30 one story, 60 two.
    // First round / Phone screen swaps the story step for the pitch.
    const reviewKey = { 15: "aboutMe", 30: "one", 60: "two" };
    const key = !option ? "none" : (stage.sameDayReview || reviewKey[option.minutes]);
    review = TASK_TEXT.checklist.review[key];

    // The checklist: 15 minutes before the interview, or straight after the
    // steps (or from now) if that's later. It runs until the interview.
    const checklistStart = Math.max(prepEnd ?? nowMinutes, interviewStart - 15);

    // A gap between the last step and the checklist gets a "take a break" line.
    // It's for the screen only: ics.js leaves it out of the calendar file.
    if (prepEnd !== null && checklistStart - prepEnd >= MIN_BREAK_MINUTES) {
      items.push({
        id: "break", kind: "break",
        title: TASK_TEXT.notes.breakUntil
          .replace("{end}", formatMinutes(prepEnd))
          .replace("{start}", formatMinutes(checklistStart)),
        how: "", date: today, startMinutes: prepEnd,
        minutes: checklistStart - prepEnd, reminderMinutes: 0,
      });
    }

    items.push(makeItem("checklist", TASK_TEXT.checklist, today,
      checklistStart, interviewStart - checklistStart, 0));
    items.push(makeItem("interview", TASK_TEXT.interview, today, interviewStart, 60, 60));
    days.push({ date: today, kind: "interview", items });
  } else {
    // Interview day: a 15-minute checklist 1 hour before (but not before
    // midnight), then the 1-hour interview itself.
    days.push({
      date: form.interviewDate,
      kind: "interview",
      items: [
        makeItem("checklist", TASK_TEXT.checklist, form.interviewDate,
          Math.max(0, interviewStart - 60), 15, 15),
        makeItem("interview", TASK_TEXT.interview, form.interviewDate,
          interviewStart, 60, 60),
      ],
    });
  }

  moveLateTasks();

  const countdown = daysLeft === 0 ? "Interview today" : `${daysText(daysLeft)} to go`;

  // If the plan starts two weeks out, tell the user when (otherwise note is
  // null). A plan that starts tomorrow because tonight was too late gets no note.
  const planStartDate = days[0].date;
  let note = null;
  if (daysLeft > MAX_PLAN_DAYS) {
    note = TASK_TEXT.notes.planStartsLater.replace("{date}", () => formatLongDate(planStartDate));
  }

  return {
    heading: `${form.company} · ${form.role} · ${countdown}`,
    note,
    timeZone,
    interviewStage: form.interviewStage,
    storiesText,
    company: form.company,
    role: form.role,
    interviewDate: form.interviewDate,
    planStartDate,
    daysLeft,
    sameDay: daysLeft === 0,
    sameDayMinutes,
    dailyMinutes: form.prepMinutes,
    tier,
    days,
  };
}
