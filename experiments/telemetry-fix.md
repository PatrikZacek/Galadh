# Telemetry fix, September 27, 2026

**Question.** Do the results hold after changes to telemetry, storage and the client?

## Setup

The client sent capture and request in one step and polled for progress. The build was still Debug. Both passes started with empty databases, storage and caches. Requests arrived one after another, and two validators could run at the same time.

<!-- data:tests campaign=telemetry-fix -->
Each pass ran 327 product tests and 12 B1 tests, all passed. The second pass repeated the same tests.
<!-- /data -->

**Baselines.** B0 is an optimized task runner with affected selection and persistent caching. B1 adds conventional governance: policies, reviews, vetoes and expiry. Neither of them is a commercial product. See the [protocol](../benchmarks/protocol.md).

**What is measured.** Fixed-P1 measures the time until all machine reports are available. Governance measures the time until the final decision or the consumed approval. It leaves out the scripted reviewer delay and includes timer waits.

## Result

The cumulative fixed-P1 time was slightly lower than B0 in both passes. Against B1 the result was mixed: lower in the first pass and higher in the second.

<!-- data:totals campaign=telemetry-fix -->
| Comparison | Pairs | IAE (s) | Baseline (s) | Difference (s) | Difference |
|---|---:|---:|---:|---:|---:|
| Fixed-P1 against B0, pass 1 | 15 | 294.99 | 308.67 | −13.69 | −4.43% |
| Fixed-P1 against B0, pass 2 | 15 | 316.58 | 321.09 | −4.51 | −1.40% |
| Governance against B1, pass 1 | 25 | 399.72 | 428.07 | −28.35 | −6.62% |
| Governance against B1, pass 2 | 25 | 431.56 | 422.44 | +9.12 | +2.16% |
<!-- /data -->

Differences are IAE minus baseline, so a negative number means that IAE took less time.

## Cost

<!-- data:cost campaign=telemetry-fix -->
| Comparison | Validators run, IAE / baseline | Controller CPU, IAE (s) | Controller CPU, baseline (s) |
|---|---:|---:|---:|
| Fixed-P1 against B0, pass 1 | 57 / 57 | 42.78 | 3.03 |
| Fixed-P1 against B0, pass 2 | 57 / 57 | 42.75 | 2.97 |
| Governance against B1, pass 1 | 61 / 61 | 94.77 | 70.36 |
| Governance against B1, pass 2 | 61 / 61 | 95.25 | 70.63 |
<!-- /data -->

The engine did not run fewer validators than the baselines.

## Where IAE was slower

<!-- data:slower campaign=telemetry-fix -->
- **Fixed-P1 against B0.** Slower in both passes: `cold` (first run with an empty history), `reporting` (a change in one component), `shared` (a change in a shared component), `sdk` (the sdk configuration changed), `discovery` (a test project and test cases were added), `image` (another container image). Slower in one pass: `package` (the content of a package changed).
- **Governance against B1, source history.** Slower in both passes: `cold` (first run with an empty history), `warm` (the same request again), `shared` (a change in a shared component), `package` (the content of a package changed), `discovery` (a test project and test cases were added), `discovery-warm` (the same request after adding tests), `p2-positive` (a stricter policy, stored report passes), `p2-adverse` (a stricter policy, stored report fails), `veto` (a person vetoes the change), `withdraw` (the veto is withdrawn). Slower in one pass: `reporting` (a change in one component), `sdk` (the sdk configuration changed), `runtime` (the test runtime changed), `image` (another container image).
- **Governance against B1, events and expiry.** Slower in both passes: `cold` (first run with an empty history), `timer` (evidence becomes too old). Slower in one pass: none.
<!-- /data -->

## Limits

- The original measurement files of this campaign are no longer available. Its values come from the archived summary. For the other three campaigns we compared the summary with the original files, 5,040 pairs of values, and found no difference.
- Differences this small can come from the machine.
- One machine, small test repositories and a fixed order of runs. These are descriptive measurements. They do not show statistical significance or a general speedup.
- `cold` means an empty application history. Services, container images and packages were already prepared.
- Controller CPU covers the controlling process only. It leaves out the database, workers and validators.

Runs that failed or were stopped are left out completely. They are listed in [excluded runs](../benchmarks/excluded-runs.md).

**Data.** [observations.csv](../results/observations.csv), [observations.json](../results/observations.json), rows with campaign `telemetry-fix`.
