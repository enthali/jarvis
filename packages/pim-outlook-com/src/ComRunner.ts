// Implementation: DES_OLK_MAILREAD, DES_OLK_WORKER
// Requirements: REQ_OLK_MAILREAD, REQ_OLK_WORKER

import * as childProcess from 'child_process';

export type PimErrorCode =
    'unsupported' | 'notFound' | 'staleRef' | 'unavailable' | 'needsUserInteraction' | 'timeout';

/**
 * Same shape as `PimError` of `jarvis-pim`: the provider extension cannot import that class at runtime
 * (`jarvis-pim` is external), and PIM accepts an error named `PimError` that carries a known `code`.
 */
export class PimError extends Error {
    constructor(readonly code: PimErrorCode, message: string) {
        super(message);
        this.name = 'PimError';
    }
}

export interface Log { info?(message: string): void; warn(message: string): void; debug?(message: string): void; }

export const ATTACH_TIMEOUT_MS = 30_000;
export const START_TIMEOUT_MS = 60_000;
export const BACKGROUND_TIMEOUT_MS = 60_000;

/** Whether Outlook runs now; a failed check counts as not running, which only selects the longer timeout. */
export function isOutlookRunning(): Promise<boolean> {
    return new Promise(resolve => {
        childProcess.execFile(
            'tasklist', ['/FI', 'IMAGENAME eq OUTLOOK.EXE', '/NH', '/FO', 'CSV'],
            { timeout: 5_000, windowsHide: true },
            (error, stdout) => resolve(!error && /outlook\.exe/i.test(String(stdout))),
        );
    });
}

export async function timeoutFor(background: boolean | undefined): Promise<number> {
    if (background) { return BACKGROUND_TIMEOUT_MS; }
    return (await isOutlookRunning()) ? ATTACH_TIMEOUT_MS : START_TIMEOUT_MS;
}

export const IDLE_MS = 60_000;

