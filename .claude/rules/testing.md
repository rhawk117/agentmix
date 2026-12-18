---
paths:
  - '**/tests/**/*.ts'
  - '.github/tests/**/*.ts'
  - 'plugin/tests/**/*.ts'
  - 'vitest.config.ts'
  - 'stryker.config.json'
---

<scope>

Every test file follows these rules, on top of `.claude/rules/typescript.md`. Each rule names what enforces it, using the same tags as that file. `[vitest]` means `vitest.config.ts`, which fails the run.

</scope>

<suite>

1. `vitest.config.ts` is the whole test configuration: projects, tags, tiers and the fast-check setup. Never add a second Vitest config or a setup file. `[review]`
2. Every test belongs to one of the projects in the table below. Tests mirror `src/` in a `tests/` directory and never sit beside source. `[vitest]` `[review]`
3. Plugin tests end in `.spec.ts`, because `claude plugin test` claims every `.test.ts` under `plugin/` for the mod's own tests. `[vitest]`
4. Import the code under test through the package's `src/index.ts`, so tests exercise the public API. `[review]`

| Project              | Root                          | Files                                                      |
| -------------------- | ----------------------------- | ---------------------------------------------------------- |
| `autogroove`         | `packages/autogroove`         | `tests/**/*.test.ts`                                       |
| `autogroove-strudel` | `packages/autogroove-strudel` | `tests/**/*.test.ts`                                       |
| `plugin`             | `plugin`                      | `tests/**/*.spec.ts`                                       |
| `tooling`            | repository root               | `.github/tests/**/*.test.ts`, `scripts/tests/**/*.test.ts` |

</suite>

<tags_and_tiers>

1. Every `describe` carries exactly one area tag (`random`, `rhythm`, `theory`, `melody`, `genre`, `track`, `mixer`, `samples`, `adapter`, `plugin`, `scripts`) and one kind tag (`unit`, `property`, `golden`). Add `slow` when one run takes over a second. A tag missing from `vitest.config.ts` fails the run and the typecheck. `[vitest: strictTags]` `[tsc: TestTags]` `[review]` for one of each.
2. Never set `numRuns` or a time limit in a test. `AUTOGROOVE_TIER` sizes every property: `smoke` 25 runs and skips `slow`, `standard` 200, `deep` 5,000. `[review]`
3. To replay a whole run, set `AUTOGROOVE_SEED`. To replay one failure, pass the printed `seed` and `path` to that property, as in `test.prop([stepGrid()], { seed: 1234, path: '0:1' })`, and remove them once it passes. `[review]`

</tags_and_tiers>

<writing_tests>

1. Write a property with `test.prop` from `@fast-check/vitest` whenever the behavior holds across an input space: determinism by seed, ranges, permutations, round trips. `[review]`
2. Build arbitraries in `tests/support/arbitraries.ts` and name them for what they generate (`stepGrid()`). `[review]`
3. Write example tables as `test.each(cases)('rejects $name', ...)` over objects with named fields. `[review]`
4. Assert a whole value with one `toEqual`. For a thrown error, assert its `name` and `message` with `catchError` from `tests/support/errors.ts`. `[review]`
5. Never assert on private members or call counts. Assert on returned or observable results. `[review]`
6. Pass fakes in through parameters, typed as the real interface (a port such as `RunPort`). Never cast a partial fake. `[oxlint: typescript/consistent-type-assertions]`
7. Create mutable state inside the test or a helper it calls, never shared at module level. `[review]`
8. Name the unit in `describe`, and state the behavior in `test` in the present tense. `[oxlint: sonarjs/no-empty-test-title, sonarjs/no-duplicate-test-title]`
9. Never skip or focus a test in a commit. `[oxlint: sonarjs/no-skipped-tests, sonarjs/no-exclusive-tests]`
10. Unit tests never start processes or touch the network. Tests of shell scripts and hooks live in the `tooling` project and run the script through `.github/tests/support/script_harness.ts` with a fake `gh` on `PATH`. `[review]`

</writing_tests>

<mutation_testing>

1. Stryker (`stryker.config.json`) mutates every package's `src/`. Pull requests run it incrementally against the nightly baseline. The nightly run mutates everything and opens a tracking issue when the score falls below the `break` threshold. `[ci]`
2. A surviving mutant means a missing test. Write the test. Never raise `ignorePatterns`, lower a threshold, or add a `Stryker disable` without the owner. A disable needs a reason on the same line and a matching `Stryker restore`. `[review]`
3. Run `bun run mutate` locally after adding behavior, and read `reports/mutation/mutation.html` for survivors. `[review]`

</mutation_testing>

<verification>

Before finishing a change to a test, run `bun run test`. Then break the behavior the new test names once, by reverting or altering it, and check that the test fails.

</verification>
