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
const DEFAULTS = {
  interviewTime: "09:00",
  interviewType: "",               // "" = General (no type-specific task)
  prepTime: "18:00",
  prepMinutes: 45,
};

// Daily time budget (SPEC 2.3). "from" is the smallest daily length in
// minutes for that row; the last row that fits wins.
const TIERS = [
  { from: 0,   maxTasks: 1, stories: "2–3", short: true,  extraPractice: false },
  { from: 30,  maxTasks: 1, stories: "3–4", short: false, extraPractice: false },
  { from: 60,  maxTasks: 2, stories: "5–6", short: false, extraPractice: false },
  { from: 120, maxTasks: 3, stories: "6–8", short: false, extraPractice: true },
];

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
  if (input.interviewType && !(input.interviewType in TASK_TEXT.typeSpecific)) {
    errors.interviewType = "Choose one of the listed types.";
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
    .filter((task) => !["intro", "questions"].includes(task.id))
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

// Step 4: the spare-day rotation (SPEC 2.6): Practise out loud, then a mock
// or "Refine your stories", alternating. At most MAX_MOCKS mocks in the plan,
// and an extra mock only after the plan's main mock interview.
function makeRotation(days) {
  let mockCount = days.flat().filter((t) => t.isMock).length;
  const mainMockDay = days.findIndex((day) => day.some((t) => t.isMock));
  let practiseNext = true;

  return (dayIndex) => {
    let task;
    if (practiseNext) {
      task = TASK_TEXT.spare.practise;
    } else if (mockCount < MAX_MOCKS && (mainMockDay === -1 || dayIndex > mainMockDay)) {
      task = TASK_TEXT.spare.mock;
      mockCount++;
    } else {
      task = TASK_TEXT.spare.refine;
    }
    practiseNext = !practiseNext;
    return task;
  };
}

function fitTasks(tasks, prepDays, tier) {
  const kept = chooseTasks(tasks, prepDays * tier.maxTasks);
  const days = spreadOverDays(kept, prepDays, tier.maxTasks);
  keepLookupAfterConfirm(days, tier.maxTasks);

  // Fill empty days from the rotation. With "extra practice" (120+ minutes),
  // every day with room also gets one rotation task at the end.
  const nextSpare = makeRotation(days);
  days.forEach((day, i) => {
    if (day.length === 0) day.push(nextSpare(i));
    if (tier.extraPractice && day.length < tier.maxTasks) day.push(nextSpare(i));
  });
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
// kind is "prep", "step" (same-day), "checklist" or "interview".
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
    interviewType: input.interviewType || DEFAULTS.interviewType,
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

  // Swap the placeholders for the real values. We pass a function rather
  // than a plain string because in a plain replacement string, "$&" and
  // similar have special meanings, which would break a name like "Ca$&h".
  const fill = (text) => text
    .replaceAll("{company}", () => form.company)
    .replaceAll("{role}", () => form.role)
    .replaceAll("{stories}", () => tier.stories);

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
  // starting at the daily prep time. "Confirm who you're meeting" takes a
  // fixed 5 minutes first; the rest share what's left, rounded down to
  // whole 5 minutes. If the day is today and the prep time has already
  // passed, it starts 30 minutes from now instead (rounded up to 5 minutes).
  const prepDay = (date, texts, kind = "prep", length = form.prepMinutes) => {
    let start = prepStart;
    if (date === today && start <= nowMinutes) start = roundUpTo5(nowMinutes + 30);

    const items = [];
    let remaining = length;
    let rest = texts;
    if (rest[0] && rest[0].id === "confirm") {
      items.push(makeItem("prep", rest[0], date, start, CONFIRM_MINUTES, 15));
      start += CONFIRM_MINUTES;
      remaining -= CONFIRM_MINUTES;
      rest = rest.slice(1);
    }
    const share = Math.max(5, Math.floor(remaining / rest.length / 5) * 5);
    rest.forEach((text, i) => items.push(makeItem("prep", text, date, start + i * share, share, 15)));
    return { date, kind, items };
  };

  const confirmTask = TASK_TEXT.prep.find((t) => t.id === "confirm");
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
      groups = tier.maxTasks === 1
        ? [[TASK_TEXT.twoDaysOneTask]]
        : [[TASK_TEXT.combined.stories, TASK_TEXT.combined.research]];
      if (tier.extraPractice) groups[0].push(TASK_TEXT.spare.practise);
    } else {
      // The task list in plan order, without "confirm" (it's added below).
      let tasks = TASK_TEXT.prep.filter((t) => t.id !== "confirm");
      const typeTask = TASK_TEXT.typeSpecific[form.interviewType];
      if (typeTask) tasks.push(typeTask);

      // 3 days or less: stories before research (SPEC 2.5).
      if (daysLeft <= 3) {
        const stories = tasks.find((t) => t.id === "stories");
        tasks = tasks.filter((t) => t !== stories);
        tasks.splice(tasks.findIndex((t) => t.id === "research"), 0, stories);
      }
      groups = fitTasks(tasks, prepDays, tier);
    }

    // "Confirm who you're meeting" always starts the first prep day.
    groups[0].unshift(confirmTask);

    groups.forEach((group, i) => days.push(prepDay(addDays(firstDate, i), group)));
    days.push(prepDay(addDays(form.interviewDate, -1), [TASK_TEXT.dayBefore], "dayBefore",
      Math.min(form.prepMinutes, DAY_BEFORE_MAX_MINUTES)));
  } else if (daysLeft === 1) {
    days.push(prepDay(today, [TASK_TEXT.oneDayLeft], "dayBefore"));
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
      for (const step of TASK_TEXT.sameDay[option.minutes]) {
        items.push(makeItem("step", step, today, t, step.minutes, 0));
        t += step.minutes;
      }
      prepEnd = t;
    }
    // The checklist: 15 minutes before the interview, or straight after the
    // steps (or from now) if that's later. It runs until the interview.
    const checklistStart = Math.max(prepEnd ?? nowMinutes, interviewStart - 15);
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

  const countdown = daysLeft === 0 ? "Interview today" : `${daysText(daysLeft)} to go`;

  // If the plan starts after today, tell the user when (otherwise note is null).
  const planStartDate = days[0].date;
  let note = null;
  if (planStartDate !== today) {
    note = TASK_TEXT.notes.planStartsLater.replace("{date}", () => formatLongDate(planStartDate));
  }

  return {
    heading: `${form.company} · ${form.role} · ${countdown}`,
    note,
    timeZone,
    company: form.company,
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
