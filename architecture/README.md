# How Galadh works

Galadh is a CI/CD platform powered by the Incremental Assurance Engine, IAE. It covers the whole path from a code change to a verified deployment, and the engine decides what has to be proven again on the way. This page explains the ideas. It does not describe the private code.

## From a commit to a running version

<!-- pipeline -->

A person stays in control of the merge. Galadh evaluates the pull request before the merge and the merge commit after it, as two separate decisions.

## Two graphs

What can this change reach? The **influence graph** answers that. It contains files, packages, components and settings, and it follows how they depend on each other.

What does a release need? The **assurance graph** answers that. It connects each release requirement to the evidence that supports it. The demonstration has 17 requirements.

Between the two sits the **execution plan**. It contains only the work that is needed to get missing evidence. The example is [pull request #12](https://github.com/PatrikZacek/saifa-demo/pull/12), a mistake we introduced on purpose.

<!-- graph -->

The edit in `SparePolicy.cs` is in `fleet`, and `api` uses `fleet`. These two components have eight requirements, and all eight need fresh evidence. The other nine requirements belong to `arcl`, `bridge` and `modbus`. Nothing that changed can influence them, so their results from December 21 are still valid.

## One failed test, followed to the decision

1. The test `Spare_must_still_be_docked_when_the_delay_ends` expects that a robot without a connection is not available. With the shorter line it counts as available, and the test fails.
2. It is one of 22 test cases in the step that runs the tests of `fleet`. The step fails.
3. The step is evidence for the requirement “Unit test member complete” of `fleet`. The requirement is contradicted.
4. “Unit tests complete” of `fleet` needs that member, so it is contradicted too.
5. Two of 17 requirements are contradicted. Galadh refuses the change.

[See this test in the walkthrough](https://patrikzacek.github.io/Galadh/saifa/#reject-3).

[Pull request #11](https://github.com/PatrikZacek/saifa-demo/pull/11) reached the same two components and had the same split, eight new and nine reused. All its checks passed, so it was accepted. The founder merged it, and Galadh deployed release 9 and checked the installed version.

Three things are easy to confuse. A **requirement** is a statement about the release. A **step** is a unit of work, such as a build. A **test case** is one check inside a step.

## All 17 requirements of pull request #12

<!-- requirements -->

## The same questions in another stack

The questions do not depend on .NET. The inputs that answer them do. This is how SAIFA answers them today:

| Question in every stack | What the toolchain has to supply | In SAIFA, with .NET |
|---|---|---|
| What changed, and what can it reach? | Dependency discovery | Project references and NuGet lock files. `api` references `fleet` |
| Which evidence still applies? | The inputs of each earlier result | Nothing that `arcl`, `bridge` or `modbus` depends on changed |
| What must run? | Build commands and test results | .NET builds, and xUnit results for each test case |
| What was deployed? | Packaging, and a way to read the installed version | The service package in a local container |

Planned: support for other languages, frameworks and build tools. Each one needs its own way to supply these inputs. Only .NET works today.

## Rules that do not bend

- A missing or unknown result never counts as a pass.
- A reused result keeps its original date and origin.
- One contradicted requirement is enough to refuse a change.
- A release is tied to one exact commit and its evidence.
- A deployment is not finished until the running version was checked.

## Words we use

| Word | Meaning |
|---|---|
| Requirement | Something that has to be true before a release. The product also calls it an obligation. |
| Evidence | The recorded result of a build, test or check, with everything it depended on. |
| New evidence | Evidence produced for the change that is being evaluated. |
| Reused evidence | Earlier evidence whose inputs are still the same. |
| Supported | The evidence confirms the requirement. |
| Contradicted | The evidence shows that the requirement is not met. |
| Open | There is no valid evidence yet. |
| Release | An accepted version with a number, an exact commit and its evidence. |

## Implemented and planned

Implemented today, on one computer: observing GitHub, impact analysis, planning, running .NET builds and tests in containers, reuse, decisions, releases, deployment to a local container, verification and a read-only portal.

Planned: webhooks, a GitHub status check that can block a merge, more deployment targets, other languages, frameworks and build tools, and hosted operation. None of these is enabled in the demonstration.
