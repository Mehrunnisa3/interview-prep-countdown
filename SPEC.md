# Interview Prep Countdown: Spec

**Goal:** a job seeker with an interview booked enters three details and leaves with a day-by-day prep plan in their calendar, in under a minute.

> **New** = added from the prep-guide research (30 Nov 2026).

## 1. Inputs (the form)

| Field | Required | Rules | Default |
| --- | --- | --- | --- |
| Interview date | Yes | Today or later; a past date shows an error | — |
| Interview time | No | Used for the interview event itself. **New:** if the interview is today, the time must still be ahead | 9:00 am |
| Company | Yes | 1–80 characters | — |
| Role | Yes | 1–80 characters. **New:** free text with type-ahead suggestions: 39 common roles from `engine/roles.js`, grouped by family. Typing filters the list; any role can still be typed. The list opens right under the field, at its width, showing about 5 suggestions, with the rest scrolling inside it; a ▾ button shows them all. It follows the accessible combobox pattern (↓/↑ to move, Enter to pick, Escape to close; screen readers hear the highlighted suggestion). Placeholder "Start typing, e.g. UX Designer", helper text "Pick a suggestion or type your own." | — |
| **New** Interview stage | No | "Which stage is this interview?" First round / Phone screen, Hiring manager interview, Skills test / Technical round, Team or panel interview, Final round, Not sure. Helper text under it: "Not sure? Pick the closest. Your invite email usually says who you're meeting." Replaces "Interview type" (section 2.8) | Skipped: the standard plan |
| Daily prep time | No | Two questions: "What time of day?" and "How long can you prepare each day?" **New:** the length is the total time the user can spend each day, and it decides how much fits in a day (section 2.3). Lengths: 15, 30, 45 min, 1 h, 1½ h, **New:** 2 h | 6:00 pm, 45 min |
| **New** Same-day prep time | Only when the interview is today | Replaces Daily prep time: "How much time can you spend preparing?" 15, 30 or 60 min (section 2.7) | 30 min |
| Time zone | No | Detected from the device and shown above the button. "Change" lists every time zone the browser knows, grouped by region, with current city names and UTC offsets | The device's zone |

All times, including what counts as "today", are clock times in the chosen time zone.

## 2. Plan rules

### 2.1 Days

- Days left = calendar days from today to the interview.
- Prep days = days left minus 1 (the day before is fixed).
- 14 or more days left: the plan starts 14 days before the interview. The plan screen says: "Your plan starts on [date], two weeks before your interview. Nothing to do until then."
- 1 day left: today holds one combined task, then interview day. Stories come first: "Quick prep: 2 stories, research, 'Tell me about yourself' and logistics" ("Bullet-point 2 STAR stories, skim [Company]'s site, practise your intro out loud, then confirm the time and test your camera.").
- 0 days left: same-day mode (section 2.7).

### 2.2 Fixed days

- **Interview day:** "Interview at [Company]", 1 hour at the interview time. Before it, a 15-minute checklist called "Before your interview", starting 1 hour before the interview: "Have water nearby, review your top 3 stories once, join 5 minutes early. **New:** Nervous? That's normal. Take three slow breaths and think of it as excitement."
  - The review part matches how many stories the plan prepared: 3 or more → "review your top 3 stories once"; 2 → "review your 2 stories once"; 1 → "review your story once".
  - 2 stories: the 1-day plan, the 2-day plan with 1 task a day, and the 15–29 minute tier. Same-day plans: see section 2.7.
  - **New:** "Write 1–2 more stories" (section 2.6) adds at least 1, so a 15–29 minute plan with it says "review your top 3 stories once".
- **Day before:** logistics and rest only. Confirm time and link, test camera and mic, choose clothes, no cramming, sleep early. At the daily prep time. **New:** the event lasts the daily length, but no more than 30 minutes.

### 2.3 Daily time budget (New)

The daily length decides how many tasks fit in a day and how many STAR stories to aim for.

| Daily length | Tasks per day (at most) | STAR stories to aim for |
| --- | --- | --- |
| 15–29 min | 1 short task | 2–3 |
| 30–59 min | 1 | 3–4 |
| 60–119 min | 2 | 5–6 |
| 120 min or more | 3, plus extra practice | 6–8 |

