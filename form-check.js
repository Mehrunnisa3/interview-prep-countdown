// form-check.js — checks the form and plan screen in the real page.
//
// Loaded only when the page is opened as index.html?check (see the end of
// app.js). It fills in the form, presses the buttons, and lists ✓/✗ results
// at the top of the page. It uses the real clock, so the same-day checks set
// the interview a little after "now".
//
// After "Make my plan", the plan appears only after the loading steps (about
// 2 seconds), so this check waits for it. Most runs speed the steps up; one
// run uses the real timing.
//
// plan-check.html tests the plan rules in depth; this file only checks that
// the form and screens behave (SPEC 2.7 and 3).

(async function runFormCheck() {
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
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Waits until the plan screen shows (or gives up after a few seconds).
  const planShown = async (limitMs = 8000) => {
    const start = Date.now();
    while ($("plan-screen").hidden && Date.now() - start < limitMs) await wait(20);
    return !$("plan-screen").hidden;
  };
  const stepItems = () => [...document.querySelectorAll("#loading-steps .loading-step")];
  const countText = () => $("plan-countdown").textContent.replace(/\s+/g, " ").trim();

  // Saved ticks of the check's own test plans (company "Fieldstone") are
  // cleared before and after, so the check starts fresh and leaves nothing behind.
  const clearTestProgress = () => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(PROGRESS_KEY_PREFIX) && k.includes("fieldstone|"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
  };
  clearTestProgress();
  const stepTexts = () => stepItems().map((li) => li.textContent);

  // Text contrast (WCAG AA): every visible piece of text inside `root` must
  // have a contrast ratio of at least 4.5:1 against what's behind it.
  // Disabled buttons are exempt, as WCAG allows.
  const rgb = (css) => {
    const parts = css.match(/[\d.]+/g).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a), a: 1,
  });
  const luminance = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const backgroundBehind = (node) => {
    const layers = [];
    for (let n = node; n; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c.a > 0) { layers.push(c); if (c.a === 1) break; }
    }
    return layers.reverse().reduce((bg, layer) => over(layer, bg), { r: 255, g: 255, b: 255, a: 1 });
  };
  function checkContrast(label, root) {
    let worst = { ratio: 21, text: "" };
    for (const node of root.querySelectorAll("*")) {
      const hasText = [...node.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      if (!hasText || !node.getClientRects().length || node.closest("button:disabled, .visually-hidden")) continue;
      const bg = backgroundBehind(node);
      const fg = over(rgb(getComputedStyle(node).color), bg);
      const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
      const ratio = (l1 + 0.05) / (l2 + 0.05);
      if (ratio < worst.ratio) worst = { ratio, text: node.textContent.trim().slice(0, 40) };
    }
    check(label, worst.ratio >= 4.5, `lowest ${worst.ratio.toFixed(2)}:1, "${worst.text}"`);
  }

  // Loading speed: fast for most checks, real for one.
  const realTiming = { ...LOADING };
  const fast = () => Object.assign(LOADING, { stepMs: 10, endPauseMs: 10, reducedMotionMs: 10 });
  const real = () => Object.assign(LOADING, realTiming);
  fast();

  const zone = selectedZone;
  const now = new Date();
  const today = toDateString(now, zone);
  const nowMin = minutesOfDay(now, zone);

  try {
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
    checkContrast("Text contrast is at least 4.5:1 (form)", $("form-screen"));
    check("Loading overlay is hidden; it's a dialog with a polite live region for screen readers",
      $("loading-overlay").hidden && $("loading-card").getAttribute("role") === "dialog" &&
      $("loading-card").getAttribute("aria-modal") === "true" &&
      $("loading-announcer").getAttribute("aria-live") === "polite");

    // 2. Empty form: three errors, no plan, no loading steps.
    submit();
    check("Empty form shows errors for date, company and role",
      $("interviewDate-error").textContent && $("company-error").textContent && $("role-error").textContent);
    check("Empty form makes no plan", $("plan-screen").hidden);
    check("Empty form: no loading overlay, button still enabled",
      $("loading-overlay").hidden && !$("make-plan-button").disabled);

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
      // Straight after a valid "Make my plan": the loading overlay.
      const page = document.querySelector("main");
      check("Loading: overlay open with 'Building your plan', button disabled, form busy, plan not shown yet",
        !$("loading-overlay").hidden && $("loading-title").textContent === "Building your plan" &&
        $("make-plan-button").disabled && $("details-form").getAttribute("aria-busy") === "true" &&
        $("plan-screen").hidden);
      check("Loading: keyboard focus is on the card", document.activeElement === $("loading-card"));
      const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      document.dispatchEvent(tab);
      check("Loading: Tab can't leave the card", tab.defaultPrevented && document.activeElement === $("loading-card"));
      const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      check("Loading: the page behind is switched off and covered (can't be clicked)",
        page.inert && $("loading-overlay").contains(middle), middle ? middle.id || middle.className : "nothing");
      check("Loading: all steps listed; the first has the spinner, the rest wait",
        stepItems().length === 3 && stepItems()[0].classList.contains("is-active") &&
        stepItems().slice(1).every((li) => li.classList.contains("is-pending")), stepTexts()[0]);
      check("Loading: progress bar starts at 0 of 3",
        $("loading-progress").getAttribute("aria-valuenow") === "0" &&
        $("loading-progress").getAttribute("aria-valuemax") === "3");
      const firstStep = stepItems()[0];
      submit();                                   // a second click while loading
      check("A second click while loading is ignored (steps don't restart)",
        stepItems()[0] === firstStep && firstStep.classList.contains("is-active"));

      check("Same-day plan is shown after the steps", await planShown(), $("plan-heading").textContent);
      check("Overlay closed: page usable again, progress bar was full",
        $("loading-overlay").hidden && !page.inert && !document.body.classList.contains("has-overlay") &&
        $("loading-progress").getAttribute("aria-valuenow") === "3");
      check("Same-day steps use the real interview time and prep length",
        JSON.stringify(stepTexts().slice(0, 2)) === JSON.stringify([
          `Your interview is today at ${formatMinutes(nowMin + 35)}`,
          "Fitting 15 minutes of prep, starting now",
        ]) && /^Adding "Before your interview" at \d/.test(stepTexts()[2] || "") && stepTexts().length === 3,
        stepTexts().join(" / "));
      check("All steps end with a ✓; button enabled again",
        stepItems().every((li) => li.classList.contains("is-done")) && !$("make-plan-button").disabled &&
        !$("details-form").hasAttribute("aria-busy"));

      // A "take a break" line appears only if the gap before the checklist is
      // 5 minutes or more, which depends on the exact minute this runs.
      const items = [...document.querySelectorAll("#day-panel-items .item:not(.item--break)")];
      const breakLine = document.querySelector("#day-panel-items .item-break");
      check("Summary: 'Fieldstone · Senior PM', 'Interview day ★', 'Stage not chosen', 1 session",
        $("plan-heading").textContent === "Fieldstone · Senior PM" &&
        countText() === "Interview day ★" && $("countdown-number").classList.contains("is-words") &&
        $("plan-stage").textContent === "Stage not chosen" && /^1 session · 15 minutes$/.test($("plan-sessions").textContent),
        `${countText()} / ${$("plan-stage").textContent} / ${$("plan-sessions").textContent}`);

      // Ticking off the same-day steps.
      const sameDayBoxes = [...document.querySelectorAll("#day-panel-items input[type=checkbox]")];
      check("Each prep step has a real checkbox, labelled for screen readers, reachable with Tab",
        sameDayBoxes.length === 4 && sameDayBoxes.every((b) => b.tabIndex === 0 && b.closest("label.task-check") &&
          b.closest("label").querySelector(".visually-hidden").textContent.startsWith("Done: ")),
        `${sameDayBoxes.length} checkboxes`);
      check("Progress starts at '0 of 1 session done'; no streak shown",
        $("progress-text").textContent === "0 of 1 session done" && $("streak").hidden, $("progress-text").textContent);
      sameDayBoxes.forEach((box) => box.click());
      check("All steps ticked: '1 of 1 session done', ring and bar full, ✓ on today's chip",
        $("progress-text").textContent === "1 of 1 session done" && parseFloat($("ring-fill").style.strokeDashoffset) < 0.01 &&
        $("plan-progress-fill").style.width === "100%" && !document.querySelector("#day-chip-0 .chip-check").hidden);
      check("Streak: '🔥 1-day streak' once today's session is done",
        !$("streak").hidden && $("streak").textContent === "🔥 1-day streak", $("streak").textContent);
      check("All done: 'You're ready. Rest well before the big day.', read out politely; the ring glows",
        $("progress-moment").textContent === "You're ready. Rest well before the big day." && !$("progress-moment").hidden &&
        $("progress-moment").getAttribute("aria-live") === "polite" && $("countdown").classList.contains("is-celebrating"));
      check("Same day uses the same layout with a single day (1 chip, Day 1 of 1, Previous/Next off)",
        document.querySelectorAll("#day-strip .day-chip").length === 1 &&
        $("day-panel-title").textContent.endsWith("· Day 1 of 1") && $("day-prev").disabled && $("day-next").disabled,
        $("day-panel-title").textContent);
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
      check("Same day: the same calendar buttons as any plan (main button for this device, small link for the other)",
        isAppleDevice()
          ? $("download-button").classList.contains("primary") && $("google-button").classList.contains("link-button")
          : $("google-button").classList.contains("primary") && $("download-button").classList.contains("link-button"));
      check("The time zone line is shown", /^All times are /.test($("plan-zone").textContent),
        $("plan-zone").textContent);
    } else {
      check("Same-day checks skipped: they need to run before 11:25 pm", true);
    }

    // 4. Interview time already passed today: error, no plan, no loading steps.
    backToForm();
    if (nowMin >= 5) {
      set("interviewDate", today);
      set("interviewTime", hhmm(nowMin - 5));
      submit();
      check("Time already passed: error under Interview time",
        $("interviewTime-error").textContent === TASK_TEXT.notes.timePassed, $("interviewTime-error").textContent);
      check("Time already passed: no plan and no loading overlay",
        $("plan-screen").hidden && $("loading-overlay").hidden);
      check("Time already passed: all options greyed out, with the 'no time' message",
        [...document.querySelectorAll('input[name="sameDayMinutes"]')].every((r) => r.disabled) &&
        !$("sameday-none").hidden);
    }

    // 5. 20 days away, Final round, 45 minutes a day, at the REAL loading speed.
    set("interviewDate", addDays(today, 20));
    set("interviewTime", "09:00");
    set("interviewStage", "final");
    real();
    const started = Date.now();
    submit();
    await wait(1500);
    const states = stepItems().map((li) => li.className.replace("loading-step ", ""));
    check("Real speed: one step at a time (after 1.5 s: first ✓, second spinning, others waiting, bar at 1 of 4)",
      JSON.stringify(states) === JSON.stringify(["is-done", "is-active", "is-pending", "is-pending"]) &&
      $("loading-progress").getAttribute("aria-valuenow") === "1", states.join(", "));
    await planShown();
    const elapsed = Date.now() - started;
    check("Real speed: about 1 second per step, 4 steps in about 4.5 seconds",
      elapsed >= 4000 && elapsed <= 5500, `${elapsed} ms`);
    check("Steps use the plan's real values, including the stage",
      JSON.stringify(stepTexts()) === JSON.stringify([
        "Counting the days to your interview: 20 days",
        "Fitting tasks into 45 minutes a day",
        "Adding Final round tasks",
        "Scheduling 13 prep sessions",
      ]), stepTexts().join(" / "));
    const announced = [...$("loading-announcer").children].map((p) => p.textContent);
    check("Screen readers are told each step",
      announced[0] === TASK_TEXT.loading.title && stepTexts().every((text) => announced.includes(text)),
      `${announced.length} announcements`);
    fast();

    // The plan screen for this plan (20 days, Final round, 45 minutes a day).
    check("Summary: company · role, the stage, the countdown",
      $("plan-heading").textContent === "Fieldstone · Senior PM" && $("plan-stage").textContent === "Final round" &&
      countText() === "20 days to go · prep starts in 6" && $("countdown-number").textContent === "20",
      `${$("plan-heading").textContent} / ${$("plan-stage").textContent} / ${countText()}`);
    check("Summary: 13 sessions · about 10 hours (13 × 45 minutes)",
      $("plan-sessions").textContent === "13 sessions · about 10 hours", $("plan-sessions").textContent);
    check("Summary: time zone line, 'plan starts on' note, the calendar options and Change details",
      /^All times are /.test($("plan-zone").textContent) && !$("plan-note").hidden &&
      /^Your plan starts on/.test($("plan-note").textContent) &&
      document.querySelector(".summary #google-button") && document.querySelector(".summary #download-button") &&
      document.querySelector(".summary #change-button"));
    check("The long 'Settings → Import & export' help paragraph is gone",
      !document.querySelector(".summary").textContent.includes("Import & export"));

    // The visual style. Colours are compared with the page's own colour
    // tokens, so these hold in light and dark mode.
    const token = (name) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${name})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const style = (node) => getComputedStyle(node);
    check("Fonts: headings in Playfair Display, everything else in DM Sans",
      [$("plan-heading"), $("plan-main-title"), $("day-panel-title")].every((h) => style(h).fontFamily.startsWith('"Playfair Display"')) &&
      style(document.body).fontFamily.startsWith('"DM Sans"') && style($("countdown-unit")).fontFamily.startsWith('"DM Sans"') &&
      style($("countdown-number")).fontFamily.startsWith('"Playfair Display"') && style($("countdown-number")).fontSize === "56px",
      style($("plan-heading")).fontFamily);
    check("Small uppercase labels are spaced 0.08em; body text at most 0.01em",
      [...document.querySelectorAll(".summary-label, .summary-stats dt, .chip-weekday")].every((l) =>
        style(l).textTransform === "uppercase" && Math.abs(parseFloat(style(l).letterSpacing) / parseFloat(style(l).fontSize) - 0.08) < 0.005) &&
      parseFloat(style(document.body).letterSpacing) / parseFloat(style(document.body).fontSize) <= 0.0101);
    check("Headings and the main button are navy; times are blue",
      style($("plan-heading")).color === token("--navy") &&
      style(document.querySelector(".calendar-block.is-main .button")).backgroundColor === token("--navy") &&
      style(document.querySelector("#day-panel-items .item-time")).color === token("--blue") &&
      style(document.querySelector("#day-panel-items .item-time")).fontWeight === "600" &&
      style(document.querySelector("#day-panel-items .item-time")).fontVariantNumeric === "tabular-nums");
    const card = document.querySelector(".summary");
    check("Cards: 16px corners and a soft shadow",
      style(card).borderRadius === "16px" && style(card).boxShadow !== "none" &&
      style($("day-panel")).borderRadius === "16px");
    check("Day strip: native scrollbar hidden, soft fade on the right edge",
      $("day-strip").offsetHeight - $("day-strip").clientHeight === 0 &&
      getComputedStyle($("strip-viewport"), "::after").backgroundImage.includes("gradient") &&
      !$("strip-viewport").classList.contains("at-end"));
    const selectedChip = document.querySelector('#day-strip .day-chip[aria-selected="true"]');
    check("Selected chip: navy border (2px) on soft blue",
      style(selectedChip).borderTopColor === token("--navy") && style(selectedChip).boxShadow.includes("inset") &&
      style(selectedChip).backgroundColor === token("--blue-soft"));
    const interviewChip = document.querySelector("#day-strip .day-chip.is-interview");
    check("Interview chip: navy with light text and ★",
      style(interviewChip).backgroundColor === token("--navy") && style(interviewChip).color === token("--on-navy") &&
      interviewChip.querySelector(".chip-star"));
    check("Previous day (disabled) is clearly faded; Next day is white with a navy border",
      $("day-prev").disabled && style($("day-prev")).opacity === "0.45" &&
      style($("day-next")).backgroundColor === token("--card") && style($("day-next")).borderTopColor === token("--navy"));

    const chips = [...document.querySelectorAll("#day-strip .day-chip")];
    const selected = () => chips.findIndex((c) => c.getAttribute("aria-selected") === "true");
    check("Strip: one chip per day (15), each a tab with weekday, date and label",
      chips.length === 15 && chips.every((c) => c.getAttribute("role") === "tab" &&
        c.querySelector(".chip-weekday") && c.querySelector(".chip-date") && c.querySelector(".chip-label")),
      `${chips.length} chips`);
    check("Strip: labels are Prep, Day before and Interview",
      chips.slice(0, 13).every((c) => c.querySelector(".chip-label").textContent === "Prep") &&
      chips[13].querySelector(".chip-label").textContent === "Day before" &&
      chips[14].querySelector(".chip-label").textContent === "★ Interview");
    check("Strip: the interview chip has a star and stands out",
      chips[14].classList.contains("is-interview") && chips[14].querySelector(".chip-star"));
    check("Strip: the plan starts later, so the first prep day is selected",
      selected() === 0 && $("day-panel-title").textContent.endsWith("· Day 1 of 15") &&
      chips[0].tabIndex === 0 && chips.slice(1).every((c) => c.tabIndex === -1), $("day-panel-title").textContent);
    check("Panel: Previous off on day 1, Next on",
      $("day-prev").disabled && !$("day-next").disabled);

    chips[0].focus();
    const key = (k) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    key("ArrowRight");
    check("Keyboard: → selects and focuses the next day",
      selected() === 1 && document.activeElement === chips[1] && $("day-panel-title").textContent.endsWith("· Day 2 of 15"),
      $("day-panel-title").textContent);
    key("End");
    check("Keyboard: End jumps to interview day; Next is off",
      selected() === 14 && document.activeElement === chips[14] && $("day-next").disabled &&
      $("day-panel").classList.contains("day-panel--interview"), $("day-panel-title").textContent);
    await wait(100);                               // let the strip finish scrolling
    const lastChipBox = chips[14].getBoundingClientRect();
    const stripEl = $("day-strip");
    check("At the end of the strip: the fade is gone, the forward arrow is off, the last chip is fully in view",
      $("strip-viewport").classList.contains("at-end") && $("strip-forward").disabled &&
      lastChipBox.right <= $("strip-viewport").getBoundingClientRect().right,
      `scrolled ${Math.round(stripEl.scrollLeft + stripEl.clientWidth)} of ${stripEl.scrollWidth}px`);
    // Two shadows: a 2px gap in the page colour, then a 4px navy ring.
    const ring = style(chips[14]).boxShadow;
    check("Selected interview chip has an outer navy ring",
      ring.includes(`${token("--page")} 0px 0px 0px 2px`) && ring.includes(`${token("--navy")} 0px 0px 0px 4px`), ring);
    key("ArrowLeft");
    check("Keyboard: ← goes back a day", selected() === 13 && document.activeElement === chips[13]);
    key("Home");
    check("Keyboard: Home goes to the first day", selected() === 0 && document.activeElement === chips[0]);
    $("day-next").click();
    check("Next day button moves to day 2",
      selected() === 1 && $("day-panel-title").textContent.endsWith("· Day 2 of 15"));
    $("day-prev").click();
    check("Previous day button moves back to day 1", selected() === 0);
    check("Panel shows only the selected day's tasks, each with time, title and 'how'",
      [...document.querySelectorAll("#day-panel-items .item")].every((i) =>
        i.querySelector(".item-time") && i.querySelector(".item-title") && i.querySelector(".item-how")) &&
      document.querySelector("#day-panel-items .item-title").textContent === "Confirm who you're meeting");

    $("view-toggle").click();
    check("'See full plan as a list' shows all 15 days and hides the strip",
      !$("plan-days").hidden && $("day-view").hidden && $("plan-days").querySelectorAll(".day").length === 15 &&
      $("view-toggle").textContent === "See one day at a time");
    checkContrast("Text contrast is at least 4.5:1 (plan screen, list view)", $("plan-screen"));
    $("view-toggle").click();
    check("…and back to one day at a time", $("plan-days").hidden && !$("day-view").hidden &&
      $("view-toggle").textContent === "See full plan as a list");
    checkContrast("Text contrast is at least 4.5:1 (plan screen, one day at a time)", $("plan-screen"));

    const summaryBox = document.querySelector(".summary").getBoundingClientRect();
    const mainBox = document.querySelector(".plan-main").getBoundingClientRect();
    if (innerWidth >= 960) {
      check(`Wide screen (${innerWidth}px): summary (about 320px) on the left, days on the right`,
        Math.round(summaryBox.width) === 320 && summaryBox.right <= mainBox.left &&
        getComputedStyle(document.querySelector(".summary")).position === "sticky");
    } else {
      check(`Narrow screen (${innerWidth}px): one column, summary above the days`,
        summaryBox.bottom <= mainBox.top + 1);
    }
    check("Page is at most 1200px wide",
      document.querySelector(".page").getBoundingClientRect().width <= 1200);
    const fitsWidth = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
      $("day-panel").getBoundingClientRect().right <= document.documentElement.clientWidth &&
      $("view-toggle").getBoundingClientRect().right <= document.documentElement.clientWidth;
    check("Nothing runs off the right edge; the page doesn't scroll sideways (only the day strip does)",
      fitsWidth() && $("day-strip").scrollWidth > $("day-strip").clientWidth,
      `page ${document.documentElement.scrollWidth}px in ${document.documentElement.clientWidth}px`);
    check("Task text keeps a reading width of about 70 characters",
      getComputedStyle(document.querySelector("#day-panel-items")).maxWidth !== "none");

    // ── Ticking off sessions (20 days, Final round: 13 sessions) ──
    const progressNow = () => planProgress(currentPlan, progressTicks, shownPlan.today);
    const listBoxes = (dayIndex) => [...$("plan-days").children[dayIndex].querySelectorAll("input[type=checkbox]")];
    const allTaskKeys = progressNow().days.flatMap((d) => d.keys);
    check("Every prep task has a checkbox in the list view too",
      $("plan-days").querySelectorAll("input[type=checkbox]").length === allTaskKeys.length, `${allTaskKeys.length} tasks`);
    check("Starts at '0 of 13 sessions done', empty bar, no streak, no Reset link",
      $("progress-text").textContent === "0 of 13 sessions done" && $("plan-progress-fill").style.width === "0%" &&
      $("streak").hidden && $("reset-progress").hidden, $("progress-text").textContent);

    // Tick day 1 in the day panel (Confirm + research).
    selectDay(0);
    document.querySelectorAll("#day-panel-items input[type=checkbox]").forEach((box) => box.click());
    check("Day 1 ticked: '1 of 13 sessions done', ✓ on its chip, 'Day 1 done. Nice work.'",
      $("progress-text").textContent === "1 of 13 sessions done" && !document.querySelector("#day-chip-0 .chip-check").hidden &&
      $("progress-moment").textContent === "Day 1 done. Nice work." && !$("reset-progress").hidden,
      `${$("progress-text").textContent} / ${$("progress-moment").textContent}`);
    check("The same ticks show in the list view; the ring has started to fill",
      listBoxes(0).every((box) => box.checked) && parseFloat($("ring-fill").style.strokeDashoffset) < 339);
    check("Future days don't make a streak (and nothing scolds for days not done yet)",
      $("streak").hidden && !document.querySelector(".summary").textContent.match(/missed|behind/i));
    listBoxes(0)[1].click();                                   // untick one
    check("Unticking takes the day's ✓ away again: '0 of 13'",
      $("progress-text").textContent === "0 of 13 sessions done" && document.querySelector("#day-chip-0 .chip-check").hidden);
    listBoxes(0)[1].click();                                   // tick it again

    // Days 2–7 from the list view: the 7th of 13 sessions is halfway.
    for (let i = 1; i <= 6; i++) listBoxes(i).forEach((box) => box.click());
    check("Seven of 13 sessions: 'Halfway there.'",
      $("progress-text").textContent === "7 of 13 sessions done" && $("progress-moment").textContent === "Halfway there.",
      `${$("progress-text").textContent} / ${$("progress-moment").textContent}`);
    await wait(3200);
    check("Messages hide by themselves after about 3 seconds", $("progress-moment").hidden);

    // The rest: all done.
    for (let i = 7; i <= 12; i++) listBoxes(i).forEach((box) => box.click());
    check("All 13 done: 'You're ready. Rest well before the big day.', ring and bar full",
      $("progress-text").textContent === "13 of 13 sessions done" &&
      $("progress-moment").textContent === "You're ready. Rest well before the big day." &&
      parseFloat($("ring-fill").style.strokeDashoffset) < 0.01 && $("plan-progress-fill").style.width === "100%");
    checkContrast("Text contrast is at least 4.5:1 (summary, with progress and a message)", document.querySelector(".summary"));

    // "Change details" with the same company, role and date keeps the ticks…
    backToForm();
    submit();
    await planShown();
    check("Same company, role and date after 'Change details': the ticks are still there",
      $("progress-text").textContent === "13 of 13 sessions done" && listBoxes(0).every((box) => box.checked));
    // …and a different plan starts fresh.
    backToForm();
    set("role", "Staff PM");
    submit();
    await planShown();
    check("A different plan (another role) starts fresh: '0 of 13'",
      $("progress-text").textContent === "0 of 13 sessions done");
    backToForm();
    set("role", "Senior PM");
    submit();
    await planShown();

    // "Reset progress" (after a confirm, answered "OK" here).
    const realConfirm = window.confirm;
    window.confirm = () => true;
    try { $("reset-progress").click(); } finally { window.confirm = realConfirm; }
    let storedTicks = "gone";
    try { storedTicks = localStorage.getItem(progressStorageKey(currentPlan)) === null ? "gone" : "still saved"; } catch {}
    check("Reset progress: back to '0 of 13', saved ticks removed, focus kept nearby",
      $("progress-text").textContent === "0 of 13 sessions done" && storedTicks === "gone" &&
      document.activeElement === $("progress-text") && $("reset-progress").hidden &&
      $("plan-days").querySelectorAll("input:checked").length === 0, storedTicks);

    // Storage blocked (private mode, strict settings): ticking still works.
    const realGet = Storage.prototype.getItem;
    const realSet = Storage.prototype.setItem;
    Storage.prototype.getItem = () => { throw new Error("blocked"); };
    Storage.prototype.setItem = () => { throw new Error("blocked"); };
    try {
      listBoxes(0).forEach((box) => box.click());
      check("If the browser blocks storage, ticking still works on the page",
        $("progress-text").textContent === "1 of 13 sessions done");
      listBoxes(0).forEach((box) => box.click());
    } finally {
      Storage.prototype.getItem = realGet;
      Storage.prototype.setItem = realSet;
    }

    // Countdown words for the last two days.
    const savedPlan = currentPlan;
    const tomorrowPlan = buildPlan({ interviewDate: addDays(today, 1), company: "Fieldstone", role: "Senior PM" }, now, zone);
    renderPlan(tomorrowPlan, today);
    check("1 day left: the countdown says 'Tomorrow!'", countText() === "Tomorrow!", countText());
    renderPlan(savedPlan, today);

    // 6. A normal plan: 5 days away, 2 hours a day, no stage.
    backToForm();
    set("interviewDate", addDays(today, 5));
    set("interviewStage", "");
    set("prepMinutes", "120");
    check("Later date: Daily prep time is back", !$("prep-field").hidden && $("sameday-field").hidden);
    submit();
    await planShown();
    check("No stage chosen: no stage line in the steps",
      stepTexts().length === 3 && stepTexts()[0] === "Counting the days to your interview: 5 days" &&
      stepTexts()[1] === "Fitting tasks into 2 hours a day" && /^Scheduling \d+ prep session/.test(stepTexts()[2]),
      stepTexts().join(" / "));
    // 4 prep days × up to 3 tasks: all 8 tasks, 2 extra-practice tasks, Confirm,
    // the day before, the checklist and the interview = 14. (Counted over the
    // whole plan, because in the evening some of today's tasks move to tomorrow.)
    const allItems = document.querySelectorAll("#plan-days .item").length;
    check("5-day plan is shown", !$("plan-screen").hidden, $("plan-heading").textContent);
    const todayChip = document.querySelector("#day-strip .day-chip.is-today");
    check("Today's chip is selected (or the first day, if nothing is left today)",
      todayChip ? todayChip.getAttribute("aria-selected") === "true"
        : document.querySelector("#day-strip .day-chip").getAttribute("aria-selected") === "true",
      todayChip ? todayChip.textContent : "no chip for today");
    check("No stage: the summary says 'Stage not chosen'", $("plan-stage").textContent === "Stage not chosen");
    check("2 hours a day: all 8 tasks, 2 extra practice, Confirm, day before, checklist, interview",
      allItems === 14, `${allItems} items`);
    // Calendar buttons by device. Both layouts are checked, whatever this
    // device is; then the page goes back to the layout for this device.
    const lineText = (block) => $(block).querySelector(".calendar-line").innerText.replace(/\s+/g, " ").trim();
    const blockOrder = () => [...$("calendar-actions").children].map((c) => c.id).filter(Boolean).join(", ");

    applyCalendarLayout(false);
    check("Not Apple: main button 'Add to Google Calendar', with its help text",
      $("google-button").classList.contains("primary") && lineText("google-block") === "Add to Google Calendar" &&
      $("google-help").textContent.trim() ===
        "Google will ask you to allow access. We only add events to a new 'Interview prep' calendar." &&
      $("google-button").getAttribute("aria-describedby") === "google-help");
    check("Not Apple: small link under it, 'Use Apple Calendar or Outlook? Download the calendar file'",
      $("download-button").classList.contains("link-button") &&
      lineText("file-block") === "Use Apple Calendar or Outlook? Download the calendar file" &&
      blockOrder().startsWith("google-block, file-block"), blockOrder());

    applyCalendarLayout(true);
    check("iPhone/iPad/Mac: main button 'Add to Apple Calendar' (the calendar file)",
      $("download-button").classList.contains("primary") && lineText("file-block") === "Add to Apple Calendar");
    check("iPhone/iPad/Mac: small link under it, 'Use Google Calendar? Add to Google Calendar'",
      $("google-button").classList.contains("link-button") &&
      lineText("google-block") === "Use Google Calendar? Add to Google Calendar" &&
      blockOrder().startsWith("file-block, google-block"), blockOrder());
    checkContrast("Text contrast is at least 4.5:1 (summary, Apple layout)", document.querySelector(".summary"));

    applyCalendarLayout(isAppleDevice());
    check(`This device gets its layout (${isAppleDevice() ? "Apple" : "not Apple"})`,
      $(isAppleDevice() ? "download-button" : "google-button").classList.contains("primary"));
    check("Google sync settings: client ID in config.js, the narrowest scope",
      typeof GOOGLE_CLIENT_ID === "string" && GOOGLE_CLIENT_ID.endsWith(".apps.googleusercontent.com") &&
      GOOGLE_SCOPE === "https://www.googleapis.com/auth/calendar.app.created");

    // On a copy opened from disk (like this check), Google can't sign in.
    if (isLocalPage()) {
      $("google-button").click();
      check("Opened from disk: the button explains Google sync only works on the live site",
        !$("google-status").hidden && $("google-status").textContent.startsWith("Google sync only works on the live site") &&
        $("google-status").textContent.includes("Download the calendar file") && !$("google-button").disabled,
        $("google-status").textContent);
    }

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

    // ── "Add to Google Calendar", against a stand-in for Google ──
    // The real Google sign-in can't run in this check. So here the page acts
    // as if it were the live site, and Google is replaced by a small fake
    // that behaves like the Calendar API and records every request.
    const realFetch = window.fetch;
    const realGoogle = window.google;
    const realIsLocal = window.isLocalPage;
    const realPlan = currentPlan;
    let savedCalendarId = null;
    try { savedCalendarId = localStorage.getItem(CALENDAR_ID_KEY); localStorage.removeItem(CALENDAR_ID_KEY); } catch {}
    const fake = { calendars: new Map(), requests: [], failWith: null, popupClosed: false, next: 1 };
    const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body),
      { status, headers: { "Content-Type": "application/json" } });
    try {
      window.isLocalPage = () => false;
      window.google = { accounts: { oauth2: {
        initTokenClient: (config) => ({
          requestAccessToken: () => setTimeout(() => {
            if (fake.popupClosed) config.error_callback({ type: "popup_closed" });
            else config.callback({ access_token: "test-token-123", scope: GOOGLE_SCOPE });
          }, 0),
        }),
        hasGrantedAllScopes: () => true,
      } } };
      window.fetch = async (url, options = {}) => {
        const method = options.method || "GET";
        const path = url.replace(CALENDAR_API, "");
        const body = options.body ? JSON.parse(options.body) : null;
        fake.requests.push({ method, path, body, auth: options.headers && options.headers.Authorization });
        if (fake.failWith === "network") throw new TypeError("Failed to fetch");
        if (fake.failWith) return reply(fake.failWith, { error: { code: fake.failWith } });
        if (method === "POST" && path === "/calendars") {
          const id = `cal${fake.next++}`;
          fake.calendars.set(id, { ...body, id, events: new Map() });
          return reply(200, { id });
        }
        const m = path.match(/^\/calendars\/([^/?]+)(\/events)?(?:\/([^?]+))?/);
        const calendar = m && fake.calendars.get(decodeURIComponent(m[1]));
        if (!calendar) return reply(404, { error: { code: 404 } });
        if (!m[2]) return reply(200, { id: calendar.id });                      // GET a calendar
        const eventId = m[3] && decodeURIComponent(m[3]);
        if (method === "GET") return reply(200, { items: [...calendar.events.values()] });
        if (method === "POST") {
          if (calendar.events.has(body.id)) return reply(409, { error: { code: 409 } });
          calendar.events.set(body.id, { ...body });
          return reply(200, body);
        }
        if (method === "PUT") { calendar.events.set(eventId, { ...body }); return reply(200, body); }
        if (method === "DELETE") {
          if (!calendar.events.has(eventId)) return reply(404, { error: { code: 404 } });
          calendar.events.get(eventId).status = "cancelled";
          return reply(204);
        }
        return reply(400, {});
      };

      // Click the button and wait until it's usable again.
      const runSync = async () => {
        const before = fake.requests.length;
        $("google-button").click();
        const busy = { text: $("google-button-text").textContent, spinner: !$("google-spinner").hidden,
                       disabled: $("google-button").disabled };
        const start = Date.now();
        while ($("google-button").disabled && Date.now() - start < 5000) await wait(10);
        return { busy, requests: fake.requests.slice(before) };
      };
      const active = (id) => [...fake.calendars.get(id).events.values()].filter((e) => e.status !== "cancelled");
      const planEvents = calendarEvents(currentPlan);
      const n = planEvents.length;

      // First sync: makes the calendar and adds every event.
      const first = await runSync();
      check("While syncing: button disabled, spinner, 'Adding your plan…' (no count)",
        first.busy.disabled && first.busy.spinner && first.busy.text === "Adding your plan…", first.busy.text);
      const calendarId = [...fake.calendars.keys()][0];
      const calendar = fake.calendars.get(calendarId);
      check("Makes one calendar called 'Interview prep' in the plan's time zone, and remembers its ID",
        fake.calendars.size === 1 && calendar.summary === "Interview prep" && calendar.timeZone === currentPlan.timeZone &&
        localStorage.getItem(CALENDAR_ID_KEY) === calendarId);
      check(`Adds every event of the plan (${n}, the same as the .ics file)`,
        active(calendarId).length === n && buildIcs(currentPlan).split("BEGIN:VEVENT").length - 1 === n);
      const ids = active(calendarId).map((e) => e.id);
      check("Event IDs use only a–v and 0–9, 5–1024 long, all different",
        ids.every((id) => /^[a-v0-9]{5,1024}$/.test(id)) && new Set(ids).size === ids.length, ids[0]);
      const matches = planEvents.every((pe) => {
        const ge = calendar.events.get(googleEventId(pe.key));
        return ge && ge.summary === pe.title && ge.description === pe.description &&
          ge.start.timeZone === currentPlan.timeZone && ge.end.timeZone === currentPlan.timeZone &&
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/.test(ge.start.dateTime) &&
          ge.start.dateTime.endsWith(`T${hhmm(pe.startMinutes % 1440)}:00`) &&
          ge.reminders.useDefault === false && ge.reminders.overrides[0].method === "popup" &&
          ge.reminders.overrides[0].minutes === pe.reminderMinutes;
      });
      check("Each event: same title, notes, local time + time zone, and pop-up reminder as the .ics", matches);
      check("Calls the Calendar API with the token from Google's pop-up",
        first.requests.every((r) => r.auth === "Bearer test-token-123"));
      check("Success: '✓ Your plan is in Google Calendar.' with 'Open Google Calendar' in a new tab",
        $("google-status").textContent === "✓ Your plan is in Google Calendar. Open Google Calendar" &&
        $("google-status").classList.contains("is-success") &&
        $("google-status").querySelector("a").href === "https://calendar.google.com/" &&
        $("google-status").querySelector("a").target === "_blank" && !$("google-button").disabled,
        $("google-status").textContent);
      const stored = [localStorage, sessionStorage].flatMap((s) => Object.keys(s).map((k) => s.getItem(k))).join(" ");
      check("The token isn't kept: not in localStorage or sessionStorage", !stored.includes("test-token-123"));
      checkContrast("Text contrast is at least 4.5:1 (summary, with the success message)", document.querySelector(".summary"));

      // Second sync of the same plan: same calendar, updates, no duplicates.
      const second = await runSync();
      check("Adding the same plan again: same calendar, events updated (no new ones), no duplicates",
        fake.calendars.size === 1 && !second.requests.some((r) => r.method === "POST") &&
        second.requests.filter((r) => r.method === "PUT").length === n && active(calendarId).length === n);

      // "Change details", a different plan, add again: the old plan is replaced.
      calendar.events.set("myownevent1", { id: "myownevent1", status: "confirmed", summary: "My own event" });
      currentPlan = buildPlan({ interviewDate: addDays(today, 9), company: "Fieldstone", role: "Senior PM",
        prepMinutes: "120" }, new Date(), zone);
      const newIds = new Set(calendarEvents(currentPlan).map((e) => googleEventId(e.key)));
      const third = await runSync();
      const ours = active(calendarId).filter((e) => e.id !== "myownevent1");
      check("After changing details: old events no longer in the plan are deleted, the new plan is added",
        third.requests.some((r) => r.method === "DELETE") && ours.length === newIds.size &&
        ours.every((e) => newIds.has(e.id)), `${ours.length} events, plan has ${newIds.size}`);
      check("An event the user added to that calendar themselves is left alone",
        calendar.events.get("myownevent1").status === "confirmed");

      // The user deleted the "Interview prep" calendar: a new one is made.
      fake.calendars.delete(calendarId);
      await runSync();
      check("If the saved calendar was deleted, a new 'Interview prep' calendar is made",
        fake.calendars.size === 1 && localStorage.getItem(CALENDAR_ID_KEY) !== calendarId);

      // Problems: plain words, and the button is usable again.
      const failure = async (setup, expected, label) => {
        setup();
        await runSync();
        fake.popupClosed = false;
        fake.failWith = null;
        check(label, $("google-status").textContent === expected && $("google-status").classList.contains("is-error") &&
          !$("google-button").disabled && $("google-button-text").textContent === "Add to Google Calendar",
          $("google-status").textContent);
      };
      await failure(() => { fake.popupClosed = true; }, GOOGLE_MESSAGES.notConnected,
        "Pop-up closed or denied: 'Calendar not connected. This app is in testing, … download the calendar file.'");
      check("…in exactly those words",
        GOOGLE_MESSAGES.notConnected === "Calendar not connected. This app is in testing, so only approved Google " +
          "accounts can connect for now. You can try again or download the calendar file.");
      await failure(() => { fake.failWith = 403; }, GOOGLE_MESSAGES.testing,
        "Google says 403 (not a test user): the 'app is in testing' message");
      await failure(() => { fake.failWith = "network"; }, GOOGLE_MESSAGES.other,
        "Network problem: 'Something went wrong adding your plan. Try again or download the file.'");
      await failure(() => { fake.failWith = 500; }, GOOGLE_MESSAGES.other, "Other error (500): the same plain message");
      checkContrast("Text contrast is at least 4.5:1 (summary, with an error message)", document.querySelector(".summary"));
    } finally {
      window.fetch = realFetch;
      window.google = realGoogle;
      window.isLocalPage = realIsLocal;
      currentPlan = realPlan;
      try {
        if (savedCalendarId) localStorage.setItem(CALENDAR_ID_KEY, savedCalendarId);
        else localStorage.removeItem(CALENDAR_ID_KEY);
      } catch {}
      setGoogleStatus("", "");
    }

    // 7. "Reduce motion" turned on: pretend the device setting is on.
    backToForm();
    const realMatchMedia = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query.includes("prefers-reduced-motion: reduce"), media: query });
    real();                                      // measure the real "reduce motion" time
    try {
      const reducedStart = Date.now();
      submit();
      check("Reduce motion: all steps show at once, already ticked, bar full, nothing spinning",
        stepItems().length === 3 && stepItems().every((li) => li.classList.contains("is-done")) &&
        !$("loading-overlay").hidden && $("loading-progress").getAttribute("aria-valuenow") === "3",
        `${stepItems().length} steps`);
      check("Reduce motion: the plan follows after a moment", await planShown());
      const reducedMs = Date.now() - reducedStart;
      check("Reduce motion: shorter than the full steps (3 steps would take 3.5 s)",
        reducedMs >= 1000 && reducedMs < 3500, `${reducedMs} ms`);
    } finally {
      window.matchMedia = realMatchMedia;
      fast();
    }

    // 8. Change details keeps what was typed.
    backToForm();
    check("Change details keeps the company and role",
      $("company").value === "Fieldstone" && $("role").value === "Senior PM");

    // 9. Role: free text with type-ahead suggestions.
    const roleInput = $("role");
    const roleList = $("role-listbox");
    const allRoles = ROLE_SUGGESTIONS.flatMap((g) => g.roles);
    const roleKey = (k) => roleInput.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const typeRole = (text) => { roleInput.value = text; roleInput.dispatchEvent(new Event("input", { bubbles: true })); };
    const shownOptions = () => [...roleList.querySelectorAll('[role="option"]')].map((o) => o.textContent);

    check("Role is a text field set up as a combobox, with its suggestion list closed",
      roleInput.type === "text" && roleInput.getAttribute("role") === "combobox" &&
      roleInput.getAttribute("aria-controls") === "role-listbox" && roleInput.getAttribute("aria-expanded") === "false" &&
      roleList.getAttribute("role") === "listbox" && roleList.hidden);

    // Open the full list with the ▾ button (clear the field first, unfocused,
    // so typing doesn't open the list before the button does).
    roleInput.blur();
    set("role", "");
    roleInput.focus();
    $("role-toggle").click();
    const inputBox = roleInput.getBoundingClientRect();
    const listBox = roleList.getBoundingClientRect();
    check(`The ▾ button shows all ${allRoles.length} roles, grouped by family`,
      !roleList.hidden && roleInput.getAttribute("aria-expanded") === "true" &&
      JSON.stringify(shownOptions()) === JSON.stringify(allRoles) &&
      [...roleList.querySelectorAll(".combobox-heading")].map((h) => h.textContent).join(", ") ===
        ROLE_SUGGESTIONS.map((g) => g.family).join(", "),
      `${shownOptions().length} roles`);
    check("The list opens right under the field, at the field's width",
      listBox.top >= inputBox.bottom && listBox.top - inputBox.bottom <= 8 &&
      Math.abs(listBox.left - inputBox.left) <= 1 && Math.abs(listBox.width - inputBox.width) <= 1,
      `${Math.round(listBox.top - inputBox.bottom)}px below, ${Math.round(listBox.width)}px wide`);
    const optionHeight = roleList.querySelector('[role="option"]').getBoundingClientRect().height;
    const rowsShown = roleList.clientHeight / optionHeight;
    check("It shows about 4–5 suggestions; the rest scroll inside the list",
      rowsShown >= 4 && rowsShown <= 6 && roleList.scrollHeight > roleList.clientHeight,
      `${rowsShown.toFixed(1)} rows visible`);

    // Typing filters; arrows and Enter pick; Escape closes.
    typeRole("des");
    check("Typing 'des' shows only matching roles",
      JSON.stringify(shownOptions()) === JSON.stringify(["UX Designer", "UI Designer", "Product Designer", "Graphic Designer"]),
      shownOptions().join(", "));
    roleKey("ArrowDown");
    roleKey("ArrowDown");
    check("↓ highlights suggestions in turn, announced to screen readers",
      roleInput.getAttribute("aria-activedescendant") === "role-option-1" &&
      $("role-option-1").getAttribute("aria-selected") === "true" && $("role-option-1").classList.contains("is-active"));
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    roleInput.dispatchEvent(enter);
    check("Enter fills in the highlighted role (and doesn't send the form)",
      roleInput.value === "UI Designer" && roleList.hidden && enter.defaultPrevented && $("plan-screen").hidden,
      roleInput.value);
    typeRole("data");
    roleKey("Escape");
    check("Escape closes the list and keeps what was typed",
      roleList.hidden && roleInput.value === "data" && roleInput.getAttribute("aria-expanded") === "false");
    typeRole("rec");
    roleList.querySelector('[role="option"]').click();
    check("Clicking (or tapping) a suggestion fills it in", roleInput.value === "Recruiter" && roleList.hidden, roleInput.value);
    typeRole("zzz");
    check("No matches: the list stays closed (keep typing your own)", roleList.hidden);
    $("role-toggle").click();
    checkContrast("Text contrast is at least 4.5:1 (role suggestions)", roleList);
    $("role-toggle").click();
    check("Role placeholder and helper text, linked for screen readers",
      roleInput.placeholder === "Start typing, e.g. UX Designer" &&
      $("role-hint").textContent === "Pick a suggestion or type your own." &&
      roleInput.getAttribute("aria-describedby").split(" ").includes("role-hint"));
    check("The placeholder is readable (same colour as other muted text)",
      getComputedStyle(roleInput, "::placeholder").color === token("--muted"));
    check("Every role has a family (kept for later; the plan doesn't use it yet)",
      ROLE_SUGGESTIONS.every((g) => g.family && g.roles.length) &&
      roleFamily("ux designer") === "Design" && roleFamily("Data Engineer") === "Engineering" &&
      roleFamily("Underwater Basket Weaver") === null);

    // Any role still works, including one that isn't suggested.
    set("role", "Underwater Basket Weaver");
    set("interviewDate", addDays(today, 5));
    submit();
    const customOk = await planShown();
    check("A role that isn't in the list is accepted and used in the plan",
      customOk && $("plan-heading").textContent === "Fieldstone · Underwater Basket Weaver" &&
      [...document.querySelectorAll("#plan-days .item-title")].some((t) => t.textContent.includes("Underwater Basket Weaver")),
      $("plan-heading").textContent);
    backToForm();
    set("role", "Senior PM");
  } catch (error) {
    check("The form check ran to the end", false, error.message);
  } finally {
    real();
    clearTestProgress();
  }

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
