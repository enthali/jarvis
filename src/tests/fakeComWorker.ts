import { EventEmitter } from 'events';
import { vi } from 'vitest';

type ExecCallback = (error: unknown, stdout?: string, stderr?: string) => void;
type ExecFile = (file: string, args: string[], options: { env: Record<string, string>; timeout: number }, callback: ExecCallback) => unknown;

const MARKER = /PIM:(unavailable|notFound|staleRef|needsUserInteraction|unsupported)/;

/**
 * `child_process.spawn` stand-in for the Outlook COM worker: each request line is answered by one call of
 * the per-call `execFile` mock (file `powershell`, script in `args[2]`, input in `env.JARVIS_PIM_INPUT`).
 * An `execFile` error with `killed` gets no answer, so the request runs into its limit (use fake timers).
 */
export function fakeSpawn(execFile: ExecFile) {
    return (): unknown => {
        const stdout = Object.assign(new EventEmitter(), { setEncoding() { /* utf8 only */ } });
        const stderr = Object.assign(new EventEmitter(), { setEncoding() { /* utf8 only */ } });
        const stdin = Object.assign(new EventEmitter(), {
            write(line: string, callback?: (error?: Error | null) => void): boolean {
                const request = JSON.parse(line) as { id: number; script: string; input: Record<string, unknown>; background: boolean };
                const env = {
                    JARVIS_PIM_INPUT: JSON.stringify({ ...request.input, background: request.background }),
                    JARVIS_ACTOR_NAMES: JSON.stringify(request.input.names ?? []),
                };
                execFile('powershell', ['-NoProfile', '-Command', request.script], { env, timeout: 0 }, (error, out, err) => {
                    if ((error as { killed?: boolean } | undefined | null)?.killed) { return; }
                    const marker = MARKER.exec(String(err ?? ''));
                    const reply = error
                        ? { id: request.id, ok: false, code: marker?.[1] ?? 'unavailable' }
                        : { id: request.id, ok: true, out: String(out ?? '') };
                    queueMicrotask(() => stdout.emit('data', JSON.stringify(reply) + '\n'));
                });
                callback?.(null);
                return true;
            },
        });
        return Object.assign(new EventEmitter(), { stdin, stdout, stderr, kill: () => true });
    };
}

/** Runs the call into its time limit: the `execFile` mock must answer `tasklist` and leave `powershell` unanswered (`killed`). */
export async function runIntoLimit(call: () => Promise<unknown>): Promise<{ limit: number; error: { code?: string; message?: string } }> {
    vi.useFakeTimers();
    try {
        let settled: { error?: { code?: string; message?: string } } | undefined;
        void call().then(() => { settled = {}; }, error => { settled = { error }; });
        let elapsed = 0;
        while (!settled && elapsed < 120_000) {
            await vi.advanceTimersByTimeAsync(1000);
            elapsed += 1000;
        }
        if (!settled?.error) { throw new Error('the call did not fail within 120 s'); }
        return { limit: elapsed, error: settled.error };
    } finally {
        vi.useRealTimers();
    }
}