import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';

import { toMixerEvent } from '../src/events.ts';

// MIGRATE:: the mod reads this log once it exists; replace the file with the mod's own transport if it offers one
const EVENT_LOG = 'events.jsonl';

function parsePayload(input: string): unknown {
    try {
        return JSON.parse(input);
    } catch {
        return null;
    }
}

async function main(): Promise<void> {
    const dataDirectory = process.env['CLAUDE_PLUGIN_DATA'] ?? null;
    const input = await text(process.stdin);
    const record = toMixerEvent(parsePayload(input), new Date());

    if (dataDirectory === null || record === null) {
        return;
    }

    await mkdir(dataDirectory, { recursive: true });
    await appendFile(
        join(dataDirectory, EVENT_LOG),
        `${JSON.stringify(record)}\n`,
    );
}

await main();
