# VoxRun build log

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
