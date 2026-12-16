# Execution lifecycle

[Technical blueprint](../SPEC.md) · [Database design](database-design.md) · [Failure recovery](failure-recovery.md)

A run is the user's request. A revision records what the user wants at a particular point. A step is one piece of work and can depend on other steps. A checkpoint is a committed step output the next worker can read.

## Proposed run states

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> running: Worker claims eligible work
    running --> waiting_for_approval: Approval is the only blocker
    waiting_for_approval --> running: Decision or new revision
    running --> completed: Required outputs saved
    running --> failed: Required step exhausted
    pending --> cancelled: Cancel before claim
    running --> cancelling: Cancel recorded
    waiting_for_approval --> cancelling: Cancel recorded
    cancelling --> cancelled: Local work settles
```

Phase 2 uses a small subset of states for one fixture job. Later runs stay running during a retry delay. Events show which step is retrying. Completion requires all required work in the current revision. A revision may require a different plan while the run is active. Once a run is terminal, start a new run to make another request.

## Scheduling and checkpointing

1. Express commits the run and dispatch intent, then replies. The relay publishes the run ID.
2. The worker claims eligible work with an expiring lease. A step is ready once its dependencies are complete. Each claim records an attempt and a new token.
3. As plans expand, insert new steps and their dependencies in one transaction and reject cycles. Choose ready work by allowed priority, then by age. Bound concurrency per user and provider and let waiting work gain priority to avoid starvation.
4. On completion, condition the write on the current revision, claim token, lease and cancellation state. Commit the output and progress together. If a dependency is released, schedule another wake-up in the outbox in the same transaction.
5. Acknowledge processing in BullMQ after the durable outcome is saved. Catch-up reads events by sequence. Live updates and audible progress can follow the same committed events.

## Revisions and reuse

The UI displays the current revision. A final voice or text command proposes a revision based on that version. Express serializes it with checkpoint commits and cancellation. If another command already advanced the version, return a conflict and show the new version. After a revision, old jobs may still finish at a provider. Their stale claim cannot publish an output to the active revision.

Build a reuse fingerprint from inputs, upstream output identities, tool or model version, relevant settings, and the applicable policy. Check owner access and freshness before reusing a compatible result. Record where reused outputs came from. For example, changing only the PDF layout can reuse a still-current search and analysis. Changing the research question invalidates the search and steps that depend on its results. Changes to recipients, attachments or message contents require a new approval. Treat completed email sends as historical actions and require a fresh explicit request and approval for any new send.

## Cancellation and voice

Record cancellation first. Workers stop claiming new work and interrupt in-flight calls where the provider supports it. A cancelled run can keep already saved checkpoints and disclose any external action that completed or remains uncertain. Serialize cancellation with action claiming. If a send already owns the dispatch claim, report its outcome when known.

Barge-in stops or flushes audio for the active response. A committed `cancel` or revision command changes the run. Interim speech transcripts may update the UI during recognition. A final turn ID is the deduplication key for commands. On reconnect, fetch the snapshot and events after the last cursor. If the live voice connection dropped, start a new audio stream and use the saved language setting. Read canonical run status before speaking a progress update.
