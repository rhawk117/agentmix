import { jobNarrator } from './narration.ts';
import type { Comment, Context, Job, RunPort, Settings } from './narration.ts';

const PAGE_SIZE = 100;

export interface Github {
    paginate(route: unknown, params: object): Promise<unknown[]>;
    readonly rest: {
        readonly actions: { readonly listJobsForWorkflowRunAttempt: unknown };
        readonly issues: {
            readonly listComments: unknown;
            updateComment(params: object): Promise<unknown>;
            createComment(params: object): Promise<unknown>;
        };
    };
}

export interface Core {
    info(message: string): void;
    setFailed(message: string): void;
    readonly summary: {
        addRaw(text: string, addEol: boolean): { write(): Promise<unknown> };
    };
}

export interface Octokit {
    readonly github: Github;
    readonly context: Context;
    readonly core: Core;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isJob(value: unknown): value is Job {
    return (
        isRecord(value) &&
        typeof value['name'] === 'string' &&
        typeof value['status'] === 'string'
    );
}

function isComment(value: unknown): value is Comment {
    return isRecord(value) && typeof value['id'] === 'number';
}

function readSettings(env: NodeJS.ProcessEnv): Settings {
    const branch = env['GITHUB_HEAD_REF'] ?? env['GITHUB_REF_NAME'] ?? '';

    return {
        title: env['NARRATOR_TITLE'] ?? 'CI Results',
        delimiter: env['NARRATOR_DELIMITER'] ?? '<!-- workflow-narrator:ci -->',
        jobName: env['NARRATOR_JOB_NAME'] ?? 'Workflow Narrator',
        branch: branch === '' ? null : branch,
        runAttempt: Number(env['GITHUB_RUN_ATTEMPT']),
    };
}

function createRunPort(octokit: Octokit, settings: Settings): RunPort {
    const { github, context, core } = octokit;
    const { issues } = github.rest;

    async function listJobs(): Promise<readonly Job[]> {
        const jobs = await github.paginate(
            github.rest.actions.listJobsForWorkflowRunAttempt,
            {
                ...context.repo,
                run_id: context.runId,
                attempt_number: settings.runAttempt,
                per_page: PAGE_SIZE,
            },
        );

        return jobs.filter((job) => isJob(job));
    }

    async function listComments(
        issueNumber: number,
    ): Promise<readonly Comment[]> {
        const comments = await github.paginate(issues.listComments, {
            ...context.repo,
            issue_number: issueNumber,
            per_page: PAGE_SIZE,
        });

        return comments.filter((comment) => isComment(comment));
    }

    async function updateComment(
        commentId: number,
        body: string,
    ): Promise<void> {
        await issues.updateComment({
            ...context.repo,
            comment_id: commentId,
            body,
        });
    }

    async function createComment(
        issueNumber: number,
        body: string,
    ): Promise<void> {
        await issues.createComment({
            ...context.repo,
            issue_number: issueNumber,
            body,
        });
    }

    async function writeSummary(text: string): Promise<void> {
        await core.summary.addRaw(text, true).write();
    }

    function info(message: string): void {
        core.info(message);
    }

    return {
        listJobs,
        listComments,
        updateComment,
        createComment,
        writeSummary,
        info,
    };
}

export async function narrate(octokit: Octokit): Promise<void> {
    const settings = readSettings(process.env);
    const port = createRunPort(octokit, settings);
    const request = { context: octokit.context, settings };

    await jobNarrator(port, request).catch((error: unknown) => {
        octokit.core.setFailed(
            `Failed to generate workflow narration: ${String(error)}`,
        );
    });
}
