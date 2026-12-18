export interface Step {
    readonly name: string;
    readonly conclusion?: string | null;
}

export interface Job {
    readonly name: string;
    readonly status: string;
    readonly conclusion?: string | null;
    readonly started_at?: string | null;
    readonly completed_at?: string | null;
    readonly runner_name?: string | null;
    readonly html_url?: string | null;
    readonly steps?: readonly Step[];
}

export interface Settings {
    readonly title: string;
    readonly delimiter: string;
    readonly jobName: string;
    readonly branch: string | null;
    readonly runAttempt: number;
}

export interface PullRequest {
    readonly number: number;
    readonly head: {
        readonly sha: string;
        readonly repo?: { readonly full_name?: string } | null;
    };
}

export interface Context {
    readonly repo: { readonly owner: string; readonly repo: string };
    readonly serverUrl: string;
    readonly sha: string;
    readonly workflow: string;
    readonly runNumber: number;
    readonly runId: number;
    readonly actor: string;
    readonly eventName: string;
    readonly payload: { readonly pull_request?: PullRequest };
}

export interface Comment {
    readonly id: number;
    readonly body?: string | null;
    readonly user?: { readonly login?: string } | null;
}

export interface RunPort {
    listJobs(): Promise<readonly Job[]>;
    listComments(issueNumber: number): Promise<readonly Comment[]>;
    updateComment(commentId: number, body: string): Promise<void>;
    createComment(issueNumber: number, body: string): Promise<void>;
    writeSummary(text: string): Promise<void>;
    info(message: string): void;
}

export type NarrationStatus = 'empty' | 'pending' | 'failed' | 'completed';

export interface JobHistoryRequest {
    readonly jobHistory: readonly Job[];
    readonly context: Context;
    readonly settings: Settings;
}

export interface NarratorRequest {
    readonly context: Context;
    readonly settings: Settings;
}

export const STATUS_LINES: Readonly<Record<NarrationStatus, string>> = {
    empty: ':warning: No jobs found',
    pending: ':hourglass: Workflow in progress',
    failed: ':warning: One or more jobs failed',
    completed: ':heavy_check_mark: Reported jobs completed without failures',
};

const FAILED_RESULTS: ReadonlySet<string> = new Set([
    'failure',
    'cancelled',
    'timed_out',
    'action_required',
]);

const RESULT_ICONS: ReadonlyMap<string, string> = new Map([
    ['success', ':heavy_check_mark:'],
    ['failure', ':x:'],
    ['cancelled', ':no_entry:'],
    ['skipped', ':fast_forward:'],
    ['timed_out', ':warning:'],
    ['in_progress', ':hourglass:'],
    ['queued', ':hourglass:'],
]);

const BOT_LOGIN = 'github-actions[bot]';
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SHORT_SHA_LENGTH = 7;

function jobResult(job: Job): string {
    return job.conclusion ?? job.status;
}

function formatDuration(job: Job): string {
    const started = job.started_at ?? null;
    const completed = job.completed_at ?? null;

    if (started === null || completed === null) {
        return 'n/a';
    }

    const elapsed = Date.parse(completed) - Date.parse(started);
    const seconds = Math.round(elapsed / MILLISECONDS_PER_SECOND);
    const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);

    return `${minutes}m ${seconds % SECONDS_PER_MINUTE}s`;
}

export function formatJobRow(job: Job): string {
    const result = jobResult(job);
    const icon = RESULT_ICONS.get(result) ?? ':grey_question:';
    const title = `${result.charAt(0).toUpperCase()}${result.slice(1)}`;
    const name = job.name.replaceAll('|', String.raw`\|`);
    const runner = job.runner_name ?? 'n/a';
    const link = job.html_url ?? '';

    return `| ${name} | ${icon} ${title} | ${formatDuration(job)} | ${runner} | [View Job](${link}) |`;
}

function formatFailedSteps(job: Job): readonly string[] {
    const steps = job.steps ?? [];
    const failed = steps.filter((step) => step.conclusion === 'failure');
    const link = job.html_url ?? '';

    return failed.map(
        (step) => `- **${job.name}:** ${step.name} ([logs](${link}))`,
    );
}

