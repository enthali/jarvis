// Implementation: SPEC_OLK_MAILREAD
// Requirements: REQ_OLK_MAILREAD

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

export interface Log { warn(message: string): void; debug?(message: string): void; }

export const ATTACH_TIMEOUT_MS = 30_000;
export const START_TIMEOUT_MS = 60_000;
export const BACKGROUND_TIMEOUT_MS = 60_000;

/** Markers a script writes with `throw 'PIM:<code>'`; the rest of its stderr is never passed on. */
const MARKER = /PIM:(unavailable|notFound|staleRef|needsUserInteraction|unsupported)/;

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

/** One PowerShell process per call; `env` carries every input as data, never in the script text. */
export function execPowershell(
    script: string, env: Record<string, string>, timeoutMs: number, log: Log,
): Promise<string> {
    if (process.platform !== 'win32') {
        return Promise.reject(new PimError('unavailable', 'platform is not Windows'));
    }
    return new Promise((resolve, reject) => {
        childProcess.execFile(
            'powershell',
            ['-NoProfile', '-Command', script],
            { timeout: timeoutMs, windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...env } },
            (error, stdout, stderr) => {
                if (!error) {
                    resolve(String(stdout));
                    return;
                }
                const firstLine = String(stderr ?? '').trim().split(/\r?\n/)[0] ?? '';
                // error.message would carry the whole script; the stderr line stays in the log.
                log.debug?.(`[Outlook] PowerShell failed (${error.killed ? 'timeout' : error.code ?? error.signal ?? 'error'}): ${firstLine}`);
                if (error.killed) {
                    reject(new PimError('timeout', `timed out after ${timeoutMs / 1000} s`));
                    return;
                }
                const marker = MARKER.exec(String(stderr ?? ''));
                if (marker) {
                    reject(new PimError(marker[1] as PimErrorCode, markerMessage(marker[1])));
                    return;
                }
                reject(new PimError('unavailable', `Outlook COM call failed (exit ${error.code ?? error.signal ?? 'error'})`));
            },
        );
    });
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

/** PowerShell that attaches to a running Outlook, or starts it unless `$background`. */
export const ATTACH_SNIPPET = `
try { $ol = [Runtime.InteropServices.Marshal]::GetActiveObject('Outlook.Application') }
catch {
    if ($background) { throw 'PIM:unavailable' }
    try { $ol = New-Object -ComObject Outlook.Application } catch { throw 'PIM:unavailable' }
}
`;
