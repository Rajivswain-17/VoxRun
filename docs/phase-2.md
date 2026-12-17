# Phase 2 study guide

## Follow one request

```text
POST /runs → PostgreSQL saves a pending run and an outbox row
                    ↓
           relay reads the outbox → BullMQ in Redis
                                          ↓
GET /runs/:id ← PostgreSQL ← separate Node worker
```

The API accepts work. The relay delivers it. The worker does it. In this phase the work is a simulation that changes one status. No research, audio or paid API calls happen.

## Read in this order

1. **2.4** [queue.ts](../src/queue.ts) defines the queue name and job data. Redis receives just a run ID in the payload. The topic stays in PostgreSQL. BullMQ gives a failed worker job up to five attempts with increasing delays.
2. **2.5** [worker.ts](../src/worker.ts) runs independently. Imagine two deliveries racing. The first SQL update changes pending to completed. The next update finds no pending row and skips it. This one-statement simulation needs no long-running claim.
3. **2.6** [server.ts](../src/server.ts) handles POST. Read the SQL from top to bottom. The first insert returns a run. The second uses its ID. PostgreSQL rolls back both if either fails. HTTP 201 means the request was saved.
4. **2.7** [schema.sql](../db/schema.sql) defines the outbox, a list of messages waiting for delivery. [relay.ts](../src/relay.ts) calls [dispatch.ts](../src/dispatch.ts) to claim one due row. SKIP LOCKED lets a second relay move past a row being claimed. The five-second claim expires automatically. The attempts counter prevents a late reply from acknowledging someone else's claim.
5. **2.8** [dispatch.test.mjs](../tests/dispatch.test.mjs) runs real local processes. [crash-relay.mjs](../tests/crash-relay.mjs) exits with code 42 immediately after Redis accepts the job. The replacement relay uses the same dispatch ID. Redis can recognize the old job while it is retained. A fresh job ID tests the SQL guard separately.
6. **2.9** Run the checks below. Read the logs by run ID. Compare the relay's published timestamp with the worker's completed status. Publication and completion are separate events.

## Try it safely

With Docker Desktop running and the Phase 1 .env present, run these in the repo root. On a fresh checkout run `npm ci` and `node scripts/setup-env.mjs` first.

```powershell
npm run check
docker compose up -d --wait db
npm test
```

The dispatch test creates and removes its own Compose project and volumes. The 23514 error is deliberate. It proves a failed outbox insert leaves no extra run. The test checks the row counts before continuing. Since Step 3.2, the suite also uses a temporary schema inside the local PostgreSQL service and rolls it back.

## Watch it manually

**Local data warning.** Starting the API schedules existing pending Phase 1 runs. Starting the worker marks those pending runs completed as simulations. Use the isolated test above to leave your local data alone.

Start Docker services and Express in terminal one.

```powershell
docker compose up -d --wait
npm start
```

In terminal two, create a run and inspect both records.

```powershell
$run = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/runs -ContentType application/json -Body '{"topic":"Study background jobs"}'
$run
docker compose exec db psql -U voxrun -d voxrun -c "SELECT status, attempts, published_at FROM runs JOIN outbox ON runs.id = run_id WHERE runs.id = '$($run.id)'"
```

Start `npm run relay` in terminal three. Repeat the SQL query. Expect a publication time and a pending run. Start `npm run worker` in terminal four. In terminal two, read the final state.

```powershell
Invoke-RestMethod "http://127.0.0.1:3000/runs/$($run.id)"
```

Stop each Node process with Ctrl+C. The normal Docker volumes persist.

## What could still go wrong?

A Redis job lost after acknowledgement or a job that exhausts all worker retries can leave a pending run. We still need reconciliation and failed-job handling. An external service might charge twice if a future worker dies before saving a result. Step checkpoints and worker takeover belong to Phases 3 and 4.
