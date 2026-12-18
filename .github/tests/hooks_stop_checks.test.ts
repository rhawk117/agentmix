import { spawnSync } from 'node:child_process';

import { afterEach, describe, expect, test } from 'vitest';

import { createWorkspace, runScript } from './support/script_harness.ts';
import type { Workspace } from './support/script_harness.ts';

const SCRIPT = '.claude/hooks/stop_checks.sh';

const workspaces: Workspace[] = [];

afterEach(() => {
    for (const workspace of workspaces.splice(0)) {
        workspace.remove();
    }
});

function committedProject(): Workspace {
    const project = createWorkspace('stop-hook-');

    workspaces.push(project);
    project.write('README.md', '# fixture\n');

    const git = [
        '-c',
        'user.name=fixture',
        '-c',
        'user.email=fixture@example.com',
    ];

    spawnSync('git', ['init', '-q'], { cwd: project.directory });
    spawnSync('git', ['add', '.'], { cwd: project.directory });
    spawnSync('git', [...git, 'commit', '-qm', 'fixture'], {
        cwd: project.directory,
    });
    spawnSync('mkdir', ['node_modules'], { cwd: project.directory });

    return project;
}

describe('stop_checks.sh', { tags: ['scripts', 'unit'] }, () => {
    const cases = [
        {
            name: 'a second stop attempt in a row',
            payload: '{"stop_hook_active": true}',
        },
        {
            name: 'a clean working tree',
            payload: '{"stop_hook_active": false}',
        },
    ];

    test.each(cases)('lets Claude finish after $name', ({ payload }) => {
        const project = committedProject();
        const env = new Map([['CLAUDE_PROJECT_DIR', project.directory]]);
        const result = runScript({
            script: SCRIPT,
            env,
            stdin: payload,
            binDirectory: null,
        });

        expect({ exitCode: result.exitCode, stderr: result.stderr }).toEqual({
            exitCode: 0,
            stderr: '',
        });
    });
});
