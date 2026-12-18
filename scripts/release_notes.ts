import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createGit } from './release/git.ts';
import { writeOutputs } from './release/github_output.ts';
import { changeRange, renderNotes } from './release/notes.ts';
import { RELEASED_PACKAGE_PATH } from './release/released_package.ts';

const FIRST_ARGUMENT = 2;
const USAGE =
    'Usage: bun scripts/release_notes.ts <tag> <release-sha> [previous-tag]';

async function main(): Promise<void> {
    const [tag = '', sha = '', previous = ''] =
        process.argv.slice(FIRST_ARGUMENT);

    if (tag === '' || sha === '') {
        throw new Error(USAGE);
    }

    const root = fileURLToPath(new URL('..', import.meta.url));
    const previousTag = previous === '' ? null : previous;
    const repository =
        process.env['GITHUB_REPOSITORY'] ?? 'rhawk117/autogroove';
    const notesFile = join(
        process.env['RUNNER_TEMP'] ?? tmpdir(),
        'release-notes.md',
    );
    const range = changeRange(previousTag, sha);
    const subjects = await createGit(root).subjects(
        range,
        RELEASED_PACKAGE_PATH,
    );
    const notes = renderNotes({ repository, tag, previousTag, subjects });

    await writeFile(notesFile, notes);
    await writeOutputs(
        { 'notes-file': notesFile },
        process.env['GITHUB_OUTPUT'] ?? null,
    );
}

await main();
