import { describe, expect, test } from 'vitest';

import { planRelease, TagTakenError } from '../../release/plan.ts';

const RELEASED = { name: 'autogroove', version: '1.4.2' };

describe('planRelease', { tags: ['scripts', 'unit'] }, () => {
    test('plans the next tag and links the tag of the current version', () => {
        const plan = planRelease({
            releasedPackage: RELEASED,
            bump: 'minor',
            existingTags: ['autogroove/v1.4.2'],
        });

        expect(plan).toEqual({
            version: '1.5.0',
            tag: 'autogroove/v1.5.0',
            previousTag: 'autogroove/v1.4.2',
        });
    });

    test('has no previous tag before the first release', () => {
        const plan = planRelease({
            releasedPackage: RELEASED,
            bump: 'patch',
            existingTags: [],
        });

        expect(plan.previousTag).toBeNull();
    });

    test('refuses a version whose tag already exists', () => {
        const request = {
            releasedPackage: RELEASED,
            bump: 'patch',
            existingTags: ['autogroove/v1.4.3'],
        } as const;

        expect(() => planRelease(request)).toThrow(TagTakenError);
    });
});
