// Verifies: REQ_OLK_WORKER, DES_OLK_WORKER
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'events';
import { ComWorker, IDLE_MS, WORKER_SCRIPT } from '../../packages/pim-outlook-com/src/ComRunner';

const { spawn, execFile } = vi.hoisted(() => ({ spawn: vi.fn(), execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    spawn,
    execFile,
}));

interface FakeProc extends EventEmitter {
    writes: Array<{ id: number; script: string; input: Record<string, unknown>; background: boolean }>;
    kill: ReturnType<typeof vi.fn>;
    send(reply: object | string): void;
}

const procs: FakeProc[] = [];

function fakeProc(): FakeProc {
    const stdout = Object.assign(new EventEmitter(), { setEncoding: () => undefined });
    const stderr = Object.assign(new EventEmitter(), { setEncoding: () => undefined });
    const proc = new EventEmitter() as FakeProc;
    proc.writes = [];
    proc.kill = vi.fn();
    const stdin = Object.assign(new EventEmitter(), {
        write: (line: string, callback?: (error?: Error | null) => void) => {
            proc.writes.push(JSON.parse(line));
            callback?.(null);
            return true;
        },
    });
    Object.assign(proc, { stdin, stdout, stderr });
    proc.send = reply => { stdout.emit('data', (typeof reply === 'string' ? reply : JSON.stringify(reply)) + '\n'); };
    return proc;
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const log = { warn: () => undefined };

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

describe('DES_OLK_WORKER: ComWorker', () => {
    it('AC-1/AC-2: serves requests in order on one process, one on the wire, matched by id', async () => {
        const worker = new ComWorker(log);
        const first = worker.request('S1', { a: 1 });
        const second = worker.request('S2', { a: 2 });
        await flush();
        expect(spawn).toHaveBeenCalledTimes(1);
        expect(procs[0].writes.map(w => w.script)).toEqual(['S1']);
        procs[0].send({ id: 1, ok: true, out: 'one' });
        await expect(first).resolves.toBe('one');
        await flush();
        expect(procs[0].writes.map(w => w.script)).toEqual(['S1', 'S2']);
        procs[0].send({ id: 2, ok: true, out: 'two' });
        await expect(second).resolves.toBe('two');
        worker.dispose();
    });

    it('AC-3: input travels as JSON data, not in the command line or the script text', async () => {
        const worker = new ComWorker(log);
        const hostile = "It's \"odd\" \\ back\nline $(calc)";
        const pending = worker.request('FIXED SCRIPT', { text: hostile }, { background: true });
        await flush();
        const [file, args] = spawn.mock.calls[0] as [string, string[]];
        expect(file).toBe('powershell');
        expect(args.slice(0, 3)).toEqual(['-NoProfile', '-NonInteractive', '-EncodedCommand']);
        expect(Buffer.from(args[3], 'base64').toString('utf16le')).toBe(WORKER_SCRIPT);
        expect(args.join(' ')).not.toContain('odd');
        expect(procs[0].writes[0]).toMatchObject({ script: 'FIXED SCRIPT', input: { text: hostile }, background: true });
        procs[0].send({ id: 1, ok: true, out: '' });
        await pending;
        worker.dispose();
    });

    it('AC-4: a timeout kills the process, rejects with timeout and the waiting request runs on a new process', async () => {
        const worker = new ComWorker(log);
        const slow = worker.request('slow', {});
        const waiting = worker.request('waiting', {});
        const outcome = slow.then(() => 'resolved', (error: { code: string }) => error.code);
        await vi.advanceTimersByTimeAsync(29_999);
        expect(procs[0].kill).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(await outcome).toBe('timeout');
        expect(procs[0].kill).toHaveBeenCalled();
        await flush();
        expect(spawn).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(25_000);
        procs[1].send({ id: 1, ok: true, out: 'late' });
        await expect(waiting).resolves.toBe('late');
        worker.dispose();
    });

    it.each([
        ['an exit', (p: FakeProc) => p.emit('exit', 1)],
        ['a non-JSON line', (p: FakeProc) => p.send('garbage')],
        ['a foreign id', (p: FakeProc) => p.send({ id: 99, ok: true, out: '' })],
        ['a COM disconnect', (p: FakeProc) => p.send({ id: 1, ok: false, code: 'unavailable' })],
    ])('AC-5: %s rejects with unavailable, is not resent and the next request starts a new process', async (_name, fault) => {
        const worker = new ComWorker(log);
        const broken = worker.request('write', {});
        const outcome = broken.then(() => 'resolved', (error: { code: string }) => error.code);
        await flush();
        fault(procs[0]);
        expect(await outcome).toBe('unavailable');
        expect(procs[0].writes).toHaveLength(1);
        const next = worker.request('next', {});
        await flush();
        expect(spawn).toHaveBeenCalledTimes(2);
        procs[1].send({ id: 1, ok: true, out: 'fine' });
        await expect(next).resolves.toBe('fine');
        expect(procs[0].writes).toHaveLength(1);
        worker.dispose();
    });

    it('maps a script marker to its code and keeps the process', async () => {
        const worker = new ComWorker(log);
        const stale = worker.request('a', {});
        await flush();
        procs[0].send({ id: 1, ok: false, code: 'staleRef' });
        await expect(stale).rejects.toMatchObject({ code: 'staleRef' });
        expect(procs[0].kill).not.toHaveBeenCalled();
        const next = worker.request('b', {});
        await flush();
        expect(spawn).toHaveBeenCalledTimes(1);
        procs[0].send({ id: 2, ok: true, out: 'x' });
        await next;
        worker.dispose();
    });

    it('logs known PIM marker code at debug, structured metadata at warn, and never logs raw stderr text', async () => {
        const debug = vi.fn();
        const warn = vi.fn();
        const worker = new ComWorker({ warn, debug });
        const pending = worker.request('a', {});
        await flush();
        const stderr = (procs[0] as unknown as { stderr: EventEmitter }).stderr;
        stderr.emit('data', 'PIM:notFound\r\n');
        stderr.emit('data', '   \r\n');
        stderr.emit('data', 'type=System.Runtime.InteropServices.COMException hr=0x80040119\r\n');
        stderr.emit('data', 'Unexpected failure for secret@example.invalid\r\nsecond line\r\n');
        expect(debug).toHaveBeenCalledTimes(1);
        expect(debug).toHaveBeenCalledWith('[Outlook] worker: notFound');
        expect(warn).toHaveBeenCalledTimes(2);
        expect(warn).toHaveBeenNthCalledWith(1, '[Outlook] unmatched worker error: type=System.Runtime.InteropServices.COMException hr=0x80040119');
        expect(warn).toHaveBeenNthCalledWith(2, '[Outlook] unmatched worker error: type=unknown');
        expect(JSON.stringify([...debug.mock.calls, ...warn.mock.calls])).not.toContain('secret@example.invalid');
        procs[0].send({ id: 1, ok: false, code: 'notFound' });
        await expect(pending).rejects.toMatchObject({ code: 'notFound' });
        worker.dispose();
    });

    it('AC-6: the process exits after IDLE_MS without a request; dispose kills it and rejects waiting requests', async () => {
        const worker = new ComWorker(log);
        const done = worker.request('a', {});
        await flush();
        procs[0].send({ id: 1, ok: true, out: '' });
        await done;
        await vi.advanceTimersByTimeAsync(IDLE_MS - 1);
        expect(procs[0].kill).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(procs[0].kill).toHaveBeenCalled();
        const again = worker.request('b', {});
        const waiting = worker.request('c', {});
        await flush();
        expect(spawn).toHaveBeenCalledTimes(2);
        const rejected = Promise.allSettled([again, waiting]);
        worker.dispose();
        expect(procs[1].kill).toHaveBeenCalled();
        expect((await rejected).map(r => r.status === 'rejected' && (r.reason as { code: string }).code)).toEqual(['unavailable', 'unavailable']);
        await expect(worker.request('d', {})).rejects.toMatchObject({ code: 'unavailable' });
    });

    it('AC-7: on a non-Windows platform no process is started', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        await expect(new ComWorker(log).request('a', {})).rejects.toMatchObject({ code: 'unavailable' });
        expect(spawn).not.toHaveBeenCalled();
    });

    it('a background request uses 60 s and skips the process check', async () => {
        const worker = new ComWorker(log);
        const outcome = worker.request('a', {}, { background: true }).then(() => 'resolved', (error: { code: string }) => error.code);
        await vi.advanceTimersByTimeAsync(59_999);
        expect(execFile).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(await outcome).toBe('timeout');
        worker.dispose();
    });
});

