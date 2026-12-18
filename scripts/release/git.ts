import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface Git {
    tags(pattern: string): Promise<readonly string[]>;
    subjects(range: string, path: string): Promise<readonly string[]>;
}

function splitLines(text: string): readonly string[] {
    return text.split('\n').filter((line) => line !== '');
}

export function createGit(cwd: string): Git {
    async function capture(args: readonly string[]): Promise<string> {
        const result = await run('git', [...args], { cwd });

        return result.stdout;
    }

    async function tags(pattern: string): Promise<readonly string[]> {
        await capture(['fetch', '--tags', '--quiet', 'origin']);

        const listing = await capture(['tag', '--list', pattern]);

        return splitLines(listing);
    }

    async function subjects(
        range: string,
        path: string,
    ): Promise<readonly string[]> {
        const log = await capture([
            'log',
            '--no-merges',
            '--format=%h %s',
            range,
            '--',
            path,
        ]);

        return splitLines(log);
    }

    return { tags, subjects };
}
