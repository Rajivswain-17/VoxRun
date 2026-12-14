# Failure recovery

[Technical blueprint](../SPEC.md) · [Database design](database-design.md) · [First Phase 2 experiment](roadmap.md#first-phase-2-experiment)

## Close the database-to-queue gap

If Express commits the run and then calls Redis, a crash between those operations leaves a pending run with no job. Put the run and a queue message in the same PostgreSQL transaction. An outbox relay claims due messages with short, expiring leases, adds the BullMQ job and marks the outbox row published only after Redis acknowledges the add. An expired relay claim becomes eligible again. Record and alert on old unpublished work while Redis is down. [Transactional outbox pattern](https://learn.microsoft.com/en-us/power-platform/architecture/reference-architectures/transactional-outbox-pattern)

Derive the job ID from the dispatch identity. If the relay crashes after enqueue and before marking the message published, a repeat add can reuse the existing job ID. Job ID deduplication lasts while the job exists in the queue. Durable claims and guarded commits handle later duplicates even after Redis job cleanup. [BullMQ job IDs](https://docs.bullmq.io/guide/jobs/job-ids)

For Redis data loss, periodically reconcile durable runnable work against queue state. After a grace period, if eligible work has no live queue job or database lease, issue a new dispatch generation and outbox row in one guarded transaction. Serialize reconciliation per run to bound repeated dispatches. Delay a new attempt until any retry delay is due. Reconciliation must ignore terminal runs and blocked dependencies.

## Crash and retry behavior

| Fault | Recovery and evidence |
| --- | --- |
| API stopped before the transaction commits | PostgreSQL rolls back both rows. Read the run and outbox tables to verify both are absent. |
| API stopped after commit, Redis down, or relay stopped before enqueue | Both rows survive. When Redis is reachable, the relay publishes after its next eligible attempt. Use the timestamps and queue ID to verify pickup. |
| Relay stopped after Redis acknowledgment | After the lease expires it retries the same dispatch. Check that only one canonical fixture output appears even if delivery repeats. |
| Worker stopped during a call | Once its lease expires, a new worker claims the step with a higher token, reuses saved upstream outputs and retries unfinished work within policy. |
| First worker returns after takeover | Its token, lease or revision fails the final write. Record a rejected stale write and verify that the new worker owns the checkpoint. |
| Worker stopped after checkpoint, before queue acknowledgment | A later delivery sees the completed checkpoint and exits or continues with remaining eligible work. |
| Provider timeout, rate limit or outage | Use a bounded backoff with jitter for transient failures, honor provider retry guidance within the time budget, and use a configured compatible fallback when allowed. Validation and policy failures surface directly. |
| Browser or voice disconnect | Keep processing in the worker. Reopen the session, fetch the run snapshot and resume event reading from the last cursor. |

Use database time for leases. Check the claim token, lease, current revision and run state at commit. Check them again before starting external work. A stalled call may still finish after losing its claim, so cap concurrent and total attempts. Emit enough trace metadata to tell a new attempt from a stale completion.

## Which side effects may repeat

Search, model analysis and speech generation may repeat if a provider returns before its output is checkpointed. This can consume credits. Use adapter timeouts, attempt limits, budget reservations and fixture tests. A repeated PDF render can write an attempt-scoped object. Only the guarded checkpoint publishes a reference.

For email, save the reviewed recipients, body and attachment digest before asking for approval. Record the actor, decision and expiry. In a transaction, check valid approval for that exact payload, active revision, cancellation, current tool policy and budget before claiming the action. An automatic retry requires a provider that supports idempotency for the same stable action key, or a reliable status lookup that confirms the send did not occur. When a receipt is lost and status is unknown, mark the action uncertain and surface it for investigation. Keep the attempt and reconciliation evidence with the durable action record.
