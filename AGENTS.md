# VoxRun

VoxRun is a TypeScript voice research agent. A user can start research by voice, revise requirements while it runs, disconnect, and return to a report with sources. The developer tools will replay traces and test recovery, speech interruptions, and tool accuracy.

## How to work with Rajiv

- Codex writes the code. Teach in small, runnable increments using simple English. Explain each new file, why each part exists, and where data goes. Show how to verify each change with a request, database row, test, or log.
- Keep notes in docs/build-log.md for Rajiv's blog. Record the problem, decision, observed evidence and remaining questions. Label simulations and goals clearly. Exclude sensitive information and raw chat history.
- Rajiv authorized the Phase 1 bootstrap as the sole direct push to main. From Phase 2 onward, use a separate feature branch and pull request for each change. Rajiv reviews and merges PRs. Never commit or push subsequent changes directly to main.
- Keep credentials out of files, Git URLs, logs and commits.

## Build sequence

1. Express 5, Node.js 24, TypeScript and PostgreSQL in Docker from day one. Start with POST /runs and GET /runs/:id. Verify that a pending run survives an API restart.
2. Redis and BullMQ. Pass the run ID to a separate Node.js worker.
3. Persist completed steps and their outputs in PostgreSQL. Reuse them on retry.
4. Stop one worker mid-step and prove a second worker can resume. Test duplicate delivery and stale writes. Document external calls that may repeat.
5. Add search, AI analysis, source links and PDF generation.
6. Add streaming speech recognition, ElevenLabs speech synthesis, interruption handling, session recovery and voice changes to active workflows. Conserve credits with recorded or simulated audio in tests.
7. Add an evaluation harness, trace replay, latency measurements and a dashboard.

Read the latest build log and inspect the working tree before continuing. Update the log as each increment is verified.
