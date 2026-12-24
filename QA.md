# Checks

Everything here is automatic. The AI is simulated and PostgreSQL runs in memory, so the checks need no key and no network.

## `npm test`

- **Unit** (`tests/unit`): the day plan (time budget, reviews, finished work, the last days), pace, company finder, tidying of AI drawings, dates, duplicates, LeetCode links, passwords. Jobs: technologies, years, places and limits in the text of a vacancy, the percentage, FAANG and hidden companies, reading PDF, DOCX and TXT, removing contacts before the AI (English, Russian and Korean CVs), files made to keep the server busy, the rule that the CV goes only to the form that was opened, answers to typical questions of forms and the questions that must stay with the person. Content: 29 lessons and 42 cases have every text in three languages, every animation points only at parts that exist, every step changes something, every algorithm ends with the right answer, every company with questions has its own sign. `review.test.ts`: every kind of mistake that a form can go out with, texts of the AI against the CV, answers that must not be repeated.
- **Problems** (`tests/unit/problems.test.ts`): every solution on the site passes its own tests, also on the large input, in both languages and with the same Python that runs in the browser; the empty start of every problem is valid code and is wrong; mistakes are shown with their line.
- **Practice round** (`tests/unit/round.test.ts`): which two problems come for a beginner, for somebody who has solved many and for somebody who has solved all; a round after a reload, damaged data, the clock.
- **Mock** (`tests/mock`): the AI client (cost, limits, refusals, broken answers) and the browser's API client (lost connection, ended session, events cut in half).
- **Integration** (`tests/integration`): the API together with the database: search from the first request to the stored question, invented links and old dates, walkthroughs, mock interviews, the assistant with its tools, accounts, limits, wrong input, simultaneous requests. Jobs: collecting and closing vacancies, a company that does not answer, upload, matches, answers, one record per application, statuses, privacy between accounts, deleting the CV. The packed file for Vercel is loaded and reads a PDF. The check of a form, the pause of the automatic sending, corrected and forgotten answers.

## `npm run test:e2e` (installed Chrome)

- **Functional**: signing in, the plan of the day on two devices, companies, question filters, the four steps of a question, the assistant and its canvas, mock interview, lessons, accounts, the whole path of Jobs from the upload to the status of an application, and taking back a wrong click. The extension: a page that overwrites the answers, a mistake that stays, contradicting details.
- **System design**: a problem through all stages to the score and the review date, leaving in the middle, a weak attempt and a new one, the calculator with wrong input, the AI check and its failure, the way from a stored question and back.
- **Stories**: from the first line to the review date and on a second device, the check while writing, the AI interviewer and its failure, ideas from the CV, a rehearsal with and without a microphone (the browser pretends to have one), deleting.
- **Coding**: a problem from the first mistake to the review date and on a second device, slow and endless code, no way to the site's API from the person's code, hints with drawings, two people in one browser. The way of an interview (questions, plan, cost, code) with a reload and a repetition; the clock across pages and reloads, the AI closed for 25 minutes.
- **Plan without a company**: the first day from common tasks, a solved problem is ticked off, a story opens from the plan, an application with an interview becomes the plan with one click, the date of the interview is kept.
- **Overview and own companies**: the weakest technique comes first and leads to its problems; a company with an interview stands on top, its page shows the vacancy, and the plan is filled in from the application.
- **Practice round**: one solved and one not, a reload in the middle, time that ran out while the page was closed, an old working solution that is not replaced by a broken one.
- **Extension**: three forms that behave like those of Greenhouse, Lever and Ashby are filled in, sent by a click of the person and written down; one is skipped; one vacancy chosen in the list opens only its own form; with "Send without me" a complete form goes out, while an open question, a guess of the AI, a captcha, "Stop" on the form or on the site and a company that does not confirm all leave it to the person; a form opened without the site is left alone. All addresses lead to the computer of the test, so no company ever receives anything.
- **Screens**: every screen in three languages at 1920, 1440, 1024, 768, 390 and 320 px and on a phone turned sideways (844×390): nothing sticks out, is cut off, stays untranslated or is empty; accessibility rules (axe) at 1440 and 390 px.
- **Animations**: every step of every lesson, case, algorithm and interview stage; every moment of lessons and cases in three languages, looking for texts that do not fit.
- **Sign-in page and assistant**: from 2560 px down to 280 px and on phones held sideways.

## Not covered

Answers of the real model (checked by hand), changes that Greenhouse, Lever or Ashby make to their forms, load testing, browsers other than Chrome, physical phones, review of the Korean texts by a native speaker.
