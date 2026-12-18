import { fc, test } from '@fast-check/vitest';
import { STEPS_PER_BAR, steps } from 'autogroove';
import { describe, expect } from 'vitest';

import { stepsToPattern } from '../../src/index.ts';

const MAX_BARS = 4;

function stepPattern(): fc.Arbitrary<string> {
    const bars = fc.integer({ min: 1, max: MAX_BARS });
    const cell = fc.constantFrom('x', '.');

    return bars.chain((count) => {
        const length = count * STEPS_PER_BAR;
        const cells = fc.array(cell, { minLength: length, maxLength: length });

        return cells.map((values) => values.join(''));
    });
}

function onsetSteps(pattern: string): readonly number[] {
    const groove = steps(pattern);
    const haps = stepsToPattern(groove, 'kick').queryArc(0, groove.bars);
    const onsets = haps.filter((hap) => hap.hasOnset());

    return onsets.map(
        (hap) => (hap.whole?.begin.valueOf() ?? -1) * STEPS_PER_BAR,
    );
}

describe('stepsToPattern', { tags: ['adapter', 'unit'] }, () => {
    test('plays the named sound on each hit', () => {
        const groove = steps('x...............');
        const haps = stepsToPattern(groove, 'kick').queryArc(0, 1);

        expect(haps.map((hap) => hap.value)).toEqual([{ s: 'kick' }]);
    });
});

describe('stepsToPattern', { tags: ['adapter', 'property'] }, () => {
    test.prop([stepPattern()])(
        'plays one onset on every hit step, one bar per cycle',
        (pattern) => {
            expect(onsetSteps(pattern)).toEqual(steps(pattern).hits);
        },
    );
});
