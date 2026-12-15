# The weekly competition pack

Every Wednesday morning: write this week's pack for Andrila and Alvina
(twins, 4th grade), let GitHub turn it into PDFs, and email their father.
He prints it at the office; they do it on Friday/Saturday and send photos
from the app; the marking routine marks it (MARKING.md, "Weekly challenge").

## 1. Which week

The week id is today's date in Pacific time, `YYYY-MM-DD` (a Wednesday).
If `weekly/<week>/pack.json` already exists, skip to step 4: never rewrite
a pack that may already be printed.

## 2. Look back before writing

- `weekly/index.json`: the topics and tricks of earlier weeks. Do not repeat
  a trick. Rotate the main focus so that over 8-10 weeks every topic comes
  up: patterns, logic, counting, number sense, working backwards, geometry
  and measurement, money and time, fractions, place value and digits,
  word problems with a twist.
- `archive/**/paper-*-weekly/marks.json` from the last 4 weeks: which topics
  and tiers each girl got wrong. Lean the new pack toward those (2-3
  problems), and aim for about 60-70% right overall. If both scored above
  80% twice running, make the medium and olympiad tiers harder; below 40%,
  easier.

## 3. Write `weekly/<week>/pack.json`

```json
{ "week": "2026-12-16", "level": "Grade 4", "focus": "Patterns and logic",
  "minutes": 60,
  "notes": "one or two lines for Dad: what to expect, any trap to watch",
  "problems": [
    { "n": 1, "tier": "Warm-up", "topic": "Patterns",
      "q": "the question, plain text",
      "choices": ["A) 1", "B) 3", "C) 7", "D) 9"],
      "answer": "A",
      "steps": ["step 1 a 9-year-old can follow", "step 2", "..."],
      "hint": "a question Dad can ask if she is stuck" } ],
  "trick": { "name": "...", "idea": "the trick in two lines, **bold** allowed",
             "why": "why it works, in kid words",
             "examples": [ { "q": "23 × 11", "steps": ["..."], "answer": "253" } ],
             "practice": [ { "q": "32 × 11", "answer": "352" } ] } }
```

- Exactly **15 problems**: 5 `Warm-up`, 6 `Medium`, 4 `Olympiad`, in that
  order, `n` 1-15. Style: Math Kangaroo (levels 3-4) and MOEMS Division E.
  `choices` is optional (use it on 3-5 problems, Kangaroo style); with
  choices, `answer` is the letter.
- `answer` is the bare value - a number, a letter, a fraction like `3/4`,
  a time like `4:00 pm` - with no units or words ("50", not "50 square
  cm"; "8", not "Day 8"). Units belong in the steps.
- `steps`: 2-5 short steps a child can follow, ending with the answer and,
  where possible, a check.
- One trick per week (multiply by 11, by 5, by 9, by 25; square numbers
  ending in 5; divisibility by 3, 9, 4; doubling and halving; adding by
  making tens; subtracting by counting up; ...), at least 2 examples and
  exactly 10 practice questions.
- **Every answer must be right.** Check each one by computing it in a
  small Python or Node script, not by reading it back. A wrong key is worse
  than a late pack.
- Plain text only (`×`, `÷`, `3/4`). No pictures needed; describe shapes in
  words.

Then run `node weekly/build.mjs <week>`. It refuses a pack that breaks the
rules above; fix and run again until it builds. Commit **only**
`weekly/<week>/pack.json` with the message `Weekly pack <week>` and push to
`main`. The "Weekly pack" GitHub Action builds the PDFs and commits them.

## 4. Wait for the PDFs, then email

Poll until both of these return HTTP 200 (every 30 seconds, up to 15
minutes; GitHub Pages takes a minute or two after the Action):

    https://anandschool-lab.github.io/drills/weekly/<week>/problems.pdf
    https://anandschool-lab.github.io/drills/weekly/<week>/solutions.pdf

Then send one email with the Gmail tool to **anandm401@gmail.com**:

- Subject: `Weekly Math Challenge - week of <Month day>` (+ the focus)
- HTML body: the focus and the trick of the week in one line each; the two
  links as clear buttons or bold links ("Print for the girls: problems +
  trick sheet", "For you: solutions"); a reminder that the girls send their
  pages from the 🏆 Weekly challenge card in the app; and a line on how
  each girl did last week, from last week's marks.json, if there are any.

Send it once. If the PDFs never appear, still send the email with the links
and say they may take a few more minutes. Never put the parent key or any
password in an email or a commit.
