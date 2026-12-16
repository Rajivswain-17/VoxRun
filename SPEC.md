# VoxRun technical blueprint

VoxRun lets a user start research by voice or text, change the request while it runs, and return to a report with sources after leaving the session. The playground is for general users. The developer console shows what the agent did, how it recovered, and how its behavior compares across releases.

## Starting point

| Status | Scope |
| --- | --- |
| Existing | Express 5 on Node.js 24 with TypeScript. PostgreSQL 17 runs in Docker. The API creates and reads pending runs. The build log records a pending run surviving an API restart. |
| Prototype simulation | PR #1 previews the playground and console. Its voice turns, checkpoints, worker handoff, email approval, trace replay and evaluation results are scripted. Reloading clears the in-memory session. |
| Agreed goals | Research with sources and a PDF, Hindi and English voice, background runs, editable workflows, user-controlled memory, and developer tools for diagnosis and evaluation. |
| Proposed choices | The outbox, data model, lifecycle, API extensions and test thresholds below are designs for review. |

## Product contract

- Start from voice, text, or uploaded documents. Search the web, analyze sources and uploads, and produce a report with source links and a PDF. Add screen and image input later.
- Support hands-free Hindi and English within an active voice session. Let users interrupt speech, hear progress at meaningful milestones, revise or cancel work, and reconnect to a saved run.
- Build workflows from dependent jobs. Prioritize ready work within policy, reuse results that still match revised requirements, and show checkpoints and failures.
- Let users control tool permissions and cost caps. Draft email for review and require a durable approval before sending. Let users inspect and delete saved memory or choose a temporary session.
- Give developers redacted traces, replay, latency and reliability measurements, regression comparisons, and a failure lab. Run routine tests with deterministic providers and recorded or simulated audio to conserve credits.

## Phase 1 API contract

Requests and responses use JSON. A successful create returns HTTP 201 and a `Location: /runs/<id>` header. The resource exists as soon as the transaction commits.

| Request | Result |
| --- | --- |
| `POST /runs` with `{"topic":"Compare battery recycling methods"}` | Returns `id` (UUID), trimmed `topic`, `status` (`pending`) and `created_at` (UTC timestamp). Extra fields such as caller-supplied status are ignored. |
| `GET /runs/:id` | HTTP 200 with the same fields. Malformed UUID returns 400. Valid UUID with no matching row returns 404. |
| Invalid create | Blank, non-string, NUL-containing or more-than-500-character topic returns 400. Malformed JSON returns 400 and a JSON body over 16 KB returns 413. |

Errors have an `error` string. The local API binds to loopback. The existing restart check is reproducible from the [build log](docs/build-log.md).

## Proposed API extensions

Keep the current create and read shapes usable during Phase 2. Add these contracts when their features ship. Require authentication and resource ownership before exposing a hosted API. For mutating requests with an `Idempotency-Key`, scope the key to the caller and operation, return the original result on an identical retry, and return 409 if the same key is used with a different body.

| Operation | Proposed contract |
| --- | --- |
| `POST /runs` | Add optional upload IDs and requested policy settings. Validate ownership, snapshots and caps before returning 201 for a durable run. |
| `GET /runs/:id`, `GET /runs/:id/events?after=<seq>` | Add current revision, progress and artifact links to the run. Return ordered events after the cursor and a next cursor. If the cursor expired, return 410 so the client can refresh the run snapshot. A live event feed may use the same cursor. |
| `POST /runs/:id/revisions` | Accept the base revision and new requirements. Return 201 with the new revision or 409 if the base is stale or the run is terminal. |
| `POST /runs/:id/cancel` | Return 202 with the cancellation request recorded and the current run status. Repeat requests return the recorded decision. A completed or failed run returns 409. |
| `POST /uploads`, `GET /runs/:id/artifacts/:artifactId` | Accept a permitted file, return 201 with an upload ID, and expose completed reports and PDFs through an authenticated download or expiring link. |
| `POST /runs/:id/approvals/:approvalId/decision` | Accept approve or deny for the displayed payload digest. Return 200 for the persisted decision or 409 for a conflicting, expired or superseded decision. A successful response confirms the decision was saved. |
| `GET /memory`, `DELETE /memory/:id` | List and delete caller-owned saved memory. Return 204 on deletion. Temporary sessions skip long-term memory reads and writes. |
| `POST /sessions`, `WS /sessions/:id/voice` | Start a session with language and memory preferences. Stream audio and interim transcripts over a session-scoped connection. Final commands carry stable turn IDs. Reconnect using the session ID and run-event cursor. |

## Acceptance criteria

The Phase 2 gate is a durable run created while Redis is unavailable, then picked up by a separate worker after Redis recovers. Later releases must prove checkpoint recovery, revision and cancellation correctness, report citation coverage, voice interruption and reconnect, and email approval. The [evaluation plan](docs/evaluation.md) lists inputs, assertions and evidence for each test.

## Blueprint guide

| File | What it covers |
| --- | --- |
| [Architecture](docs/architecture.md) | Process boundaries and how requests, jobs, voice and artifacts move. |
| [Database design](docs/database-design.md) | Durable records, ownership and rules that keep writes consistent. |
| [Execution lifecycle](docs/execution-lifecycle.md) | State transitions, dependencies, revisions and cancellation. |
| [Failure recovery](docs/failure-recovery.md) | Crash windows, retries, stale writes and uncertain provider results. |
| [Evaluation](docs/evaluation.md) | Acceptance tests, measurements, replay and failure experiments. |
| [Design system](docs/design-system.md) | Forest & Sand, playground controls and developer console. |
| [Roadmap](docs/roadmap.md) | Release gates and the first Phase 2 experiment. |
