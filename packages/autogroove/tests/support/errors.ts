export interface CaughtError {
    readonly name: string;
    readonly message: string;
}

export function catchError(action: () => unknown): CaughtError | null {
    try {
        action();
    } catch (error: unknown) {
        if (error instanceof Error) {
            return { name: error.name, message: error.message };
        }
    }

    return null;
}
