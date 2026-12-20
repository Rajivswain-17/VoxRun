# VoxRun build log

## 2026-12-20 — Step 4.1 — Can a second run finish while the first waits?

The existing worker could already run in more than one process. We made its single job slot explicit and logged the local process number so we could tell which process took each run.

Fast simulations can finish before a second worker gets a job. The [controlled experiment](phase-4.md) held a PostgreSQL row lock on run A before publishing it. Process 13104 waited while process 2724 completed run B. After the test released the lock, A completed. Both runs had five completed rows with one committed attempt each.

TypeScript and all 61 tests passed with local Docker services. The two Node processes ran on one machine. Process numbers can change after restart. How should we identify a specific worker instance across machines?

## 2026-12-19 — Phase 3 recovery experiment

**3.5 — Persistence.** The original worker kept the whole simulation in a single transaction. We first ran that baseline with Docker and all 52 tests passed. We then moved the transaction boundary to one step at a time. A deliberately rejected analysis write left two committed outputs. Retrying finished the remaining work without rewriting those rows.

**3.6 — Reuse.** A checkpoint needs a matching name, position, workflow version and input plus a usable output. The recovery test compares saved row versions as well as values. This catches repeat writes that produce identical strings. A deliberately stale workflow version caused a terminal failure.

**3.7 — Retries.** We chose three committed attempts per step for temporary errors. We stored a retry deadline in PostgreSQL so another delivery could not bypass the delay. In the final test, the two gaps measured 1,033 and 2,037 ms. A permanent failure and missing output each stopped after one attempt. Exhaustion ended after three. The tests checked both PostgreSQL status and the failed BullMQ job.

**3.8 — Crash experiment.** Our first recovery test timed out after 20 seconds. The earlier worker shared a queue-wide stall check with a 30-second default interval. We gave the crash fixture a separate queue and set both test workers to check every 500 ms. Production intervals stayed unchanged.

For fixture run `816a06df-337f-4703-9e87-8afc7254e48e`, a Node process exited with code 43 during summarize. PostgreSQL retained search, extract and analyze. BullMQ redelivered the job. The replacement called only summarize and generate_report. The run completed and a duplicate delivery left the records unchanged.

**3.9 — Verification.** The TypeScript check and all 60 tests passed. Research was simulated. PostgreSQL, Redis, BullMQ, process termination and recovery were real. See the [Phase 3 study guide](phase-3.md) for the commands.

**Open questions.** How should we protect long external calls without holding row locks? What happens when a provider finishes but the process dies before commit? What should reconcile runs after transport retries are exhausted?

## 2026-12-18 — Step 3.4 — Executing the simulated workflow

Step 3.3 gave us labels. We needed to pass the actual output of each simulated handler to the next one. A run for “Solar energy in India” visited search, extract, analyze, summarize and generate_report in order. The simulated report contained the original topic.

The worker claims a pending run and completes it in one transaction. Running is an intermediate state inside that transaction. Other connections see the committed result. This holds a row lock during the short local simulation. Future network calls will require shorter transactions. A failure rolls back the claim and a retry starts from scratch. Step values live in memory and the queue receives only the completed step names.

All 38 offline tests passed, including eight in `npm run test:executor`. A scripted database client checked the commit, duplicate skip and rollback paths. An extraction error or blank result stopped the chain before analysis. The TypeScript check passed. The new assertion in the Docker dispatch test still needs live verification.

Next question for Step 3.5 — how can we commit each step independently so a later failure leaves its predecessors intact?

## 2026-12-18 — Step 3.3 — A predictable five-step research plan

How can two attempts agree on what comes next? Version 1 defines search, extract, analyze, summarize and generate_report in one list. Each step after search uses the previous step's output label as its input. The planner accepts the topic already validated by the API.

For “Solar energy in India” the preview showed five steps, starting with the topic and ending with a report label. No research ran. All three tests in `npm run test:workflow` passed. They checked the exact plan, repeatability and independent step objects for different requests. TypeScript and all 27 lifecycle tests also passed.

Step 3.4 will need to supply actual simulated values for these labels. How should the executor handle a missing result?

## 2026-12-17 — Step 3.2 — Can a run keep separate records for each step?

The run status alone cannot tell us which results are available. We added `run_steps` with a foreign key to `runs`. Step names and positions are unique within each run. A completed step needs a completion time and a usable JSON result.

In PostgreSQL 17, a simulated search retained its output while the next step stayed pending. Another run could use the same search name and position. Applying the schema twice preserved the records. PostgreSQL rejected duplicate names and positions, missing parents, invalid values, and both SQL and JSON null results for completed steps.

Run `docker compose up -d --wait db` followed by `npm run test:steps`. The test uses a separate schema in a transaction. The full suite passed 41 tests and the cleanup check found zero leftover test schemas.

The worker still performs the Phase 2 simulation. Which inputs and outputs should the simulated workflow define in Step 3.3?

## 2026-12-16 — Step 3.1 — Can a late job restart a completed run?

