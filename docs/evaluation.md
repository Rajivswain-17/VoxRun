# Evaluation

[Technical blueprint](../SPEC.md) · [Failure recovery](failure-recovery.md) · [Roadmap](roadmap.md)

Use fixtures for routine checks. The prototype showed what these flows could look like with scripted output. The scenarios below are proposed release gates. Record a result only after running the test against the named build.

| Scenario | Test input or fault | Evidence required |
| --- | --- | --- |
| API persistence | Create a topic, stop the API, read PostgreSQL and restart the API. Try an invalid topic and missing run. | Matching UUID, topic, status and timestamp. HTTP 400 and 404 for the negative cases. The Phase 1 build log records this experiment. |
| Durable dispatch | Pause the relay or stop Redis. Create a run. Stop Express after the 201. Restart Redis and the relay. | Run and outbox row committed together. Worker receives the same run ID and completes the fixture once in PostgreSQL. |
| Duplicate delivery | Pause relay after queue add, restart it, and also force another delivery after queue cleanup. | Multiple delivery attempts are visible. One canonical output and one completion transition survive. |
| Worker takeover | Commit steps 1–3, block worker A in step 4, terminate it and start worker B. In a separate test, resume a paused worker A after B claims the step. | B resumes step 4 using saved output IDs. A late commit changes zero rows. Dependencies receive only one canonical output. |
| Queue recovery | Clear a disposable Redis fixture after an outbox record was marked published and before the worker starts. | Reconciliation schedules the eligible work within the configured test window. Terminal and approval-blocked runs stay unchanged. |
| Retry, fallback and cap | Inject a rate limit or timeout. Make two parallel steps compete for one remaining reservation. | Retry and fallback follow policy. Only the call with a reservation starts. Attempts and charges are visible. |
| Revision and cancellation | Change PDF layout during research, then test a changed topic and a cancellation during an active step. | Compatible outputs are shared by reference. Changed inputs cause recomputation. A late write after cancellation cannot publish a result. |
| Tools and report | Give the agent a fixed search corpus and a known document. Include irrelevant evidence and untrusted instructions in the corpus. | Tool calls match allowed schemas and policy. The source list resolves to fixture documents. A claim-to-source check finds the expected supporting passage. The PDF opens and retains source links. |
| Voice and reconnect | Feed consented or synthetic Hindi, English and mixed-language clips. Interrupt an audible reply, revise via a final turn, drop the connection and replay one command. | Playback stops, the final command applies once, and reconnect restores the current revision without duplicate or missing events. |
| Approval and uncertain email | Use a fake mail adapter. Try denied, expired and superseded approvals, then approve the displayed draft. Drop the provider receipt in a separate run. | Zero sends for invalid approval, one send for the approved payload, and an uncertain state with zero automatic resends when the adapter lacks status and idempotency. |
| Privacy | Run with a temporary session and plant recognizable fixture text in audio and uploads. Try fetching someone else's run or artifact. | No long-term memory entry or raw content in default logs. Unauthorized reads fail. Expiry removes access within the configured test window. |

## Measurements and regression comparisons

Record build SHA, fixture version, provider or simulator, locale, policy version and test seed. Show sample count and p50/p95 for queue wait, time to first transcript, time from final user turn to first audible response, interrupt-to-playback-stop time, and recovery from lease expiry to new claim. Use monotonic clocks for intervals within a process and correlated timestamps for cross-process intervals. Label fixture and live-provider results in every comparison.

Measure command accuracy per language, permitted tool selection and schema validity, citation support on a reviewed sample, and completion and stale-write rates under injected failures. Compare the same versioned inputs against the baseline. Report hard failures for lost runs, invalid sends, stale commits and privacy leaks. For latency and voice accuracy, collect a baseline and set thresholds by locale, device and provider before the release gate. Keep sample counts and test conditions alongside any percentile.

## Replay, failure lab and monitoring

Capture a run ID, sequence, revision, step or attempt ID, transition, duration, provider class, usage and error category. Replay ordered events to rebuild the UI. For execution regression tests, feed synthetic or specifically consented tool replies into adapters in isolation. Disable live sends and require an explicit live smoke test to spend provider credits.

The failure lab should pause the relay at the publish boundary, kill or pause a worker after a chosen checkpoint, inject provider timeouts and simulate connection drops. Run it on disposable services. Alert on old outbox rows, queue age, stuck or repeatedly expired claims, provider error rates, uncertain sends and budget exhaustion. Restrict console and export access. Redact private payloads and keep audio collection off by default.