function summarizeResults(jobs: readonly Job[]): string {
    const counts = new Map<string, number>();

    for (const job of jobs) {
        const result = jobResult(job);
        const seen = counts.get(result) ?? 0;

        counts.set(result, seen + 1);
    }

    const parts = [...counts].map(([result, count]) => `${count} ${result}`);

    return parts.join(' · ');
}

function hasFailed(job: Job): boolean {
    const conclusion = job.conclusion ?? null;

    return conclusion !== null && FAILED_RESULTS.has(conclusion);
}

export function narrationStatus(jobs: readonly Job[]): NarrationStatus {
    if (jobs.length === 0) {
        return 'empty';
    }

    if (jobs.some((job) => hasFailed(job))) {
        return 'failed';
    }

    if (jobs.some((job) => job.status !== 'completed')) {
        return 'pending';
    }

    return 'completed';
}

function summaryHeader(context: Context, settings: Settings): string[] {
    const repositoryUrl = `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}`;
    const commit = context.payload.pull_request?.head.sha ?? context.sha;
    const shortCommit = commit.slice(0, SHORT_SHA_LENGTH);
    const runUrl = `${repositoryUrl}/actions/runs/${context.runId}`;

    return [
        settings.delimiter,
        `## ${settings.title}`,
        '',
        `**${context.workflow}** · [Run #${context.runNumber}](${runUrl}) · Attempt ${settings.runAttempt}`,
        '',
        `**Branch:** \`${settings.branch ?? ''}\``,
        `**Commit:** [\`${shortCommit}\`](${repositoryUrl}/commit/${commit})`,
        `**Triggered by:** @${context.actor} via \`${context.eventName}\``,
        '',
        '### Job Summary',
        '',
        '| Job | Result | Duration | Runner | Logs |',
        '| --- | --- | --- | --- | --- |',
    ];
}

export function narrateJobHistory(request: JobHistoryRequest): string {
    const { context, settings } = request;
    const jobs = request.jobHistory.filter(
        (job) => job.name !== settings.jobName,
    );
    const failedSteps = jobs.flatMap((job) => formatFailedSteps(job));
    const failedSection =
        failedSteps.length > 0
            ? ['', '### Failed Steps', '', ...failedSteps]
            : [];
    const results = summarizeResults(jobs);

    return [
        ...summaryHeader(context, settings),
        ...jobs.map((job) => formatJobRow(job)),
        '',
        `**${jobs.length} jobs:** ${results === '' ? 'none' : results}`,
        ...failedSection,
        '',
        STATUS_LINES[narrationStatus(jobs)],
    ].join('\n');
}

function isNarratorComment(comment: Comment, delimiter: string): boolean {
    const body = comment.body ?? '';

    return comment.user?.login === BOT_LOGIN && body.includes(delimiter);
}

async function upsertNarratorComment(
    port: RunPort,
    comment: {
        readonly issueNumber: number;
        readonly body: string;
        readonly delimiter: string;
    },
): Promise<void> {
    const comments = await port.listComments(comment.issueNumber);
    const existing =
        comments.find((candidate) =>
            isNarratorComment(candidate, comment.delimiter),
        ) ?? null;

    if (existing !== null) {
        await port.updateComment(existing.id, comment.body);

        return;
    }

    await port.createComment(comment.issueNumber, comment.body);
}

export function pullRequestToComment(
    context: Context,
    port: RunPort,
): PullRequest | null {
    const pullRequest = context.payload.pull_request ?? null;

    if (context.eventName !== 'pull_request' || pullRequest === null) {
        return null;
    }

    const repository = `${context.repo.owner}/${context.repo.repo}`;

    if (pullRequest.head.repo?.full_name !== repository) {
        port.info('Skipping comment for fork pull request.');

        return null;
    }

    return pullRequest;
}

export async function jobNarrator(
    port: RunPort,
    request: NarratorRequest,
): Promise<void> {
    const { context, settings } = request;
    const jobHistory = await port.listJobs();
    const narration = narrateJobHistory({ jobHistory, context, settings });

    await port.writeSummary(narration);

    const pullRequest = pullRequestToComment(context, port);

    if (pullRequest === null) {
        return;
    }

    await upsertNarratorComment(port, {
        issueNumber: pullRequest.number,
        body: narration,
        delimiter: settings.delimiter,
    });
}
