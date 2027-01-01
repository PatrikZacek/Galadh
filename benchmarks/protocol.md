# Measurement protocol

## The systems

| Name | What it is |
|---|---|
| **IAE** | The Incremental Assurance Engine, the part of Galadh that decides what has to be proven again. |
| **B0** | An optimized task runner. It selects affected work precisely and keeps task and output caches between runs. |
| **B1** | A conventional assurance layer on top of comparable execution. It adds policies, complete reports, reviews, vetoes, expiry and recovery. |

B0 and B1 were written for this comparison. They are not Jenkins, GitHub Actions, Azure DevOps or any other product, and the results say nothing about those products.

## The comparison

- Every campaign has two passes. Each pass has 40 matched pairs: 15 against B0 and 25 against B1.
- A pair is the same scenario, run by both systems on the same machine with the same limits. Two validators could run at the same time.
- An independent check compared the results of both systems after each run.
- Each scenario continues from the previous one, so the order matters. The 25 governance pairs consist of 20 in the source history and 5 in a separate history with events and expiry.

## Calculation

- Difference = IAE − baseline. Negative means IAE used less.
- Percentage = 100 × difference ÷ baseline. It is unavailable when the baseline is zero.
- Cumulative results come from sums of matched measurements at full precision. Percentages of rows are never averaged.
- Campaigns are never added together. Versions and build configurations differ.

## What the data cannot show

- Statistical significance, or a speedup on another repository or machine.
- A win over a commercial CI/CD product.
- Lower cloud costs. Controller CPU was higher for IAE in every published total of the latest campaign.
- Production readiness. The test repositories are small and everything ran on one computer.

## How to check it

Run `npm run verify`, or use the **Recalculate results** button on the [experiments page](https://patrikzacek.github.io/Galadh/experiments/). Both rebuild the totals from the published measurements. Running the engine again needs access to private code.

Definitions of all metrics are in [metrics.json](../results/metrics.json). Scenarios are in [scenarios.json](../results/scenarios.json).
