import { test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';

import { STEPS_PER_BAR, steps } from '../../src/index.ts';
import { renderGrid, stepGrid } from '../support/arbitraries.ts';
import { catchError } from '../support/errors.ts';

function hitIndices(grid: readonly boolean[]): readonly number[] {
    const indices = [...grid.keys()];

    return indices.filter((index) => grid[index] === true);
}

describe('steps', { tags: ['rhythm', 'property'] }, () => {
    test.prop([stepGrid()])(
        'reads every hit position and the bar count from the pattern',
        (grid) => {
            const pattern = renderGrid(grid);

            expect(steps(pattern)).toEqual({
                bars: grid.length / STEPS_PER_BAR,
                hits: hitIndices(grid),
            });
        },
    );
});

describe('steps', { tags: ['rhythm', 'unit'] }, () => {
    const cases = [
        {
            name: 'an empty pattern',
            pattern: '',
            message: 'A pattern needs a multiple of 16 steps, got 0',
        },
        {
            name: 'a pattern one step short',
            pattern: 'x...x...x...x..',
            message: 'A pattern needs a multiple of 16 steps, got 15',
        },
        {
            name: 'an unknown symbol',
            pattern: 'x...o...x...x...',
            message: 'Step 4 is "o"; use "x" for a hit and "." for a rest',
        },
    ];

    test.each(cases)('rejects $name', ({ pattern, message }) => {
        const caught = catchError(() => steps(pattern));

        expect(caught).toEqual({ name: 'StepsSyntaxError', message });
    });
});
