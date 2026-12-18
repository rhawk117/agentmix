import { fileURLToPath } from 'node:url';

import { createGit } from './release/git.ts';
import { writeOutputs } from './release/github_output.ts';
import { planRelease } from './release/plan.ts';
import { readReleasedPackage } from './release/released_package.ts';
import { parseBump } from './release/version.ts';

const BUMP_ARGUMENT = 2;

async function main(): Promise<void> {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const bump = parseBump(process.argv[BUMP_ARGUMENT] ?? '');
    const outputFile = process.env['GITHUB_OUTPUT'] ?? null;
    const releasedPackage = await readReleasedPackage(root);
    const existingTags = await createGit(root).tags(
        `${releasedPackage.name}/v*`,
    );
    const plan = planRelease({ releasedPackage, bump, existingTags });

    await writeOutputs(
        {
            version: plan.version,
            tag: plan.tag,
            'previous-tag': plan.previousTag ?? '',
        },
        outputFile,
    );
}

await main();
