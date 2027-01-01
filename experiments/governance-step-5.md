# Governance step 5, September 29, 2026

**Question.** Do the results repeat after the governance changes, and where is the engine still slower?

## Setup

The setup was the same as in step 5, with a Release build and the governance changes of September 29. Both passes started with empty databases, storage and caches. Requests arrived one after another, and two validators could run at the same time.

<!-- data:tests campaign=governance-step-5 -->
Each pass ran 397 product tests and 12 B1 tests, all passed. The second pass repeated the same tests.
<!-- /data -->

**Baselines.** B0 is an optimized task runner with affected selection and persistent caching. B1 adds conventional governance: policies, reviews, vetoes and expiry. Neither of them is a commercial product. See the [protocol](../benchmarks/protocol.md).

**What is measured.** Fixed-P1 measures the time until all machine reports are available. Governance measures the time until the final decision or the consumed approval. It leaves out the scripted reviewer delay and includes timer waits.

## Result

The cumulative time was lower than both baselines in both passes, with the same number of validators. Requests with nothing to run stayed slower than B1 by 1.0 to 1.5 seconds each.

<!-- data:totals campaign=governance-step-5 -->
| Comparison | Pairs | IAE (s) | Baseline (s) | Difference (s) | Difference |
|---|---:|---:|---:|---:|---:|
| Fixed-P1 against B0, pass 1 | 15 | 243.12 | 327.87 | −84.75 | −25.85% |
| Fixed-P1 against B0, pass 2 | 15 | 236.24 | 335.11 | −98.87 | −29.50% |
| Governance against B1, pass 1 | 25 | 323.39 | 474.13 | −150.74 | −31.79% |
| Governance against B1, pass 2 | 25 | 335.74 | 457.28 | −121.54 | −26.58% |
<!-- /data -->

Differences are IAE minus baseline, so a negative number means that IAE took less time.

## Cost

<!-- data:cost campaign=governance-step-5 -->
| Comparison | Validators run, IAE / baseline | Controller CPU, IAE (s) | Controller CPU, baseline (s) |
|---|---:|---:|---:|
| Fixed-P1 against B0, pass 1 | 57 / 57 | 42.98 | 3.02 |
| Fixed-P1 against B0, pass 2 | 57 / 57 | 43.06 | 3.11 |
| Governance against B1, pass 1 | 61 / 61 | 74.66 | 65.67 |
| Governance against B1, pass 2 | 61 / 61 | 73.38 | 65.50 |
<!-- /data -->

The engine did not run fewer validators than the baselines.

## Where IAE was slower

<!-- data:slower campaign=governance-step-5 -->
- **Fixed-P1 against B0.** Slower in both passes: `image` (another container image). Slower in one pass: `cold` (first run with an empty history).
- **Governance against B1, source history.** Slower in both passes: `warm` (the same request again), `discovery-warm` (the same request after adding tests), `p2-positive` (a stricter policy, stored report passes), `p2-adverse` (a stricter policy, stored report fails), `image` (another container image), `veto` (a person vetoes the change), `withdraw` (the veto is withdrawn). Slower in one pass: `shared` (a change in a shared component), `package` (the content of a package changed).
- **Governance against B1, events and expiry.** Slower in both passes: `timer` (evidence becomes too old). Slower in one pass: none.
<!-- /data -->

## Limits

- The cumulative time includes long scenarios, which dominate the sum. A team that mostly repeats unchanged requests would see the slower cases more often.
- One machine, small test repositories and a fixed order of runs. These are descriptive measurements. They do not show statistical significance or a general speedup.
- `cold` means an empty application history. Services, container images and packages were already prepared.
- Controller CPU covers the controlling process only. It leaves out the database, workers and validators.

Runs that failed or were stopped are left out completely. They are listed in [excluded runs](../benchmarks/excluded-runs.md).

**Data.** [observations.csv](../results/observations.csv), [observations.json](../results/observations.json), rows with campaign `governance-step-5`.
