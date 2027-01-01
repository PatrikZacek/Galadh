# Excluded runs

We stopped or invalidated 18 attempts during this work and replaced three more before they ran. Their measurements are not part of any total in this repository. We list them because leaving them out silently would make the work look smoother than it was.

<!-- data:excluded -->
| Date | Kind | Status | Reason |
|---|---|---|---|
| 2026-09-20 | early full-campaign attempt | stopped and excluded | The test runtime was not prepared before the run. |
| 2026-09-20 | early full-campaign attempt | stopped and excluded | The engine could not bound the clock error. |
| 2026-09-20 | early full-campaign attempt | stopped and excluded | After a restart the test runtime pointed at the wrong prepared copy. |
| 2026-09-20 | early full-campaign attempt | stopped and excluded | The B1 recovery test could not reach its starting state. |
| 2026-09-20 | full campaign | stopped and excluded | A required contract observation was missing from the collected results. |
| 2026-09-27 | full campaign | stopped and excluded | Windows denied a directory move during staging, and the change stayed uncertain. |
| 2026-09-27 | full campaign | stopped and excluded | An empty telemetry file from a later test appeared among the measured files. |
| 2026-09-27 | full campaign | stopped and excluded | Stored content was unavailable. The original I/O error was not kept. |
| 2026-09-27 | full campaign | stopped and excluded | Two processes opened the same stored file at once. |
| 2026-09-27 | full campaign | stopped and excluded | Two processes opened the same stored file during verification. |
| 2026-09-28 | full campaign | stopped and excluded | A long request was interrupted during a recovery test. |
| 2026-09-28 | full campaign | stopped and excluded | Windows stepped the system clock, which invalidated the time limits. |
| 2026-09-28 | diagnostic or optimization study | stopped and excluded | The record of the build that ran did not match the expected build. |
| 2026-09-28 | diagnostic or optimization study | stopped and excluded | A required local tool could not be opened. |
| 2026-09-29 | diagnostic or optimization study | stopped and excluded | The measurement script lost its state when a service restarted. |
| 2026-09-29 | diagnostic or optimization study | superseded before it ran | Replaced before it ran by a reliability fix. |
| 2026-09-29 | diagnostic or optimization study | stopped and excluded | The local database process crashed, so the whole paired series was excluded. |
| 2026-09-29 | diagnostic or optimization study | stopped and excluded | A result file was read while it was being written, so the whole series was excluded. |
| 2026-09-29 | diagnostic or optimization study | stopped and excluded | The measurement script exhausted local network ports, so the whole series was excluded. |
| 2026-09-29 | full campaign | superseded before it ran | Replaced before it ran by a reliability fix. |
| 2026-09-29 | full campaign | superseded before it ran | Replaced before it ran by a repair of the measurement script. |
<!-- /data -->

**Data.** [excluded-runs.json](../results/excluded-runs.json)