We defined five states in a standalone TypeScript module. A pending run can start or be cancelled. A running run can complete, fail or be cancelled. These three outcomes are final. A retry keeps the run running.

The TypeScript check and all 27 tests passed without Docker. The tests cover all 25 state pairs, an old job trying to restart a completed run, and unknown state names. Run `npm run test:lifecycle` to repeat them.

The Phase 2 simulation still writes pending directly to completed. These tests exercise the new rules in memory. How will the workflow engine ensure that the stored state still matches the worker's expected state at write time?

## 2026-12-16 — Steps 2.4 through 2.9 — When Redis accepts a job and the relay dies

**2.4 and 2.5.** We observed a waiting BullMQ job containing only a run ID. A separate Node worker completed the simulated task while Express was stopped. The simulation changes a database status and makes no paid calls.

**2.6 and 2.7.** We saved the run and its dispatch in one SQL statement. A forced check constraint violation returned HTTP 500 and left both table counts unchanged. Repeated schema initialization produced one scheduling row for a legacy pending run.

**2.8.** In the first isolated Docker test, POST returned 201 with Redis offline. Run `cf4ff8eb-d7c0-413c-9b6d-a8dbd8603987` was pending at 03:15:09.811 UTC. With Express down, the relay published dispatch `49f59956-939c-4541-804a-4b8f217cedcb` at 03:15:16.262 UTC. GET after restart showed completed.

For run `7c1e860c-231e-45e2-bad8-02d604cca1fb`, the relay exited after Redis accepted dispatch `ef9ab3d8-5bd8-4c04-9bb9-b3ff104657d3`. The worker finished before the database recorded publication. Attempt two acknowledged the same dispatch at 03:15:24.778 UTC. A second job with a fresh ID left PostgreSQL row version 755 unchanged.

**2.9.** TypeScript and Redis checks passed. Both Docker test runs passed. One healthy sample took 116 ms from creation to publication with 250 ms idle polling. The five-second claim allows retry after the three-second queue command timeout. Each test wait allows 20 seconds for recovery. These are local settings and observations. How should we recover a published job lost from Redis or one that exhausts retries? See the [study guide](phase-2.md).

## 2026-12-15 — Step 2.3 — Connecting TypeScript to Redis

Step 2.2 tested Redis from inside its container. Could Node on the host reach the same service through Docker's published port?

We shared the host and port in `src/redis.ts` and kept the short timeouts and disabled retries specific to the check. A unique key lets two checks run independently. Its 60-second expiry covers interrupted cleanup.

With Redis running, `npm run check` passed and `npm run check:redis` received PONG, read back the sample string `pending`, deleted the key and confirmed the next read returned null. This experiment created no research run.

Next question — Can BullMQ use this connection to queue a run ID for a separate worker?

## 2026-12-15 — Step 2.2: Redis in Docker

**Question.** Can we remove the first job from a list, restart Redis, and still read the second job?

**Setup.** Redis 7.4 runs on localhost port 6379. It records writes in an append-only file under /data on the redis-data volume. The noeviction policy prevents Redis from evicting queue keys when a configured memory limit is reached. Writes can fail at the limit.

**Repeat in PowerShell** from the project root with Docker running and the local .env from Phase 1. Use these two disposable lesson keys on an empty lesson list.

```powershell
docker compose up -d --wait redis
docker compose exec redis redis-cli PING
docker compose exec redis redis-cli SET voxrun:lesson:status pending EX 600
docker compose exec redis redis-cli RPUSH voxrun:lesson:jobs run-101 run-102
docker compose exec redis redis-cli LPOP voxrun:lesson:jobs
docker compose exec redis redis-cli EXPIRE voxrun:lesson:jobs 600
docker compose restart redis
docker compose exec redis redis-cli GET voxrun:lesson:status
docker compose exec redis redis-cli LPOP voxrun:lesson:jobs
docker compose exec redis redis-cli LLEN voxrun:lesson:jobs
docker compose exec redis redis-cli DEL voxrun:lesson:status
```

**Observed.** PING returned PONG. RPUSH appended two IDs on the right. LPOP removed run-101 from the left. After a graceful restart, GET returned pending, LPOP returned run-102 and the remaining length was zero. We removed the temporary status key. Both test keys had a ten-minute expiry.

**Next question.** If a process stops after LPOP but before finishing work, who remembers the removed job? This exercise used a plain list. We'll examine BullMQ's active job tracking after connecting TypeScript to Redis.

## 2026-12-15 — Planning how a saved run reaches a worker

**Problem.** The API can commit a run and stop before Redis receives a job. How can the next process find that work?

**Proposed decision.** Save the run and a dispatch record in the same PostgreSQL transaction. A relay can publish the saved run ID after Redis returns. The worker checks durable state before committing so a repeat delivery cannot complete the same fixture twice.

