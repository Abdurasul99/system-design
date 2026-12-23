# Checks

Everything here is automatic. The AI is simulated and PostgreSQL runs in memory, so the checks need no key and no network.

## `npm test`

- **Unit** (`tests/unit`): the day plan (time budget, reviews, finished work, the last days), pace, company finder, tidying of AI drawings, dates, duplicates, LeetCode links, passwords. Content: 29 lessons and 42 cases have every text in three languages, every animation points only at parts that exist, every step changes something, every algorithm ends with the right answer, every company with questions has its own sign.
- **Mock** (`tests/mock`): the AI client (cost, limits, refusals, broken answers) and the browser's API client (lost connection, ended session, events cut in half).
- **Integration** (`tests/integration`): the API together with the database: search from the first request to the stored question, invented links and old dates, walkthroughs, mock interviews, the assistant with its tools, accounts, limits, wrong input, simultaneous requests.

## `npm run test:e2e` (installed Chrome)

- **Functional**: signing in, the plan of the day on two devices, companies, question filters, the four steps of a question, the assistant and its canvas, mock interview, lessons, accounts.
- **Screens**: every screen in three languages at 1920, 1440, 1024, 768, 390 and 320 px and on a phone turned sideways (844×390): nothing sticks out, is cut off, stays untranslated or is empty; accessibility rules (axe) at 1440 and 390 px.
- **Animations**: every step of every lesson, case, algorithm and interview stage; every moment of lessons and cases in three languages, looking for texts that do not fit.
- **Sign-in page and assistant**: from 2560 px down to 280 px and on phones held sideways.

## Not covered

Answers of the real model (checked by hand), load testing, browsers other than Chrome, physical phones, review of the Korean texts by a native speaker.
