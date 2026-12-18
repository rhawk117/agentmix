# agentmix: plan

Turn the Session groove prototype into a Bun workspace: a library package (`packages/agentmix`) that reads like library code, and the browser demo as a separate workspace that consumes it.

## Decisions (settled)

1. **Split core and adapter, because Strudel is AGPL-3.0-or-later.**
   - `packages/agentmix` is the generator: pure TypeScript, no Strudel, no audio, outputting a backend-neutral score. It is Apache-2.0.
   - `packages/agentmix-strudel` is the thin adapter that turns the score into Strudel patterns. It is AGPL, because it builds on Strudel.
   - Everything else we own outright, including the Claude Code plugin, is Apache-2.0.
2. **Bun for install, scripts and bundling; Vitest runs on Node.** Node is pinned to the current LTS line, Node 26 'Lithium' (26.15.0, released 2026-12-09), through `.node-version` and `engines.node: ">=26.15.0"`. Vitest needs Node 22.12 or later, and running it on Bun's runtime has open bugs (bun#4145, vitest#8232).
3. **The favorite (seed 0l2hz3) becomes a named preset.** It's "Warehouse techno: 0l2hz3": Ab minor, 128 bpm, XR10 kit, 52% swing, verse Abm7 Abm7 Abm7 Bmaj7, chorus Abm7 Emaj7, a one-bar bell hook with a fixed rhythm, and dotted-eighth stab delay. It's built by the new engine from that recipe, not replayed from the old snapshot.
4. **The drum kits ship in the demo only.** They have no stated license, so they live in `apps/demo/public/kits` with a credits note and stay out of every package. The demo defines them with the same `createKit` builder users get, so replacing them before a public release is a data change, not a code change.
5. **Users can control stems and bring their own samples.** Per-stem faders, mute/solo, lock, bus faders and a max-stems cap are on the mixer. Kits, pitched instruments and one-shot FX can be built from user samples given as URLs or in-memory bytes. Loops are not built now, but the sound model leaves room for them (see "Room for loops").

## Status

The workspace, tooling, hooks, CI, mutation testing, the npm release flow and the Claude Code plugin's manifest and event hooks are in place, along with three seed modules that exercise every tool end to end: `createRng` and `steps` in the core, and `stepsToPattern` in the adapter. Everything else in this plan is still to build, including the plugin's mod, which has to be built and tested in Claude Code. The prototype it replaces is in `.ref/session-groove` (`make reference` serves it).

## Workspace layout

```text
agentmix/
├── package.json              # bun workspaces: packages/*, apps/*, plugin; root scripts
├── bunfig.toml               # exact versions, 14-day release cooldown
├── .node-version             # Node 26 LTS, which runs Vitest and prek's hooks
├── tsconfig.base.json        # strict, isolatedDeclarations, paths to each package's src
├── vitest.config.ts          # the whole test suite: projects, tags, tiers, fast-check setup
├── stryker.config.json       # mutation testing over every package's src
├── types/                    # the @strudel/pattern type shim
├── scripts/                  # release planning and notes, log.sh
├── .oxlintrc.json
├── .prettierrc.json
├── .pre-commit-config.yaml   # prek hooks, grouped into format and lint
├── .claude/                  # CLAUDE.md, rules, and the format, suppression and stop hooks
├── .github/                  # CI, release, nightly deep checks, weekly audit, code scanning; the narrator and reporter scripts and their tests
├── docs/plan.md              # this plan
├── packages/
│   ├── agentmix/           # Apache-2.0 core
│   │   ├── src/
│   │   │   ├── index.ts      # public API only
│   │   │   ├── types.ts      # NonEmptyArray; later Track, Stem, Bar, Note
│   │   │   ├── random/       # createRng (built)
│   │   │   ├── rhythm/       # steps (built); kick, hat and perc grammars, euclid
│   │   │   ├── theory/       # keys, progressions, voicing, voice leading
│   │   │   ├── melody/       # hook, riff, counter derivations
│   │   │   ├── genre/        # createGenre, validation, registry
│   │   │   ├── genres/       # built-in genres, built with createGenre
│   │   │   ├── instruments/  # createInstrument, built-in instrument catalog as data
│   │   │   ├── samples/      # createKit, createOneShots, sample sources, credits
│   │   │   ├── sysfx/        # 53 computer sound specs
│   │   │   ├── track/        # createTrack, stem limits and caps
│   │   │   └── mixer/        # createReactiveMixer, sections, stem and bus controls
│   │   └── tests/            # mirrors src/; support/arbitraries.ts holds the generators
│   └── agentmix-strudel/   # AGPL adapter
│       ├── src/patterns/     # stepsToPattern (built); score to Strudel patterns
│       └── tests/
├── apps/
│   └── demo/                 # AGPL; Bun HTML bundler
│       ├── index.html
│       └── src/              # UI, mixer wiring, limiter; samples go in public/ when ported
└── plugin/                   # Apache-2.0 Claude Code plugin
    ├── .claude-plugin/plugin.json
    ├── hooks/                # hooks.json and forward_event.ts, which log mixer events
    ├── src/events.ts         # Claude Code event to mixer event map
    └── tests/                # *.spec.ts; *.test.ts is reserved for the mod's tests
```

