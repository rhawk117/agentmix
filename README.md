# agentmix

Procedural dance music that reacts to events you name. Give it a genre and a seed and it writes a track; bind your own events (`prompt`, `tool-call`, `compacting`, anything) to reactions such as build-ups, fills and muffles, and the mixer steers the music as they fire.

This repository is the TypeScript rebuild of the Session groove prototype. `docs/plan.md` describes the API and what is left to build.

| Workspace                   | Purpose                                         | License           |
| --------------------------- | ----------------------------------------------- | ----------------- |
| `packages/agentmix`         | Generator and reactive mixer, backend-neutral   | Apache-2.0        |
| `packages/agentmix-strudel` | Plays tracks with [Strudel](https://strudel.cc) | AGPL-3.0-or-later |
| `apps/demo`                 | Browser demo                                    | AGPL-3.0-or-later |
| `plugin`                    | Claude Code plugin that logs session events     | Apache-2.0        |

## Requirements

- [Bun](https://bun.sh) at the version in `package.json`'s `packageManager` field
- Node.js at the version in `.node-version`, which runs Vitest and the git hooks
- Python 3, for the shell and workflow hooks prek installs and for `make reference`

## Getting started

```sh
make sync      # install exactly as locked
make hooks     # install the prek git hooks
make check     # lint, type-check, test and build
make demo      # start the demo dev server
```

`make help` lists every target.

## Testing

`vitest.config.ts` holds the whole suite: one project per package, plus `plugin` and `tooling` (CI scripts and Claude Code hooks). Most tests are fast-check properties. `AGENTMIX_TIER` sets how hard each property works: `make test-smoke` (25 runs per property, skips slow tests), `make test` (200) and `make test-deep` (5,000). `AGENTMIX_SEED` fixes the seed for a whole run. Every test is tagged by area and kind, so `bun run test -- --tags-filter='rhythm && property'` runs a slice.

`make mutate` runs Stryker over every package's source. CI runs the standard tier and incremental mutation testing on every pull request, and the deep tier and a full mutation run nightly. A nightly failure opens one tracking issue, which closes itself when the run passes again.

## Releasing

Run the Release workflow from `main` with a patch, minor or major bump. It verifies with the full CI, bumps `packages/agentmix/package.json`, builds and checks the package, publishes to npm with provenance through trusted publishing, then pushes the release commit and the `agentmix/vX.Y.Z` tag and creates the GitHub release with an SBOM attached.

Before the first release:

1. Publish `agentmix` once by hand (`npm publish` from `packages/agentmix`), since npm only lets you configure trusted publishing for a package that exists.
2. On npmjs.com, add this repository's `release.yml` workflow and the `release` environment as the package's trusted publisher.
3. Create a `release` environment in the repository settings, limited to `main`.

## Reference prototype

The original Session groove artifact lives in `.ref/session-groove`, outside version control. `make reference` serves it at <http://localhost:4173>.
