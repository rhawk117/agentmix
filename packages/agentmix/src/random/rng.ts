import { uniformFloat64 } from 'pure-rand/distribution/uniformFloat64';
import { uniformInt } from 'pure-rand/distribution/uniformInt';
import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';
import type { RandomGenerator } from 'pure-rand/types/RandomGenerator';

import type { NonEmptyArray } from '../types.ts';

export interface Weighted<T> {
    readonly value: T;
    readonly weight: number;
}

export interface Rng {
    readonly seed: string;
    int(min: number, max: number): number;
    pick<T>(items: NonEmptyArray<T>): T;
    pickWeighted<T>(options: NonEmptyArray<Weighted<T>>): T;
    shuffle<T>(items: readonly T[]): readonly T[];
    fork(label: string): Rng;
}

export class InvalidWeightError extends RangeError {
    override readonly name = 'InvalidWeightError';
}

const FNV_OFFSET_BASIS = 0x81_1c_9d_c5;
const FNV_PRIME = 0x01_00_01_93;

function hashSeed(seed: string): number {
    let hash = FNV_OFFSET_BASIS;

    for (const character of seed) {
        const codePoint = character.codePointAt(0) ?? 0;

        hash = Math.imul(hash ^ codePoint, FNV_PRIME);
    }

    return hash;
}

function assertUsableWeights<T>(options: NonEmptyArray<Weighted<T>>): number {
    const unusable = options.find(
        (option) => !Number.isFinite(option.weight) || option.weight < 0,
    );

    if (unusable != null) {
        throw new InvalidWeightError(
            `Weights must be finite and not negative, got ${unusable.weight}`,
        );
    }

    const total = options.reduce((sum, option) => sum + option.weight, 0);

    if (total <= 0) {
        throw new InvalidWeightError('At least one weight must be positive');
    }

    return total;
}

// Stryker disable all: a guard for float rounding at the top of the range, which no seeded draw reaches
function lastPositive<T>(options: NonEmptyArray<Weighted<T>>): T {
    const positive = options.findLast((option) => option.weight > 0);

    return (positive ?? options[0]).value;
}
// Stryker restore all

class SeededRng implements Rng {
    readonly seed: string;
    private readonly generator: RandomGenerator;

    constructor(seed: string, generator: RandomGenerator) {
        this.seed = seed;
        this.generator = generator;
    }

    int(min: number, max: number): number {
        return uniformInt(this.generator, min, max);
    }

    pick<T>(items: NonEmptyArray<T>): T {
        const index = this.int(0, items.length - 1);

        return items[index] ?? items[0];
    }

    pickWeighted<T>(options: NonEmptyArray<Weighted<T>>): T {
        const total = assertUsableWeights(options);
        const target = uniformFloat64(this.generator) * total;
        let cumulative = 0;

        for (const option of options) {
            cumulative += option.weight;

            if (target < cumulative) {
                return option.value;
            }
        }

        return lastPositive(options);
    }

    shuffle<T>(items: readonly T[]): readonly T[] {
        const keyed = items.map((item) => ({
            item,
            key: uniformFloat64(this.generator),
        }));
        const sorted = keyed.toSorted((left, right) => left.key - right.key);

        return sorted.map((entry) => entry.item);
    }

    fork(label: string): Rng {
        return createRng(`${this.seed}/${label}`);
    }
}

export function createRng(seed: string): Rng {
    const generator = xoroshiro128plus(hashSeed(seed));

    return new SeededRng(seed, generator);
}
