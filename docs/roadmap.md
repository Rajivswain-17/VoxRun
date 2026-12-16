# Roadmap

[Technical blueprint](../SPEC.md) · [Failure recovery](failure-recovery.md) · [Evaluation](evaluation.md)

Phase numbers describe build increments. Version numbers mark product releases. Phase 0 is this technical blueprint. Phase 1 is the existing API and PostgreSQL bootstrap. Keep each subsequent change on a feature branch with its own PR for Rajiv to review and merge.

| Release goal | Build increments | Release evidence |
| --- | --- | --- |
| v0.1 Research and recovery | Phase 2 adds Redis, BullMQ, outbox and a separate worker. Phase 3 adds step checkpoints. Phase 4 proves takeover and stale-write protection. Phase 5 adds search, analysis, sources and PDF. | Restart and duplicate-delivery checks, worker A/B trace, and a report with verifiable source links. |
| v0.2 Voice | Phase 6 adds Hindi and English streaming, ElevenLabs synthesis, Azure Speech fallback where supported, interruption and reconnect. | Recorded or simulated audio suites plus a budgeted live smoke test. |
| v0.3 Workflows, memory and approvals | Extend workflow dependencies and priorities, safe revisions, user memory settings and approval-gated email. | Reuse and cancellation tests, temporary session expiry and an approval matrix using a fake mail adapter. |
| v0.4 Evaluations and failure lab | Start Phase 7 with automated scenarios, regression comparisons and fault injection. | Repeatable fixture suite with build and dataset versions, and fault runs with observable recovery evidence. |
| v0.5 Traces and console | Extend Phase 7 with a trace timeline, replay, latency and reliability views. | Replay reproduces user-visible transitions and the console displays redacted trace data and baseline comparisons. |
| v1.0 Tested public platform | Prepare hosting, account isolation, privacy controls and monitoring. Add screen and image input only after the initial modalities and their controls are proven. | Pass the full release suite, operating and retention checks, and a controlled public rollout on resources with confirmed quota. |

## First Phase 2 experiment

Goal: prove that a request can reach a separate worker even if Redis and Express are unavailable after the run is saved. Use a dedicated local test database and queue. Use a deterministic handler that records one terminal state. Later phases can add per-step outputs and replay.

1. Add Redis to local Compose. Add a migration for the outbox and a run-level guarded claim. Keep the existing API response fields. Add separate relay and worker entry points. The worker receives only the run ID in the job body.
2. Start PostgreSQL and Express with Redis off. Keep the relay stopped or let it attempt and record an unavailable Redis error. Send the request below. Record HTTP 201, the ID and the pending status.
3. Query PostgreSQL for that ID in both tables. Expect a pending run and an unpublished dispatch. Stop Express after the response.
4. Start Redis, the relay and the worker while Express stays off. Look up the matching dispatch ID in relay logs and the run ID in worker logs. Query PostgreSQL for a published dispatch and a completed fixture run. Restart Express and verify that GET returns the same run ID and the completed status.
5. Repeat with a relay failpoint after queue add and before marking published. Restart it after the lease expires and verify the same dispatch is retried. Deliver the same run ID again and verify that the worker does not apply a second completion. Separately, exercise an intentional rollback and verify no partial run or outbox row remains.

```powershell
$run = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/runs -ContentType application/json -Body '{"topic":"Phase 2 local dispatch fixture"}'
$run
```

Record observed statuses, timestamps and IDs from the local fixtures in the build log. Open Phase 2 decisions include the polling interval, lease duration and test deadline. Set these using measured pickup time and local runtime stability. Queue-loss reconciliation and mid-step worker takeover have their own tests before v0.1.
