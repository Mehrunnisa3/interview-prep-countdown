# Interview Prep Countdown

A single web page for job seekers with an interview booked. You enter the date, the company and the role, and get a day-by-day prep plan you can add to your calendar as an `.ics` file. Optional questions (the interview stage, and when and how long you can prepare each day) shape the plan.

It's a prototype: plain HTML, CSS and JavaScript, with no server, build step or installs.

## Try it

Open `index.html` in a browser.

The full rules are in [SPEC.md](SPEC.md).

## Folder structure

The project is split in two. `engine/` is the reusable part: it works out the plan and builds the calendar file. Everything else is this particular page.

```
engine/          The engine: no page code (no document or window)
  tasks.js       All task titles and "how" text, in one place for easy editing
  plan.js        The plan rules: days left, daily time budget, interview stage,
                 which tasks fit where, same-day mode, time zones
  ics.js         Builds the calendar file as text (UTC times, unique IDs,
                 escaping, line folding)

index.html       The form and the plan screen
styles.css       How the page looks
app.js           Connects the page to the engine: reads the form, shows errors,
                 draws the plan, runs the buttons
download.js      Saves the .ics file in the browser (page code, so not in engine/)

plan-check.html  Checks the plan rules (see below)
form-check.html  Checks the form and plan screen (with form-check.js)
SPEC.md          The full rules
```

### Reusing the engine

Another app can copy the `engine/` folder and use it without this page. Load the three files in this order: each one uses the one before it.

```html
<script src="engine/tasks.js"></script>
<script src="engine/plan.js"></script>
<script src="engine/ics.js"></script>
<script>
  const input = {
    interviewDate: "2026-12-10",       // YYYY-MM-DD, today or later
    company: "Fieldstone",
    role: "Senior PM",
    interviewStage: "technical",       // optional, see SPEC.md 2.8
    prepMinutes: 60,                   // optional: time a day (default 45)
  };

  const errors = validate(input);      // { company: "Enter the company name." }, or {}
  if (Object.keys(errors).length === 0) {
    const plan = buildPlan(input);     // the days, tasks and times
    for (const day of plan.days) {
      for (const item of day.items) {
        console.log(day.date, formatMinutes(item.startMinutes), item.title);
      }
    }
    const icsText = buildIcs(plan);    // the calendar file, as text
    const fileName = icsFileName(plan);   // "prep-fieldstone-2026-12-10.ics"
  }
</script>
```

- `validate` and `buildPlan` also take the current time and a time zone, for example `buildPlan(input, new Date(), "Asia/Karachi")`. Without them, they use the device's clock and time zone.
- Saving `icsText` is up to your app. This page does it in `download.js`; a server could send it as a file instead.
- To change any wording, edit `engine/tasks.js`; no logic depends on it.
- The engine files are plain scripts that share names like `buildPlan` globally. They've been tested in browsers, including in a Web Worker, which has no page at all. Using them in Node.js would need small `module.exports` additions, which haven't been made or tested yet.

## Checking it works

| Page | What it checks |
| --- | --- |
| `plan-check.html` | The plan rules, in 53 cases. Each case has automatic ✓/✗ checks: tasks on each day, same-day options, errors, wording, times, daily length, calendar times and the `.ics` file. Pick a time zone at the top, or open `plan-check.html?tz=Asia/Karachi`. It uses a fixed "now" (10:00 am on 16 Nov 2026), so results never change. |
| `form-check.html` | The form and plan screen: the stage question and its options, the same-day question, greyed-out options and their reasons, errors, the loading overlay, the plan screen (summary, day strip and keyboard, selected day, list view, layout at the current window width, nothing running off the edge), text contrast, button styles, and that "Add to calendar" saves the right file. It opens `index.html?check`, which fills in the real form and lists the results at the top. It uses the real clock. |

## Known limits

- **One placement rule isn't tested.** "Look up your interviewers" should go at least 1 day after "Confirm who you're meeting", or later the same day if there's no room (SPEC 2.4). The code handles both. But with the current task list, Look up can never land on the same day as Confirm, so no `plan-check.html` case can show the fallback. Testing it would mean calling the placement step (`fitTasks` in `engine/plan.js`) directly with a made-up task list.
- **The form check depends on the time of day.** Its same-day checks are skipped after about 11:25 pm, and its "time already passed" check is skipped in the first 5 minutes after midnight.
- **Importing the same plan twice creates duplicates.** Each download gives its events new IDs, so calendar apps treat them as new events.
- **Time zone data can differ between apps.** Calendar files store times in UTC, and each calendar app converts them using its own time zone data. If a place has recently changed its rules (British Columbia now stays on UTC−7 all year), an app with older data may show events an hour off.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
