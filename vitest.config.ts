import { fileURLToPath } from 'node:url';

import {
    configureGlobal,
    installGlobalPlugin,
    interruptAfterTimeLimit,
} from 'fast-check';
import { defineConfig } from 'vitest/config';
import type { TestProjectInlineConfiguration } from 'vitest/config';

type TierName = 'smoke' | 'standard' | 'deep';

interface PropertyTier {
    readonly numRuns: number;
    readonly timeLimitMs: number;
}

const TIERS: Readonly<Record<TierName, PropertyTier>> = {
    smoke: { numRuns: 25, timeLimitMs: 2000 },
    standard: { numRuns: 200, timeLimitMs: 10_000 },
    deep: { numRuns: 5000, timeLimitMs: 120_000 },
};

const TEST_TAGS = [
    { name: 'random', description: 'Seeded randomness.' },
    { name: 'rhythm', description: 'Step patterns and grooves.' },
    { name: 'theory', description: 'Keys, progressions and voicing.' },
    { name: 'melody', description: 'Hooks, riffs and counter lines.' },
    { name: 'genre', description: 'Genre builders and the registry.' },
    { name: 'track', description: 'Track generation and stems.' },
    { name: 'mixer', description: 'The reactive mixer and stem controls.' },
    { name: 'samples', description: 'Kits, sampled instruments, one-shots.' },
    { name: 'adapter', description: 'Score to Strudel patterns.' },
    { name: 'plugin', description: 'The Claude Code plugin and its mod.' },
    { name: 'scripts', description: 'Repository and CI scripts.' },
    { name: 'unit', description: 'Example-based tests.' },
    { name: 'property', description: 'fast-check properties, sized by tier.' },
    { name: 'golden', description: 'Snapshots of one fixed seed per genre.' },
    { name: 'slow', description: 'Skipped by the smoke tier.' },
] as const;

type TestTagName = (typeof TEST_TAGS)[number]['name'];

declare module 'vitest' {
    interface TestTags {
        tags: TestTagName;
    }
}

class UnknownTierError extends Error {
    override readonly name = 'UnknownTierError';
}

class InvalidSeedError extends Error {
    override readonly name = 'InvalidSeedError';
}

function readSeed(requested: string | null): number | null {
    if (requested === null || requested === '') {
        return null;
    }

    const seed = Number(requested);

    if (!Number.isSafeInteger(seed)) {
        throw new InvalidSeedError(
            `AUTOGROOVE_SEED must be an integer, got "${requested}"`,
        );
    }

    return seed;
}

function isTierName(value: string): value is TierName {
    return Object.hasOwn(TIERS, value);
}

function readTier(requested: string): PropertyTier {
    if (!isTierName(requested)) {
        const known = Object.keys(TIERS).join(', ');

        throw new UnknownTierError(
            `AUTOGROOVE_TIER must be one of ${known}, got "${requested}"`,
        );
    }

    return TIERS[requested];
}

interface ProjectSpec {
    readonly name: string;
    readonly root: string;
    readonly include: readonly string[];
}

const PROJECTS: readonly ProjectSpec[] = [
    {
        name: 'autogroove',
        root: 'packages/autogroove',
        include: ['tests/**/*.test.ts'],
    },
    {
        name: 'autogroove-strudel',
        root: 'packages/autogroove-strudel',
        include: ['tests/**/*.test.ts'],
    },
    {
        name: 'plugin',
        root: 'plugin',
        include: ['tests/**/*.spec.ts'],
    },
    {
        name: 'tooling',
        root: '.',
        include: ['.github/tests/**/*.test.ts', 'scripts/tests/**/*.test.ts'],
    },
];

function toProject(spec: ProjectSpec): TestProjectInlineConfiguration {
    return {
        extends: true,
        test: { name: spec.name, root: spec.root, include: [...spec.include] },
    };
}

const tier = readTier(process.env['AUTOGROOVE_TIER'] ?? 'standard');
const seed = readSeed(process.env['AUTOGROOVE_SEED'] ?? null);
const thisFile = fileURLToPath(import.meta.url);

// NOTE:: this file is also the setup file, so every test worker applies the tier and seed to fast-check
const timeLimit = interruptAfterTimeLimit(tier.timeLimitMs, {
    failOnInterrupt: true,
});

configureGlobal(
    seed === null ? { numRuns: tier.numRuns } : { numRuns: tier.numRuns, seed },
);
installGlobalPlugin(timeLimit);

export default defineConfig({
    resolve: { tsconfigPaths: true },
    test: {
        tags: [...TEST_TAGS],
        strictTags: true,
        testTimeout: tier.timeLimitMs * 2,
        setupFiles: [thisFile],
        projects: PROJECTS.map((spec) => toProject(spec)),
    },
});
