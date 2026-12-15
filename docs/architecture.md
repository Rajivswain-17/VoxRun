# Architecture

[Technical blueprint](../SPEC.md) · [Database design](database-design.md) · [Execution lifecycle](execution-lifecycle.md)

The existing system has two processes: Express accepts requests on the host and PostgreSQL 17 keeps the run in a Docker volume. The following diagram shows the proposed system after later releases add the worker, voice and developer tools.

```mermaid
flowchart LR
    P["Playground"] --> API["Express API"]
    C["Developer console"] --> API
    P <-->|Audio and transcripts| V["Voice gateway"]
    V -->|Final commands| API
    API <-->|Runs, revisions, events| DB[("PostgreSQL")]
    DB -->|Outbox| R["Outbox relay"]
    R -->|Run ID| Q[("Redis / BullMQ")]
    Q --> W["Node.js worker"]
    W <-->|Claims, checkpoints, results| DB
    W <-->|Policy-checked calls| T["Search, analysis, PDF and email adapters"]
    W --> B[("Artifact storage")]
    API --> B
    V <-->|Speech recognition and synthesis| S["Speech adapters"]
```

## Process boundaries

| Part | Responsibility |
| --- | --- |
| Express API | Validate requests, check ownership and record commands. Serve run snapshots, ordered events, approvals and authorized artifact downloads. |
| PostgreSQL | Hold the authoritative run, workflow, approval, checkpoint and event records. Write pending queue messages in the same transaction as scheduling state. |
| Relay and Redis | Move due outbox records into BullMQ. A queue delivery asks a worker to look up a run. Redis holds scheduling data and can be repopulated from PostgreSQL. |
| Node.js worker | Claim eligible work, enforce policy, call an adapter, and commit outputs and progress. A separate process can take over after a crash. |
| Voice gateway | Keep live audio and playback scoped to the session. Stream transcripts and submit final commands through the same API rules as text. |
| Adapters and artifact storage | Put timeouts and input/output schemas at each provider boundary. Keep report, source, PDF and upload references with their owner in PostgreSQL. |
| Developer console | Read authorized trace events and evaluation summaries through the API. Send replay and fault controls to an isolated test environment. |

## Where a request goes

1. The playground sends a text topic or a confirmed final voice turn. Express stores the request. In Phase 2 it also stores a queue message in an outbox row before replying.
2. The relay publishes the run ID. A worker reads that ID, looks up the durable run, and claims it. The first experiment uses a deterministic fixture.
3. Later workers load the current revision and schedule eligible steps. Search and document parsing can run independently. Analysis consumes their outputs. Report rendering writes source links and the PDF reference.
4. Each committed transition produces an event. The browser uses the run snapshot and its event cursor to catch up after reconnecting. Disconnecting the voice gateway ends that audio connection and leaves the run available.
5. Email uses a separate action record bound to a reviewed draft. The sending adapter is available only after policy and durable approval checks.

## Environments and data access

Start locally with the host API and workers plus PostgreSQL and Redis in Docker. Keep provider settings outside the repo and use deterministic fixtures by default. Use limited OpenAI credits for selected live AI checks and ElevenLabs for selected speech synthesis checks. Put Azure Speech behind the speech adapter as a fallback for capabilities and locales verified in the demo environment. Azure student resources are a future demo target. Confirm region, quotas, access and budget before choosing deployment services.

For a hosted demo, authenticate all session, run, memory and artifact requests. Give workers and relays only the database operations they need. Authorize every provider action against the run's current policy, revision and budget. Keep provider credentials server-side. Treat web pages and upload contents as untrusted input. Bound fetches and uploads, validate tool arguments, and prevent untrusted text from granting permissions or approving actions. Keep user text, transcripts and upload contents out of queues and default logs.
