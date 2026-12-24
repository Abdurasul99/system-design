# System Design Lab

Upload a CV, apply to the vacancies that fit it, and prepare for one specific interview: find the company, see what it asks, and get a calm plan for every day up to the date. Each question is worked through in four steps: understand, see it animated, answer, check yourself. An assistant finds stored questions and draws how things work. The interface is in English, with Russian and Korean one button away.

## Start

Requires Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env    # then fill it in, see below
npm run build
npm start               # http://localhost:8787
```

For development use `npm run dev` and open http://localhost:5173.

## Settings (`.env`, never committed)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL address, for example from Neon. Empty: a PostgreSQL built into the app stores data in `data/postgres`. |
| `DEEPSEEK_API_KEY` | Turns on the AI: the assistant, search, walkthroughs and mock interviews. Used when it is set. |
| `DEEPSEEK_MODEL` | Optional, default `deepseek-flash`. `deepseek-v4-pro` is stronger and costs two to four times more. The internet search always uses `deepseek-flash`, the only DeepSeek model that has it. |
| `ANTHROPIC_API_KEY` | The same with Claude, used when there is no DeepSeek key. |
| `AI_DAILY_BUDGET_USD` | Stops new AI requests after this amount per day. Default 5. A request that has already started is finished, so the total can go slightly over. |

To fill a Neon database, put its connection string into `.env` and run `npm run db:setup`. It creates the tables and loads the starter questions; running it again changes nothing.

## LeetCode links

`src/server/leetcode-data.ts` lists every problem (number, title, address, difficulty), taken from github.com/doocs/leetcode. Exact titles are linked automatically; `src/server/leetcode.ts` holds the hand-checked pairs for reworded and similar tasks.

## Accounts

On your own computer the app opens without a login. On a public `HOST` and on Vercel everybody signs in. `npm run account -- <login>` sets the owner's login and a new random password and writes them to `login.txt`; it is also the way back in after a forgotten password. The owner creates accounts for other people on the account page. Progress, goal, searches and mock interviews are personal; questions and guides are shared. Finished lessons are kept in the browser and copied to the account.

## Jobs

Upload a CV (PDF, DOCX or TXT) and the vacancies that fit it by 70 % or more appear at once. The page keeps every application with the company, the date, the CV, the answers that were sent and a status.

- **Vacancies** come from the public job boards of about 800 companies on Greenhouse, Lever and Ashby (`src/server/jobs/boards.ts`). They are read again every six hours when somebody opens the page, and once a day by the timer of Vercel (`/api/cron/vacancies`). Only work of developers is stored.
- **The percentage** compares technologies, years, kind of work and level (`src/shared/jobs.ts`). It costs nothing and is an estimate: it does not promise that a recruiter agrees. Some things are not made up for by the rest: a missing main language, a much higher level, a programme for graduates. Fresh vacancies and countries where the person needs no visa come first. The page explains the rules with the numbers of the code (`POINTS`, `YEARS_POINTS`, `LIMITS`) and shows the parts of every percentage. After a change of these rules raise `RULES`, and every stored vacancy is read again at the next opening of the page. Vacancies that need a visa, a passport or a language the person does not have are left out. FAANG is hidden until the filter is turned off, and the server refuses to prepare an application for a hidden company.
- **Forms** are filled in by the Chrome extension in `extension/`, which `npm run build` packs into `extension.zip` for the Jobs page. It opens three forms at a time (or the one chosen in the list), fills them in and marks what is left. By default the person checks each form and presses the button of the company. With "Send without me" (off until it is turned on) the extension presses it itself after eight seconds, but only when nothing is left for the person: no open question, no terms to agree to, no short fact that the AI took from the CV (`guessed`) and no captcha. Such a form waits in its tab while the others go on. A captcha is never solved or avoided, a form is never sent twice by itself, and an application that nobody looked at is marked in the list.
- **Answers** come first from the details of the person and then from the CV (`src/server/jobs/answers.ts`). The AI goes through the CV for every question that is left, also for the optional ones. A short answer to an optional question needs a quote that really stands in the CV, and it is only given when a person looks at the form before it is sent. Details read from the CV (`facts_read`) are replaced by a newer CV; what the person has corrected stays. The AI receives the CV without name, phone, e-mail, address and links. Promises, citizenship and similar questions are always left to the person; what they typed is offered again for the next company.
- **Decided once** under "My details": the present and the expected salary, the first day ("3 months" becomes a date in a calendar, days in a field for days, the right line in a list), how the person heard about the job, and the consent to the processing of personal data for the application. An empty detail leaves the question to the person. A consent that also covers marketing, sharing, a transfer abroad, future vacancies, sensitive data, arbitration or the truth of the answers is never given, and no consent is repeated from an older answer.
- **The second look** is made by rules, not by an AI (`src/server/jobs/review.ts`, `claims.ts`). Before a form goes out the extension sends what really stands in its fields to `POST /api/jobs/vacancies/:id/check`. A zero as the salary that the person has not chosen, another e-mail or link, a wrong town, a right to work that differs from the details, a number or a technology that the CV does not name: the form waits and says why. A text of the AI that claims too much is written a second time and then left to the person. The page of a company sometimes writes its own reading of the CV over the right answers; the extension puts them back.
- **The details** are compared with the CV and with everything that was sent (`problemsOf`). A contradiction in the right to work pauses the sending without the person. The same check marks old applications, and remembered answers can be corrected or forgotten under "My details".
- **Reading vacancies**: `main:Java` in `limits` is the language that a vacancy is really about; without it in the CV the fit stays below 70. `visa_help` is a promise to help with the visa or the move and moves a vacancy up.

## Practice

- **Overview** (`src/web/pages/Overview.tsx`): the four parts with the next step of each, and the coding techniques with the weakest on top (`src/web/weakness.ts`): tried without success, then begun, then new.
- **Companies the person has applied to** come first on the page of the companies (`src/web/components/Applied.tsx`, `GET /api/jobs/applied`). The page of a company shows what its vacancy asks for next to the CV, the lessons about it (`src/web/content/skills.ts`) and, without stored questions, five common tasks to begin with. The form of the plan is filled in from the application.
- **Coding problems** (`src/web/content/problems`): 48 of the most frequent problems in 12 techniques, in our own words, with hints, a solution in Python and JavaScript and its cost. The person's code runs only in the browser, in a worker without access to the page, the storage and `fetch` (`src/web/code`). Python is CPython compiled to WebAssembly ([Pyodide](https://pyodide.org), MPL-2.0); its files are served by the site itself and are loaded when Python is first used. A large input tells a slow solution from a fast one, and code that does not stop is ended.
- **A problem goes like an interview** (`src/web/components/Interview.tsx`): questions, a plan, time and memory, then the code. The interviewer (`src/server/ai/clarify.ts`) knows the prepared facts about the input (`src/web/content/problems/facts.ts`); the AI only finds the fact that fits a question, it does not know the solution and refuses to talk about it. Without an AI the usual questions are recognised by their words. The estimate of time and memory is compared by rules (`src/web/code/cost.ts`).
- **Think first**: on the page of a problem the AI stays closed for 25 minutes (`src/web/code/focus.ts`). The clock counts only while the problem is open, goes on after another page or a reload, and starts again for a repetition. Solving the problem or opening the solution opens the AI at once.
- **Hints with drawings** (`src/web/content/problems/sketches`): two still pictures and a walk through an example, step by step. The steps are computed by the real algorithm; a unit test compares the last one with the expected answer of the problem.
- **Practice round** (`src/web/pages/Round.tsx`, rules in `src/web/code/round.ts`): 45 minutes and two problems the person has not solved, an easier and a harder one of different techniques. No technique, hints or AI are shown, and the code runs on the examples only; the hidden tests check both problems at the end. The clock counts from the start time kept in the browser, so a reload or a closed page does not stop it. The result goes to the history, and both problems go into the usual repetition.
- **System design** (`src/web/pages/Designs.tsx`, texts in `src/web/content/designs`): twelve classic problems in the five stages of a 45-minute interview: questions, numbers, API and data, diagram, trade-offs. The person answers first and then ticks the points of the model answer; the diagram is an animation. From 70 % the problem counts as solved and comes back later. The AI can compare an answer with the points (`src/server/ai/designs.ts`); everything else works without it. The load calculator shows every number with its formula; a unit test keeps the numbers in the texts equal to it.
- **Stories** for behavioral interviews (`src/web/pages/Stories.tsx`): twelve themes with real questions, what is checked, the trap and the next question (`src/web/content/behavioral.ts`). A story has five parts and is checked without an AI: length aloud, background against action, "we" against "I", a number in the result (`src/shared/story.ts`). The AI can read a story like an interviewer or point to places in the CV that hide one; it only asks, and an idea whose quote is not in the CV is dropped (`src/server/ai/stories.ts`). In a rehearsal the voice can be recorded; the recording stays in the browser and is gone with the page.
- What is written there is kept in the table `notes`, so it is the same on every device. A problem solved alone comes back after 3, 7, 14 and 30 days, one solved after a look at the solution comes back tomorrow.

## Publish to Vercel

`npm run build:vercel`, then `vercel deploy --prebuilt --prod`. The project needs `DATABASE_URL` and, for the AI, `DEEPSEEK_API_KEY` or `ANTHROPIC_API_KEY`; set them with `vercel env add`. Vercel stops a request after 300 seconds, so the AI search is shorter there: about one minute and up to 15 questions.

## How it works

- `src/web` is the React interface. Lessons, algorithm animations and company cases work without the server.
- `src/server` is the API. `db.ts` holds the schema, `questions.ts` the queries, `jobs/` vacancies, CVs and applications, `ai/` everything that talks to the AI (`client.ts` hides the differences between DeepSeek and Claude).
- `src/shared` holds the types, the daily plan (`plan.ts`) and the format of AI drawings (`scene.ts`).

The AI search reads the web, then stores a question only if its link is a page the search really opened and its date is within the chosen period. Undated questions are kept and marked. Rewordings of one question are merged, and every source is listed.

A lesson animation is a script (`content/movie.ts`): parts on a grid and moments in which something travels and the parts change. A drawing by the assistant has the same format, so it plays in the same player. The server checks it first (`tidyScene`), and the page shows it while it is still being written.

The plan of a day counts the minutes of every task. It holds what was done today, due reviews, one lesson and new questions of the least practised types. The day before the interview brings nothing new. Questions of the company come first; where it has none, the tasks of the trainer fill in, so there is a plan for a company nobody has reported on and also without any company. The first page knows these tasks only by name (`content/drills.ts`, compared with the real ones by a test), because the tasks themselves are heavy. An application with the status "Interview" and its date becomes the plan with one click.

Algorithm animations are recorded from the real algorithm while it runs, so they always match the code next to them.

## Limits

- Questions come from candidates' accounts, not from the companies.
- Texts written to the assistant and in mock interviews are sent to the AI provider. The login and the e-mail address are not.
- Vacancies on other systems (Workday, LinkedIn, Wanted and so on) are not collected; an application sent there can be added by hand.
- The CV file is sent to a company unchanged. It is stored in the database until the person deletes it.
- Company names and logos belong to their owners, see `BRANDS.md`.

## Checks

```bash
npm run typecheck
npm test            # unit, mock and integration tests
npm run test:e2e    # the real site in the installed Chrome
```

The test of the extension needs the browser of Playwright (`npx playwright install chromium`), because Chrome itself no longer loads extensions from the command line. Without it this test is skipped.

The tests use a simulated AI and an in-memory PostgreSQL, so they cost nothing. What they cover is listed in `QA.md`.
