export const STEPS_PER_BAR = 16;

const HIT = 'x';
const REST = '.';

export interface Steps {
    readonly bars: number;
    readonly hits: readonly number[];
}

export class StepsSyntaxError extends SyntaxError {
    override readonly name = 'StepsSyntaxError';
}

function findInvalidCell(cells: readonly string[]): number {
    return cells.findIndex((cell) => cell !== HIT && cell !== REST);
}

export function steps(pattern: string): Steps {
    const cells = Array.from(pattern);
    const invalidIndex = findInvalidCell(cells);

    if (invalidIndex !== -1) {
        throw new StepsSyntaxError(
            `Step ${invalidIndex} is "${cells[invalidIndex]}"; use "${HIT}" for a hit and "${REST}" for a rest`,
        );
    }

    if (cells.length === 0 || cells.length % STEPS_PER_BAR !== 0) {
        throw new StepsSyntaxError(
            `A pattern needs a multiple of ${STEPS_PER_BAR} steps, got ${cells.length}`,
        );
    }

    const indices = [...cells.keys()];
    const hits = indices.filter((index) => cells[index] === HIT);

    return Object.freeze({
        bars: cells.length / STEPS_PER_BAR,
        hits: Object.freeze(hits),
    });
}
