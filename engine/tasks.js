// tasks.js — ALL the words the plan shows live in this one file.
// Edit titles and "how" text here freely; no logic depends on the wording.
//
// Placeholders that plan.js fills in:
//   {company}  {role}  what the user typed
//   {stories}  how many STAR stories to aim for, e.g. "3–4" (SPEC 2.3)
//
// Each task can have two "how" lines:
//   how       the normal version
//   shortHow  a version sized for about 15 minutes, used when the user has
//             15–29 minutes a day. If it's missing, "how" is used.
// Keep each "how" to 1–2 short lines, as it appears on a small card.
//
// "id" is a short name the code and plan-check.html use to recognise a task.
// Don't change ids without changing plan.js.

const TASK_TEXT = {
  // "Which stage is this interview?" options in the form (SPEC 1, 2.8).
  // "" means the question was skipped: the plan stays standard.
  interviewStages: {
    "": "Choose one",
    phone: "First round / Phone screen",
    manager: "Hiring manager interview",
    technical: "Skills test / Technical round",
    panel: "Team or panel interview",
    final: "Final round",
    unsure: "Not sure",
  },

  // The main prep tasks, IN THE ORDER THEY APPEAR IN THE PLAN (SPEC 2.4).
  //   priority: 1 = never dropped, 2 = dropped if there is no room.
  //   rank:     the order priority-2 tasks are kept in (lower = kept first).
  //   isMock:   marks a mock interview (the plan allows at most 2 in total).
  // "confirm" is special: it always goes on the first prep day and doesn't
  // count toward the tasks-per-day limit (plan.js handles that).
  prep: [
    {
      id: "confirm", priority: 1, rank: 0,
      title: "Confirm who you're meeting",
      how: "Email the recruiter to ask for your interviewers' names and roles. It takes a minute; the reply may take a day.",
    },
    {
      id: "research", priority: 1, rank: 1,
      title: "Research {company} and the {role} posting",
      how: "Read the posting and the company's site. Write down 3 things the role rewards.",
      shortHow: "Skim the posting and pick 3 things the role rewards.",
    },
    {
      id: "product", priority: 2, rank: 8,
      title: "Use {company}'s product and note one thing you'd improve",
      how: "Spend 20 minutes as a real user. Note one thing you'd change and why.",
      shortHow: "Try the product for 10 minutes and note one thing you'd change.",
    },
    {
      id: "stories", priority: 1, rank: 2,
      title: "Write {stories} career stories in STAR form",
      how: "Situation, Task, Action, Result for each. Pick stories that show the 3 things the role rewards.",
      shortHow: "Bullet points are enough: Situation, Task, Action, Result for each.",
      // Used instead when stories come before research (3 days or less, SPEC 2.5),
      // because "the 3 things the role rewards" haven't been found yet.
      firstHow: "Skim the job posting first, then pick stories that fit what it asks for.",
    },
    {
      id: "intro", priority: 1, rank: 3,
      title: "Say \"Tell me about yourself\" out loud and time it",
      how: "Aim for about 2 minutes: where you are now, how you got here, why {role} at {company}.",
      shortHow: "Say a 1-minute version out loud: now, how you got here, why {role} at {company}.",
    },
    {
      id: "lookup", priority: 2, rank: 7,
      title: "Look up your interviewers",
      how: "On LinkedIn: their role, how long they've been at {company}, and what they post about. No names yet? Use the team page or the posting.",
      shortHow: "Check their LinkedIn: role, time at {company}, recent posts. No names yet? Use the team page.",
    },
    {
      id: "questions", priority: 1, rank: 4,
      title: "Prepare 3 questions to ask the interviewer",
      how: "Ask about the team, what success looks like early on, and something from your research.",
      shortHow: "Write down 3 questions; make one of them about something from your research.",
      // Used instead when "Look up your interviewers" has no room of its own (SPEC 2.4).
      withLookup: {
        id: "questionsLookup",
        title: "Look up your interviewers on LinkedIn, then prepare 3 questions",
        how: "Check their role, how long they've been at {company} and what they post about. Then write 3 questions, one about something you found.",
        shortHow: "Glance at their LinkedIn, then write 3 questions; make one about something you found.",
      },
    },
    {
      id: "dread", priority: 2, rank: 5,
      title: "Prepare a short answer to the question you dread",
      how: "Write 3–4 honest sentences that end on what you learned. Say it out loud twice.",
      shortHow: "Write 2–3 honest sentences that end on what you learned.",
    },
    {
      id: "mock", priority: 2, rank: 6, isMock: true,
      title: "Mock interview with a person",
      how: "Ask a friend to interview you for 20–30 minutes. Ask them for one thing to improve.",
      shortHow: "Ask a friend for a 10-minute mock with your 3 likeliest questions.",
    },
  ],

  // Extra tasks for each interview stage (SPEC 2.8). They go before the mock
  // interview. Ranks 4.1, 4.2… keep them ahead of the other priority-2 tasks
  // (the question you dread is rank 5) when there isn't room for everything.
  stageTasks: {
    phone: [
      {
        id: "whyCompany", priority: 2, rank: 4.1,
        title: "Prepare your \"why {company}\" answer",
        how: "Two or three reasons that are specific to {company}: its product, its mission, or the team. Say it out loud once.",
        shortHow: "Write 2 reasons that are specific to {company}.",
      },
      {
        id: "salary", priority: 2, rank: 4.2,
        title: "Prepare your salary expectations",
        how: "Check typical pay for {role} in your area, pick a range, and practise saying it in one calm sentence.",
        shortHow: "Pick a salary range and practise saying it in one sentence.",
      },
    ],
    technical: [
      {
        id: "skillsPractice", priority: 2, rank: 4.1,
        title: "Practise the kind of problem this role tests",
        how: "For example coding for engineers, data questions for analysts, a case for product roles, or a role-play for customer support. Explain your thinking out loud.",
        shortHow: "Do one practice problem like the ones this role tests, explaining your thinking out loud.",
      },
    ],
    panel: [
      {
        id: "teamworkExamples", priority: 2, rank: 4.1,
        title: "Prepare examples of working with others",
        how: "Pick 2 stories about teamwork: a disagreement you worked through, and a time you helped someone else succeed.",
        shortHow: "Pick 1 story about working through a disagreement with a teammate.",
      },
      {
        id: "teammateQuestions", priority: 2, rank: 4.2,
        title: "Prepare questions for your future teammates",
        how: "Ask how the team works day to day, how they share work, and what they enjoy about it.",
        shortHow: "Write 2 questions about how the team works day to day.",
      },
    ],
    final: [
      {
        id: "plan306090", priority: 2, rank: 4.1,
        title: "Prepare a 30-60-90 day plan",
        how: "One line each: what you'd learn, build and deliver in your first 3 months as {role}.",
      },
      {
        id: "leaderQuestions", priority: 2, rank: 4.2,
        title: "Prepare questions for senior leaders",
        how: "Ask about the company's direction, the team's biggest challenge this year, and how success is measured.",
        shortHow: "Write 2 questions about direction and how success is measured.",
      },
      {
        id: "consistency", priority: 2, rank: 4.3,
        title: "Keep your examples and numbers consistent with earlier rounds",
        how: "Re-read your notes from earlier rounds, so the stories and numbers you give match what you said before.",
        shortHow: "Skim your notes from earlier rounds so your numbers match.",
      },
      {
        id: "salaryTalk", priority: 2, rank: 4.4,
        title: "Prepare for a salary conversation",
        how: "Know your range and the lowest offer you'd accept, and practise saying your range calmly.",
        shortHow: "Write down your range and practise saying it once.",
      },
    ],
  },

  // Short plans (1–2 days left) by stage (SPEC 2.8). First round / Phone
  // screen swaps the combined task's wording; the other stages add one
  // sentence to its "how".
  stageShort: {
    phoneOneDay: {
      id: "oneDay",
      title: "Quick prep: 2-minute pitch, \"why {company}\", salary and logistics",
      how: "Practise a 2-minute pitch out loud, write 2 reasons you want to work at {company}, pick your salary range, then confirm the time and test your camera.",
    },
    phoneMerged: {
      id: "merged",
      title: "Practise your 2-minute pitch, \"why {company}\" and salary answer, and look up your interviewers",
      how: "Say your pitch out loud and time it, write 2 reasons you want {company}, pick a salary range, and glance at your interviewers' LinkedIn.",
    },
    phoneCombinedStories: {
      id: "combinedStories", priority: 1, rank: 2,
      title: "Practise your 2-minute pitch, \"why {company}\" and salary answer",
      how: "Say your pitch out loud and time it, write 2 reasons you want {company}, and practise saying your salary range.",
    },
    technical: "Then do one practice problem, explaining your thinking out loud.",
    panel: "Prepare one example of working with others.",
    final: "Bullet-point your 30-60-90 day plan and your salary answer.",
  },

  // Same-day steps by stage (SPEC 2.8). A swapped step keeps the minutes of
  // the step it replaces; added steps have their own minutes.
  stageSameDay: {
    pitch: {
      id: "pitchSalary",
      title: "Practise your 2-minute pitch and your salary answer",
      how: "Say your pitch out loud and time it, then say your salary range in one calm sentence.",
    },
    problem: {
      id: "quickProblem",
      title: "Do one quick practice problem out loud",
      how: "Pick a problem like the ones this role tests and talk through your thinking as you solve it.",
    },
    teamwork: {
      id: "teamworkExample", minutes: 3,
      title: "Prepare one example of working with others",
      how: "A time you worked through a disagreement or helped a teammate succeed: what happened, what you did, the result.",
    },
    salary: {
      id: "salaryReady", minutes: 2,
      title: "Have your salary answer ready",
      how: "Write your range down and say it out loud once.",
    },
    // First round / Phone screen, 60 minutes: replaces the practice step's
    // "how", which otherwise mentions stories that weren't prepared.
    practiseAnswersPhone: "Your 2-minute pitch plus 2 likely questions. Record yourself and listen back once.",
  },

  // First round / Phone screen: the 2-minute pitch takes the place of
  // "Tell me about yourself" (SPEC 2.8).
  phonePitch: {
    id: "pitch", priority: 1, rank: 3,
    title: "Practise a 2-minute pitch out loud and time it",
    how: "Who you are, what you do best, and why this role. Keep it under 2 minutes.",
    shortHow: "Say a 1-minute version out loud: who you are and why this role.",
  },

  // Spare days and extra practice (SPEC 2.6).
  spare: {
    // Practice tasks take turns in this order, so long plans don't repeat
    // the same one. Add or reorder versions freely.
    practise: [
      {
        id: "practise",
        title: "Practise out loud",
        how: "Say \"Tell me about yourself\" and 2–3 of your stories out loud. Record yourself and listen back once.",
        shortHow: "Say one story out loud. Record yourself and listen back once.",
      },
      {
        id: "practiseHardest",
        title: "Practise your hardest question",
        how: "Pick the question you'd least like to get and answer it out loud three times. Record yourself and listen back once.",
        shortHow: "Answer your hardest question out loud twice. Record yourself and listen back once.",
      },
      {
        id: "practiseTimer",
        title: "Practise with a timer",
        how: "Answer 3 likely questions out loud, 2 minutes each, and stop when the timer ends. Record yourself and listen back once.",
        shortHow: "Answer 2 likely questions out loud, 2 minutes each. Record yourself and listen back once.",
      },
      {
        id: "practiseNewOrder",
        title: "Practise your stories in a new order",
        how: "Tell your stories in a different order than usual, so you can reach any of them quickly. Record yourself and listen back once.",
        shortHow: "Tell 2 stories in a new order. Record yourself and listen back once.",
      },
    ],
    // Takes the first spare day when there are 7 or more prep days.
    moreStories: {
      id: "moreStories",
      title: "Write 1–2 more stories",
      how: "Add 1–2 STAR stories for gaps: a failure, a conflict, or a skill from the posting you haven't covered yet.",
      shortHow: "Add 1 STAR story for a gap: a failure, a conflict, or a skill you haven't covered.",
    },
    mock: {
      id: "mock2", isMock: true,
      title: "Another mock interview",
      how: "Run another 20–30 minute mock. Focus on the answer that felt weakest last time.",
      shortHow: "Ask a friend for a quick 10-minute mock on your weakest answer.",
    },
    refine: {
      id: "refine",
      title: "Refine your stories",
      how: "Re-read your stories, tighten each to about 2 minutes, and add a number where you can.",
      shortHow: "Tighten one story to about 2 minutes and add a number.",
    },
  },

  // Combined tasks, used when the priority-1 tasks don't fit on their own,
  // and on the one prep day when 2 days are left (SPEC 2.5, 2.6). There's
  // never room for "Look up your interviewers" on its own then, so the
  // research task includes it.
  combined: {
    research: {
      id: "combinedResearch", priority: 1, rank: 1,
      title: "Research {company}, look up your interviewers, and prepare 3 questions",
      how: "Find 3 things the {role} role rewards, check your interviewers' LinkedIn, then write 3 questions.",
      shortHow: "Skim the posting for 3 things the role rewards, glance at your interviewers' LinkedIn, write 2 questions.",
    },
    stories: {
      id: "combinedStories", priority: 1, rank: 2,
      title: "Write your top stories and say \"Tell me about yourself\" out loud",
      how: "Write {stories} STAR stories, then practise a 2-minute intro out loud and time it.",
      shortHow: "Bullet-point 2 STAR stories, then say a 1-minute intro out loud.",
    },
  },

  // 2 days left and only 1 task a day: everything in one task.
  twoDaysOneTask: {
    id: "merged",
    title: "Write your top 2 stories, say \"Tell me about yourself\" out loud, look up your interviewers, and note 1 question",
    how: "Bullet-point 2 STAR stories, practise a 1–2 minute intro out loud, glance at your interviewers' LinkedIn, and write 1 question.",
  },

  // 1 day left: one combined task today. Stories come first (SPEC 2.1).
  oneDayLeft: {
    id: "oneDay",
    title: "Quick prep: 2 stories, research, \"Tell me about yourself\" and logistics",
    how: "Bullet-point 2 STAR stories, skim {company}'s site, practise your intro out loud, then confirm the time and test your camera.",
  },

  // The day before the interview.
  dayBefore: {
    id: "dayBefore",
    title: "Logistics and rest",
    how: "Confirm the time and link, test camera and mic, choose clothes. No cramming; sleep early.",
  },

  // Interview day.
  // {review} is filled in from "review" below, to match what the plan prepared.
  checklist: {
    id: "checklist",
    title: "Before your interview",
    how: "Have water nearby{review}, join 5 minutes early. Nervous? That's normal. Take three slow breaths and think of it as excitement.",
    // Chosen by how many stories the plan prepared (SPEC 2.2).
    review: {
      three: ", review your top 3 stories once",   // 3 or more stories
      two: ", review your 2 stories once",         // 2 stories
      one: ", review your story once",             // 1 story
      aboutMe: ", say your \"about me\" once",     // same day, 15 minutes: no STAR story
      pitch: ", say your pitch once",               // First round / Phone screen, short plans: no story
      none: "",                                     // same day, no time to prepare
    },
  },
  interview: {
    id: "interview",
    title: "Interview at {company}",
    how: "{role} interview. You've prepared for this. Good luck!",
  },

  // Same-day mode (SPEC 2.7): the steps for each amount of time.
  // "minutes" is how long each step takes; they run back to back from now.
  sameDay: {
    15: [
      { id: "confirmName", minutes: 1, title: "Confirm who you're meeting",
        how: "Check the invite, or email the recruiter for your interviewer's name." },
      { id: "lookupInterviewer", minutes: 5, title: "Look up your interviewer",
        how: "Their LinkedIn: role, time at {company}, recent posts." },
      { id: "aboutMe", minutes: 7, title: "Prepare your \"about me\" in 2–3 sentences",
        how: "Where you are now, how you got here, and why {role} at {company}. Say it out loud once." },
      { id: "strongQuestion", minutes: 2, title: "Pick one strong question to ask",
        how: "For example: what does success look like in the first few months?" },
    ],
    30: [
      { id: "keywords", minutes: 5, title: "Pick 5–7 keywords from the posting",
        how: "Skills and words that repeat. Use them in your answers." },
      { id: "oneStory", minutes: 10, title: "Prepare one STAR story",
        how: "Your strongest example: Situation, Task, Action, Result, with a number if you can." },
      { id: "sayIntro", minutes: 5, title: "Say \"Tell me about yourself\" out loud",
        how: "Aim for 1–2 minutes. Time it once." },
      { id: "oneQuestion", minutes: 3, title: "Pick one question to ask",
        how: "One question about the team or the role." },
      { id: "techCheck", minutes: 5, title: "Tech check",
        how: "Test your camera, mic and link. Close other apps and silence your phone." },
    ],
    60: [
      { id: "keywords", minutes: 5, title: "Pick 5–7 keywords from the posting",
        how: "Skills and words that repeat. Use them in your answers." },
      { id: "twoStories", minutes: 20, title: "Prepare two STAR stories",
        how: "Pick two that match the keywords: Situation, Task, Action, Result." },
      { id: "companyResearch", minutes: 10, title: "Company research",
        how: "{company}'s site, recent news, and what they make or sell." },
      { id: "practiseAnswers", minutes: 15, title: "Practise 2–3 answers out loud",
        how: "\"Tell me about yourself\" plus your two stories. Record yourself and listen back once." },
      { id: "questionsTech", minutes: 10, title: "Questions to ask and tech check",
        how: "Write 2 questions, then test your camera, mic and link." },
    ],
  },

  // In the calendar file, the same-day steps become one event with this title.
  sameDayBlock: {
    id: "sameDayBlock",
    title: "Quick prep before your interview",
  },

  // The steps shown while the plan appears, after "Make my plan" (SPEC 3).
  // Each describes something the code really did, using the finished plan's
  // values. {days}, {daily}, {count}, {time}, {minutes} and {stage} are filled
  // in by app.js.
  loading: {
    title: "Building your plan",
    countingDays: "Counting the days to your interview: {days}",
    fitting: "Fitting tasks into {daily} a day",
    scheduling: "Scheduling {count} prep sessions",
    schedulingOne: "Scheduling 1 prep session",
    sameDayInterview: "Your interview is today at {time}",
    sameDayFitting: "Fitting {minutes} of prep, starting now",
    sameDayNoTime: "Not enough time for prep steps before your interview",
    sameDayChecklist: "Adding \"Before your interview\" at {time}",
    // The stage line: only shown when a stage was chosen.
    stageAdding: "Adding {stage} tasks",                       // stage tasks were added
    stageNoRoom: "Not enough time to add {stage} tasks",       // the plan was too short for them
    stageLighter: "Shaping a lighter plan for a {stage}",      // First round / Phone screen
    stageAdjusting: "Adjusting the plan for a {stage}",        // 1–2 days left, or same day
    stageStandard: "Using the standard plan for a {stage}",    // Hiring manager interview
    stageRoundQuestion: "Adding a question about what this round includes",   // Not sure
    stageUnchanged: "Using the standard plan",                 // Not sure, with nothing to add it to
  },

  // Messages shown on the screen. {date} is filled in by plan.js.
  notes: {
    planStartsLater: "Your plan starts on {date}, two weeks before your interview. Nothing to do until then.",
    notEnoughTime: "Not enough time before your interview.",
    timePassed: "This time has already passed today.",
    // Same day: shown after the last step when there's a gap before the checklist.
    breakUntil: "You're done preparing at {end}. Take a break until {start}.",
    // "Not sure" stage: added to "Confirm who you're meeting" (SPEC 2.8).
    askWhatRoundIncludes: "Also ask what this round includes.",
  },
};
