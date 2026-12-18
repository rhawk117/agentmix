import { describe, expect, test } from 'vitest';

import { createRng } from '../../src/index.ts';

const SEED = '0l2hz3';
const INT_CEILING = 99;
const DRAWS = 6;
const WEIGHTED_DRAWS = 8;

describe('createRng with a fixed seed', { tags: ['random', 'golden'] }, () => {
    test('replays the recorded draws', () => {
        const rng = createRng(SEED);
        const ints = Array.from({ length: DRAWS }, () =>
            rng.int(0, INT_CEILING),
        );
        const options = [
            { value: 'a', weight: 3 },
            { value: 'b', weight: 1 },
            { value: 'c', weight: 0 },
        ] as const;
        const weighted = Array.from({ length: WEIGHTED_DRAWS }, () =>
            rng.pickWeighted(options),
        );
        const shuffled = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
        const forked = createRng(SEED).fork('drums').int(0, INT_CEILING);

        expect({ ints, weighted, shuffled, forked }).toEqual({
            ints: [23, 26, 85, 17, 2, 41],
            weighted: ['a', 'a', 'a', 'a', 'a', 'a', 'a', 'b'],
            shuffled: [3, 1, 5, 8, 2, 4, 6, 7],
            forked: 65,
        });
    });
});
