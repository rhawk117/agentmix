import { mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, test } from 'vitest';

import {
    createWorkspace,
    REPOSITORY_ROOT,
    runScript,
} from './support/script_harness.ts';
import type { ScriptResult, Workspace } from './support/script_harness.ts';

const SCRIPT = '.claude/hooks/format.sh';
const BLOCKING_EXIT_CODE = 2;

const workspaces: Workspace[] = [];

afterEach(() => {
    for (const workspace of workspaces.splice(0)) {
        workspace.remove();
    }
});

function projectWith(fileName: string, contents: string): Workspace {
    const project = createWorkspace('format-hook-');
    const nodeModules = join(REPOSITORY_ROOT, 'node_modules');

    workspaces.push(project);
    symlinkSync(nodeModules, project.path('node_modules'));
    mkdirSync(project.path('src'));
    project.write('package.json', '{"private": true}');
    project.write('.oxlintrc.json', '{"categories": {"correctness": "error"}}');
    project.write(fileName, contents);

    return project;
}

function runHook(project: Workspace, fileName: string): ScriptResult {
    const stdin = JSON.stringify({
        tool_input: { file_path: project.path(fileName) },
    });
    const env = new Map([['CLAUDE_PROJECT_DIR', project.directory]]);

    return runScript({ script: SCRIPT, env, stdin, binDirectory: null });
}

describe('format.sh', { tags: ['scripts', 'slow'] }, () => {
    test('formats the edited file and exits cleanly', () => {
        const project = projectWith(
            'src/clean.ts',
            'export const answer   =   42\n',
        );
        const result = runHook(project, 'src/clean.ts');

        expect({
            exitCode: result.exitCode,
            file: project.read('src/clean.ts'),
        }).toEqual({
            exitCode: 0,
            file: 'export const answer = 42;\n',
        });
    });

    test('blocks with the lint findings it cannot fix', () => {
        const source = [
            'export function isText(value: unknown): boolean {',
            "    return typeof value === 'strng';",
            '}',
            '',
        ].join('\n');
        const project = projectWith('src/broken.ts', source);
        const result = runHook(project, 'src/broken.ts');

        expect({
            exitCode: result.exitCode,
            mentions: result.stderr.includes('valid-typeof'),
        }).toEqual({
            exitCode: BLOCKING_EXIT_CODE,
            mentions: true,
        });
    });

    test('ignores file types it does not format', () => {
        const project = projectWith('src/notes.txt', 'messy    text');
        const result = runHook(project, 'src/notes.txt');

        expect({
            exitCode: result.exitCode,
            file: project.read('src/notes.txt'),
        }).toEqual({
            exitCode: 0,
            file: 'messy    text',
        });
    });
});
