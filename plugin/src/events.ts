export const CLAUDE_CODE_EVENTS = [
    'SessionStart',
    'UserPromptSubmit',
    'PreToolUse',
    'PostToolUseFailure',
    'SubagentStart',
    'SubagentStop',
    'PreCompact',
    'PostCompact',
    'Stop',
    'SessionEnd',
] as const;

export type ClaudeCodeEvent = (typeof CLAUDE_CODE_EVENTS)[number];

export type MixerEvent =
    | 'session-start'
    | 'prompt'
    | 'tool-call'
    | 'tool-failed'
    | 'agent-spawned'
    | 'agent-done'
    | 'compacting'
    | 'compacted'
    | 'turn-done'
    | 'session-end';

export interface MixerEventRecord {
    readonly event: MixerEvent;
    readonly sessionId: string | null;
    readonly at: string;
}

export const MIXER_EVENTS: Readonly<Record<ClaudeCodeEvent, MixerEvent>> = {
    SessionStart: 'session-start',
    UserPromptSubmit: 'prompt',
    PreToolUse: 'tool-call',
    PostToolUseFailure: 'tool-failed',
    SubagentStart: 'agent-spawned',
    SubagentStop: 'agent-done',
    PreCompact: 'compacting',
    PostCompact: 'compacted',
    Stop: 'turn-done',
    SessionEnd: 'session-end',
};

function isClaudeCodeEvent(value: unknown): value is ClaudeCodeEvent {
    return typeof value === 'string' && Object.hasOwn(MIXER_EVENTS, value);
}

function readField(payload: object, field: string): unknown {
    return Object.hasOwn(payload, field) ? Reflect.get(payload, field) : null;
}

export function toMixerEvent(
    payload: unknown,
    now: Date,
): MixerEventRecord | null {
    if (typeof payload !== 'object' || payload === null) {
        return null;
    }

    const hookEvent = readField(payload, 'hook_event_name');
    const sessionId = readField(payload, 'session_id');

    if (!isClaudeCodeEvent(hookEvent)) {
        return null;
    }

    return {
        event: MIXER_EVENTS[hookEvent],
        sessionId: typeof sessionId === 'string' ? sessionId : null,
        at: now.toISOString(),
    };
}