- The story task's title uses the matching number, for example "Write 3–4 career stories in STAR form".
- When a day has more than one task, they share the daily length and run back to back. A stories task ("Write N career stories", the combined stories task, or "Write 1–2 more stories") gets about double the time of each other task. Every task is rounded down to whole 5 minutes. For example, 2 hours with stories and two other tasks: 60, 30 and 30 minutes; with Confirm first (5 minutes), 55, 25 and 25.
- A "short task" is the same task with a "how" line sized for about 15 minutes, for example research: "Skim the posting and pick 3 things the role rewards."
- Extra practice: any prep day with room for another task gets the next practice task (section 2.6) as its last task. **New:** only from the day of the stories task onwards, so nobody practises stories they haven't written yet. Earlier days keep their single task, which gets the whole daily time.

### 2.4 Prep tasks

In plan order. Priority 1 = never dropped. Rank = the order priority-2 tasks are kept in when there isn't room for all of them.

| Order | Task | Priority | Rank |
| --- | --- | --- | --- |
| 1 | **New** Confirm who you're meeting: email the recruiter to confirm your interviewers' names | 1 | — |
| 2 | Research [Company] and the [Role] posting: 3 things the role rewards | 1 | 1 |
| 3 | Use [Company]'s product and note one thing you'd improve | 2 | 8 |
| 4 | Write [N] career stories in STAR form (N from section 2.3) | 1 | 2 |
| 5 | Say "Tell me about yourself" out loud and time it | 1 | 3 |
| 6 | **New** Look up your interviewers: check their LinkedIn for their role, how long they've been there, and what they post about | 2 | 7 |
| 7 | Prepare 3 questions to ask the interviewer | 1 | 4 |
| 8 | Prepare a short answer to the question you dread | 2 | 5 |
| 9 | Mock interview with a person | 2 | 6 |
| — | **New** Stage tasks, only for some interview stages (section 2.8). They go before the mock interview | 2 | 4.1, 4.2, … |

Placing the new tasks:

- **Confirm who you're meeting** goes on the first prep day, so there's time for a reply. It takes about a minute, so it's a 5-minute event at the start of that day's slot and doesn't count toward the tasks-per-day limit.
- **Look up your interviewers** goes at least 1 day after Confirm when possible. If there isn't room, it goes later on the same day, after Confirm. Its "how" says to use the team page or the posting if no names have arrived yet.
- **New:** whenever Confirm is in the plan, Look up is too. If there's no room for it as its own task, it joins the questions task: "Look up your interviewers on LinkedIn, then prepare 3 questions". The combined research task (section 2.6) and the one-task 2-day plan always include it.

### 2.5 Order when the interview is close (New)

When the interview is 3 days away or less, story tasks come before research ("set your stories first").

- 3 days left: stories, then research. Confirm who you're meeting still comes first. **New:** research hasn't happened yet, so the stories "how" becomes "Skim the job posting first, then pick stories that fit what it asks for."
- 2 days left: the two combined tasks swap order. "Write your top stories and say 'Tell me about yourself' out loud" comes first, then "Research [Company], look up your interviewers, and prepare 3 questions".
- 1 day left: one combined task that starts with 2 quick stories (section 2.1).

### 2.6 Fitting tasks into the days

- Room = prep days × tasks per day (section 2.3).
- All tasks fit at one per day: one task per day, in order.
- All tasks fit only by doubling up: some days get more tasks, up to the limit, busiest days first.
- Not enough room: keep every priority-1 task, then priority-2 tasks by rank while they fit.
- **New:** if even the priority-1 tasks don't fit (short daily time and few days), they're paired into the two combined tasks from section 2.5: "stories + Tell me about yourself" and "research + look up your interviewers + questions".
- **New:** 2 days left with a 1-task-per-day length: one task, "Write your top 2 stories, say 'Tell me about yourself' out loud, look up your interviewers, and note 1 question".
- **Spare days** (days with no task left) are filled in this order:
  1. **New:** "Write 1–2 more stories", when there are 7 or more prep days, so the story count grows with total time as well as daily time.
  2. **New:** "Refine your stories", if at least one practice day comes after it, so people practise the improved versions.
  3. Practice for the rest.
- **Practice** (spare days and extra practice, section 2.3):
  - **New:** four versions take turns, so the same one never comes twice in a row: "Practise out loud", "Practise your hardest question", "Practise with a timer", "Practise your stories in a new order". Each "how" includes "Record yourself and listen back once."
  - The second practice slot after the plan's main mock interview is "Another mock interview". There are at most 2 mock interviews in the whole plan. If the main mock is on the last prep day, there's no slot after it, so no extra mock.
