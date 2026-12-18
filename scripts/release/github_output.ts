import { appendFile } from 'node:fs/promises';

export type Outputs = Readonly<Record<string, string>>;

export function formatOutputs(outputs: Outputs): string {
    const lines = Object.entries(outputs).map(
        ([key, value]) => `${key}=${value}`,
    );

    return `${lines.join('\n')}\n`;
}

export async function writeOutputs(
    outputs: Outputs,
    outputFile: string | null,
): Promise<void> {
    const text = formatOutputs(outputs);

    process.stdout.write(text);

    if (outputFile !== null) {
        await appendFile(outputFile, text);
    }
}
