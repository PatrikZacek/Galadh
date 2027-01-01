# Recovery

**Question.** Does the system keep a correct state when something stops in the middle?

Six scenarios ran once in each of the eight passes. That makes 48 executions of six scenarios, not 48 different cases.

<!-- data:recovery -->
| Scenario | Expected behavior | Observed |
|---|---|---|
| Engine restart with stored results | The engine keeps stored results, reviews and vetoes, and does not invent new evidence. | as expected in 8 of 8 runs |
| Restart while a check is running | The engine finds the running check again and does not start a duplicate. | as expected in 8 of 8 runs |
| Retry after a confirmed failure | A retry starts only after the failed attempt is confirmed as finished. | as expected in 8 of 8 runs |
| Attempt with an unknown outcome | The engine refuses to approve the change while the outcome is unknown. | as expected in 8 of 8 runs |
| Recovery of the comparison system B1 | B1 passes its own recovery checks, so the comparison is against a working system. | as expected in 8 of 8 runs |
| Saved progress from a compatible version | Saved progress is accepted when it is compatible and refused when it is not. | as expected in 8 of 8 runs |
<!-- /data -->

For an attempt with an unknown outcome, the expected behavior is a refusal. A system that approves everything would fail this test.

## Limits

- These are prepared situations on one machine. They are not evidence of production reliability.
- During development other attempts failed. See [excluded runs](../benchmarks/excluded-runs.md).

**Data.** [recovery.json](../results/recovery.json), [campaigns.json](../results/campaigns.json)
