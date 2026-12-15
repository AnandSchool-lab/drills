# Daily Drills — notes for whoever works on this next

A daily practice app for Andrila and Alvina, twin 4th-graders. Their father
Anand runs it. README.md is written for him; this file is for the agent.

**What it is actually for.** Not scores. He has said it many times: he wants to
see *how they approach a problem* — their working, where they got stuck, what
they tried. Every design argument resolves against that. A feature that shows a
number but hides the method is the wrong feature.

## The three places it lives

| Part | Where | Deployed by |
|---|---|---|
| Kids' app + parent page | GitHub Pages, `anandschool-lab/drills` | push to `main` |
| API | Cloudflare Worker `drills-api` | Workers Builds, on push |
| Data | Cloudflare D1 database `drills` (binding `DB`) | **by hand — see below** |

- Kids: `https://anandschool-lab.github.io/drills/`
- Parent: `https://anandschool-lab.github.io/drills/parent/`
- API: `https://drills-api.anandm401-amazon.workers.dev`

`PARENT_KEY` exists in **two** places and must match: a Cloudflare Worker secret
(so the Worker can check the passphrase) and a GitHub Actions repository secret
(so the nightly jobs can authenticate). Never put it in a file, a commit, or a
chat message.

## Rules that were learned expensively

**Adding a table to `schema.sql` is half the job.** `CREATE TABLE IF NOT EXISTS`
does nothing to a database that already exists. The `stuck` and `review` tables
sat in the schema for days without existing in D1; `/live` read `stuck` on every
load, so the entire parent dashboard returned 500 and the only clue was "Could
not reach the server." Run new DDL against the live database in the same
sitting, and record it in the MIGRATIONS header at the top of `schema.sql`.

**One failing query must not sink a whole response.** Worker reads go through
`safeAll()`, which catches per-query, returns an empty list and appends the
reason to `notes`. The parent page prints `notes` in an amber strip. Keep that
property when adding queries.

**Test against their real data, not your fixtures.** Two genuine bugs were
invisible until the first nightly archive was read: a time question that
demanded "minutes past 2:15" after asking "what time does it end?" (Andrila
answered `6:00 pm`, was correct, and was marked wrong), and a missed remainder
logged with the question text `remainder`. Fresh-fixture tests passed both.
`archive/<month>/<day>/` holds real days — read them.

**Their work is never lost - his top rule.** Three copies: the iPad
(localStorage drafts, IndexedDB pads), D1, and `archive/`. Since v28:
every local draft save is also queued to `POST /draft` (append-only
`drafts` table, blank sheets skipped); opening a sheet with *no local
record* refills it from `GET /mywork` (newest draft, else checked
`answers`, plus pads), filling only empty boxes. An untouched sheet is
never saved locally, and "Clear everything" leaves a `cleared` marker, so
"no copy here" and "she cleared it" stay different. A pad is sent only if
she changed it (`onClose(data, touched)`), and the Worker never lets a
blank pad replace real ink. `Ink.load` resolves `undefined` for a missing
pad - it used to return the IDBRequest, which looked like a copy. Before
touching saving, loading, clearing or retakes, prove old work survives
(the kids preview has a pretend server in sessionStorage for this).

**Recap "Show me how" (v30, `explain.js`).** Each Recap question opens a
step-by-step with pictures, built from the question text alone (so old days
work too) - one rule per question shape, a reading/grammar/spelling fallback.
`Explain.pattern()` names the *kind* of mistake (whole number in the fraction,
not simplified, bottom number on top...), and `Explain.repeats()` finds the
same kind on **earlier days** (same-day slips don't count), from the iPad's
records plus `GET /misses` (60 days). When it repeats, a teacher's note lists
the dated tries and one habit; the 1 am review adds `tips` [{q, note}] in
`review.tips`. The parent page loads the same file for its ↻ tags. Any new
question template in `app.js` needs a rule here - `node verify-explain.js` builds
every generated question and checks the steps land on the right answer.

**Test like the girls, then look like a parent (v31).** Fixture tests
missed three things the real pipeline showed at once: a spelling strip in
Pencil mode was 0px tall (so they typed every word), typed writing was
white-on-white on the dark parent page, and the reading answer and
vocabulary sentences never left the iPad. The rig: the real Worker on
node:sqlite plus the site served on localhost:8099 (both pages pointed at
it), fill every field as a child would - including real pen strokes - then
open the real parent page, light and dark. Spelling pads now carry their
`word`; written answers go up as answers rows with `want: ""` (outside
the score, shown on their own line).

**Paper mode (v35) - his decision after weeks of typing trouble.** Every
block (Recap, Math, Thinking, English) shows its questions read-only; the
girls work on paper, photograph the pages and press Submit (`PAPER` in
app.js; the old typed-sheet functions are still there, unused). Spelling
words are never on screen - numbered buttons speak the word and a sentence.
Pages go up as ink pads `paper-N` (mode photo); `POST /submit` stores the
answer key exactly as her screen showed it (`paper` table, created by the
Worker on first use). `paper-export.yml` (every 10 min, 2-11 pm Pacific)
files new sheets as `archive/.../paper-<Kid>-<block>/` and that push wakes
the marking routine (`MARKING.md`), whose `marks.json` goes back through
`POST /marks` - which writes ordinary results/answers/misses, so the
dashboard, Recap and "Show me how" work unchanged. Unsent photos stay in
IndexedDB (`paper:<kid>:<date>:<block>`) until the server has them.

**School uploads and the new look (v36).** Off-white, navy and mint, in
both apps, with no dark mode - his choice. Each date's home screen starts
with a "School uploads" card: photos of her school work, sent as block
`school` through the same paper route (empty answer key). The marking
routine reads them (MARKING.md, "School pages") and writes `school.json`:
a summary and progress note for him (shown first on the parent page, with
a page-by-page viewer) and 4-8 practice questions, which `GET /practice`
puts at the top of the next day's Recap as "From school".

**Weekly competition pack (v37).** Every Wednesday a cloud routine follows
`WEEKLY.md`: writes `weekly/<week>/pack.json` (15 Kangaroo/MOEMS-style
problems in three tiers + a trick of the week, every answer checked by
code), `weekly-pack.yml` builds it with `weekly/build.mjs` and prints
problems.pdf and solutions.pdf with headless Chrome, and the routine emails
the two links to him (Gmail connector). From that Wednesday to the next
Tuesday the kids' day screen shows a "Weekly challenge" card (problems from
`weekly/current.json`, which has no answers) with its own upload; block
`weekly` goes through the paper route and MARKING.md takes the key from
pack.json. The parent page shows print links and a per-topic tally across
weeks (`GET /papers?block=weekly&days=365`). Answers in pack.json are bare
values, no units.

