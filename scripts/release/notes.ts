export interface NotesRequest {
    readonly repository: string;
    readonly tag: string;
    readonly previousTag: string | null;
    readonly subjects: readonly string[];
}

export function changeRange(previousTag: string | null, sha: string): string {
    return previousTag === null ? sha : `${previousTag}..${sha}`;
}

export function renderNotes(request: NotesRequest): string {
    const { repository, tag, previousTag, subjects } = request;
    const changes =
        subjects.length > 0
            ? subjects.map((subject) => `- ${subject}`)
            : ['- First release.'];
    const compare =
        previousTag === null
            ? []
            : [
                  '',
                  `**Full changes:** https://github.com/${repository}/compare/${previousTag}...${tag}`,
              ];

    return [
        `## ${tag}`,
        '',
        '### Changes',
        '',
        ...changes,
        ...compare,
        '',
    ].join('\n');
}
