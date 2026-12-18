import { describe, expect, test } from 'vitest';

import { changeRange, renderNotes } from '../../release/notes.ts';

describe('renderNotes', { tags: ['scripts', 'unit'] }, () => {
    test('lists the changes and links the comparison with the previous tag', () => {
        const notes = renderNotes({
            repository: 'rhawk117/agentmix',
            tag: 'agentmix/v1.1.0',
            previousTag: 'agentmix/v1.0.0',
            subjects: ['abc1234 feat(agentmix): add createGenre'],
        });

        expect(notes).toBe(
            [
                '## agentmix/v1.1.0',
                '',
                '### Changes',
                '',
                '- abc1234 feat(agentmix): add createGenre',
                '',
                '**Full changes:** https://github.com/rhawk117/agentmix/compare/agentmix/v1.0.0...agentmix/v1.1.0',
                '',
            ].join('\n'),
        );
    });

    test('marks the first release when nothing came before it', () => {
        const notes = renderNotes({
            repository: 'rhawk117/agentmix',
            tag: 'agentmix/v0.1.0',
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
            previousTag: 'agentmix/v1.0.0',
            expected: 'agentmix/v1.0.0..abc',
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
