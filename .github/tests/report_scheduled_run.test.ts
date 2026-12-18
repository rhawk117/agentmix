import { mkdirSync } from 'node:fs';

import { afterEach, describe, expect, test } from 'vitest';

import { createWorkspace, runScript } from './support/script_harness.ts';
import type { Workspace } from './support/script_harness.ts';

const SCRIPT = '.github/scripts/report-scheduled-run.sh';
const ISSUE_TITLE = 'Nightly deep property tests failed';
const BOT_LOGIN = 'github-actions[bot]';
const OPEN_ISSUE = 7;
const RUN_URL = 'https://github.example/owner/repo/actions/runs/42';
const ARTIFACT = 'findings';
const FINDINGS_NAME = 'report.json';

const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$FAKE_GH_LOG"
if [[ $1 == issue && $2 == list ]]; then
  while (($#)); do [[ $1 == --jq ]] && filter=$2; shift; done
  jq -r "$filter" < "$FAKE_GH_ISSUES"
elif [[ $1 == run && $2 == download ]]; then
  [[ -f $FAKE_GH_ARTIFACT ]] || exit 1
  while (($#)); do [[ $1 == --dir ]] && directory=$2; shift; done
  cp "$FAKE_GH_ARTIFACT" "$directory/${FINDINGS_NAME}"
fi
`;

type FindingsFormat = 'none' | 'sarif' | 'vitest' | 'stryker';

interface Scenario {
    readonly result: 'success' | 'failure';
    readonly issueAuthors: readonly string[];
    readonly format: FindingsFormat;
    readonly findings: string | null;
}

interface Outcome {
    readonly exitCode: number;
    readonly mutatingCalls: readonly string[];
    readonly report: string;
}

const workspaces: Workspace[] = [];

afterEach(() => {
    for (const workspace of workspaces.splice(0)) {
        workspace.remove();
    }
});

function openIssues(authors: readonly string[]): string {
    const issues = authors.map((login) => ({
        number: OPEN_ISSUE,
        title: ISSUE_TITLE,
        author: { login },
    }));

    return JSON.stringify(issues);
}

function isMutating(call: string): boolean {
    return !call.startsWith('issue list') && !call.startsWith('run download');
}

function scenarioEnv(
    workspace: Workspace,
    scenario: Scenario,
): Map<string, string> {
    return new Map([
        ['GITHUB_SERVER_URL', 'https://github.example'],
        ['GITHUB_REPOSITORY', 'owner/repo'],
        ['GITHUB_RUN_ID', '42'],
        ['GITHUB_SHA', 'abc123'],
        ['GITHUB_STEP_SUMMARY', workspace.path('summary.md')],
        ['RUNNER_TEMP', workspace.path('runner')],
        ['CI', 'true'],
        ['ISSUE_TITLE', ISSUE_TITLE],
        ['RUN_RESULT', scenario.result],
        ['FINDINGS_FORMAT', scenario.format],
        ['FINDINGS_ARTIFACT', scenario.format === 'none' ? '' : ARTIFACT],
        ['FINDINGS_NAME', FINDINGS_NAME],
        ['FAKE_GH_LOG', workspace.path('gh.log')],
        ['FAKE_GH_ISSUES', workspace.path('issues.json')],
        ['FAKE_GH_ARTIFACT', workspace.path('artifact.json')],
    ]);
}

function runReporter(scenario: Scenario): Outcome {
    const workspace = createWorkspace('report-scheduled-run-');

    workspaces.push(workspace);
    mkdirSync(workspace.path('runner'));
    mkdirSync(workspace.path('bin'));
    workspace.writeExecutable('bin/gh', FAKE_GH);
    workspace.write('issues.json', openIssues(scenario.issueAuthors));

    if (scenario.findings !== null) {
        workspace.write('artifact.json', scenario.findings);
    }

    const result = runScript({
        script: SCRIPT,
        env: scenarioEnv(workspace, scenario),
        stdin: '',
        binDirectory: workspace.path('bin'),
    });
    const calls = workspace.read('gh.log').split('\n');

    return {
        exitCode: result.exitCode,
        mutatingCalls: calls.filter((call) => call !== '' && isMutating(call)),
        report: workspace.read('runner/scheduled-run-report.md'),
    };
}

const SARIF = JSON.stringify({
    runs: [
        {
            results: [
                { ruleId: 'GHSA-1', level: 'error', message: { text: 'bad' } },
            ],
        },
    ],
});

const VITEST = JSON.stringify({
    numTotalTests: 9,
    testResults: [
        {
            assertionResults: [
                {
                    status: 'passed',
                    fullName: 'createRng picks',
                    failureMessages: [],
                },
                {
                    status: 'failed',
                    fullName: 'steps reads every hit',
                    failureMessages: [
                        'Property failed after 3 tests\n{ seed: 12, path: "0" }',
                    ],
                },
            ],
        },
    ],
});

const STRYKER = JSON.stringify({
    files: {
        'packages/autogroove/src/rhythm/steps.ts': {
            mutants: [
                {
                    status: 'Killed',
                    mutatorName: 'EqualityOperator',
                    location: { start: { line: 3 } },
                },
                {
                    status: 'Survived',
                    mutatorName: 'StringLiteral',
                    location: { start: { line: 9 } },
                },
            ],
        },
    },
});

describe('report-scheduled-run.sh', { tags: ['scripts', 'unit'] }, () => {
    test('closes the open bot issue when the run succeeds', () => {
        const outcome = runReporter({
            result: 'success',
            issueAuthors: [BOT_LOGIN],
            format: 'none',
            findings: null,
        });

        expect(outcome.mutatingCalls).toEqual([
            `issue close ${OPEN_ISSUE} --reason completed --comment Passed again: ${RUN_URL}`,
        ]);
    });

    test('changes nothing when the run succeeds with no open issue', () => {
        const outcome = runReporter({
            result: 'success',
            issueAuthors: [],
            format: 'none',
            findings: null,
        });

        expect({
            exitCode: outcome.exitCode,
            calls: outcome.mutatingCalls,
        }).toEqual({
            exitCode: 0,
            calls: [],
        });
    });

    test('edits the open bot issue instead of opening another', () => {
        const outcome = runReporter({
            result: 'failure',
            issueAuthors: [BOT_LOGIN],
            format: 'sarif',
            findings: SARIF,
        });

        const editCall = new RegExp(
            `^issue edit ${OPEN_ISSUE} --body-file `,
            'u',
        );

        expect(outcome.mutatingCalls).toEqual([
            expect.stringMatching(editCall),
        ]);
    });

    test('opens an issue when only someone else has one with the same title', () => {
        const outcome = runReporter({
            result: 'failure',
            issueAuthors: ['someone-else'],
            format: 'sarif',
            findings: SARIF,
        });

        expect(outcome.mutatingCalls).toEqual([
            expect.stringMatching(
                /^issue create --title Nightly deep property tests failed --body-file /u,
            ),
        ]);
    });

    const formats = [
        {
            name: 'SARIF findings',
            format: 'sarif',
            findings: SARIF,
            expected: '- **GHSA-1** (error): bad',
        },
        {
            name: 'failed Vitest tests with their seed',
            format: 'vitest',
            findings: VITEST,
            expected:
                '- **steps reads every hit**: Property failed after 3 tests { seed: 12, path: "0" }',
        },
        {
            name: 'surviving Stryker mutants and the score',
            format: 'stryker',
            findings: STRYKER,
            expected: '**Mutation score:** 50% (1 undetected of 2)',
        },
        {
            name: 'a note when the artifact is missing',
            format: 'stryker',
            findings: null,
            expected: 'No valid findings report was generated.',
        },
    ] as const;

    test.each(formats)(
        'writes $name into the report',
        ({ format, findings, expected }) => {
            const outcome = runReporter({
                result: 'failure',
                issueAuthors: [],
                format,
                findings,
            });

            expect(outcome.report).toContain(expected);
        },
    );
});
