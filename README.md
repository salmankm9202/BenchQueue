# BenchQueue · Dependency-aware test bench scheduling

**How can an engineering team allocate limited test benches when some test suites depend on earlier results?**

[Interactive demo](https://salmankm9202.github.io/BenchQueue.html) · [Algorithm](model.mjs) · [Sample input](sample.json) · [Tests](tests.mjs)

![Dependency-aware test bench scheduling dashboard](preview.png)

## Worked example

The fixture contains 24 synthetic tests with durations, prerequisites, fixture groups, priorities and deadlines. Three benches under the critical-path policy finish in 230 minutes with 85.8% execution utilization. The default 240-minute shift has no overtime.

## Explore the decision

1. Pin the default schedule. Switch from critical path to priority scheduling and compare the finish time.
2. Reduce the bench count to two and inspect overtime.
3. Select a timeline segment and increase its duration. Inspect the downstream start times and late tests in the manifest.

Use **Pin current baseline** before changing parameters. Each difference is the current metric minus the pinned metric. Export run saves both input and computed results. Import only trusts the inputs and recalculates the outputs. CSV export uses the visible rows.

## Engineering approach

A reverse topological pass computes each test’s longest downstream processing chain and rejects cycles. The planner selects a ready test by the chosen policy and evaluates each bench. Work begins after both the latest prerequisite and the previous bench task have finished, plus fixture changeover. The earliest projected finish wins. The lower bound is the maximum of the critical path and total work divided by bench count, rounded up.

The simple reverse traversal can take cubic time in the worst case of a long sparse chain. Scenarios are capped at 120 jobs. Tests verify dependency order, cycle rejection, one-bench workload and non-overlap including changeovers for both policy modes across six bench counts.

## Architecture

```mermaid
flowchart LR
    A[React scenario editor] --> B[Validation and domain model]
    B --> C[Metrics and detailed ledger]
    A --> D[Browser storage in demo]
    A --> E[Local Node.js API]
    E --> B
    E --> F[(SQLite history)]
```

[Editor.jsx](Editor.jsx) contains the domain-specific controls. [app.jsx](app.jsx) handles report comparisons, import, export and saved runs. [server.mjs](server.mjs) runs the same model on the server before storing the submitted scenario with a fresh result. The browser and server both call [model.mjs](model.mjs).

## Input and limits

Each job has a unique ID, duration, fixture group, priority from 1 to 5, due minute and an array of prerequisite IDs. Times are minutes from shift start. The shift is a reporting boundary and late execution remains visible.

The scheduler assumes interchangeable benches and non-preemptive jobs. It uses a heuristic and makes no optimality guarantee. No actual hardware or proprietary test definitions are accessed.

## Run locally

Use Node.js 24.10+ in the 24.x line with npm. From the repository root:

```bash
npm ci
npm run build
npm test
npm start
```

Open [localhost:3310](http://127.0.0.1:3310/). Set PORT to run multiple projects and DB_FILE to choose a different database. The hosted demo and standalone index.html use browser storage for up to 50 scenarios. The local root URL uses SQLite, listing the most recent 100 runs. No cloud account is required.

## API walkthrough

| Method | Path | Behavior |
|---|---|---|
| POST | /api/run | Evaluate an input without saving |
| POST | /api/history | Validate a named scenario, recompute it and return an ID |
| GET | /api/history | List recent IDs and labels |
| GET | /api/history/1 | Read the saved input and result |

From a second terminal:

```bash
node --input-type=module -e "import input from './sample.json' with {type:'json'}; console.log(JSON.stringify({input,label:'Baseline'}))" | \
  curl -i http://127.0.0.1:3310/api/history -H 'Content-Type: application/json' --data-binary @-
```

The server accepts JSON requests up to 150 KB and uses bound SQL parameters. It listens on loopback with no authentication. Keep it local and use non-sensitive data.
