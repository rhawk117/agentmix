import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { ReleasedPackage } from './plan.ts';

export const RELEASED_PACKAGE_PATH = 'packages/autogroove';

export class ManifestError extends Error {
    override readonly name = 'ManifestError';
}

function isManifest(value: unknown): value is ReleasedPackage {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    return (
        'name' in value &&
        'version' in value &&
        typeof value.name === 'string' &&
        typeof value.version === 'string'
    );
}

export async function readReleasedPackage(
    root: string,
): Promise<ReleasedPackage> {
    const manifestPath = join(root, RELEASED_PACKAGE_PATH, 'package.json');
    const text = await readFile(manifestPath, 'utf8');
    const manifest: unknown = JSON.parse(text);

    if (!isManifest(manifest)) {
        throw new ManifestError(
            `${manifestPath} needs a string name and version`,
        );
    }

    return { name: manifest.name, version: manifest.version };
}