The `.ref/` directory is git-ignored, so the prototype and its unlicensed drum kits never enter history.

## Tooling

| Tool                            | Role                                                | Setup                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bun 1.4                         | Package manager, workspaces, script runner, bundler | `bun install --frozen-lockfile`; `bun build` for library JS; `bun build ./index.html` for the demo, `bun ./index.html` for its dev server                                                                                                                                                                                                                      |
| TypeScript 7                    | Types and `.d.ts`                                   | Bun does not emit declarations, so each library's `build` runs `tsc -p tsconfig.build.json` with `isolatedDeclarations` after `bun build`. `tsconfig.base.json` maps `agentmix` and `agentmix-strudel` to their `src/` through `paths`, which tsc, Bun and Vitest (`resolve.tsconfigPaths`) all honor, so nothing needs a build before tests or the dev server |
| oxlint                          | Linting                                             | `.oxlintrc.json`: Google style rules, size caps, type-aware rules through `oxlint-tsgolint`, `@stylistic` blank-line padding as a JS plugin. Bans `Math.random` in package source and Strudel imports in the core                                                                                                                                              |
| Prettier                        | Formatting                                          | `.prettierrc.json`: 4-space indent, single quotes; Markdown keeps 2                                                                                                                                                                                                                                                                                            |
| markdownlint                    | Markdown structure                                  | `.markdownlint-cli2.jsonc` on the Prettier style                                                                                                                                                                                                                                                                                                               |
| prek                            | Git hooks                                           | `.pre-commit-config.yaml`. Pre-commit: hygiene, oxlint fix, Prettier, markdownlint, tsc, shfmt, shellcheck, actionlint, zizmor. Pre-push: the smoke tier. Hooks are grouped, so `bun run format` and `bun run lint` run one group                                                                                                                              |
| Vitest 5                        | Tests                                               | Root config with one project per package; tags as markers                                                                                                                                                                                                                                                                                                      |
| fast-check + @fast-check/vitest | Property-based tests                                | `test.prop`, global run counts by tier                                                                                                                                                                                                                                                                                                                         |
| StrykerJS                       | Mutation testing                                    | `stryker.config.json` with the Vitest runner, fixed seed and smoke tier; incremental on pull requests, full nightly, break below 80%                                                                                                                                                                                                                           |
| publint + attw                  | Package checks                                      | `check:package` in the core verifies what npm would publish and that its types resolve                                                                                                                                                                                                                                                                         |
| Claude Code CLI                 | Plugin checks                                       | Locked as a plugin dev dependency; `claude plugin validate --strict` in prek and CI                                                                                                                                                                                                                                                                            |

Root scripts: `build`, `typecheck`, `lint`, `format`, `format:check`, `test` (standard tier), `test:smoke`, `test:deep`, `test:watch`, `mutate`, `mutate:incremental`, `release:plan`, `release:notes`, `demo:dev`, `demo:build`, `hooks`, `check` (lint, typecheck, test and build). The Makefile wraps them; `make help` lists the targets.

## Library API (core)

Definitions use immutable builders: every method returns a new builder, so a half-built genre can be shared and branched safely. Each `build()` validates once and returns a frozen value. The library knows nothing about Claude Code. It reacts to event names you choose, and a separate integration (the plugin, later) maps Claude Code hooks onto those names.