- If today's prep time has already passed, today's tasks start 30 minutes from now, rounded up to the next 5 minutes. **New:** they never run past 10:30 pm:
  - Tasks that would end after 10:30 pm move to the start of the next day in the plan, ahead of that day's own tasks. That day may then run longer than the daily length.
  - If the next day is the day before the interview, the moved tasks go ahead of "Logistics and rest".
  - In a 1-day plan, the next day is the interview itself, so the combined task moves to that morning, ending as "Before your interview" starts.
  - If nothing fits tonight, the plan starts tomorrow, with no "plan starts on" note.

### 2.7 Same-day mode (New)

When the interview is today, the form asks "How much time can you spend preparing?" (15, 30 or 60 minutes) instead of the daily prep time. The plan is a checklist that starts now: the steps run back to back from the current time, rounded up to the next 5 minutes, and each shows its own time.

**15 minutes**

| Step | Minutes |
| --- | --- |
| Confirm who you're meeting | 1 |
| Look up your interviewer | 5 |
| Prepare your "about me" in 2–3 sentences | 7 |
| Pick one strong question to ask | 2 |

**30 minutes** (the steps add up to 28; 2 minutes spare)

| Step | Minutes |
| --- | --- |
| Pick 5–7 keywords from the posting | 5 |
| Prepare one STAR story | 10 |
| Say "Tell me about yourself" out loud | 5 |
| Pick one question to ask | 3 |
| Tech check | 5 |

**60 minutes**

| Step | Minutes |
| --- | --- |
| Pick 5–7 keywords from the posting | 5 |
| Prepare two STAR stories | 20 |
| Company research | 10 |
| Practise 2–3 answers out loud | 15 |
| Questions to ask and tech check | 10 |

- An option is greyed out when it wouldn't finish at least 10 minutes before the interview. A short reason shows under it: "Not enough time before your interview." If 30 minutes doesn't fit, 15 is chosen instead. If no option fits, the plan shows only the "Before your interview" checklist and the interview.
- The "Before your interview" checklist (section 2.2) starts 15 minutes before the interview, or straight after the prep steps if they end later, and runs until the interview. Its review part matches what was prepared:

  | Same-day plan | Checklist says |
  | --- | --- |
  | 15 minutes (no STAR story) | "say your 'about me' once" |
  | 30 minutes (1 story) | "review your story once" |
  | 60 minutes (2 stories) | "review your 2 stories once" |
  | No time to prepare | nothing to review: "Have water nearby, join 5 minutes early." |

- If there are 5 minutes or more between the last step and the checklist, a line after the last step says: "You're done preparing at [time]. Take a break until [time]." It's on screen only, not in the calendar file.
- Calendar export is optional: the plan screen still offers "Add to calendar", as a secondary button. The file holds one event for the whole prep block, with the steps listed in its notes, plus the checklist and the interview.
- If today's interview time has already passed: error under Interview time, "This time has already passed today."

### 2.8 Interview stage (New)

The optional question "Which stage is this interview?" shapes the plan. The table below is for plans with 3 or more days left; short plans get lighter changes (further down).

| Stage | Effect on the plan |
| --- | --- |
| Skipped | The standard plan |
| Hiring manager interview | The standard plan |
| First round / Phone screen | A lighter plan: no "Use the product", "question you dread" or mock interview (and no extra mock on spare days). "Practise a 2-minute pitch out loud and time it" replaces "Tell me about yourself". Stories: "Write 1–2 career stories". Adds "Prepare your 'why [Company]' answer" and "Prepare your salary expectations" |
| Skills test / Technical round | Adds "Practise the kind of problem this role tests: for example coding for engineers, data questions for analysts, a case for product roles, or a role-play for customer support. Explain your thinking out loud." |
| Team or panel interview | Adds "Prepare examples of working with others" and "Prepare questions for your future teammates" |
| Final round | Adds "Prepare a 30-60-90 day plan", "Prepare questions for senior leaders", "Keep your examples and numbers consistent with earlier rounds" and "Prepare for a salary conversation" |
| Not sure | The standard plan. "Confirm who you're meeting" adds: "Also ask what this round includes." (This also applies to the same-day "Confirm who you're meeting" step.) |

- Stage tasks are priority 2, ranked 4.1, 4.2, … in the order above. That keeps them ahead of the other priority-2 tasks ("question you dread" is rank 5) when there isn't room for everything.
- Stage tasks are placed before the mock interview, or at the end of the task list if there is no mock.
- First round / Phone screen aims for 1–2 stories, so the checklist counts 1 ("review your story once"), or 2 with "Write 1–2 more stories".

