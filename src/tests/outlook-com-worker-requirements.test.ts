// Verifies: REQ_OLK_WORKER, SPEC_OLK_WORKER
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'events';
import { ComWorker, WORKER_SCRIPT } from '../../packages/pim-outlook-com/src/ComRunner';

const { spawn, execFile } = vi.hoisted(() => ({ spawn: vi.fn(), execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    spawn,
    execFile,
}));

interface FakeProc extends EventEmitter {
    writes: Array<{ id: number; script: string }>;
    kill: ReturnType<typeof vi.fn>;
    send(reply: object): void;
    stderr: EventEmitter;
    failWrites: boolean;
}

const procs: FakeProc[] = [];

function fakeProc(): FakeProc {
    const stdout = Object.assign(new EventEmitter(), { setEncoding: () => undefined });
    const stderr = Object.assign(new EventEmitter(), { setEncoding: () => undefined });
    const proc = new EventEmitter() as FakeProc;
    proc.writes = [];
    proc.kill = vi.fn();
    proc.failWrites = false;
    const stdin = Object.assign(new EventEmitter(), {
        write: (line: string, callback?: (error?: Error | null) => void) => {
            proc.writes.push(JSON.parse(line));
            callback?.(proc.failWrites ? new Error('EPIPE') : null);
            return true;
        },
    });
    Object.assign(proc, { stdin, stdout, stderr });
    proc.send = reply => { stdout.emit('data', JSON.stringify(reply) + '\n'); };
    return proc;
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const log = { warn: () => undefined };
const outcome = (p: Promise<string>) => p.then(() => 'resolved', (e: { code: string; message: string }) => `${e.code}:${e.message}`);

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
    spawn.mockImplementation(() => { const proc = fakeProc(); procs.push(proc); return proc; });
    execFile.mockImplementation((_f: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => cb(null, 'OUTLOOK.EXE', ''));
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    spawn.mockReset();
    execFile.mockReset();
    procs.length = 0;
});

describe('REQ_OLK_WORKER adversarial requirements', () => {
    it('AC-4: time spent waiting behind another request does not count against the limit', async () => {
        const worker = new ComWorker(log);
        const first = worker.request('first', {});
        const second = worker.request('second', {});
        await flush();
        await vi.advanceTimersByTimeAsync(25_000);
        procs[0].send({ id: 1, ok: true, out: 'one' });
        await first;
        await vi.advanceTimersByTimeAsync(29_000);
        expect(procs[0].kill).not.toHaveBeenCalled();
        procs[0].send({ id: 2, ok: true, out: 'two' });
        await expect(second).resolves.toBe('two');
        worker.dispose();
    });

    it('AC-5: a stdin write failure rejects with unavailable, kills the worker and is not resent', async () => {
        const worker = new ComWorker(log);
        const first = outcome(worker.request('write', {}));
        await flush();
        procs[0].failWrites = true;
        procs[0].stdin?.emit('error', new Error('EPIPE'));
        expect(await first).toMatch(/^unavailable:/);
        expect(procs[0].kill).toHaveBeenCalled();
        expect(procs[0].writes).toHaveLength(1);
        worker.dispose();
    });

    it('AC-2: stderr text never reaches the caller', async () => {
        const worker = new ComWorker(log);
        const first = outcome(worker.request('x', {}));
        await flush();
        procs[0].stderr.emit('data', 'secret subject a@b.c\n');
        procs[0].send({ id: 1, ok: false, code: 'unavailable' });
        const result = await first;
        expect(result).not.toContain('secret');
        expect(result).not.toContain('a@b.c');
        worker.dispose();
    });

    it('AC-3: a worker reply with an unknown code becomes unavailable and the worker is replaced', async () => {
        const worker = new ComWorker(log);
        const first = outcome(worker.request('x', {}));
        await flush();
        procs[0].send({ id: 1, ok: false, code: 'weird' });
        expect(await first).toMatch(/^unavailable:/);
        const next = worker.request('y', {});
        await flush();
        expect(spawn).toHaveBeenCalledTimes(2);
        procs[1].send({ id: 1, ok: true, out: '' });
        await next;
        worker.dispose();
    });

    // Live finding 1: after Outlook is killed, the kept object answers `.Name` with an empty value instead of
    // throwing, so the session is never re-established and calls return empty data until the worker idles out.
    it('AC-3: the session helper treats an empty Name of the kept object as a lost session', () => {
        const helper = /function Session[\s\S]*?\n}\n/.exec(WORKER_SCRIPT)?.[0] ?? '';
        expect(helper).toMatch(/\.Name[^\n]*(-not|-eq|-ne|IsNullOrEmpty|if \(!)/);
    });
});
