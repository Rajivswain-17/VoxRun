# VoxRun build log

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
