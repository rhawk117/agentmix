// MIGRATE:: drop this shim once @strudel/pattern ships its own types; until then the dist .d.ts of autogroove-strudel names an untyped package
declare module '@strudel/pattern' {
    export interface Fraction {
        valueOf(): number;
    }

    export interface TimeSpan {
        readonly begin: Fraction;
        readonly end: Fraction;
    }

    export interface Hap<T> {
        readonly whole: TimeSpan | null;
        readonly value: T;
        hasOnset(): boolean;
    }

    export interface Pattern<T> {
        queryArc(begin: number, end: number): Array<Hap<T>>;
        slow(factor: number): Pattern<T>;
    }

    export const silence: Pattern<never>;
    export function pure<T>(value: T): Pattern<T>;
    export function fastcat<T>(...patterns: Array<Pattern<T>>): Pattern<T>;
}
