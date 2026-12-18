# autogroove

Procedural dance music that reacts to events you name. A Bun workspace with four members:

| Path                          | What it is                                                                       | License           |
| ----------------------------- | -------------------------------------------------------------------------------- | ----------------- |
| `packages/autogroove`         | The core: genres, tracks, stems, the reactive mixer. No audio, DOM or Strudel    | MIT               |
| `packages/autogroove-strudel` | The adapter that plays a track with Strudel                                      | AGPL-3.0-or-later |
| `apps/demo`                   | The browser demo, built with Bun's HTML bundler                                  | AGPL-3.0-or-later |
| `plugin`                      | The Claude Code plugin: manifest and hooks that log session events for the mixer | AGPL-3.0-or-later |

Only `autogroove` is published to npm. The others are private.

`docs/plan.md` is the roadmap: the API to build, what replaces what, the properties to test and the definition of done. Read the section for the area you are working on before starting.

## Reference prototype

`.ref/session-groove` holds the published Session groove prototype that this workspace replaces (git-ignored; its drum kits have no stated license). `make reference` serves it at <http://localhost:4173>. Its `index.html` holds the whole engine in one script, which is the place to read how a genre, a section or a sound worked before porting it. Port behavior, not code: the prototype predates every convention here.

## Commands

| Task                        | Command                             |
| --------------------------- | ----------------------------------- |
| Install exactly as locked   | `make sync`                         |
| Install the git hooks       | `make hooks`                        |
| Fix formatting              | `make format`                       |
| Lint (every prek lint hook) | `make lint`                         |
| Type-check every workspace  | `make typecheck`                    |
| Tests, standard tier        | `make test`                         |
| Tests, smoke or deep tier   | `make test-smoke`, `make test-deep` |
| Mutation tests (Stryker)    | `make mutate`                       |
| Build libraries and demo    | `make build`                        |
| Check the npm package       | `make package`                      |
| Validate the plugin         | `make validate`                     |
| Demo dev server             | `make demo`                         |
| Everything CI runs          | `make check`                        |

Vitest, Stryker and prek's hooks run on Node, at the version in `.node-version`; Bun installs, runs scripts and bundles.

`.claude/rules/typescript.md` and `.claude/rules/testing.md` are the code rules. Each rule names the tool that enforces it, or marks it for review.

## The plugin

`plugin/hooks/hooks.json` sends ten Claude Code events to `plugin/hooks/forward_event.ts`, which appends the matching mixer event (`prompt`, `tool-call`, `agent-spawned`, `compacting` and so on) to `events.jsonl` in the plugin's data directory. The map lives in `plugin/src/events.ts`. The mod that plays the music does not exist yet. Build and test it in Claude Code, where mods run: its tests end in `.test.ts`, and `claude plugin test` runs them.

## Rules

- Add or upgrade a package only with `bun add` in the workspace that uses it (`bun add -d` at the root for tooling). `bunfig.toml` pins exact versions and enforces a 14-day release cooldown. Never use npm, npx or yarn, and never edit `bun.lock` by hand.
- Commit with Conventional Commits, scoped to the workspace when one is affected: `feat(autogroove):`, `fix(autogroove-strudel):`, `feat(demo):`, `test:`, `ci:`, `docs:`, `chore:`.
- No em dashes in prose, docs or commit messages.
- Ask before editing the lint, format, type-check, test or hook configuration listed under `permissions.ask` in `.claude/settings.json`.

## Hooks

- Before an edit, `.claude/hooks/suppressions.sh` asks for permission when the edit adds a lint, type-check, format or coverage suppression.
- After an edit, `.claude/hooks/format.sh` runs Prettier, then oxlint (`.ts`) or markdownlint (`.md`) with fixes, and reports what it cannot fix.
- Before finishing, `.claude/hooks/stop_checks.sh` runs the prek lint hooks on changed files, and the smoke test tier when a `.ts` file changed, and reports failures.

## Verification

Before calling a change done, run `make check` and show its output. After adding behavior to a package, also run `make mutate` and kill the surviving mutants. For demo changes, load the page from `make demo` and confirm it has no console errors.
