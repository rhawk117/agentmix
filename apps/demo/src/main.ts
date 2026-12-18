import { createRng, STEPS_PER_BAR, steps } from 'autogroove';
import type { Steps } from 'autogroove';
import { stepsToPattern } from 'autogroove-strudel';

const GROOVES = [
    'x...x...x...x...',
    'x.....x...x.....',
    'x..x..x...x..x..',
] as const;

function readSeed(location: Location): string {
    const requested = new URLSearchParams(location.search).get('seed');

    return requested ?? 'demo';
}

function countOnsets(groove: Steps): number {
    const haps = stepsToPattern(groove, 'kick').queryArc(0, groove.bars);
    const onsets = haps.filter((hap) => hap.hasOnset());

    return onsets.length;
}

function renderGrid(grid: HTMLElement, groove: Steps): void {
    const hits = new Set(groove.hits);
    const stepCount = groove.bars * STEPS_PER_BAR;
    const cells = Array.from({ length: stepCount }, () =>
        document.createElement('li'),
    );

    for (const [index, cell] of cells.entries()) {
        cell.classList.toggle('hit', hits.has(index));
    }

    grid.replaceChildren(...cells);
}

function main(): void {
    const seed = readSeed(window.location);
    const groove = steps(createRng(seed).pick(GROOVES));
    const grid = document.querySelector<HTMLElement>('#grid');
    const label = document.querySelector<HTMLElement>('#seed');

    if (grid === null || label === null) {
        throw new Error('The demo page is missing #grid or #seed');
    }

    label.textContent = `Seed "${seed}" plays ${countOnsets(groove)} kicks per bar`;
    renderGrid(grid, groove);
}

main();