**Short plans (New).** The stage matters most when time is short, so it shapes these plans too, lightly: it swaps or adds one small item instead of whole tasks.

*1–2 days left.* The changes apply to the 1-day combined task, the one-task 2-day plan, or (2-day plan with 2+ tasks a day) the stories-side combined task. Event lengths don't change.

| Stage | Change |
| --- | --- |
| First round / Phone screen | The combined task focuses on a 2-minute pitch, "why [Company]" and salary expectations (the 2-day one-task version still includes looking up the interviewers). The checklist says "say your pitch once" |
| Skills test / Technical round | Adds "Then do one practice problem, explaining your thinking out loud." |
| Team or panel interview | Adds "Prepare one example of working with others." |
| Final round | Adds "Bullet-point your 30-60-90 day plan and your salary answer." |

*Same day.* A swapped step keeps the minutes of the step it replaces.

| Stage | 15 minutes | 30 minutes | 60 minutes |
| --- | --- | --- | --- |
| First round / Phone screen | "Practise your 2-minute pitch and your salary answer" replaces "about me" (no story step in this list) | …replaces "Prepare one STAR story" | …replaces "Prepare two STAR stories"; the practice step becomes "Your 2-minute pitch plus 2 likely questions" |
| Skills test / Technical round | "Do one quick practice problem out loud" replaces "Look up your interviewer" | …replaces "Pick 5–7 keywords" | …replaces "Company research" |
| Team or panel interview | Adds a 3-minute step after the story step (or "about me"): "Prepare one example of working with others" | same | same |
| Final round | Adds a 2-minute last step: "Have your salary answer ready" | same | same |

- The steps always stay within the chosen time. If an added step would go over, the longest step gives up the extra minutes. For example, Team or panel at 15 minutes shortens "about me" from 7 to 4 minutes; Final round at 60 minutes shortens "Prepare two STAR stories" from 20 to 18.
- First round / Phone screen prepares no story on the same day, so the checklist says "say your pitch once".
- "Not sure" adds "Also ask what this round includes." to "Confirm who you're meeting" in every plan that has it.

## 3. Screens

1. **Form:** the fields from section 1, the time zone line ("Time zone: Vancouver (GMT-7) · Change"), and a "Make my plan" button. **New:** when the date is today, the same-day question replaces Daily prep time.
2. **New: Loading steps.** After "Make my plan" with a valid form, an overlay dims the page and a centred card titled "Building your plan" shows a progress bar and the real steps of building the plan underneath. All steps are listed from the start; the current one shows a small spinner, and each turns into a ✓ as it finishes. Each step takes about 1 second, plus a short pause at the end (4 steps ≈ 4.5 seconds), then the plan appears.
   - While it's open, keyboard focus is on the card and the page behind can't be clicked, focused or scrolled.
   - The steps use the finished plan's values: "Counting the days to your interview: 20 days", "Fitting tasks into 45 minutes a day", the stage line (only if a stage was chosen, and saying what the stage really changed, for example "Adding Final round tasks" or "Not enough time to add Final round tasks"), "Scheduling 13 prep sessions".
   - Same day: "Your interview is today at 2:00 pm", "Fitting 30 minutes of prep, starting now" (or "Not enough time for prep steps before your interview"), the stage line, and "Adding 'Before your interview' at 1:45 pm".
   - The button is disabled while the steps run, so it can't be clicked twice.
   - With "reduce motion" turned on, all steps show at once, already ticked, with a full progress bar, for about 1.5 seconds, with no animation.
   - Screen readers hear each step as it finishes.
