# Release checks

Run `node --test tests/*.test.cjs`. The release suite passed on Node.js 24.24.0.

## Automated coverage

- Unit tests cover capacity math, invalid stored state, playback timers, speed, translated data, source dates and asset references.
- Integration tests execute the application scripts with a minimal document and storage adapter. They check navigation, saved progress, 500 directory entries, company search, GPU allocation and all answer choices.
- The render matrix checks 59 scenarios × 4 steps × 3 languages × 2 layout widths (390 and 1280 pixels). It checks generated scene markup and content, without measuring actual mobile layout.

## Chrome review

Checked DoorDash with five stars (36/9 to 41/10). Checked lesson navigation, switching languages on the second step, the K7 payment quiz, default calculator outputs, the AI filter, an Anthropic case, the directory total and the PostgreSQL index example.

## Content scope

17 lessons and 42 case studies across 24 companies, including an ElevenLabs documentation exercise and a secondary account of a related dubbing workflow. Public accounts can be inaccurate. Publication dates and reported event months are separate. The most recent occurrence of any question cannot be established from public posts. The Fortune 500 directory maps industries to recommended lessons. It does not establish question history for 500 employers.

## Limits

Static simulations run in the browser. SQL samples are illustrative fragments for independent schemas. No production payment requests or database statements were executed. Physical phone testing, load testing of the hosting provider, formal accessibility certification and independent language review were outside the completed checks.
