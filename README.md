# Interview Prep Countdown

A single web page for job seekers with an interview booked. You enter the date, the company and the role, and get a day-by-day prep plan you can add to your calendar as an `.ics` file. Optional questions (the interview stage, and when and how long you can prepare each day) shape the plan.

It's a prototype: plain HTML, CSS and JavaScript, with no server, build step or installs.

## Try it

Open `index.html` in a browser.

The full rules are in [SPEC.md](SPEC.md).

## Files

| File | What it does |
| --- | --- |
| `index.html`, `styles.css` | The form and the plan screen |
| `app.js` | Connects the page to the rules: reads the form, shows errors, draws the plan, runs the buttons |
| `plan.js` | The plan rules: days left, daily time budget, interview stage, which tasks fit where, same-day mode, time zones |
| `ics.js` | Builds the calendar file (UTC times, unique IDs, escaping, line folding) |
| `tasks.js` | All task titles and "how" text, in one place for easy editing |

## Checking it works

| Page | What it checks |
| --- | --- |
| `plan-check.html` | The plan rules, in 35 cases. Each case has automatic ✓/✗ checks: tasks on each day, same-day options, errors, wording, times, daily length, calendar times and the `.ics` file. Pick a time zone at the top, or open `plan-check.html?tz=Asia/Karachi`. It uses a fixed "now" (10:00 am on 16 Nov 2026), so results never change. |
| `form-check.html` | The form and plan screen: the stage question and its options, the same-day question, greyed-out options and their reasons, errors, button styles. It opens `index.html?check`, which fills in the real form and lists the results at the top. It uses the real clock. |

## Known limits

- **One placement rule isn't tested.** "Look up your interviewers" should go at least 1 day after "Confirm who you're meeting", or later the same day if there's no room (SPEC 2.4). The code handles both. But with the current task list, Look up can never land on the same day as Confirm, so no `plan-check.html` case can show the fallback. Testing it would mean calling the placement step (`fitTasks` in `plan.js`) directly with a made-up task list.
- **The interview stage only shapes plans with 3 or more days left.** With 1 or 2 days left, or on the day itself, the plan uses its combined tasks or same-day list whatever the stage. The one exception is "Not sure", which also adds its line to the same-day "Confirm who you're meeting" step.
- **The form check depends on the time of day.** Its same-day checks are skipped after about 11:25 pm, and its "time already passed" check is skipped in the first 5 minutes after midnight.
- **Importing the same plan twice creates duplicates.** Each download gives its events new IDs, so calendar apps treat them as new events.
- **Time zone data can differ between apps.** Calendar files store times in UTC, and each calendar app converts them using its own time zone data. If a place has recently changed its rules (British Columbia now stays on UTC−7 all year), an app with older data may show events an hour off.
