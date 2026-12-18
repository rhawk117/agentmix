import { fastcat, pure, silence } from '@strudel/pattern';
import type { Pattern } from '@strudel/pattern';
import { STEPS_PER_BAR } from 'autogroove';
import type { Steps } from 'autogroove';

export interface SoundEvent {
    readonly s: string;
}

export function stepsToPattern(
    groove: Steps,
    sound: string,
): Pattern<SoundEvent> {
    const hits = new Set(groove.hits);
    const stepCount = groove.bars * STEPS_PER_BAR;
    const indices = [...Array.from({ length: stepCount }).keys()];
    const event = pure<SoundEvent>({ s: sound });
    const cells = indices.map((index) => (hits.has(index) ? event : silence));

    return fastcat(...cells).slow(groove.bars);
}