const MARKER_CODES = ['unavailable', 'notFound', 'staleRef', 'needsUserInteraction', 'unsupported'] as const;
const MARKER_EXACT = new RegExp(`^PIM:(${MARKER_CODES.join('|')})$`);
const META_PATTERN = /^type=([A-Za-z0-9_.+`[\]]{1,128}) hr=(0x[0-9A-Fa-f]{8})?$/;

/**
 * The one fixed script of the worker: reads one JSON request per line, runs the operation script with `$in`,
 * `$ol` and `$background` in scope, and answers with one JSON line. Nothing else is written to stdout.
 */
export const WORKER_SCRIPT = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$utf8 = New-Object Text.UTF8Encoding($false)
$reader = New-Object IO.StreamReader([Console]::OpenStandardInput(), $utf8)
$writer = New-Object IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
$writer.AutoFlush = $true
$script:kept = $null
# Outlook session: the kept object while a cheap read works, else attach, else start unless $background
function Session($background) {
    if ($script:kept) {
        try { if ("$($script:kept.Name)" -ne '') { return $script:kept } } catch { }
        $script:kept = $null
    }
    try { $script:kept = [Runtime.InteropServices.Marshal]::GetActiveObject('Outlook.Application') }
    catch {
        if ($background) { throw 'PIM:unavailable' }
        try { $script:kept = New-Object -ComObject Outlook.Application } catch { throw 'PIM:unavailable' }
    }
    $script:kept
}
function Reply($o) { $writer.WriteLine((ConvertTo-Json -InputObject $o -Compress)) }
while ($null -ne ($line = $reader.ReadLine())) {
    $id = 0
    try {
        $req = ConvertFrom-Json $line
        $id = $req.id
        $in = $req.input
        $background = [bool]$req.background
        $ol = Session $background
        $out = & ([scriptblock]::Create([string]$req.script))
        Reply ([ordered]@{ id = $id; ok = $true; out = (@($out) -join "\`n") })
    } catch {
        $first = (([string]$_.Exception.Message) -split '\\r?\\n')[0]
        $m = [regex]::Match($first, 'PIM:(${MARKER_CODES.join('|')})')
        if ($m.Success) {
            [Console]::Error.WriteLine($m.Value)
            Reply ([ordered]@{ id = $id; ok = $false; code = $m.Groups[1].Value })
        } else {
            $errType = try { $_.Exception.GetType().FullName } catch { 'unknown' }
            $errHr = try { if ($null -ne $_.Exception.HResult) { '0x{0:X8}' -f ($_.Exception.HResult) } else { '' } } catch { '' }
            [Console]::Error.WriteLine("type=$errType hr=$errHr")
            Reply ([ordered]@{ id = $id; ok = $false; code = 'unavailable' })
        }
    }
}
`;

const WORKER_COMMAND = Buffer.from(WORKER_SCRIPT, 'utf16le').toString('base64');

export interface RequestOptions {
    background?: boolean;
    /** Raises the limit of the call, e.g. for a large attachment; never lowers it. */
    minTimeoutMs?: number;
}

interface Pending {
    script: string;
    input: object;
    background: boolean;
    minTimeoutMs: number;
    resolve(out: string): void;
    reject(error: PimError): void;
    sentAs?: number;
    timer?: NodeJS.Timeout;
}

/**
 * One long-lived PowerShell worker for the mail operations (DES_OLK_WORKER). Requests run one at a time in
 * arrival order; any fault kills the process and the next request starts a new one.
 */
export class ComWorker {
    private proc: childProcess.ChildProcess | undefined;
    private readonly queue: Pending[] = [];
    private current: Pending | undefined;
    private nextId = 0;
    private idleTimer: NodeJS.Timeout | undefined;
    private buffer = '';
    private disposed = false;

    constructor(private readonly log: Log) {}

    request(script: string, input: object, options: RequestOptions = {}): Promise<string> {
        if (this.disposed || process.platform !== 'win32') {
            return Promise.reject(new PimError('unavailable', this.disposed ? 'the Outlook worker is stopped' : 'platform is not Windows'));
        }
        return new Promise((resolve, reject) => {
            this.queue.push({
                script, input, background: options.background === true, minTimeoutMs: options.minTimeoutMs ?? 0, resolve, reject,
            });
            void this.pump();
        });
    }

    dispose(): void {
        this.disposed = true;
        this.clearIdle();
        this.stopProcess();
        const stopped = new PimError('unavailable', 'the Outlook worker is stopped');
        const current = this.current;
        this.current = undefined;
        if (current) {
            clearTimeout(current.timer);
            current.reject(stopped);
        }
        for (const waiting of this.queue.splice(0)) { waiting.reject(stopped); }
    }

    private async pump(): Promise<void> {
        if (this.current) { return; }
        const next = this.queue.shift();
        if (!next) { return; }
        this.current = next;
        this.clearIdle();
        const limit = Math.max(await timeoutFor(next.background), next.minTimeoutMs);
        if (this.current !== next) { return; } // disposed while the limit was chosen
        let proc: childProcess.ChildProcess;
        try {
            proc = this.ensureProcess();
        } catch {
            this.settle(next, new PimError('unavailable', 'Outlook worker could not start'));
            return;
        }
        const id = ++this.nextId;
        next.sentAs = id;
        next.timer = setTimeout(
            () => this.fault(proc, new PimError('timeout', `timed out after ${limit / 1000} s`)), limit,
        );
        const line = JSON.stringify({ id, script: next.script, input: next.input, background: next.background }) + '\n';
        proc.stdin?.write(line, error => {
            if (error) { this.fault(proc, new PimError('unavailable', markerMessage('unavailable'))); }
        });
    }

    private ensureProcess(): childProcess.ChildProcess {
        if (this.proc) { return this.proc; }
        const proc = childProcess.spawn(
            'powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', WORKER_COMMAND],
            { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
        );
        this.proc = proc;
        this.nextId = 0;
        this.buffer = '';
        const lost = (): void => this.fault(proc, new PimError('unavailable', markerMessage('unavailable')));
        proc.on('error', lost);
        proc.on('exit', lost);
        proc.stdin?.on('error', lost);
        proc.stdout?.setEncoding('utf8');
        proc.stdout?.on('data', (chunk: string) => this.onData(proc, chunk));
        proc.stderr?.setEncoding('utf8');
        proc.stderr?.on('data', (chunk: string) => {
            const first = chunk.trim().split(/\r?\n/)[0] ?? '';
            if (!first) { return; }
            const marker = MARKER_EXACT.exec(first);
            if (marker) {
                this.log.debug?.(`[Outlook] worker: ${marker[1]}`);
                return;
            }
            const meta = META_PATTERN.exec(first);
            if (meta) {
                this.log.warn(`[Outlook] unmatched worker error: type=${meta[1]}${meta[2] ? ` hr=${meta[2]}` : ''}`);
                return;
            }
            this.log.warn('[Outlook] unmatched worker error: type=unknown');
        });
        return proc;
    }

    private onData(proc: childProcess.ChildProcess, chunk: string): void {
        if (proc !== this.proc) { return; }
        this.buffer += chunk;
        let end = this.buffer.indexOf('\n');
        while (end >= 0 && proc === this.proc) {
            const line = this.buffer.slice(0, end).trim();
            this.buffer = this.buffer.slice(end + 1);
            this.onLine(proc, line);
            end = this.buffer.indexOf('\n');
        }
    }

    private onLine(proc: childProcess.ChildProcess, line: string): void {
        const bad = new PimError('unavailable', markerMessage('unavailable'));
        let reply: { id?: unknown; ok?: unknown; out?: unknown; code?: unknown };
        try {
            const parsed: unknown = JSON.parse(line);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) { throw new Error('not an object'); }
            reply = parsed as typeof reply;
        } catch {
            this.fault(proc, bad);
            return;
        }
        const current = this.current;
        if (!current || current.sentAs !== reply.id) {
            this.fault(proc, bad);
            return;
        }
        if (reply.ok === true && typeof reply.out === 'string') {
            this.settle(current, undefined, reply.out);
            return;
        }
        const code = MARKER_CODES.find(known => known === reply.code) ?? 'unavailable';
        if (code === 'unavailable') {
            this.fault(proc, new PimError(code, markerMessage(code)));
        } else {
            this.settle(current, new PimError(code, markerMessage(code)));
        }
    }

    private fault(proc: childProcess.ChildProcess, error: PimError): void {
        if (proc !== this.proc) { return; }
        this.stopProcess();
        if (this.current?.sentAs !== undefined) { this.settle(this.current, error); }
    }

    private settle(pending: Pending, error?: PimError, out = ''): void {
        if (this.current !== pending) { return; }
        clearTimeout(pending.timer);
        this.current = undefined;
        if (error) { pending.reject(error); } else { pending.resolve(out); }
        if (this.queue.length === 0 && this.proc) {
            this.idleTimer = setTimeout(() => this.stopIdle(), IDLE_MS);
            this.idleTimer.unref();
        }
        void this.pump();
    }

    private stopIdle(): void {
        this.idleTimer = undefined;
        if (!this.current && this.queue.length === 0) { this.stopProcess(); }
    }

    private clearIdle(): void {
        clearTimeout(this.idleTimer);
        this.idleTimer = undefined;
    }

    private stopProcess(): void {
        const proc = this.proc;
        this.proc = undefined;
        this.buffer = '';
        proc?.kill();
    }
}

function markerMessage(code: string): string {
    switch (code) {
        case 'staleRef': return 'the mail can no longer be resolved; list again';
        case 'notFound': return 'unknown account, scope or attachment';
        case 'unsupported': return 'the attachment cannot be saved (kind, size or file type)';
        case 'needsUserInteraction': return 'the mail is certificate-protected and needs the User';
        default: return 'Outlook is not running or not reachable';
    }
}
