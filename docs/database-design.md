# Database design

[Technical blueprint](../SPEC.md) · [Execution lifecycle](execution-lifecycle.md) · [Failure recovery](failure-recovery.md)

Phase 1 has a single [runs table](../db/schema.sql). PostgreSQL supplies its UUID, pending status and creation timestamp. The following model is proposed. Add fields and tables in the release that uses them.

| Record | Key fields and purpose |
| --- | --- |
| `runs` | Existing `id`, `topic`, `status`, `created_at`. Add owner before hosting, current revision, priority and cancellation timestamp when needed. A local Phase 2 claim can use run-level lease fields. |
| `outbox` | `id`, `run_id`, unique dispatch identity, state, attempts, next publish time, claim expiry and publish time. Index due records. Contains a run ID and routing metadata. |
| `run_revisions` | Run ID and revision number, requirements, input references and policy snapshot. Unique per run and version. Keep prior revisions immutable. |
| `steps` and `step_dependencies` | Revision-scoped step key, state, priority, fingerprint, attempts, lease deadline and claim token. Dependency rows join steps in the same revision. Reject cycles before scheduling. Index ready steps and expired claims. |
| `step_outputs` | One canonical output per completed step, versioned metadata, source or content digest, and optional artifact reference. A reused result records its origin and remains accessible to the same authorized owner. |
| `run_events` | Unique run ID and increasing per-run sequence, type, revision, timestamp and minimal metadata. Index by run and sequence for reconnect. |
| `sessions`, `uploads`, `artifacts`, `memory_entries` | Ownership and lifecycle for voice preferences, uploads, report/PDF references and user-approved memory. Store large objects behind controlled references. |
| `approvals`, `external_actions` | Approval ties actor, revision, payload digest, expiry and decision to an action. A stable action ID keys the send attempt and any provider receipt or uncertain outcome. |
| `request_keys`, `usage_reservations` | Uniquely scope command retry keys to caller and operation. Reserve estimated cost before provider calls, then reconcile actual cost. |

```mermaid
erDiagram
    RUN ||--o{ OUTBOX : dispatches
    RUN ||--o{ RUN_REVISION : versions
    RUN ||--o{ RUN_EVENT : records
    RUN_REVISION ||--o{ STEP : defines
    STEP ||--o{ STEP_DEPENDENCY : has
    STEP ||--o| STEP_OUTPUT : commits
    RUN_REVISION ||--o{ EXTERNAL_ACTION : requests
    EXTERNAL_ACTION ||--o{ APPROVAL : records
    STEP_OUTPUT o|--o{ ARTIFACT : references
```

## Transactions and constraints

- Commit a new run and its initial outbox row together. In the Phase 2 migration, insert a scheduling row for each existing pending run that lacks one. Use a unique dispatch identity so repeating the migration is safe. Preserve existing IDs and response fields.
- Claim only work that is eligible in the current revision. Increment the claim token on every replacement claim. A heartbeat and final checkpoint must match the token and an unexpired database lease.
- Complete a step, store its output, release any newly ready dependents and append the event within one transaction. Use the run row to serialize changes that race with revision, cancellation, budget checks or event sequencing. Deduplicate by durable record even when a queue job ID is reused.
- Write blobs to attempt-scoped keys. Publish the artifact reference in the guarded checkpoint transaction. Remove unreferenced objects after a grace period. A late worker can leave an orphan object and cannot replace a published object.
- Recheck ownership and policy when claiming work and reading outputs. Reserve budget atomically across parallel calls and retain reservations for uncertain charges until reconciliation.

## Retention

Propose separate retention settings for run results, trace metadata, uploads and optional audio. Store only the session data needed for reconnect and processing. Temporary sessions exclude long-term memory and expire after a configured window disclosed to the user. Delete access to artifacts when their parent data is removed, and expire orphaned objects and derived replay fixtures under their own retention rules. Decide exact windows and deletion handling for backups before public access.
