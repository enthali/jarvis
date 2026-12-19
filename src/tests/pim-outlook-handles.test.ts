// Requirements: REQ_OLK_MAILREAD AC-13 AC-14, REQ_OLK_MAILATTACHMENT
// Specification: SPEC_OLK_MAILREAD, SPEC_OLK_MAILATTACHMENT

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'crypto';
import { EntryHandles, accountHandle } from '../../packages/pim-outlook-com/src/Handles';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';

const execFile = vi.hoisted(() => vi.fn());
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

describe('SPEC_OLK_MAILREAD: handles', () => {
    afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); });

    it('derives the account handle from the StoreID alone', () => {
        const hex = createHash('sha256').update('STORE-1', 'utf8').digest('hex');
        expect(accountHandle('STORE-1')).toBe(`a${hex.slice(0, 8)}`);
        expect(accountHandle('STORE-1')).toHaveLength(9);
    });

    it('mints a short handle for an EntryID and resolves it back, leaving other ids alone', () => {
        const handles = new EntryHandles();
        const id = handles.mint(`e:${'AB'.repeat(80)}`);
        expect(id).toMatch(/^h:[0-9a-f]{10}$/);
        expect(handles.mint(`e:${'AB'.repeat(80)}`)).toBe(id);
        expect(handles.resolve(id)).toBe(`e:${'AB'.repeat(80)}`);
        expect(handles.mint('m:<x@y>')).toBe('m:<x@y>');
        expect(handles.resolve('e:RAW')).toBe('e:RAW');
    });

    it('rejects an unknown handle with staleRef and drops the oldest beyond 2000 entries', () => {
        const handles = new EntryHandles();
        expect(() => handles.resolve('h:0123456789')).toThrowError(expect.objectContaining({ code: 'staleRef' }));
        const first = handles.mint('e:first');
        for (let i = 0; i < 2000; i++) { handles.mint(`e:other-${i}`); }
        expect(() => handles.resolve(first)).toThrowError(expect.objectContaining({ code: 'staleRef' }));
    });

    it('limits isInline to images and resolves an account by its handle or a full StoreID', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            cb(null, file === 'tasklist' ? 'OUTLOOK.EXE' : '[]', '');
        });
        await new OutlookMailFacet({ warn: () => {} }).listMessages({ limit: 1 });
        const script = (execFile.mock.calls.find(c => c[0] === 'powershell') as [string, string[]])[1][2];
        expect(script).toContain("$type -like 'image/*'");
        expect(script).toContain('isInline = ($inline -and $isImage)');
        expect(script).toContain("(AcctHandle $s.StoreID) -eq [string]$account");
        expect(script).toContain("throw 'PIM:notFound' }");
    });

    it('sends the EntryID, not the handle, to the script and answers with handles', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        const raw = { account: 'STORE-1', accountName: 'Mail', id: 'e:LONGENTRY', subject: 's', received: '2026-01-01T10:00:00+01:00', unread: false, flag: 'none', dueDate: null, status: 'ok', preview: '', body: '', from: null, to: [], cc: [] };
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            cb(null, file === 'tasklist' ? 'OUTLOOK.EXE' : JSON.stringify([raw]), '');
        });
        const facet = new OutlookMailFacet({ warn: () => {} });
        const [mail] = await facet.listMessages({ limit: 5 });
        expect(mail.ref).toEqual({ provider: 'outlook', account: accountHandle('STORE-1'), id: expect.stringMatching(/^h:[0-9a-f]{10}$/) });
        execFile.mockClear();
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            cb(null, file === 'tasklist' ? 'OUTLOOK.EXE' : JSON.stringify(raw), '');
        });
        await facet.setRead(mail.ref, true);
        const call = execFile.mock.calls.find(c => c[0] === 'powershell') as [string, string[], { env: Record<string, string> }];
        expect(JSON.parse(call[2].env.JARVIS_PIM_INPUT)).toMatchObject({ account: accountHandle('STORE-1'), id: 'e:LONGENTRY' });
    });
});
