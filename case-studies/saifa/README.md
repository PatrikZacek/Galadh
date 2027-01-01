# SAIFA case study

SAIFA sends mobile robots between a stockroom and a production line. The founder built the first version, together with a control cabinet for the doors, in his first job. A worker loaded a crate and chose a destination. The robot left and SAIFA sent another one to take its place.

This case study uses a new version of the service, written in .NET, and a simulator. It is a demonstration on the founder's own project. It is not a deployment at a customer.

**[Open the interactive walkthrough](https://patrikzacek.github.io/Galadh/saifa/)**

## Release timeline, December 31, 2026 (UTC)

| Time | Event | Source |
|---|---|---|
| 12:05:01 | [Pull request #11](https://github.com/PatrikZacek/saifa-demo/pull/11) opened | GitHub |
| 12:06:31 | Accepted after 90 seconds. 17 requirements, 8 new and 9 reused | Engine record |
| 12:12:40 | Merged by a person | GitHub |
| 12:13:39 | Merge commit accepted. 17 requirements, 1 new and 16 reused | Engine record |
| 12:13:55 | Release 9 deployed and verified, 75 seconds after the merge | Engine record |
| 12:15:38 | [Pull request #12](https://github.com/PatrikZacek/saifa-demo/pull/12) opened, a deliberate regression | GitHub |
| 12:17:22 | Refused after 104 seconds. 1 of 22 fleet tests failed | Engine record |
| 12:17:56 | Closed without a merge. Release 9 kept running | GitHub |

Times are truncated to whole seconds. An early rehearsal note said 77 seconds for the deployment. The engine record gives 75, and this repository uses the record.

## Notes on the data

- The pull request and the release are separate stages. Their counts are never added together.
- Counts of requirements are not counts of tests. They do not say how many test runs were avoided.
- Test counts describe the two suites that ran, `fleet` and `api`.
- Portal images show the recorded evaluations. The four simulator images are a local reproduction from January 1, 2027, built from the public commits before and after the fix.
- The portal shows the release and its evidence. The time of the deployment check comes from the engine's delivery record.

Data: [saifa.json](../../results/saifa.json). Images: [screenshots](../../screenshots/index.json). Text of the walkthrough: [stories.json](stories.json).
