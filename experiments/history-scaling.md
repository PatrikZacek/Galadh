# O6: how the history affects one request

**Question.** Does a request read more from the database when the history of completed changes grows?

**Setup.** A separate test, not one of the four campaigns. The same target request ran against prepared histories with 10, 100 and 1,000 completed changes, before and after the optimization. Both versions returned the same results in the same order.

## Result

<!-- data:scaling -->
| Completed changes in the history | Commands before | Commands after | Rows before | Rows after |
|---|---:|---:|---:|---:|
| 10 | 32 | 9 | 80 | 9 |
| 100 | 212 | 9 | 710 | 9 |
| 1,000 | 2,012 | 9 | 7,010 | 9 |
<!-- /data -->

## Limits

- The numbers are commands and rows seen by the application for one target request. They are not time, and they are not the work inside the database server.
- Nothing is known beyond 1,000 completed changes. The chart does not extrapolate.
- The starting cost of the engine and database maintenance are not included.

**Data.** [history-scaling.json](../results/history-scaling.json)
