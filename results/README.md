# Published data

| File | Content |
|---|---|
| [observations.json](observations.json), [observations.csv](observations.csv) | 320 matched pairs with 11 metrics each, at original precision |
| [reference.json](reference.json) | Archived totals, used to check the calculation |
| [campaigns.json](campaigns.json) | Date, build configuration, client settings, test counts and recovery results of each pass |
| [metrics.json](metrics.json), [scenarios.json](scenarios.json) | Definitions and units, names of scenarios |
| [history-scaling.json](history-scaling.json), [allocations.json](allocations.json), [optimization-studies.json](optimization-studies.json) | Separate optimization studies |
| [recovery.json](recovery.json), [excluded-runs.json](excluded-runs.json) | Expected behavior in recovery tests, attempts that are in no total |
| [saifa.json](saifa.json) | The SAIFA demonstration: steps, requirements and times |
| [manifest.json](manifest.json) | Size, row count and SHA-256 of each file |

The experimental datasets are available under CC BY 4.0. That license does not cover `saifa.json`, `manifest.json` or this README. [License.md](../License.md) names every covered file and gives a suggested credit.

## Fields of an observation

| Field | Meaning |
|---|---|
| `id` | `campaign/pass/track/history/scenario`, unique |
| `campaign`, `date`, `pass` | Where the pair was measured |
| `track`, `comparator` | `fixed-p1` against B0, or `governance` against B1 |
| `history`, `scenario` | The sequence of steps and the step |
| `eligible` | Whether the pair belongs to the totals. It is true for all published pairs. Invalid runs were excluded as a whole |
| `source` | Whether the value was also compared with the original measurement file |
| `metrics.<name>` | `iae` and `baseline`, or `unavailable` with a reason |

## Where the data comes from

The values were selected from an archived private summary dated October 1, 2026. For three of the four campaigns, 5,040 pairs of values were also compared with the original measurement files and no difference was found. The original files of `telemetry-fix` are no longer available, so its 1,680 pairs of values rely on the summary alone.

The older private verification script could not finish, because some files of excluded runs had been deleted from a temporary folder. This repository has its own verifier, which needs only the files listed here.

Times are milliseconds and sizes are bytes. Differences are IAE minus baseline.
