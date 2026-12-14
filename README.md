# System Design Lab

Interactive learning in Russian, English and Korean.

Open the site with a modern web browser. The application uses static HTML, CSS, JavaScript and SVG, without a build step. Learning progress is stored locally in the browser. No credentials or database are required.

## Learning paths

- Start with request processing, load balancing, caching and background work.
- Study six PostgreSQL modules with SQL examples. Statements illustrate independent schemas and assume the referenced tables exist.
- Apply the concepts to money movement, payment retries, marketplaces, messaging, streaming, partitions and telemetry.
- Explore the company casebook. Dates label public reports or explicitly stated months. No employer endorsement or guarantee of recurrence is implied. Industry recommendations in the Fortune 500 directory are editorial suggestions.

## Verification

Run `node --test tests/*.test.cjs` on Node.js 22 or newer. Tests use the Node.js standard library. Only the static site assets are required for hosting. See the QA report for coverage and limitations.
