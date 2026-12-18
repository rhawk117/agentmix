import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';

import { nextVersion, parseBump, VersionError } from '../../release/version.ts';

function versionParts(): fc.Arbitrary<readonly [number, number, number]> {
    const part = fc.nat({ max: 999 });

    return fc.tuple(part, part, part);
}

describe('nextVersion', { tags: ['scripts', 'property'] }, () => {
    test.prop([versionParts()])(
        'bumps one part and resets the smaller ones',
        ([major, minor, patch]) => {
            const current = `${major}.${minor}.${patch}`;
            const bumped = {
                major: nextVersion(current, 'major'),
                minor: nextVersion(current, 'minor'),
                patch: nextVersion(current, 'patch'),
            };

            expect(bumped).toEqual({
                major: `${major + 1}.0.0`,
                minor: `${major}.${minor + 1}.0`,
                patch: `${major}.${minor}.${patch + 1}`,
            });
        },
    );
});

describe('release version input', { tags: ['scripts', 'unit'] }, () => {
    const versions = [
        { name: 'a prerelease', version: '1.2.3-beta.1' },
        { name: 'a missing part', version: '1.2' },
        { name: 'a leading v', version: 'v1.2.3' },
    ];

    test.each(versions)('rejects $name', ({ version }) => {
        expect(() => nextVersion(version, 'patch')).toThrow(VersionError);
    });

    test('rejects a bump outside major, minor and patch', () => {
        expect(() => parseBump('huge')).toThrow(VersionError);
    });
});
