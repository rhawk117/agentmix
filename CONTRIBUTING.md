# Contributing

1. Run `make sync` and `make hooks` once.
2. Read `.claude/rules/typescript.md` and `.claude/rules/testing.md`. Each rule names what enforces it; the ones marked review are on you.
3. Add dependencies with `bun add` in the workspace that uses them.
4. Commit with Conventional Commits, scoped to the workspace you changed, as in `feat(autogroove): add createGenre`.
5. Run `make check` and, after adding behavior, `make mutate`, then paste the outcome into the pull request template's Verification section.
