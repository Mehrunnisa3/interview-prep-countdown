// form-check.js — checks the form and plan screen in the real page.
//
// Loaded only when the page is opened as index.html?check (see the end of
// app.js). It fills in the form, presses the buttons, and lists ✓/✗ results
// at the top of the page. It uses the real clock, so the same-day checks set
// the interview a little after "now".
//
// plan-check.html tests the plan rules in depth; this file only checks that
// the form and screens behave (SPEC 2.7 and 3).

(function runFormCheck() {
  const $ = (id) => document.getElementById(id);
  const results = [];
  const check = (label, ok, detail = "") => results.push({ label, ok: Boolean(ok), detail });

  // Set a field the way a user would, so the page reacts to the change.
  const set = (id, value) => {
    $(id).value = value;
    $(id).dispatchEvent(new Event("input", { bubbles: true }));
    $(id).dispatchEvent(new Event("change", { bubbles: true }));
  };
  const submit = () => $("details-form").requestSubmit();
  const backToForm = () => { if (!$("plan-screen").hidden) $("change-button").click(); };
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

  const zone = selectedZone;
  const now = new Date();
  const today = toDateString(now, zone);
  const nowMin = minutesOfDay(now, zone);

  // 1. The form as it first loads.
  check("Daily prep time is shown; same-day question is hidden",
    !$("prep-field").hidden && $("sameday-field").hidden);
  check("Length options include 2 hours",
    [...$("prepMinutes").options].some((o) => o.value === "120"));
  const labelOf = (id) => document.querySelector(`label[for="${id}"]`).textContent.trim();
  check("Stage question is asked, marked optional, with its helper text",
    labelOf("interviewStage").startsWith("Which stage is this interview?") &&
    $("stage-hint").textContent === "Not sure? Pick the closest. Your invite email usually says who you're meeting.");
  const stageLabels = [...$("interviewStage").options].map((o) => o.text);
  check("Stage options are the six stages (after 'Choose one')",
    JSON.stringify(stageLabels.slice(1)) === JSON.stringify(["First round / Phone screen",
      "Hiring manager interview", "Skills test / Technical round", "Team or panel interview",
      "Final round", "Not sure"]) && $("interviewStage").value === "",
    stageLabels.join(" | "));
  check("Daily prep labels ask 'What time of day?' and 'How long can you prepare each day?'",
    labelOf("prepTime") === "What time of day?" && labelOf("prepMinutes") === "How long can you prepare each day?",
    `"${labelOf("prepTime")}" / "${labelOf("prepMinutes")}"`);

  // 2. Empty form: three errors, no plan.
  submit();
  check("Empty form shows errors for date, company and role",
    $("interviewDate-error").textContent && $("company-error").textContent && $("role-error").textContent);
  check("Empty form makes no plan", $("plan-screen").hidden);

  set("company", "Fieldstone");
  set("role", "Senior PM");

  // 3. Interview today, 35 minutes from now. Starting from now rounded up to
  //    5 minutes, 15 minutes always fits (it ends by 10 minutes before), and
  //    30 or 60 never do.
  if (nowMin + 35 < 24 * 60) {
    set("interviewDate", today);
    set("interviewTime", hhmm(nowMin + 35));
    check("Interview today: same-day question replaces Daily prep time",
      $("prep-field").hidden && !$("sameday-field").hidden);

    const rows = [...document.querySelectorAll(".choice-row")];
    const radio = (m) => rows.map((r) => r.querySelector("input")).find((r) => r.value === String(m));
    const reason = (m) => {
      const row = rows.find((r) => r.querySelector("input").value === String(m));
      return row && row.querySelector(".choice-reason") ? row.querySelector(".choice-reason").textContent : "";
    };
    check("15 minutes is available and chosen", radio(15) && !radio(15).disabled && radio(15).checked);
    check("30 and 60 minutes are greyed out", radio(30).disabled && radio(60).disabled);
    check("Greyed-out options say why",
      reason(30) === TASK_TEXT.notes.notEnoughTime && reason(60) === TASK_TEXT.notes.notEnoughTime,
      `"${reason(30)}"`);
    check("The reason is linked to its option for screen readers",
      radio(30).getAttribute("aria-describedby") === "sameday-reason-30");

    submit();
    // A "take a break" line appears only if the gap before the checklist is
    // 5 minutes or more, which depends on the exact minute this runs.
    const items = [...document.querySelectorAll(".item:not(.item--break)")];
    const breakLine = document.querySelector(".item-break");
    check("Same-day plan is shown", !$("plan-screen").hidden, $("plan-heading").textContent);
    check("Heading ends 'Interview today'", $("plan-heading").textContent.endsWith("Interview today"));
    check("Plan has the 4 steps of the 15-minute list, the checklist and the interview",
      items.length === 6, `${items.length} items`);
    check("Break line, if shown, says when you're done and until when",
      !breakLine || /^You're done preparing at .+\. Take a break until .+\.$/.test(breakLine.textContent),
      breakLine ? breakLine.textContent : "no gap of 5+ minutes this time");
    check("Checklist matches the 15-minute list (\"about me\", not stories)",
      items.some((i) => (i.querySelector(".item-how") || {}).textContent?.includes("say your \"about me\" once")));
    check("Steps show 'start time · minutes'",
      /· 1 min$/.test(items[0].querySelector(".item-time").textContent),
      items[0].querySelector(".item-time").textContent);
    check("Checklist is called 'Before your interview'",
      items.some((i) => i.querySelector(".item-title").textContent === "Before your interview"));
    check("Add to calendar is the secondary button", $("download-button").classList.contains("secondary"));
    check("The time zone line is shown", /^All times are /.test($("plan-zone").textContent),
      $("plan-zone").textContent);
  } else {
    check("Same-day checks skipped: they need to run before 11:25 pm", true);
  }

  // 4. Interview time already passed today: error, no plan.
  backToForm();
  if (nowMin >= 5) {
    set("interviewDate", today);
    set("interviewTime", hhmm(nowMin - 5));
    submit();
    check("Time already passed: error under Interview time",
      $("interviewTime-error").textContent === TASK_TEXT.notes.timePassed, $("interviewTime-error").textContent);
    check("Time already passed: no plan", $("plan-screen").hidden);
    check("Time already passed: all options greyed out, with the 'no time' message",
      [...document.querySelectorAll('input[name="sameDayMinutes"]')].every((r) => r.disabled) &&
      !$("sameday-none").hidden);
  }

  // 5. A normal plan: 5 days away, 2 hours a day.
  set("interviewDate", addDays(today, 5));
  set("interviewTime", "09:00");
  set("prepMinutes", "120");
  check("Later date: Daily prep time is back", !$("prep-field").hidden && $("sameday-field").hidden);
  submit();
  // 4 prep days × up to 3 tasks: all 8 tasks, 2 extra-practice tasks, Confirm,
  // the day before, the checklist and the interview = 14. (Counted over the
  // whole plan, because in the evening some of today's tasks move to tomorrow.)
  const allItems = document.querySelectorAll(".item").length;
  check("5-day plan is shown", !$("plan-screen").hidden, $("plan-heading").textContent);
  check("2 hours a day: all 8 tasks, 2 extra practice, Confirm, day before, checklist, interview",
    allItems === 14, `${allItems} items`);
  check("Add to calendar is the main button", $("download-button").classList.contains("primary"));

  // Press "Add to calendar" with the browser's save step swapped for a stand-in,
  // so we can see that download.js gets the plan's file name and .ics text.
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  const realClick = HTMLAnchorElement.prototype.click;
  let savedName = "";
  let savedBlob = null;
  URL.createObjectURL = (blob) => { savedBlob = blob; return "blob:check"; };
  URL.revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = function () { savedName = this.download; };
  try {
    $("download-button").click();
  } finally {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
    HTMLAnchorElement.prototype.click = realClick;
  }
  check("Add to calendar saves prep-fieldstone-[date].ics as a calendar file",
    savedName === `prep-fieldstone-${addDays(today, 5)}.ics` && savedBlob && savedBlob.type.startsWith("text/calendar"),
    savedName || "nothing was saved");

  // 6. Change details keeps what was typed.
  backToForm();
  check("Change details keeps the company and role",
    $("company").value === "Fieldstone" && $("role").value === "Senior PM");

  // ── Show the results at the top of the page ──
  const failed = results.filter((r) => !r.ok).length;
  const box = document.createElement("section");
  box.id = "form-check-results";
  box.style.cssText = "margin:16px;padding:12px 16px;border-radius:10px;border:2px solid " +
    (failed ? "#b3261e" : "#1e7a3c") + ";background:var(--surface);font-size:14px;";
  const summary = document.createElement("p");
  summary.id = "form-check-summary";
  summary.style.cssText = "margin:0 0 8px;font-weight:600;";
  summary.textContent = failed
    ? `✗ Form check: ${failed} of ${results.length} checks failed.`
    : `✓ Form check: all ${results.length} checks pass.`;
  const list = document.createElement("ul");
  list.style.cssText = "margin:0;padding-left:20px;";
  for (const r of results) {
    const li = document.createElement("li");
    li.textContent = `${r.ok ? "✓" : "✗"} ${r.label}${r.detail ? ` (${r.detail})` : ""}`;
    li.style.color = r.ok ? "" : "#b3261e";
    list.append(li);
  }
  box.append(summary, list);
  document.body.prepend(box);
})();