**Bumping the version is a three-line ritual.** `APP_VERSION` in `app.js`,
`CACHE` in `sw.js`, and the file list in `app.js` (~line 2116) that the Update
button fetches. Currently 37 / `drills-v37`. A new file that is not in that list
never reaches the iPads — `ink.js` was missing once and the handwriting fixes
silently did not ship.

**`node verify.js` must pass before every push.** It regenerates every problem
for every level across many days and checks each answer independently. Expect
`{"mul":2880,"div":2880,"frac":1440,"dec":1800,"think":1920}` and `ALL PASS`.
It lives outside the repo in the working sandbox; port it in if it is missing.

**`git fetch origin` and confirm `0 0` before pushing.** Nightly jobs commit to
this repo, so a stale clone is normal.

## Gotchas in the code

- **Pointer events.** Use `e.offsetX/offsetY`, never `getBoundingClientRect()`
  per point — that was a 17× slowdown and made ink land away from the nib.
  `getCoalescedEvents()` can return an **empty array**, which is truthy; guard
  with `(co && co.length)` or only the first point of each stroke survives.
- **`display:grid` beats the UA `[hidden]{display:none}`.** Cost a day: the
  writing pad showed 4 lines instead of 21. Hence `.pad [hidden]{display:none!important}`.
- **Dates are local, never `toISOString()`.** UTC rolls over at 4pm Pacific and
  the dashboard went blank every afternoon.
- **iPadOS Scribble silently repairs spelling** in text inputs, which destroys
  the thing the spelling test measures. Spelling answers are canvases for that
  reason. Do not turn them back into inputs.
- **`.sheetbody > div { flex:1 }`** is for the writing pad, which wants one
  stretched child. It is scoped away from `.soln`; unscoping it spreads four
  solution steps over the whole screen.

## Layout decisions he has pushed back on — do not undo

- Every problem gets both buttons (*Show your working*, *I don't know how*).
  An earlier version gave them only to problems judged hard enough; it read as
  broken, and a child stuck on `7 × 4` had no way to say so.
- Maths sections are **two problems to a row**. One per row wasted the iPad's
  width and made the sheet feel endless.
- The parent dashboard shows **the whole sheet**, not just mistakes, with
  headed columns (QUESTION / SHE WROTE / ANSWER), one line per problem, and her
  handwriting opening under the row it belongs to. It was rebuilt three times
  because it kept showing unlabelled numbers.
- No "saved… saving… saved" chatter. Silent unless something fails.
- Few confirmation steps. "Clear everything" arms for 10s; smaller clears are
  one tap.

## Open

- Nightly review: a cloud Claude routine runs `REVIEW.md` at 1:00 am Pacific
  (first review written for 2026-11-05). Both the kids' feedback panel and
  the parent page show every field, including `math`.
- Deferred by him: worked examples at the start of each section; weekly and
  monthly tests; topic trends on the dashboard; push notifications.
- Offered, never answered: an instant hint alongside *I don't know how*, to
  cover the gap when a child is stuck at 4:15 and he is in a meeting.

## How he wants to be worked with

- **Ask first whether he wants clarifying questions and a short spec before any
  code.** If yes, write the spec and wait for approval. If no, give the code.
- **Ask permission before deleting anything, and wait.**
- Concise and practical. Tables and visuals over prose.
- His work machine is his "office laptop" (Windows).
- Show him a clickable preview before pushing to the iPads where that is
  possible — he reviews on his own screen, not theirs.