3. **Plan** (New layout):
   - **Layout:** page at most about 1200px wide, centred. On wide screens (960px and up), two columns: the summary card on the left (320px, stays in view while scrolling) and the days on the right. On phones, one column: summary, then the days. Task text keeps a reading width of about 70 characters.
   - **Summary card:** "Company · Role"; the stage, shown as a badge ("Stage not chosen" if skipped); the countdown and progress (below); prep sessions and total prep time ("13 sessions · about 10 hours"); the time zone line; the "plan starts on…" note when relevant; **New:** the calendar buttons (section 4), then Change details and a small "Reset progress" link.
   - **Countdown and progress (New):** calm and encouraging, not childish.
     - A big countdown number (Playfair Display, 56px, navy) with "days to go" below. 1 day left: "Tomorrow!". Interview day: "Interview day ★". Before the plan starts: "28 days to go", with "prep starts in 14" on the next line.
     - A round checkbox (a real, labelled checkbox) next to every prep task, in the day panel and the list view. A session (a day with prep tasks) is done when all its tasks are ticked. The day before, the checklist and the interview have no checkbox.
     - A ring around the number and a bar below fill with blue as sessions are done: "3 of 13 sessions done". Day chips get a small ✓ when that day is done.
     - Streak: "🔥 2-day streak", the plan's sessions done in a row up to today (today counts once it's done). Hidden at 0; never a message about missed days.
     - Short messages, read out politely and gone after 3 seconds: "Day 1 done. Nice work.", "Halfway there." (half the sessions, rounded up), "You're ready. Rest well before the big day." (all done). The ring grows and glows gently once; no confetti. With "reduce motion" on, nothing animates.
     - Ticks are saved in this browser, keyed by company + role + interview date: "Change details" with the same three keeps them; a different plan starts fresh. "Reset progress" clears them after a confirm. If the browser blocks storage, ticking still works, it just isn't remembered.
     - A session is a day with prep tasks (the logistics-only day before and interview day don't count). Total prep time adds up the prep tasks only, to the nearest half hour once it's an hour or more.
   - **Day strip:** one chip per day (weekday, date, and "Prep", "Day before" or "Interview"), in a row that scrolls sideways: swipe on phones, arrow buttons on laptops. The interview chip has a star and an accent border. Today's chip is selected by default, or the first day if the plan starts later. Left/Right arrow keys move between chips, Home/End jump to the first/last (the standard tabs pattern).
   - **Selected day:** "Sun 6 Dec · Day 1 of 15", its tags, and each task with its time, title and "how". Previous day and Next day buttons.
   - **"See full plan as a list"** switches to every day as a list of cards, and back ("See one day at a time").
   - Same-day plans use the same layout, with a single day.
   - Every button and link has visible hover, keyboard-focus and pressed states; text actions are underlined like links. All text meets WCAG AA contrast (4.5:1), in light and dark mode.
   - **Visual style (New):** elegant navy and white. Headings (form title, company · role, "Your plan", day titles, the loading card) in Playfair Display; everything else in DM Sans; small uppercase labels spaced 0.08em. Navy for headings, the main button and the selected chip's border; a darker blue for links and times; soft blue for the selected chip, notes and the stage badge. Cards have 16px corners and a soft shadow. The day strip hides its scrollbar and fades on the right edge while there's more to scroll. The interview chip is navy with light text and ★. Dark mode: navy-black page, deep navy cards, light text and links. All text meets 4.5:1 contrast in both modes.

## 4. Calendar

The plan reaches the calendar in two ways, with exactly the same events: Google Calendar sync and an .ics file download (for Apple Calendar, Outlook and others). The main button depends on the device:

| Device | Main button | Small link under it |
| --- | --- | --- |
| iPhone, iPad, Mac | "Add to Apple Calendar" (the .ics download, which opens in Apple Calendar) | "Use Google Calendar? Add to Google Calendar" |
| Everything else | "Add to Google Calendar" | "Use Apple Calendar or Outlook? Download the calendar file" |

The device is read from the browser's reported platform; iPads report themselves as a Mac, which gives the same layout.

### 4.1 Google Calendar sync (New)

- **No server.** The browser uses Google Identity Services in its token model: on "Add to Google Calendar", a Google pop-up asks the user to allow access and returns a short-lived access token. The browser then calls the Google Calendar REST API directly.
- **Scope:** `https://www.googleapis.com/auth/calendar.app.created`, the narrowest one. It only lets the app create its own calendars and manage events in them; it can't see or change the user's other calendars.
- **What it does:** makes a calendar called "Interview prep" (or reuses the one this browser made before, if it still exists), then adds every event of the plan, with the same titles, notes and reminders as the .ics file (reminders as pop-up notifications). Times are sent as local clock times with the plan's time zone.
- **No duplicates:** each event has a fixed ID made from the plan (date + task), so adding the plan again updates the events. Events the app added earlier that are no longer in the plan are deleted, so after "Change details" the calendar shows only the new plan. Events the user added to that calendar themselves are never touched.
- **Nothing kept:** the token is used for that one sync and never stored. The only thing the browser keeps is the "Interview prep" calendar's ID (localStorage), so the next sync reuses it. No client secret exists or is used.
- **Screen:**
  - "Add to Google Calendar" (main button or small link, by device), with "Google will ask you to allow access. We only add events to a new 'Interview prep' calendar." under it.
  - While working: disabled, spinner, "Adding your plan…" (no counts).
  - Success: "✓ Your plan is in Google Calendar." and "Open Google Calendar" (calendar.google.com, new tab).
  - Problems, in plain words, with the button usable again:
    - Pop-up closed or access not allowed: "Calendar not connected. This app is in testing, so only approved Google accounts can connect for now. You can try again or download the calendar file."
    - Google answers 403 (for example, not an approved test user): "This app is in testing, so only approved accounts can connect for now. Download the calendar file instead."
    - Network or anything else: "Something went wrong adding your plan. Try again or download the file."
  - Opened from a file (file://) or a local server: the button stays, and clicking it says "Google sync only works on the live site" and points to the download link.
- **Status:** the Google project is in Testing mode, so only approved test users can connect; other people see Google's warning. Next step: Google verification (a privacy policy page, domain verification, a demo video).

### 4.2 Calendar file (.ics)

- One .ics file holds every task plus the interview.
- Prep tasks: timed events at their time slot, with a 15-minute reminder. **New:** when a day has several tasks, each is its own event, back to back within the daily length.
- The interview: a 1-hour event at the interview time, with a 1-hour reminder. The "Before your interview" checklist: 15 minutes, with a 15-minute reminder. **New:** in same-day mode, the prep block and the checklist remind at their start time.
- Each event has a unique UID, times in UTC, escaped text, and lines folded at 75 bytes.
- The file is named prep-[company]-[date].ics, with the company name reduced to letters, numbers and dashes.

## 5. Edge cases

| Case | What happens |
| --- | --- |
| Date in the past | Error: "Pick today or a later date." |
| Empty company or role | Error under the field; no plan |
| Interview today | **New:** same-day mode (section 2.7) |
| **New** Interview time already passed today | Error under Interview time: "This time has already passed today." |
| **New** Same-day option doesn't fit before the interview | Option greyed out, with "Not enough time before your interview." under it |
| More than 14 days away | Plan covers the last 14 days; a note says when it starts |
| Today's prep time already passed | Today's tasks start 30 minutes from now; **New:** anything that would end after 10:30 pm moves to the next day (section 2.6) |
| Company name with commas or symbols | Shown as typed; escaped in the .ics |
| Clock change (daylight saving) in the plan | Times stay at the chosen clock time |
| Device reports the wrong time zone | The user picks the right one with "Change" |

## 6. Out of scope for this prototype

Accounts and saving plans; using the posting or the user's Prept facts; AI-written tasks; editing or reordering tasks; email reminders; "Add to Google Calendar" links. These are next-step ideas once the prototype works inside Prept.

## 7. Open questions for the next version

These came up while building and testing the prototype.

**Use role family to tailor practice tasks?**

`engine/roles.js` groups the role suggestions into families (Engineering, Data, Design, Product & project, Business, Other common). The plan doesn't use the family yet. It could, for example, suggest coding practice for Engineering roles, a portfolio walk-through for Design, or a case question for Product roles, even when no interview stage is chosen. Typed roles that aren't in the list have no family, so the plan would need a sensible default for them.

**Who controls the time?**

Today the user picks one daily time slot and its length (default 6:00 pm, 45 minutes). The tool decides which task goes on which day. A 10-day plan therefore gives 9 sessions of 45 minutes, about 6¾ hours in total.

- **Every task gets the same length,** but tasks differ in size. Writing 5–8 STAR stories usually takes longer than preparing 3 questions. Should each task have its own suggested length, for example stories 90 minutes and questions 20 minutes?
- **Users can't say when they're free.** Should they be able to pick their available days (weekends only, skip Friday) or a total number of hours per day?

**How does the plan reach the calendar?**

The .ics file imports correctly into Google Calendar, tested on November 16. But getting it there is hard for many users:

| Calendar | What the user has to do |
| --- | --- |
| Apple Calendar, Outlook | Open the file, then add (easy) |
| Google Calendar on a computer | Settings → Import & export → choose file → choose calendar → Import (5–6 steps) |
| Google Calendar on a phone | Google's help page describes importing only on a computer |

The calendar invites people are used to arrive by email, and they add in one tap. For the real feature inside Prept, the suggestion is to email two invites instead of a file:

1. A daily repeating "Interview prep" event until the interview, with the day-by-day plan and a link back to it in Prept.
2. The interview itself, with a 1-hour reminder.

Other options: an "Add to Google Calendar" button per event, a subscription link that updates itself (needs a server), or a direct Google Calendar connection (needs the user's permission). The prototype keeps the .ics download because it has no server to send email.
