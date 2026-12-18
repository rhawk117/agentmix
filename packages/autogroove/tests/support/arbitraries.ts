import { fc } from '@fast-check/vitest';

import { STEPS_PER_BAR } from '../../src/index.ts';
import type { NonEmptyArray, Weighted } from '../../src/index.ts';

const MAX_BARS = 4;
const MAX_WEIGHT = 100;
const MIN_POSITIVE_WEIGHT = 0.001;
const INT_LIMIT = 1000;

export interface IntBounds {
    readonly min: number;
    readonly max: number;
}

export function seedText(): fc.Arbitrary<string> {
    return fc.string({ minLength: 1, maxLength: 24 });
}

export function intBounds(): fc.Arbitrary<IntBounds> {
    const start = fc.integer({ min: -INT_LIMIT, max: INT_LIMIT });
    const span = fc.integer({ min: 0, max: INT_LIMIT });
    const pair = fc.tuple(start, span);

    return pair.map(([min, width]) => ({ min, max: min + width }));
}

export function integerList(): fc.Arbitrary<number[]> {
    const integer = fc.integer();

    return fc.array(integer);
}

function prepend<T>(first: T, rest: readonly T[]): NonEmptyArray<T> {
    return [first, ...rest];
}

export function nonEmptyIntegers(): fc.Arbitrary<NonEmptyArray<number>> {
    const parts = fc.tuple(fc.integer(), integerList());

    return parts.map(([first, rest]) => prepend(first, rest));
}

export function weightedByIndex(
    weights: NonEmptyArray<number>,
): NonEmptyArray<Weighted<number>> {
    const [firstWeight, ...restWeights] = weights;
    const first = { value: 0, weight: firstWeight };
    const rest = restWeights.map((weight, offset) => ({
        value: offset + 1,
        weight,
    }));

    return prepend(first, rest);
}

function positiveWeight(): fc.Arbitrary<number> {
    return fc.double({
        min: MIN_POSITIVE_WEIGHT,
        max: MAX_WEIGHT,
        noNaN: true,
    });
}

export function weightedIndicesWithZeros(): fc.Arbitrary<
    NonEmptyArray<Weighted<number>>
> {
    const zero = fc.constant(0);
    const weight = fc.oneof(zero, positiveWeight());
    const restWeights = fc.array(weight);
    const parts = fc.tuple(positiveWeight(), restWeights);

    return parts.map(([first, rest]) => {
        const weights = prepend(first, rest);

        return weightedByIndex(weights);
    });
}

export function stepGrid(): fc.Arbitrary<readonly boolean[]> {
    const bars = fc.integer({ min: 1, max: MAX_BARS });

    return bars.chain((count) => {
        const length = count * STEPS_PER_BAR;
        const cell = fc.boolean();

        return fc.array(cell, { minLength: length, maxLength: length });
    });
}

export function renderGrid(grid: readonly boolean[]): string {
    const cells = grid.map((hit) => (hit ? 'x' : '.'));

    return cells.join('');
}