describe.skipIf(process.platform !== 'win32')('DES_OLK_WORKER: worker script in Windows PowerShell', () => {
    it('parses', () => {
        const real = vi.importActual<typeof import('child_process')>('child_process');
        return real.then(cp => {
            const stdout = cp.execFileSync('powershell', ['-NoProfile', '-Command', '$null = [scriptblock]::Create($env:WORKER); "ok"'], {
                encoding: 'utf8', windowsHide: true, env: { ...process.env, WORKER: WORKER_SCRIPT },
            });
            expect(stdout.trim()).toBe('ok');
        });
    }, 30000);

    it('emits only marker code or structured type+hr (never raw exception text) through the real JSON-Lines loop', async () => {
        const cp = await vi.importActual<typeof import('child_process')>('child_process');
        // Replace Session() only so the real WORKER_SCRIPT JSON-Lines loop runs without touching live Outlook COM.
        const stubbed = WORKER_SCRIPT.replace(
            'function Session($background) {',
            'function Session($background) { return [pscustomobject]@{ Name = "Stub" } } function UnusedSession($background) {',
        );
        const encoded = Buffer.from(stubbed, 'utf16le').toString('base64');
        const child = cp.spawn('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
            windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        child.stdout.setEncoding('utf8');
        child.stderr.setEncoding('utf8');
        child.stdout.on('data', chunk => { stdout += chunk; });
        child.stderr.on('data', chunk => { stderr += chunk; });
        const exited = new Promise<void>((resolve, reject) => {
            child.on('error', reject);
            child.on('close', () => resolve());
        });
        child.stdin.write(JSON.stringify({ id: 1, script: "throw 'PIM:notFound secret@example.invalid'", input: {}, background: true }) + '\n');
        child.stdin.write(JSON.stringify({ id: 2, script: "throw 'Unexpected synthetic fault for secret@example.invalid'", input: {}, background: true }) + '\n');
        child.stdin.end();
        await exited;
        const replies = stdout.trim().split(/\r?\n/).map(line => JSON.parse(line));
        expect(replies).toEqual([
            { id: 1, ok: false, code: 'notFound' },
            { id: 2, ok: false, code: 'unavailable' },
        ]);
        const errLines = stderr.trim().split(/\r?\n/);
        expect(errLines[0]).toBe('PIM:notFound');
        expect(errLines[1]).toMatch(/^type=[A-Za-z0-9_.+`[\]]+ hr=(0x[0-9A-Fa-f]{8})?$/);
        expect(stderr).not.toContain('secret@example.invalid');
        expect(stderr).not.toContain('Unexpected synthetic fault');
    }, 30000);

    it('runs real OutlookMailFacet.assignScope/ASSIGN_SCRIPT on a synthetic secondary store through ComWorker', async () => {
        const cp = await vi.importActual<typeof import('child_process')>('child_process');
        const { OutlookMailFacet } = await import('../../packages/pim-outlook-com/src/OutlookMailFacet');
        const { accountHandle } = await import('../../packages/pim-outlook-com/src/Handles');
        const syntheticSession = `
function Session($background) {
    $makeFolder = {
        param($id, $hasJarvis)
        $folders = [pscustomobject]@{ HasJarvis = $hasJarvis }
        $folders | Add-Member ScriptMethod Item { param($name) if ($this.HasJarvis -and $name -eq 'Jarvis') { return [pscustomobject]@{ EntryID = 'jarvis-id'; Name = 'Jarvis' } } throw 'not found' }
        return [pscustomobject]@{ EntryID = $id; Folders = $folders }
    }
    $makeStore = {
        param($storeId, $hasJarvis)
        $s = [pscustomobject]@{
            StoreID = $storeId
            DisplayName = $storeId
            ExchangeStoreType = 3
            Inbox = & $makeFolder ($storeId + ':inbox') $hasJarvis
            Sent = & $makeFolder ($storeId + ':sent') $false
        }
        $s | Add-Member ScriptMethod GetDefaultFolder {
            param($kind)
            if ($kind -eq 6) { return $this.Inbox }
            if ($kind -eq 5) { return $this.Sent }
            return $null
        }
        return $s
    }
    $primary = & $makeStore 'SYNTH-PRIMARY' $true
    $secondary = & $makeStore 'SYNTH-SECONDARY' $false
    $item = [pscustomobject]@{
        EntryID = 'ITEM-2'
        MessageClass = 'IPM.Note'
        Parent = [pscustomobject]@{ EntryID = 'SYNTH-SECONDARY:inbox' }
        Categories = ''
    }
    $ns = [pscustomobject]@{
        Stores = @($primary, $secondary)
        DefaultStore = $primary
        Categories = @()
        Items = @{ 'SYNTH-SECONDARY|ITEM-2' = $item }
    }
    $ns | Add-Member ScriptMethod GetItemFromID {
        param($entryId, $storeId)
        $key = "$storeId|$entryId"
        if ($this.Items.ContainsKey($key)) { return $this.Items[$key] }
        throw 'missing item'
    }
    return [pscustomobject]@{ Name = 'SyntheticOutlook'; Session = $ns; Inspectors = @() }
}
function UnusedSession($background) {`;
        spawn.mockImplementation((cmd: string, args: string[], opts: Record<string, unknown>) => {
            const decoded = Buffer.from(args[3], 'base64').toString('utf16le');
            const patched = decoded.replace('function Session($background) {', syntheticSession);
            const nextArgs = [...args];
            nextArgs[3] = Buffer.from(patched, 'utf16le').toString('base64');
            return cp.spawn(cmd, nextArgs, opts);
        });
        vi.useRealTimers();
        const debug = vi.fn();
        const warn = vi.fn();
        const facet = new OutlookMailFacet({ warn, debug });
        await expect(facet.assignScope(
            { provider: 'outlook', account: accountHandle('SYNTH-SECONDARY'), id: 'e:ITEM-2' },
            'Jarvis',
            { background: true },
        )).rejects.toMatchObject({ code: 'notFound' });
        expect(debug).toHaveBeenCalledWith('[Outlook] worker: notFound');
        expect(warn).not.toHaveBeenCalled();
    }, 30000);
});

