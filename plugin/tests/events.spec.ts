import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';

import {
    CLAUDE_CODE_EVENTS,
    MIXER_EVENTS,
    toMixerEvent,
} from '../src/events.ts';

const NOW = new Date('2026-12-18T12:00:00.000Z');

describe('toMixerEvent', { tags: ['plugin', 'unit'] }, () => {
    test.each(CLAUDE_CODE_EVENTS)('maps %s to its mixer event', (hookEvent) => {
        const record = toMixerEvent(
            { hook_event_name: hookEvent, session_id: 'abc' },
            NOW,
        );

        expect(record).toEqual({
            event: MIXER_EVENTS[hookEvent],
            sessionId: 'abc',
            at: '2026-12-18T12:00:00.000Z',
        });
    });

    const ignored = [
        {
            name: 'an event the mixer does not follow',
            payload: { hook_event_name: 'FileChanged' },
        },
        { name: 'a payload without an event', payload: { session_id: 'abc' } },
        { name: 'a payload that is not an object', payload: 'SessionStart' },
        {
            name: 'an inherited event name',
            payload: { hook_event_name: 'toString' },
        },
    ];

    test.each(ignored)('ignores $name', ({ payload }) => {
        expect(toMixerEvent(payload, NOW)).toBeNull();
    });

    test('keeps the event when the session id is missing', () => {
        const record = toMixerEvent({ hook_event_name: 'PreCompact' }, NOW);

        expect(record?.sessionId).toBeNull();
    });
});

describe('toMixerEvent', { tags: ['plugin', 'property'] }, () => {
    test.prop([fc.jsonValue()])(
        'never throws on any JSON payload',
        (payload) => {
            expect(() => toMixerEvent(payload, NOW)).not.toThrow();
        },
    );
});