### Genres

```ts
const acidHouse = createGenre('acid-house')
  .tags('house', 'acid')
  .tempo(122, 126)
  .swing(0.5, 0.56)
  .harmony((h) => h.chorus('i iv', { weight: 2 }).chorus('i bVII').verse('i'))
  .melody((m) => m.style('stab').hook(acidLine).riff(organStab))
  .drums((d) =>
    d.kits(tr909, tr808).kick(fourOnTheFloor).hats(offbeat16ths).offbeatHat(),
  )
  .bass((b) => b.instrument(acidBass).pattern('r..r..r.r..r..r.'))
  .build();

registerGenre(acidHouse);

const sunrise = deepHouse.extend('deep-house/sunrise').tempo(118, 120).build();
```

```ts
export function createGenre(name: string): GenreBuilder;

export interface GenreBuilder {
  tags(...tags: string[]): GenreBuilder;
  tempo(min: number, max: number): GenreBuilder;
  swing(min: number, max: number): GenreBuilder;
  harmony(configure: (h: HarmonyBuilder) => HarmonyBuilder): GenreBuilder;
  melody(configure: (m: MelodyBuilder) => MelodyBuilder): GenreBuilder;
  drums(configure: (d: DrumsBuilder) => DrumsBuilder): GenreBuilder;
  bass(configure: (b: BassBuilder) => BassBuilder): GenreBuilder;
  chords(configure: (c: ChordsBuilder) => ChordsBuilder): GenreBuilder;
  stems(configure: (s: StemsBuilder) => StemsBuilder): GenreBuilder;
  mix(configure: (m: MixBuilder) => MixBuilder): GenreBuilder;
  arrangement(
    configure: (a: ArrangementBuilder) => ArrangementBuilder,
  ): GenreBuilder;
  oneShots(
    configure: (o: OneShotsPoolBuilder) => OneShotsPoolBuilder,
  ): GenreBuilder;
  build(): Genre;
}

export interface Genre {
  readonly name: string;
  readonly tags: readonly string[];
  extend(name: string): GenreBuilder;
}

export function registerGenre(
  genre: Genre,
  options?: { readonly replace?: boolean },
): void;
export function getGenre(query: { readonly name: string }): Genre | undefined;
export function getGenre(query: {
  readonly seed: string;
  readonly tags?: readonly string[];
}): Genre;
export function listGenres(query?: {
  readonly tags?: readonly string[];
}): readonly Genre[];
export function createGenreRegistry(genres?: Iterable<Genre>): GenreRegistry;
```

- `build()` validates and throws one error listing every problem (missing harmony, empty choices, inverted ranges), using a schema library rather than hand-written checks.
- `extend(name)` returns a builder pre-filled with the base genre, so variants and presets come out of the same path. The 0l2hz3 favorite is `techno.extend("warehouse-techno/0l2hz3")` with each choice pinned to one value.
- Every multi-value setter (`chorus`, `kits`, `hook` and so on) takes an optional `{ weight }`. Calling it again adds another weighted option, which replaces the prototype's `~` suffix trick.
- Registry behavior is unchanged from the last revision: free functions act on a default registry, `createGenreRegistry()` returns an isolated one, and duplicate names throw unless `replace: true` is passed.

### Instruments and patterns

```ts
const rhodes = createInstrument('rhodes')
  .sampled((s) =>
    s
      .baseUrl('inst/rhodes/')
      .note('C3', '48.wav')
      .note('C4', '60.wav')
      .note('C5', '72.wav'),
  )
  .gain(0.6)
  .release(0.5)
  .pan(0.42, 0.58)
  .cutoff(1800, 10000)
  .build();

const acidLine = createInstrument('acid-line')
  .synth('sawtooth', (v) =>
    v
      .filter({ type: 'lowpass', resonance: 18, envelope: 3 })
      .envelope({ decay: 0.18 }),
  )
  .build();

const fourOnTheFloor = steps('x...x...x...x...');
```

Kick, hat, bass and riff patterns are plain step values from `steps()`, so a user genre can ship its own groove without touching library internals.

### Samples

