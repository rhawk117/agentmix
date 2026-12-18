import { describe, expect, test } from 'vitest';

import {
    formatJobRow,
    jobNarrator,
    narrateJobHistory,
    narrationStatus,
    STATUS_LINES,
} from '../scripts/narrator/narration.ts';
import type {
    Comment,
    Context,
    Job,
    RunPort,
    Settings,
} from '../scripts/narrator/narration.ts';

const DELIMITER = '<!-- workflow-narrator:ci -->';
const PULL_REQUEST_NUMBER = 12;

interface CommentWrite {
    readonly target: number;
    readonly body: string;
}

interface RecordingPort extends RunPort {
    readonly summaries: string[];
    readonly created: CommentWrite[];
    readonly updated: CommentWrite[];
}

function settings(): Settings {
    return {
        title: 'CI Results',
        delimiter: DELIMITER,
        jobName: 'Workflow Narrator',
        branch: 'feature',
        runAttempt: 1,
    };
}

function context(eventName: string): Context {
    return {
        repo: { owner: 'rhawk117', repo: 'autogroove' },
        serverUrl: 'https://github.com',
        sha: 'abcdef1234567',
        workflow: 'CI',
        runNumber: 3,
        runId: 99,
        actor: 'rhawk117',
        eventName,
        payload: {
            pull_request: {
                number: PULL_REQUEST_NUMBER,
                head: {
                    sha: 'abcdef1234567',
                    repo: { full_name: 'rhawk117/autogroove' },
                },
            },
        },
    };
}

function job(name: string, conclusion: string | null): Job {
    return {
        name,
        status: conclusion === null ? 'in_progress' : 'completed',
        conclusion,
        started_at: '2026-12-18T10:00:00Z',
        completed_at: '2026-12-18T10:01:05Z',
        runner_name: 'GitHub Actions 1',
        html_url: `https://github.com/jobs/${name}`,
    };
}

function recordingPort(
    jobs: readonly Job[],
    comments: readonly Comment[],
): RecordingPort {
    const summaries: string[] = [];
    const created: CommentWrite[] = [];
    const updated: CommentWrite[] = [];

    return {
        summaries,
        created,
        updated,
        listJobs: () => Promise.resolve(jobs),
        listComments: () => Promise.resolve(comments),
        updateComment(commentId: number, body: string): Promise<void> {
            updated.push({ target: commentId, body });

            return Promise.resolve();
        },
        createComment(issueNumber: number, body: string): Promise<void> {
            created.push({ target: issueNumber, body });

            return Promise.resolve();
        },
        writeSummary(text: string): Promise<void> {
            summaries.push(text);

            return Promise.resolve();
        },
        info(message: string): void {
            summaries.push(message);
        },
    };
}

function narratorRequest(eventName: string): {
    readonly context: Context;
    readonly settings: Settings;
} {
    return { context: context(eventName), settings: settings() };
}

describe('narrationStatus', { tags: ['scripts', 'unit'] }, () => {
    const cases = [
        { name: 'no jobs', jobs: [], expected: 'empty' },
        {
            name: 'a failed job',
            jobs: [job('test', 'failure')],
            expected: 'failed',
        },
        {
            name: 'a running job',
            jobs: [job('test', null)],
            expected: 'pending',
        },
        {
            name: 'only successes',
            jobs: [job('test', 'success')],
            expected: 'completed',
        },
    ] as const;

    test.each(cases)('reports $name as $expected', ({ jobs, expected }) => {
        expect(narrationStatus(jobs)).toBe(expected);
    });
});

describe('formatJobRow', { tags: ['scripts', 'unit'] }, () => {
    test('escapes pipes and shows the result, duration and log link', () => {
        const row = formatJobRow(job('lint | types', 'success'));

        expect(row).toBe(
            String.raw`| lint \| types | :heavy_check_mark: Success | 1m 5s | GitHub Actions 1 | [View Job](https://github.com/jobs/lint | types) |`,
        );
    });
});

describe('narrateJobHistory', { tags: ['scripts', 'unit'] }, () => {
    test('leaves out its own job and lists failed steps', () => {
        const failing: Job = {
            ...job('tests', 'failure'),
            steps: [
                { name: 'Run Property and Unit Tests', conclusion: 'failure' },
            ],
        };
        const narration = narrateJobHistory({
            jobHistory: [failing, job('Workflow Narrator', null)],
            context: context('pull_request'),
            settings: settings(),
        });

        expect(narration).toContain(
            '- **tests:** Run Property and Unit Tests ([logs](https://github.com/jobs/tests))',
        );
        expect(narration).not.toContain('| Workflow Narrator |');
        expect(narration.endsWith(STATUS_LINES.failed)).toBe(true);
    });
});

describe('jobNarrator', { tags: ['scripts', 'unit'] }, () => {
    test('updates its own earlier comment instead of adding one', async () => {
        const ownComment: Comment = {
            id: 5,
            body: `${DELIMITER}\nold`,
            user: { login: 'github-actions[bot]' },
        };
        const port = recordingPort([job('tests', 'success')], [ownComment]);

        await jobNarrator(port, narratorRequest('pull_request'));

        expect({
            created: port.created,
            updatedTargets: port.updated.map((write) => write.target),
        }).toEqual({
            created: [],
            updatedTargets: [5],
        });
    });

    test('comments once on a pull request that has no narration yet', async () => {
        const othersComment: Comment = {
            id: 6,
            body: DELIMITER,
            user: { login: 'someone' },
        };
        const port = recordingPort([job('tests', 'success')], [othersComment]);

        await jobNarrator(port, narratorRequest('pull_request'));

        expect(port.created.map((write) => write.target)).toEqual([
            PULL_REQUEST_NUMBER,
        ]);
    });

    test('only writes the job summary outside pull requests', async () => {
        const port = recordingPort([job('tests', 'success')], []);

        await jobNarrator(port, narratorRequest('push'));

        expect({
            summaries: port.summaries.length,
            created: port.created,
        }).toEqual({
            summaries: 1,
            created: [],
        });
    });
});
