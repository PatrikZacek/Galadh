# Step 5, September 28, 2026

**Question.** What changes with a Release build, a client-side capture cache and fewer repeated requests?

## Setup

The build was Release. The client kept a private capture cache of up to 256 MiB for seven days, waited for completion and repeated the proposal only after a new review. Both passes started with empty databases, storage and caches. Requests arrived one after another, and two validators could run at the same time.

<!-- data:tests campaign=step-5 -->
Each pass ran 379 product tests and 12 B1 tests, all passed. The second pass repeated the same tests.
<!-- /data -->

**Baselines.** B0 is an optimized task runner with affected selection and persistent caching. B1 adds conventional governance: policies, reviews, vetoes and expiry. Neither of them is a commercial product. See the [protocol](../benchmarks/protocol.md).

**What is measured.** Fixed-P1 measures the time until all machine reports are available. Governance measures the time until the final decision or the consumed approval. It leaves out the scripted reviewer delay and includes timer waits.

## Result

The cumulative time was lower than both baselines in both passes. Several short requests stayed slower than B1.

<!-- data:totals campaign=step-5 -->
| Comparison | Pairs | IAE (s) | Baseline (s) | Difference (s) | Difference |
|---|---:|---:|---:|---:|---:|
| Fixed-P1 against B0, pass 1 | 15 | 259.63 | 348.12 | −88.49 | −25.42% |
| Fixed-P1 against B0, pass 2 | 15 | 238.99 | 343.62 | −104.63 | −30.45% |
| Governance against B1, pass 1 | 25 | 338.38 | 453.81 | −115.43 | −25.44% |
| Governance against B1, pass 2 | 25 | 343.97 | 456.41 | −112.44 | −24.64% |
<!-- /data -->

Differences are IAE minus baseline, so a negative number means that IAE took less time.

## Cost

<!-- data:cost campaign=step-5 -->
| Comparison | Validators run, IAE / baseline | Controller CPU, IAE (s) | Controller CPU, baseline (s) |
|---|---:|---:|---:|
| Fixed-P1 against B0, pass 1 | 57 / 57 | 43.20 | 2.95 |
| Fixed-P1 against B0, pass 2 | 57 / 57 | 42.11 | 2.88 |
| Governance against B1, pass 1 | 61 / 61 | 76.20 | 66.38 |
| Governance against B1, pass 2 | 61 / 61 | 76.13 | 66.44 |
<!-- /data -->

The engine did not run fewer validators than the baselines.

## Where IAE was slower

<!-- data:slower campaign=step-5 -->
- **Fixed-P1 against B0.** Slower in both passes: `image` (another container image). Slower in one pass: `discovery` (a test project and test cases were added).
- **Governance against B1, source history.** Slower in both passes: `warm` (the same request again), `discovery-warm` (the same request after adding tests), `p2-positive` (a stricter policy, stored report passes), `p2-adverse` (a stricter policy, stored report fails), `veto` (a person vetoes the change), `withdraw` (the veto is withdrawn). Slower in one pass: `cold` (first run with an empty history), `reporting` (a change in one component), `shared` (a change in a shared component), `package` (the content of a package changed).
- **Governance against B1, events and expiry.** Slower in both passes: `timer` (evidence becomes too old). Slower in one pass: none.
<!-- /data -->

## Limits

- Several things changed at once since the previous campaign, including the build configuration. The campaign cannot say which change had which effect.
- One machine, small test repositories and a fixed order of runs. These are descriptive measurements. They do not show statistical significance or a general speedup.
- `cold` means an empty application history. Services, container images and packages were already prepared.
- Controller CPU covers the controlling process only. It leaves out the database, workers and validators.

Runs that failed or were stopped are left out completely. They are listed in [excluded runs](../benchmarks/excluded-runs.md).

**Data.** [observations.csv](../results/observations.csv), [observations.json](../results/observations.json), rows with campaign `step-5`.