```ts
const dusty909 = createKit('dusty-909')
  .baseUrl('/samples/dusty/')
  .hit('kick', ['kick-1.wav', 'kick-2.wav']) // several files rotate round-robin
  .hit('snare', 'snare.wav')
  .hit('hat', 'hat.wav')
  .credit({ license: 'CC0', author: 'you' })
  .build();

const dropped = createKit('my-drop')
  .hit('kick', await file.arrayBuffer())
  .build();

const blips = createOneShots('my-blips')
  .sound('chime', 'chime.wav', { role: 'transition' }) // transition | percussion | melodic | texture
  .sound('click', 'click.wav', { role: 'percussion' })
  .build();

createGenre('my-house')
  .drums((d) => d.kits(dusty909).kick(fourOnTheFloor))
  .melody((m) => m.hook(myKeys))
  .oneShots((o) => o.add(blips)) // joins the computer-sounds pool
  .build();
```

```ts
export type SampleSource = string | URL | ArrayBuffer | Blob;

export type Sound =
  | {
      readonly kind: 'hit';
      readonly name: string;
      readonly sources: readonly SampleSource[];
    }
  | {
      readonly kind: 'pitched';
      readonly notes: ReadonlyMap<number, SampleSource>;
    }
  | {
      readonly kind: 'oneshot';
      readonly role: OneShotRole;
      readonly source: SampleSource;
    };

export function createKit(name: string): KitBuilder;
export function createOneShots(name: string): OneShotsBuilder;
export interface Credit {
  readonly license: string;
  readonly author?: string;
  readonly url?: string;
}
```

- The core only describes sounds. The adapter loads them: URLs go to Strudel's sample loader, and bytes or a `Blob` become object URLs first. Confirm the Strudel sampler accepts object URLs before relying on that path.
- `createInstrument().sampled()` takes note-keyed files and plays each note from the closest sample, repitched. It's the same mechanism the prototype's 12 instruments use, so the built-in instruments are defined this way too.
- A genre's `build()` checks its kits against its grooves and reports any hit a groove plays that no kit provides (a clap pattern with a kit that has no clap). That makes it safe for someone else to fill a gap with their own kit.
- `credit()` is metadata only. The demo builds its credits page from it.

#### Room for loops

Loops are out of scope, but adding them later is additive, not a refactor:

- `Sound` is a discriminated union, and the adapter loads by `kind` through a table of one loader per kind. A loop is a new `{ kind: "loop", bars, bpm, source }` member, a `createLoops()` builder and one new loader that handles time-stretching. Nothing else changes.
- Stems already refer to a sound rather than to an instrument type, so a loop stem fits the existing `Track` shape.
- A test asserts that every `Sound` kind has a loader, so adding `"loop"` without one fails CI instead of failing silently.

### Tracks and stems

```ts
export function createTrack(
  genre: Genre,
  options: { readonly seed: string },
): Track;
```

`Track`, `Stem`, `Bar` and `Note` are unchanged from the last revision, with one change: stem ids are now stable role paths (`drums.kick`, `drums.offhat`, `bass`, `harmony.keys`, `melody.hook`, `melody.riff`, `fx.sys.transition`) instead of per-track generated ids. That way a fader or lock can name a stem before the track exists and keep it across tracks. Every stem also belongs to one of five buses: `drums`, `bass`, `harmony`, `melody`, `fx`.

A track is generated rather than defined, so a function is the honest shape, with no builder.

### Reacting to events

```ts
const mixer = createReactiveMixer(track)
  .on('agent-spawned', buildUp({ drops: 2 }))
  .on('prompt', switchUp())
  .on('tool-call', fill({ at: 'next-bar' }))
  .on('compacting', muffle({ seconds: 7 }))
  .on('tests-failed', breakdown())
  .start();

mixer.emit('compacting');
mixer.setEnergy(0.8);

mixer.stem('bass').setGain(0.8);
mixer.stem('melody.hook').mute();
mixer.stem('melody.riff').solo();
mixer.stem('harmony.pad').lock('on');
mixer.bus('drums').setGain(0.9);
mixer.setMaxStems(8);

mixer.changes.on('section', ({ section, bar }) => render(section, bar));
```