**Observed evidence.** The Phase 1 endpoint code and schema match the API contract in the [technical blueprint](../SPEC.md). The API restart evidence is recorded below. We also inspected the prototype branch and its build log. Its workflow, voice and recovery evidence comes from browser simulations.

**Remaining questions.** How quickly can the local relay pick up a row, and which lease settings give predictable recovery? The [first Phase 2 experiment](roadmap.md#first-phase-2-experiment) defines the rows and logs to capture once scheduling is implemented.


## 2026-12-14 — Choosing where a research request lives

**Problem.** A user may close the browser while research continues. If the Express process also restarts, where can a worker find the original request?

**Decision.** Give each request a run ID and save its topic and status in PostgreSQL. Run PostgreSQL in Docker from the beginning so Express and future workers can share the same records. Add Redis and BullMQ in the next phase to schedule work.

**Setup.** The Alpine image download stalled. Docker already had the standard PostgreSQL 17 image locally, so we used that. Compose maps local port 5433 to PostgreSQL's port 5432 and keeps data in a named volume. The API runs on the host.

**Experiment.** We sent a topic with extra spaces and a caller-supplied status of completed. Express trimmed the topic and passed only the topic to PostgreSQL. The database supplied the ID, pending status and creation time. The API returned HTTP 201.

```json
{
  "id": "b0640a7c-d33f-47be-9b38-872b2075d746",
  "topic": "Compare five Indian AI startups",
  "status": "pending",
  "created_at": "2026-12-14T17:07:11.617Z"
}
```

We stopped API process 20968 and queried PostgreSQL directly. All four fields matched. We then started process 7372 and fetched the run by ID. HTTP 200, same four fields. This verifies persistence across an API restart. PostgreSQL stayed running throughout.

Blank, numeric and 501-character topics and a malformed ID returned 400. A valid UUID with no row returned 404.

**Repeat locally in PowerShell.** On a fresh clone, run `npm ci` and run `node scripts/setup-env.mjs` once to generate a local database password. Keep the same .env for the lifetime of the volume. Start the database with `docker compose up -d --wait` and the API with `npm start`.

In a second terminal, run the following commands.

```powershell
$run = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/runs -ContentType application/json -Body '{"topic":"Compare five Indian AI startups"}'
$run
```

Stop the API with Ctrl+C in the first terminal. Verify the saved record from the second terminal.

```powershell
docker compose exec db psql -U voxrun -d voxrun -c "SELECT * FROM runs WHERE id = '$($run.id)';"
```

Restart the API with `npm start` in the first terminal. In the second, run `Invoke-RestMethod "http://127.0.0.1:3000/runs/$($run.id)"`.

**Open question for Phase 2.** What if Express saves the row and crashes before it can send the job to Redis? We need a way to find and schedule pending runs after a restart.

**Later experiment.** Stop worker A during step 4. Use the run ID to trace which outputs worker B reused and which work it repeated. Check what happens if an external service finishes before a worker saves its result.

## 2026-12-15 — Testing the product flow before connecting the workers

**Problem.** How can a user see which work survived a failure? How can a developer investigate that same run?

**Decision.** Open `prototype/index.html` directly in a browser. The playground, workflow view, history and traces share one in-memory run. Each completed step creates a simulated checkpoint. Manual step controls keep the demo at the exact point where we want to test a failure.

**Walkthrough.** Start a voice session, interrupt the sample reply, revise the request and open Workflows. Finish three steps, then simulate a worker crash. Inspect the activity log and replay the trace. Finish the remaining steps and try the email approval dialog.

**Observed in headless Chrome.** The demo showed Worker B taking over step 4 with three saved steps. We also exercised disconnect and reconnect, approval, evaluation comparison, memory editing and timeout recovery. This is evidence about the interface. The worker handoff, latency, evaluation scores, voice turns and email are scripted. No external services run. Reloading clears the session.

**Open question.** Which inputs should invalidate saved steps? The prototype restarts planning after a revision. The implementation should determine whether a change affects the original sources, the analysis, or just the output format.

### Comparing five playground designs

We added an accent picker to Forest & Sand so we could compare Apricot, Honey and Seafoam against Original without changing the layout. Chrome confirmed that each swatch applied its intended button color and the page fit at 320 pixels.

Classic puts agent settings beside the voice controls. Studio shows individual checkpoints there. Midnight Coral moves three controls onto floating cards for the workflow, saved steps and trace. On narrow screens the cards stack with the next action first.

Electric Forest reuses the Classic voice orb and centers it on a purple waveform above the three floating cards. It uses a forest green background and sand beige cards. In Chrome we switched through all four layouts, advanced the saved run and tried the simulated recovery flow. At 320 pixels the progress card appears first.

Forest & Sand uses an ivory waveform, beige cards and forest green controls. The layout selector reuses the same in-memory session. In Chrome we switched layouts, resumed a paused run, advanced its checkpoint and exercised the simulated interruption, failure recovery and approval flows. At 320 pixels all eight navigation views fit the available width. The voice graphic is decorative and the latency number is sample data.
