<picture><source media="(prefers-color-scheme: dark)" srcset="site/assets/logo.svg"><img src="site/assets/logo-light.svg" alt="Galadh" width="260"></picture>

**CI/CD for teams building with AI agents.**

AI agents can write code faster than teams can review it. Galadh identifies what each change affects, runs the builds and tests that need fresh results, and verifies the version it deploys.

Every release comes with an explanation.

We’re starting with .NET for our first pilots. Our goal is to help teams verify releases across the languages, frameworks, and build tools they use.

[**Walk through both pull requests**](https://patrikzacek.github.io/Galadh/saifa/) · [Experiments](https://patrikzacek.github.io/Galadh/experiments/) · [Pitch deck](https://patrikzacek.github.io/Galadh/pitch/) ([PDF](pitch/Galadh-Pitch-Deck.pdf)) · [Architecture](https://patrikzacek.github.io/Galadh/architecture/)

An agent changed one line. Should it ship? We introduced this mistake on purpose, and Galadh refused it:

![Galadh refuses pull request #12 and names the failed test. 17 requirements, 8 with new evidence, 9 with earlier results.](screenshots/pr12-decision.webp)

## What it does

Galadh finds a new commit, works out what it can affect, runs what is missing and decides against your release requirements. Earlier results are used again only when their inputs are still the same. Galadh is a CI/CD platform powered by the Incremental Assurance Engine, IAE. [How its two graphs work](architecture/README.md).

| | [Pull request #11](https://github.com/PatrikZacek/saifa-demo/pull/11), a fix | [Pull request #12](https://github.com/PatrikZacek/saifa-demo/pull/12), a deliberate regression |
|---|---|---|
| Can affect | 2 of 5 components | 2 of 5 components |
| Requirements | 8 new, 9 reused | 8 new, 9 reused |
| Decision | Accepted after 90 s | Refused after 104 s, one failed test named |
| Result | A person merged it. Release 9 was verified 75 s later | Closed. Release 9 kept running |

This was recorded on December 31, 2026 in a local demonstration on the founder's own .NET project, with a simulator. No customer pilot has started.

## What we measured

Four campaigns, 320 matched comparisons against two baselines that we wrote for this purpose. In the latest campaign the totals were lower than both baselines. Requests with nothing to run were slower, and the engine used more controller CPU. The first campaign, which the engine lost, is here too.

- [Latest campaign](experiments/governance-step-5.md), [step 5](experiments/step-5.md), [telemetry fix](experiments/telemetry-fix.md), [R6](experiments/r6.md)
- [Protocol and limits](benchmarks/protocol.md), [excluded runs](benchmarks/excluded-runs.md)
- [Data, schema and checksums](results/README.md)

These are historical, descriptive measurements from one computer. They are not a comparison with any commercial CI/CD product.

## Check and build it

You need [Node.js](https://nodejs.org/) 24 or newer. There are no packages to download.

```sh
npm ci
npm run verify    # recalculates every published total, exits with 1 on a difference
npm test          # also proves that damaged data is detected
npm run preview   # builds the site and serves it at http://127.0.0.1:4173/Galadh/
```

`npm run check` also opens the site in Chrome or Edge and tests it at four screen sizes. Every slide is measured twice, with the local font and with a wider one, because Linux often has a wider system font. Set `CHROME_PATH` if the browser is not found.

| To change | Edit | Then run |
|---|---|---|
| A capture | `screenshots/*.webp` and `screenshots/index.json` | `npm run screenshots` |
| An enlarged detail with callouts | `screenshots/details.json` | `npm run deck` |
| The design partner contact | `partner` in `site/config.mjs` | `npm run deck` |
| The walkthrough | `case-studies/saifa/stories.json` | `npm run preview` |
| The deck | `pitch/slides.mjs` | `npm run deck` |
| Published data | `results/` | `npm run manifest` and `npm run reports` |
| A new experiment | a report in `experiments/` and an entry in `site/pages/experiments.mjs` | `npm run reports` and `npm run check` |

Publishing is manual: run the **Publish site** workflow from `main`.

## What is not here

The engine and the portal are private. This repository contains explanations, images, published measurements and the code of this site. It does not grant a license to Galadh or its engine.

## License

The 11 experimental datasets named in [License.md](License.md) are available under CC BY 4.0. The site, tools, deck, screenshots and the recorded SAIFA demonstration have separate terms in the same file. All other rights are reserved.

## Become a design partner

Working prototype. Seeking first design partners.

Join our first .NET pilots. Start with one repository. Run Galadh alongside your current pipeline, compare decisions on the same commits, and choose one release to verify together. Write to [patrik.zacek@hotmail.com](mailto:patrik.zacek@hotmail.com).

For feedback about this project, [open an issue](https://github.com/PatrikZacek/Galadh/issues/new). Issues are public.