```ts
export function createReactiveMixer<E extends string = string>(
  track: Track,
): MixerBuilder<E>;

export interface MixerBuilder<E extends string> {
  on(event: E, ...reactions: Reaction[]): MixerBuilder<E>;
  energy(initial: number): MixerBuilder<E>;
  computerSounds(initial: number): MixerBuilder<E>;
  start(): ReactiveMixer<E>;
}

export interface ReactiveMixer<E extends string> {
  emit(event: E, payload?: unknown): void;
  on(event: E, ...reactions: Reaction[]): () => void; // returns an unbind function
  setEnergy(level: number): void;
  setComputerSounds(level: number): void;
  stemState(stemId: string, time: number): StemState;
  stem(id: string): StemControls;
  bus(id: BusId): BusControls;
  setMaxStems(count: number | 'auto'): void;
  stems(): readonly StemInfo[];
  readonly changes: Emitter<{
    section: SectionChange;
    energy: number;
    reaction: ReactionFired;
    stem: StemInfo;
  }>;
}

export type BusId = 'drums' | 'bass' | 'harmony' | 'melody' | 'fx';

export interface StemControls {
  setGain(level: number): void; // 0 to 1.5, unity at 1
  mute(): void;
  unmute(): void;
  solo(): void;
  unsolo(): void;
  lock(state: 'on' | 'off' | 'auto'): void;
}

export interface BusControls {
  setGain(level: number): void;
  mute(): void;
  unmute(): void;
}

export interface StemInfo {
  readonly id: string;
  readonly bus: BusId;
  readonly playing: boolean;
  readonly gain: number;
  readonly muted: boolean;
  readonly soloed: boolean;
  readonly locked: 'on' | 'off' | 'auto';
}

export type Reaction = (controls: MixerControls, payload: unknown) => void;

export interface MixerControls {
  queueSections(...sections: SectionName[]): void; // "build" | "drop" | "breakdown" | ...
  queueFill(at: 'next-bar' | 'next-phrase'): void;
  filter(options: { readonly cutoff: number; readonly seconds: number }): void;
  nudgeEnergy(
    delta: number,
    options?: { readonly decaySeconds?: number },
  ): void;
  readonly bar: number;
  readonly section: SectionName;
}
```

- Event names are whatever you choose. Typing them (`createReactiveMixer<"prompt" | "compacting">(track)`) gets autocomplete and catches typos at compile time.
- Several reactions can bind to one event, and one reaction can serve many events.
- The built-in reactions are `buildUp`, `switchUp`, `fill`, `muffle`, `breakdown`, `drop` and `energize`. A custom reaction is just a function over `MixerControls`, so users never need library internals.
- **Stem control precedence:**
  - Faders scale, they don't override. A stem's output gain is arrangement gain × stem fader × bus fader, so builds, drops and energy still move a stem you've turned down.
  - Mute and solo gate output only. A muted stem keeps its place in the arrangement, so unmuting brings it back in time. Any solo silences every stem that isn't soloed.
  - Lock is the one hard override. `"on"` keeps a stem playing through sections that would drop it, and `"off"` keeps it out. The pre-drop gap still silences locked stems, because the gap is part of the drop.
  - `setMaxStems(n)` caps how many extra stems play at once; the essential stems (kick, bass, main chords) always play. Locked-on stems take slots first, and the rest go by the existing rank. `"auto"` restores the energy-based cap.
- Controls can name a stem the current track doesn't have. They're kept and apply as soon as a track with that stem loads, so settings survive switching tracks.
- `changes` is an output emitter built on `mitt`, used for UI and logging. It stays separate from `on`/`emit` so "things that drive the music" and "things that watch it" don't share one namespace.
- Reactions are plain functions rather than builders: a reaction is one decision ("when this fires, do that"), and a builder would add ceremony without adding any options.
- The mixer name, `createReactiveMixer`, is still provisional.

The Claude Code plugin becomes a few lines of config that map hook names to your event names, and it's out of scope for this delivery:

```ts
{ SubagentStop: "agent-done", UserPromptSubmit: "prompt", PreToolUse: "tool-call", PreCompact: "compacting" }
```

Name changes so far:

| Was                                             | Now                                                                     |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `Session`                                       | `Track`                                                                 |
| `Layer`                                         | `Stem`                                                                  |
| `Conductor`                                     | `ReactiveMixer` (provisional)                                           |
| `createSession` / `composeSong`                 | `createTrack(genre, { seed })`                                          |
| fixed `genres` map, `GenreId` union             | `createGenre(name)…build()`, `registerGenre`, `getGenre`, `listGenres`  |
| `createGenre({...})` object form                | builder, with `.extend(name)`                                           |
| `intensity`                                     | `energy`                                                                |
| `dispatch(SessionEvent)` with Claude Code kinds | `on(eventName, ...reactions)` / `emit(eventName)` with names you define |
| four signal functions                           | `stemState(stemId, time)`                                               |

## Hand-rolled code to replace with tested libraries

| Prototype code                                                | Replacement                                                                                                                                             | Kept as my own code                                                                                                                                          |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Event wiring                                                  | `mitt` for the `changes` emitter                                                                                                                        | The event-to-reactions binding table                                                                                                                         |
| Seeded RNG and hash                                           | `pure-rand` (`xoroshiro128plus`, `uniformInt`), the PRNG fast-check itself uses                                                                         | Small `Rng` wrapper: pick, weighted pick, shuffle                                                                                                            |
| Key names, chord-quality table, Roman offsets                 | `tonal`: `Key`, `Scale`, `Chord`, `Progression.fromRomanNumerals`, `Note.midi`                                                                          | Progression lists per genre, written as Roman numerals                                                                                                       |
| Chord voicing                                                 | `@tonaljs/voicing` `Voicing.search` for candidates in range                                                                                             | A minimal-total-motion voice-leading function. Tonal's built-in `topNoteDiff` only tracks the top note, and the prototype minimizes motion across all voices |
| Euclidean and rotated perc patterns                           | `@tonaljs/rhythm-pattern` (`euclid`, `rotate`)                                                                                                          | Kick and hat grammars (genre-specific data)                                                                                                                  |
| Mini-notation string building (`perBar`, `evBars`, `riffBar`) | `@strudel/pattern` constructors in the adapter (`pure`, `fastcat`, `silence`); `@strudel/core` pulls in scheduler and UI code the adapter does not need | None                                                                                                                                                         |
| Strudel runtime, sampler, effects                             | `@strudel/web` / `@strudel/webaudio` in the demo                                                                                                        | Master limiter node (demo only)                                                                                                                              |

Not carried over: the claude.ai sandbox workarounds (worklet redirect, CSP patches), the Python audio-analysis scripts, and the frozen snapshot of the 0l2hz3 favorite (decision 3 rebuilds it from its recipe).

## Testing

**Markers** are Vitest tags, listed in `vitest.config.ts` with `strictTags` on and typed through its `TestTags` declaration, so a typo fails at compile time as well as at run time:

- area: `random`, `rhythm`, `theory`, `melody`, `genre`, `track`, `mixer`, `samples`, `adapter`, `plugin`, `scripts`
- kind: `unit`, `property`, `golden`
- cost: `slow`

**Tiers** go through `AGENTMIX_TIER`. `vitest.config.ts` is also its own setup file, so every test worker applies the tier through `fc.configureGlobal`, and the scripts apply tag filters:

| Tier     | numRuns | Time limit per property | Filter  | Used by                                                 |
| -------- | ------- | ----------------------- | ------- | ------------------------------------------------------- |
| smoke    | 25      | 2 s                     | `!slow` | prek pre-push                                           |
| standard | 200     | 10 s                    | all     | `bun run test`, CI                                      |
| deep     | 5,000   | 120 s                   | all     | `bun run test:deep`, the `Nightly Deep Checks` workflow |

Failures print the fast-check seed and path, so any shrunk counterexample replays exactly. `AGENTMIX_SEED` fixes the seed for a whole run; mutation testing relies on it, because `@fast-check/vitest` puts the seed in each property's test name and Stryker selects tests by name.

**Mutation testing** runs Stryker over every package's `src/`. The seed modules score 98.9%; the one survivor is an equivalent mutant (`<` to `<=` on a float boundary).

**Properties**, using arbitraries for seed, genre, variant, energy curve, and event sequences:

- **Determinism:** the same genre and seed always produce a deep-equal track.
- **Builders:**
  - Every built-in genre builds.
  - `build()` rejects missing sections, empty choice lists and inverted ranges.
  - Builders are immutable, so branching from one shared builder never leaks between the branches.
  - `extend` never changes its base.
  - Building the same calls twice gives deep-equal genres.
