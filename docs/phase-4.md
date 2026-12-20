# Step 4.1 — Two workers, one queue

Use Node 24, Docker Desktop and the existing VoxRun environment. On a fresh checkout run `npm ci` and `node scripts/setup-env.mjs` once.

## Repeat the controlled experiment

```powershell
docker compose up -d --wait db
npm test
```

Find the line beginning with `Independent progress`. The dispatch test starts two copies of the real worker in different Node processes. Both use the same isolated Redis queue and PostgreSQL database.

1. The test posts request A and locks only its database row before starting the relay.
2. Whichever worker takes A waits for that lock. Each worker has one job slot.
3. The test posts B and checks that the other process finishes B while A is pending.
4. Releasing the lock lets A finish. The test checks five completed step rows per run and one committed attempt per row.

The lock is a test fixture. It makes overlap observable even when the simulated handlers finish very quickly.

## Run the processes yourself

Start each command in its own terminal, in order. This uses your regular local database and can process existing pending runs.

| Terminal | Command |
| --- | --- |
| 1 | `docker compose up -d --wait db redis` then `npm start` |
| 2 | `npm run relay` |
| 3 | `npm run worker` |
| 4 | `npm run worker` |

Look for two different process numbers in the worker terminals. In another PowerShell window, submit two independent requests.

```powershell
foreach ($topic in 'Solar energy', 'Battery recycling') {
  $body = @{ topic = $topic } | ConvertTo-Json
  Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/runs -ContentType application/json -Body $body
}
```

Match each returned run ID to the worker logs. A fast worker can take both requests in a manual run. Queue scheduling does not guarantee alternating workers. Stop each Node process with Ctrl+C.

Process numbers are local diagnostics. They can be reused after restart. This experiment covers independent runs on one machine. It does not prove safe takeover of a delayed worker's in-flight work.
