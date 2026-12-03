// progress.js — ticking off prep tasks (page code, not part of engine/).
//
// Each prep task gets a checkbox. A "session" is a day with prep tasks (the
// same count as the summary card's "13 sessions"); it's done when all its
// tasks are ticked. Ticks are saved in this browser (localStorage), keyed by
// company + role + interview date, so "Change details" with the same three
// keeps them, and a different plan starts fresh. Every read and write is
// wrapped in try/catch: if storage is blocked, ticking still works, it just
// isn't remembered.
// Needs the engine loaded first (for the plan's shape).

const PROGRESS_KEY_PREFIX = "interviewPrep.progress.";

// Which items get a checkbox: prep tasks and same-day steps. Not the day
// before (logistics), the "Before your interview" checklist or the interview.
function isCheckable(item) {
  return (item.kind === "prep" && item.id !== "dayBefore") || item.kind === "step";
}

// A stable name for each checkable task on a day ("2026-12-08|research|0"),
// or null for items without a checkbox. Same task on the same day = same name,
// so ticks survive rebuilding the same plan.
function dayTaskKeys(day) {
  const seen = {};
  return day.items.map((item) => {
    if (!isCheckable(item)) return null;
    seen[item.id] = (seen[item.id] ?? -1) + 1;
    return `${day.date}|${item.id}|${seen[item.id]}`;
  });
}

function progressStorageKey(plan) {
  return PROGRESS_KEY_PREFIX +
    [plan.company, plan.role, plan.interviewDate].map((s) => String(s).trim().toLowerCase()).join("|");
}

function loadTicks(plan) {
  try {
    const list = JSON.parse(localStorage.getItem(progressStorageKey(plan)) || "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();                 // storage blocked or unreadable: start empty
  }
}

function saveTicks(plan, ticks) {
  try {
    if (ticks.size) localStorage.setItem(progressStorageKey(plan), JSON.stringify([...ticks]));
    else localStorage.removeItem(progressStorageKey(plan));
  } catch {
    // storage blocked: ticks still work on this page, they just aren't remembered
  }
}

// Where the plan stands:
//   days:  per plan day { index, date, keys, isSession, done }
//   total, done: sessions in the plan, and sessions fully ticked
//   streak: plan sessions fully done in a row, counting back from today.
//           Today only counts once it's done, so an unfinished today never
//           breaks the streak.
function planProgress(plan, ticks, today) {
  const days = plan.days.map((day, index) => {
    const keys = dayTaskKeys(day).filter(Boolean);
    return { index, date: day.date, keys, isSession: keys.length > 0, done: keys.length > 0 && keys.every((k) => ticks.has(k)) };
  });
  const sessions = days.filter((d) => d.isSession);

  let upToToday = sessions.filter((d) => d.date <= today).reverse();
  if (upToToday.length && upToToday[0].date === today && !upToToday[0].done) upToToday = upToToday.slice(1);
  let streak = 0;
  for (const day of upToToday) {
    if (!day.done) break;
    streak++;
  }

  return { days, total: sessions.length, done: sessions.filter((d) => d.done).length, streak };
}