- **Registry:** `getGenre({ seed })` is deterministic and respects the tag filter, and separate registries never share state.
- **Events:**
  - Any sequence of bindings and emits fires each bound reaction exactly once per emit, in binding order.
  - Unbinding stops it firing.
  - Unknown event names are a type error when the mixer is typed, and do nothing at runtime.
- **Bars:** every bar's events fit 16 steps, have positive lengths, and never overlap within a voice.
- **Harmony:**
  - Every voicing stays in range (E3–F5).
  - Total voice motion is never worse than the root-position baseline.
  - The verse and chorus differ, except in genres with 2-chord loops.
- **Melody:**
  - Hook notes on strong beats are chord tones or within 2 semitones of one.
  - Phrases end on stable degrees.
  - Riff notes come from the current chord's tones and octaves.
  - The share of leaps versus steps stays inside the band measured from your reference tracks.
- **Track:** stem ids are unique and stable across seeds, every stem has a bus, the genre's stem limit holds, at most one extra chord part and three extra percussion parts are present, and every referenced instrument and sample exists.
- **Samples:**
  - `build()` on a genre reports every drum hit its grooves use that its kits lack, and passes when the kits cover them all.
  - Every `Sound` kind has a loader in the adapter.
  - Any mix of URL, `ArrayBuffer` and `Blob` sources builds, and the sources come back unchanged.
  - Round-robin hits cycle through all their sources.
- **Mixer:**
  - A build is always followed by a drop or a fake drop.
  - The pre-drop gap mutes exactly the configured beats.
  - Active extra stems never exceed the cap for the current energy.
  - `muffle({ seconds })` filters for exactly its window and then restores.
- **Stem controls**, over random sequences of fader, mute, solo, lock, bus and cap calls interleaved with sections and energy changes:
  - Output gain always equals arrangement gain × stem fader × bus fader, or 0 when the stem is muted or another stem is soloed.
  - A stem locked `"on"` is playing in every section except the pre-drop gap, and a stem locked `"off"` never plays.
  - Playing extras never exceed the max-stems cap, and the essential stems always play.
  - Unmuting and unsoloing restore exactly the state from before.
  - Controls set for a stem a track lacks apply once a track that has it loads.
- **Mix:** every gain is finite and within [0, 1.5], every cutoff is within [20 Hz, 20 kHz], and with the computer-sounds knob at 0 no computer sound is active.
- **Adapter:** every generated stem becomes a Strudel pattern that can be queried for 64 cycles in Node without throwing, with event counts matching the score.

**Golden tests** snapshot one fixed seed per built-in genre, so intentional changes show up as reviewable diffs.

## Demo workspace (`apps/demo`)

- The current UI is ported to modules: genre picker (including user-registered genres), energy slider, computer-sounds knob, event buttons wired through `.on()`/`emit()`, grid, code view, save track.
- A mixer panel adds a strip per stem (fader, mute, solo, and a lock toggle cycling auto/on/off), five bus faders and a max-stems slider. Strips grey out while their stem isn't playing.
- A "Your samples" panel takes dropped audio files. You assign each one to a kit hit, an instrument note or a one-shot role, and it's played through `createKit`, `createInstrument().sampled()` or `createOneShots()` as in-memory bytes. That makes the demo the test bench for filling gaps with your own sounds.
- It depends on `agentmix` and `agentmix-strudel` as workspace packages.
- The samples (12 drum kits and 12 CC0 or public-domain instruments) ship from `public/`, with `CREDITS.md`.
- `bun ./index.html` runs the dev server, and `bun build ./index.html --outdir dist` builds static output.

## Definition of done

1. `bun install` from a clean clone with a frozen lockfile.
2. `prek run --all-files`.
3. `oxlint` and `prettier --check` clean, and `tsc -b` with no errors.
4. Vitest at the smoke and standard tiers green, plus one deep run reported with its timing.
5. `bun run build`: library `dist/` with `.js` and `.d.ts`, plus the demo `dist/`.
6. The built demo loaded in a headless browser: every genre plays with no page errors, and one track is recorded through a build and drop to confirm the levels match the prototype. Also check that a dropped sample plays as a kit hit, and that moving a stem fader during a build changes that stem's level while the build's rise is kept.

Show the output of each step when reporting the work as done.
