export type Bump = 'major' | 'minor' | 'patch';

interface Version {
    readonly major: number;
    readonly minor: number;
    readonly patch: number;
}

const VERSION_PATTERN = /^(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)$/u;

export class VersionError extends Error {
    override readonly name = 'VersionError';
}

function parseVersion(text: string): Version {
    const groups = VERSION_PATTERN.exec(text)?.groups ?? null;

    if (groups === null) {
        throw new VersionError(`Version "${text}" must look like 1.2.3`);
    }

    return {
        major: Number(groups['major']),
        minor: Number(groups['minor']),
        patch: Number(groups['patch']),
    };
}

const BUMPERS: Readonly<Record<Bump, (version: Version) => Version>> = {
    major: (version) => ({ major: version.major + 1, minor: 0, patch: 0 }),
    minor: (version) => ({
        major: version.major,
        minor: version.minor + 1,
        patch: 0,
    }),
    patch: (version) => ({ ...version, patch: version.patch + 1 }),
};

export function parseBump(value: string): Bump {
    if (value === 'major' || value === 'minor' || value === 'patch') {
        return value;
    }

    throw new VersionError(
        `Bump must be major, minor or patch, got "${value}"`,
    );
}

export function nextVersion(current: string, bump: Bump): string {
    const parsed = parseVersion(current);
    const next = BUMPERS[bump](parsed);

    return `${next.major}.${next.minor}.${next.patch}`;
}

export function formatTag(packageName: string, version: string): string {
    return `${packageName}/v${version}`;
}
