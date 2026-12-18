import { describe, expect, test } from 'vitest';

import { REPOSITORY_ROOT, runScript } from './support/script_harness.ts';

const SCRIPT = '.claude/hooks/suppressions.sh';
const TARGET = `${REPOSITORY_ROOT}/packages/autogroove/src/types.ts`;

interface EditPayload {
    readonly filePath: string;
    readonly before: string;
    readonly after: string;
}

function runHook(payload: EditPayload): string {
    const stdin = JSON.stringify({
        tool_name: 'Edit',
        tool_input: {
            file_path: payload.filePath,
            old_string: payload.before,
            new_string: payload.after,
        },
    });
    const env = new Map([['CLAUDE_PROJECT_DIR', REPOSITORY_ROOT]]);
    const result = runScript({
        script: SCRIPT,
        env,
        stdin,
        binDirectory: null,
    });

    return result.stdout;
}

describe('suppressions.sh', { tags: ['scripts', 'unit'] }, () => {
    const askingCases = [
        {
            name: 'a lint suppression',
            added: '// oxlint-disable-next-line no-explicit-any',
        },
        {
            name: 'a mutation-testing exclusion',
            added: '// Stryker disable next-line all: reason',
        },
    ];

    test.each(askingCases)('asks before an edit adds $name', ({ added }) => {
        const output = runHook({
            filePath: TARGET,
            before: 'export type',
            after: `${added}\nexport type`,
        });

        expect(JSON.parse(output)).toEqual({
            hookSpecificOutput: {
                hookEventName: 'PreToolUse',
                permissionDecision: 'ask',
                permissionDecisionReason: `This edit adds suppressions to packages/autogroove/src/types.ts:\n${added}`,
            },
        });
    });

    const silentCases = [
        {
            name: 'an edit that keeps an existing suppression',
            filePath: TARGET,
            before: '// @ts-expect-error reason\nconst a = 1;',
            after: 'const b = 2;\n// @ts-expect-error reason',
        },
        {
            name: 'an edit with no suppression',
            filePath: TARGET,
            before: 'const a = 1;',
            after: 'const b = 2;',
        },
        {
            name: 'a file outside the project',
            filePath: '/tmp/elsewhere.ts',
            before: '',
            after: '// @ts-ignore',
        },
    ];

    test.each(silentCases)('stays silent for $name', (payload) => {
        expect(runHook(payload)).toBe('');
    });
});
