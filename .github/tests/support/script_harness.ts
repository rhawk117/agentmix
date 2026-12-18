import { spawnSync } from 'node:child_process';
import {
    chmodSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXECUTABLE_MODE = 0o755;
const FAILURE_EXIT_CODE = 1;

export const REPOSITORY_ROOT = resolve(
    fileURLToPath(import.meta.url),
    '../../../..',
);

export interface ScriptRun {
    readonly script: string;
    readonly env: ReadonlyMap<string, string>;
    readonly stdin: string;
    readonly binDirectory: string | null;
}

export interface ScriptResult {
    readonly exitCode: number;
    readonly stdout: string;
    readonly stderr: string;
}

export interface Workspace {
    readonly directory: string;
    path(name: string): string;
    write(name: string, contents: string): string;
    read(name: string): string;
    writeExecutable(name: string, contents: string): string;
    remove(): void;
}

function inheritedEnv(): Array<[string, string]> {
    const entries = Object.entries(process.env);

    return entries.flatMap(([key, value]) =>
        value == null ? [] : [[key, value]],
    );
}

export function runScript(run: ScriptRun): ScriptResult {
    const inheritedPath = process.env['PATH'] ?? '';
    const path =
        run.binDirectory === null
            ? inheritedPath
            : `${run.binDirectory}${delimiter}${inheritedPath}`;
    const env = Object.fromEntries([
        ...inheritedEnv(),
        ...run.env,
        ['PATH', path],
    ]);
    const scriptPath = join(REPOSITORY_ROOT, run.script);
    const result = spawnSync('bash', [scriptPath], {
        cwd: REPOSITORY_ROOT,
        input: run.stdin,
        encoding: 'utf8',
        env,
    });

    return {
        exitCode: result.status ?? FAILURE_EXIT_CODE,
        stdout: result.stdout,
        stderr: result.stderr,
    };
}

export function createWorkspace(prefix: string): Workspace {
    const template = join(tmpdir(), prefix);
    const directory = mkdtempSync(template);

    function path(name: string): string {
        return join(directory, name);
    }

    function write(name: string, contents: string): string {
        const target = path(name);

        writeFileSync(target, contents);

        return target;
    }

    function read(name: string): string {
        const target = path(name);

        return readFileSync(target, { encoding: 'utf8', flag: 'a+' });
    }

    function writeExecutable(name: string, contents: string): string {
        const target = write(name, contents);

        chmodSync(target, EXECUTABLE_MODE);

        return target;
    }

    function remove(): void {
        rmSync(directory, { recursive: true, force: true });
    }

    return { directory, path, write, read, writeExecutable, remove };
}
