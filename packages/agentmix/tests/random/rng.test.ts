import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';

import { createRng } from '../../src/index.ts';
import type { NonEmptyArray, Rng } from '../../src/index.ts';
import {
    integerList,
    intBounds,
    nonEmptyIntegers,
    seedText,
    weightedByIndex,
    weightedIndicesWithZeros,
} from '../support/arbitraries.ts';
import { catchError } from '../support/errors.ts';

const DRAW_CEILING = 1_000_000;
const FORK_DRAWS = 8;
const FAIRNESS_DRAWS = 4000;
const FAIRNESS_TOLERANCE = 0.05;

interface InvalidWeightsCase {
    readonly name: string;
    readonly weights: NonEmptyArray<number>;
    readonly message: string;
}

function drawInts(rng: Rng, count: number): readonly number[] {
    return Array.from({ length: count }, () => rng.int(0, DRAW_CEILING));
}

function drawFromSeed(seed: string, count: number): readonly number[] {
    const rng = createRng(seed);

    return drawInts(rng, count);
}

function shareOf<T>(picks: readonly T[], item: T): number {
    const matching = picks.filter((pick) => pick === item);

    return matching.length / picks.length;
}

function sortNumbers(values: readonly number[]): readonly number[] {
    return values.toSorted((left, right) => left - right);
}

describe('createRng', { tags: ['random', 'property'] }, () => {
    const drawCount = fc.integer({ min: 1, max: 64 });

    test.prop([seedText(), drawCount])(
        'replays the same draws for the same seed',
        (seed, count) => {
            const first = drawFromSeed(seed, count);
            const second = drawFromSeed(seed, count);

            expect(first).toEqual(second);
        },
    );

    test.prop([seedText(), intBounds()])(
        'keeps int draws inside their inclusive bounds',
        (seed, bounds) => {
            const value = createRng(seed).int(bounds.min, bounds.max);
            const inside = value >= bounds.min && value <= bounds.max;

            expect(inside).toBe(true);
        },
    );

    test.prop([seedText(), nonEmptyIntegers()])(
        'picks a member of the list',
        (seed, items) => {
            const picked = createRng(seed).pick(items);

            expect(items).toContain(picked);
        },
    );

    test.prop([seedText(), weightedIndicesWithZeros()])(
        'never picks an option whose weight is zero',
        (seed, options) => {
            const chosen = createRng(seed).pickWeighted(options);

            expect(options[chosen]?.weight).toBeGreaterThan(0);
        },
    );

    test.prop([seedText(), integerList()])(
        'shuffles into a permutation of the input',
        (seed, items) => {
            const shuffled = createRng(seed).shuffle(items);

            expect(sortNumbers(shuffled)).toEqual(sortNumbers(items));
        },
    );

    test.prop([seedText(), fc.string()])(
        'forks the same stream for the same label',
        (seed, label) => {
            const first = createRng(seed).fork(label);
            const second = createRng(seed).fork(label);

            expect(drawInts(first, FORK_DRAWS)).toEqual(
                drawInts(second, FORK_DRAWS),
            );
        },
    );
});

describe('Rng.pickWeighted', { tags: ['random', 'unit'] }, () => {
    const cases: readonly InvalidWeightsCase[] = [
        {
            name: 'all zero weights',
            weights: [0, 0],
            message: 'At least one weight must be positive',
        },
        {
            name: 'a negative weight',
            weights: [3, -1],
            message: 'Weights must be finite and not negative, got -1',
        },
        {
            name: 'an infinite weight',
            weights: [1, Number.POSITIVE_INFINITY],
            message: 'Weights must be finite and not negative, got Infinity',
        },
        {
            name: 'a NaN weight',
            weights: [1, Number.NaN],
            message: 'Weights must be finite and not negative, got NaN',
        },
    ];

    test.each(cases)('rejects $name', ({ weights, message }) => {
        const options = weightedByIndex(weights);
        const rng = createRng('seed');
        const caught = catchError(() => rng.pickWeighted(options));

        expect(caught).toEqual({ name: 'InvalidWeightError', message });
    });

    test('picks each option in proportion to its weight', () => {
        const rng = createRng('fairness');
        const options = weightedByIndex([3, 1]);
        const picks = Array.from({ length: FAIRNESS_DRAWS }, () =>
            rng.pickWeighted(options),
        );
        const firstShare = shareOf(picks, 0);

        expect(Math.abs(firstShare - 0.75)).toBeLessThan(FAIRNESS_TOLERANCE);
    });
});

describe('Rng.pick', { tags: ['random', 'unit'] }, () => {
    test('picks every member about equally often', () => {
        const rng = createRng('fairness');
        const items = [0, 1, 2, 3] as const;
        const picks = Array.from({ length: FAIRNESS_DRAWS }, () =>
            rng.pick(items),
        );
        const shares = items.map((item) => shareOf(picks, item));
        const fair = shares.every(
            (share) => Math.abs(share - 0.25) < FAIRNESS_TOLERANCE,
        );

        expect(fair).toBe(true);
    });
});
