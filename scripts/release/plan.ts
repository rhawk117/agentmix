import { formatTag, nextVersion } from './version.ts';
import type { Bump } from './version.ts';

export interface ReleasedPackage {
    readonly name: string;
    readonly version: string;
}

export interface PlanRequest {
    readonly releasedPackage: ReleasedPackage;
    readonly bump: Bump;
    readonly existingTags: readonly string[];
}

export interface ReleasePlan {
    readonly version: string;
    readonly tag: string;
    readonly previousTag: string | null;
}

export class TagTakenError extends Error {
    override readonly name = 'TagTakenError';
}

export function planRelease(request: PlanRequest): ReleasePlan {
    const { releasedPackage, bump, existingTags } = request;
    const version = nextVersion(releasedPackage.version, bump);
    const tag = formatTag(releasedPackage.name, version);
    const currentTag = formatTag(releasedPackage.name, releasedPackage.version);

    if (existingTags.includes(tag)) {
        throw new TagTakenError(
            `Tag ${tag} already exists, so package.json is behind the released version`,
        );
    }

    return {
        version,
        tag,
        previousTag: existingTags.includes(currentTag) ? currentTag : null,
    };
}
