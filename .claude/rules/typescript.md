---
paths:
  - 'packages/**/*.ts'
  - 'apps/**/*.ts'
  - 'plugin/**/*.ts'
  - 'scripts/**/*.ts'
  - '.github/**/*.ts'
  - '*.ts'
  - 'types/**/*.ts'
---

<scope>

Every TypeScript file in the workspace follows these rules. Code that breaks one is wrong, whether or not a tool catches it. The [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html) applies as written wherever these rules say nothing.

Each rule names what enforces it:

- `[oxlint: rule]`: `.oxlintrc.json`. The format hook runs it on every edit, and prek and CI run it on every commit.
- `[tsc: option]`: `tsconfig.base.json`. Typecheck fails on a violation.
- `[package]`: the `exports` map, checked by publint and attw in CI.
- `[review]`: no tool checks it. Check it yourself before reporting work as done.

A suppression comment needs a reason on the same line, and the suppression hook asks the owner before adding one.

</scope>

<structure>

1. Export a package's public API only from its `src/index.ts`. Never deep-import another package. `[package]`
2. A factory returns an interface, as in `createRng(seed): Rng`. Never export the implementing class. `[review]`
3. The core package imports no Strudel, DOM or audio code. `[oxlint: eslint/no-restricted-imports]` `[tsc: lib]`
4. Every random choice comes from the track's `Rng`, forked per concern (`rng.fork('drums')`). Never call `Math.random`. `[oxlint: eslint/no-restricted-properties, sonarjs/pseudo-random]`
5. Name files in `snake_case.ts`, and group them by concern in a directory (`random/`, `rhythm/`). `[oxlint: unicorn/filename-case]` `[review]`
6. Import across directories with relative `.ts` paths, and across packages by package name. `[tsc: allowImportingTsExtensions]`
7. Use named exports only. `[oxlint: import/no-default-export]` (`vitest.config.ts` is exempt, because Vitest requires it.)
8. Keep imports acyclic. `[oxlint: import/no-cycle]`
9. Keep definitions (genres, instruments, kits, mixers) in immutable builders whose `build()` validates once and reports every problem together, as `docs/plan.md` specifies. `[review]`

</structure>

<types>

1. Make illegal states unrepresentable: use discriminated unions, literal types, `readonly` members and `NonEmptyArray<T>`, never a pile of optional or nullable fields. `[review]`
2. Use `null` for absence this code controls. Never write `undefined`, and convert a platform `undefined` at the boundary with `?? null` or `== null`. `[oxlint: eslint/no-undefined, unicorn/no-useless-undefined]`
3. Never assert a type with `as` (`as const` is allowed). Narrow `unknown` with a runtime check or a type guard. `[oxlint: typescript/consistent-type-assertions]`
4. Never use `any`, and never let an `any` from an untyped package flow onward. Type the boundary instead (see `types/strudel_pattern.d.ts`). `[oxlint: typescript/no-explicit-any, typescript/no-unsafe-*]`
5. Never use `@ts-ignore`, `@ts-expect-error` or `@ts-nocheck`. `[oxlint: typescript/ban-ts-comment]`
6. Never use the non-null assertion `!`. `[oxlint: typescript/no-non-null-assertion]`
7. Write object shapes as `interface`, with `readonly` members. `[oxlint: typescript/consistent-type-definitions]` `[review]` for `readonly`.
8. Use only erasable syntax: no enums, no namespaces, no parameter properties. `[tsc: erasableSyntaxOnly]` `[oxlint: typescript/no-namespace, typescript/parameter-properties]`
9. Give every exported function an explicit return type. `[tsc: isolatedDeclarations]`
10. Conditions are booleans. Never test a string, number or nullable value for truthiness. `[oxlint: typescript/strict-boolean-expressions]`
11. Handle every member of a union in a `switch`. `[oxlint: typescript/switch-exhaustiveness-check]`
12. Index access is possibly `undefined`, so handle it. `[tsc: noUncheckedIndexedAccess]`

</types>

<functions>

1. Write named functions as `function` declarations. Use arrow functions only for callbacks and for values with an explicit function type. `[oxlint: eslint/func-style]`
2. Never take more than two parameters. With more inputs, take one options object. `[oxlint: eslint/max-params]`
3. Never nest a call more than one deep inside another call. Name the intermediate value instead. `[oxlint: unicorn/max-nested-calls]`
4. Never pass a function reference to an array method. Write a callback that forwards its arguments. `[oxlint: unicorn/no-array-callback-reference]`
5. Stay inside the size caps: 300 lines per file, 25 statements per function, nesting depth 3, cognitive complexity 8, callbacks nested at most 3 deep. Split the code. Never raise a cap without the owner. `[oxlint: eslint/max-lines, eslint/max-statements, eslint/max-depth, sonarjs/cognitive-complexity, eslint/max-nested-callbacks]`
6. Name every number except -1, 0 and 1 as a constant. `[oxlint: typescript/no-magic-numbers]`
7. Never reassign a parameter. `[oxlint: eslint/no-param-reassign, sonarjs/no-parameter-reassignment]`
8. Brace every control statement, and leave a blank line after imports, declarations and blocks and before `return` and `throw`. `[oxlint: eslint/curly, @stylistic/padding-line-between-statements]`
9. Await every promise, or chain `.catch()` on it. `[oxlint: typescript/no-floating-promises]`
10. Extract a helper only when it names a real operation or removes real duplication. `[review]`

</functions>

<classes_and_errors>

1. Use a class only where it owns state or enforces an invariant. Inject its dependencies through the constructor, and keep real work out of the constructor. `[review]`
2. Never write static members, abstract classes, or inheritance other than `extends Error`. `[oxlint: unicorn/no-static-only-class]` `[review]`
3. Never write `public`. Mark a field that is never reassigned `readonly`. `[oxlint: typescript/explicit-member-accessibility, typescript/prefer-readonly]`
4. Throw only `Error` subclasses that declare `override readonly name`, and pass `{ cause }` when wrapping another error. `[oxlint: typescript/only-throw-error, unicorn/custom-error-definition]` `[review]` for `cause`.
5. Keep each `try` around only the call that can fail. Prefer `await call().catch(...)` to a `try` around an `await`. `[review]`

</classes_and_errors>

<comments>

1. A file has at most four comments, each a greppable tag such as `NOTE::` or `MIGRATE::`, with an optional URL. When code needs explaining, restructure it instead. `[review]`
2. Never leave `TODO` or `FIXME`. `[oxlint: sonarjs/todo-tag, sonarjs/fixme-tag]`
3. Write no docstrings. `[review]`

</comments>

<verification>

`bun run oxlint <file>` and `bun run typecheck` give a quick check. Before reporting work as done, run `make check` and show its output, then reread the `[review]` rules against your diff.

</verification>
