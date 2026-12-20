# VoxRun Phase 3 study guide

A user asks for a report about solar energy in India. The worker stops just as it begins summarizing. How does its replacement know what has already finished?

The queue carries a run ID. PostgreSQL holds the topic, the overall status and one row for each step that has committed an outcome. The research handlers are local simulations. Their strings demonstrate data flow without making claims about solar energy.

## Read the implementation in order

| Step | Open | Question to answer |
| --- | --- | --- |
| 3.1 | [Lifecycle](../src/run-lifecycle.ts) and [tests](../tests/run-lifecycle.test.mjs) | Why can't an old job move a completed run back to running? |
| 3.2 | [Schema](../db/schema.sql) and [tests](../tests/run-steps.test.mjs) | Why are names and positions unique within each run? |
| 3.3 | [Workflow](../src/workflow.ts) and [tests](../tests/workflow.test.mjs) | Which output label supplies the next input? |
| 3.4 | [Executor](../src/executor.ts) and [tests](../tests/executor.test.mjs) | Where does a label become an actual string? |
| 3.5 | [Worker](../src/worker.ts) and [processRun](../src/process-run.ts) | When does an output become visible to another connection? |
| 3.6 | [Checkpoint checks](../src/checkpoints.ts) | Which saved result can we safely use? |
| 3.7 | [Attempt errors](../src/checkpoints.ts) and [queue](../src/queue.ts) | Which failures reach BullMQ? |
| 3.8 | [Dispatch](../tests/dispatch.test.mjs), [crash worker](../tests/crash-worker.mjs) and [recovery](../tests/recovery.mjs) | What evidence proves that completed work survived? |
| 3.9 | [Commands](../package.json) and [build log](build-log.md) | Can you reproduce the observations? |

## Trace one run

```text
POST /runs → runs + outbox → relay → BullMQ → worker receives runId
                                                  ↓
                                  processRun reads the topic
                                                  ↓
                           executeResearch walks version 1
                                                  ↓
                search → extract → analyze → summarize → generate_report
                   ✓         ✓         ✓          ×
                   └──────── committed ┘          worker exits
                                                  ↓
                 Redis redelivers the job after stall detection
                                                  ↓
                reuse  → reuse   → reuse   → execute   → execute
                                                              ↓
                                   final output + completed in one commit
```

### 3.1–3.4 — Read the plan

The lifecycle describes the whole request. Pending can start or be cancelled. Running can finish, fail or be cancelled. These are rules for code that uses the helper. This phase does not expose a cancellation endpoint.

A run has many step rows. A workflow specifies five ordered operations. The first receives the topic. The second receives the string the first actually returned. The executor awaits every handler and rejects missing or blank output. Running the executor alone uses memory. The worker supplies a callback that adds storage around each handler.

### 3.5–3.6 — Commit and reuse

Each attempt checks the run under a PostgreSQL row lock. A terminal run is skipped. A completed checkpoint must match the name, position, version and exact input and contain a nonblank string. An incompatible saved row fails the run. If handler meaning changes, update the workflow version before trying to reuse old results.

For a new step the worker writes the input, performs the simulation and saves the output. COMMIT makes that step durable. The last step and the run complete together. An exception from PostgreSQL rolls back just the current transaction. A crash can erase an in-progress attempt, so the attempts column counts committed attempts. Existing rows are created on demand. There may be only three rows after a crash.

### 3.7 — Follow a failure

| Situation | What happens |
| --- | --- |
| TemporaryStepError | Save a pending step and retry_at. Release the database connection, wait, then recheck the deadline. Delays are 1 and 2 seconds. |
| Third temporary failure | Save a failed step and run. Stop the BullMQ job with UnrecoverableError. |
| Invalid output or another handler error | Fail on the first attempt. Only controlled error labels are stored. |
| SQL exception | Roll back the attempt. Let BullMQ retry delivery under its separate five-attempt job policy. |
| Process exit | The uncommitted transaction disappears. BullMQ's stalled-job mechanism can redeliver the job. |

The one- and two-second waits occupy a worker slot. Each short simulation holds a database lock. Future network calls need different handling. A provider may finish before a worker saves the result. This experiment provides no exactly-once guarantee for those calls. Repeated stalls, loss of a published Redis job or a prolonged database outage can still require intervention.

## 3.8–3.9 — Reproduce the experiment

Use Node 24 and Docker Desktop. On a fresh checkout install with `npm ci` and generate the local environment once with `node scripts/setup-env.mjs`. Keep an existing .env unchanged.

```powershell
npm run check
npm run test:lifecycle
npm run test:workflow
npm run test:executor
docker compose up -d --wait db
npm test
```

The schema test rolls back its temporary schema. The dispatch suite creates its own Docker project and removes its test volumes. It deliberately triggers a database constraint violation and exits a child with code 43. Look for “Restart evidence”, three saved results and only two calls after restart. The test compares row versions and outputs, so simply regenerating the same strings would fail. Test stall timings are accelerated and differ from normal worker timing.

To inspect a local run that you have already processed, use these read-only queries. Starting the regular relay and worker can process other pending runs too.

```powershell
docker compose exec db psql -U voxrun -d voxrun -c "SELECT id,status FROM runs ORDER BY created_at DESC LIMIT 5"
docker compose exec db psql -U voxrun -d voxrun -c "SELECT run_id,step_order,step_name,status,attempts,retry_at,error,output IS NOT NULL AS saved FROM run_steps ORDER BY run_id,step_order LIMIT 25"
```

A run completed by the old simulation may have no checkpoints. A successful new run should have five. GET /runs/:id retains its existing response shape. The simulated report is stored in the final step's output.
