import { describe, expect, test } from 'vitest';

import { changeRange, renderNotes } from '../../release/notes.ts';

describe('renderNotes', { tags: ['scripts', 'unit'] }, () => {
    test('lists the changes and links the comparison with the previous tag', () => {
        const notes = renderNotes({
            repository: 'rhawk117/autogroove',
            tag: 'autogroove/v1.1.0',
            previousTag: 'autogroove/v1.0.0',
            subjects: ['abc1234 feat(autogroove): add createGenre'],
        });

        expect(notes).toBe(
            [
                '## autogroove/v1.1.0',
                '',
                '### Changes',
                '',
                '- abc1234 feat(autogroove): add createGenre',
                '',
                '**Full changes:** https://github.com/rhawk117/autogroove/compare/autogroove/v1.0.0...autogroove/v1.1.0',
                '',
            ].join('\n'),
        );
    });

    test('marks the first release when nothing came before it', () => {
        const notes = renderNotes({
            repository: 'rhawk117/autogroove',
            tag: 'autogroove/v0.1.0',
            previousTag: null,
            subjects: [],
        });

        expect(notes).toContain('- First release.');
    });
});

describe('changeRange', { tags: ['scripts', 'unit'] }, () => {
    const cases = [
        {
            name: 'a previous tag',
            previousTag: 'autogroove/v1.0.0',
            expected: 'autogroove/v1.0.0..abc',
        },
        { name: 'no previous tag', previousTag: null, expected: 'abc' },
    ];

    test.each(cases)(
        'builds the range with $name',
        ({ previousTag, expected }) => {
            expect(changeRange(previousTag, 'abc')).toBe(expected);
        },
    );
});
