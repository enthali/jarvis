// Verifies: REQ_OLK_MAILREAD AC-6, REQ_OLK_MAILWRITE AC-7 AC-8, REQ_PIM_MAILREAD (certificate-protected mail), REQ_PIM_MAILWRITE AC-7, REQ_PIM_MAILTOOL AC-1 AC-18, REQ_PIM_MAILSKILL AC-4
// Written from the specification (K138); complements the Developer's tests in pim-mail-read/write-requirements.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { PimProvider } from '../../packages/pim/src/api';
import type { MailFacet } from '../../packages/pim/src/MailFacet';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import { runIntoLimit } from './fakeComWorker';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const win = process.platform === 'win32';
let work: string;
beforeEach(() => { work = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-unlock-')); });
afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); fs.rmSync(work, { recursive: true, force: true }); });

const ref = { provider: 'p', account: 'a', id: 'e:ID1' };

// ---------------------------------------------------------------------------------------------------------------------
// Tool level: `unlock` belongs to reveal alone and is a strict boolean
// ---------------------------------------------------------------------------------------------------------------------

function registryOf(reveal = vi.fn(async () => {})) {
    const registry = new PimProviderRegistry();
    const fns = {
        listMessages: vi.fn(async () => []), getMessage: vi.fn(), searchMessages: vi.fn(async () => []), getThread: vi.fn(),
        setRead: vi.fn(), setFlag: vi.fn(), assignScope: vi.fn(), ensureScope: vi.fn(), createReplyDraft: vi.fn(),
        saveAttachment: vi.fn(), listScopes: vi.fn(async () => []), getScopeStatus: vi.fn(async () => []), reveal,
    };
    registry.add({
        id: 'p', displayName: 'P',
        capabilities: { mail: ['list', 'get', 'search', 'thread', 'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'reveal', 'saveAttachment'] },
        accounts: async () => [{ id: 'a', displayName: 'a' }],
        mail: fns as unknown as MailFacet,
    } as unknown as PimProvider);
    return { registry, fns };
}

describe('REQ_PIM_MAILTOOL AC-18: unlock is accepted by reveal only', () => {
    it.each([
        [{ action: 'list', unlock: true }], [{ action: 'list', unlock: false }],
        [{ action: 'get', ref, unlock: true }], [{ action: 'get', ref, unlock: false }],
        [{ action: 'search', query: 'x', unlock: true }], [{ action: 'thread', ref, unlock: true }],
        [{ action: 'setRead', ref, read: true, unlock: true }], [{ action: 'setFlag', ref, flag: 'open', unlock: true }],
        [{ action: 'assignScope', ref, scope: 's', unlock: true }], [{ action: 'createReplyDraft', ref, body: 'b', unlock: true }],
        [{ action: 'saveAttachment', ref, attachmentId: '1', unlock: true }], [{ action: 'ensureScope', scope: 's', unlock: true }],
        [{ action: 'accounts', unlock: true }], [{ action: 'scopes', unlock: true }],
    ])('%j is rejected naming unlock, before any provider call', async input => {
        const { registry, fns } = registryOf();
        await expect(runMailTool(registry, input)).rejects.toThrow(/unlock/);
        for (const [name, fn] of Object.entries(fns)) { expect(fn, name).not.toHaveBeenCalled(); }
    });

    it.each([['true'], ['false'], [1], [0], [null], [{}], [[true]], ['']])('reveal rejects unlock %j and does not reveal', async value => {
        const { registry, fns } = registryOf();
        await expect(runMailTool(registry, { action: 'reveal', ref, unlock: value })).rejects.toThrow(/unlock/);
        expect(fns.reveal).not.toHaveBeenCalled();
    });

    it('reveal passes the boolean as given and false when absent', async () => {
        const { registry, fns } = registryOf();
        await runMailTool(registry, { action: 'reveal', ref });
        await runMailTool(registry, { action: 'reveal', ref, unlock: false });
        await runMailTool(registry, { action: 'reveal', ref, unlock: true });
        expect((fns.reveal.mock.calls as unknown as unknown[][]).map(c => c[1])).toEqual([{ unlock: false }, { unlock: false }, { unlock: true }]);
    });

    it('the manifest declares unlock as an optional boolean in a strict schema, and the skill documents it', () => {
        const manifest = JSON.parse(read('packages/pim/package.json'));
        const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_mail');
        expect(tool.inputSchema.additionalProperties).toBe(false);
        expect(tool.inputSchema.properties.unlock.type).toBe('boolean');
        expect(tool.inputSchema.required ?? []).not.toContain('unlock');
        const skill = read('packages/pim/skills/jarvis-pim-mail/SKILL.md');
        expect(skill).toMatch(/\|\s*`reveal`[^\n]*`unlock`/);
        expect(skill).toMatch(/needsUserInteraction/);
        expect(skill).not.toMatch(/PIN is (stored|cached|remembered)/i);
    });
});

// ---------------------------------------------------------------------------------------------------------------------
// Facet level: what the provider sends to the worker and how a timeout reads
// ---------------------------------------------------------------------------------------------------------------------

type Answer = string | { killed?: boolean; stderr?: string };
function answer(out: Answer) {
    execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
        if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
        if (typeof out === 'string') { cb(null, out, ''); return; }
        cb(Object.assign(new Error('Command failed: SECRET-SCRIPT-TEXT'), { killed: out.killed === true, code: 1 }), '', out.stderr ?? '');
    });
}
function ran() {
    return (execFile.mock.calls.filter(c => c[0] === 'powershell') as [string, string[], { env: Record<string, string> }][])
        .map(([, args, opts]) => ({ script: args[2], input: JSON.parse(opts.env.JARVIS_PIM_INPUT) as Record<string, unknown> }));
}
const facet = () => new OutlookMailFacet({ warn: () => {} });
const settle = async (p: Promise<unknown>) => { try { await p; } catch { /* only the captured script is inspected */ } };

describe.skipIf(!win)('REQ_OLK_MAILWRITE AC-8: the provider sends unlock for reveal only, as a strict true', () => {
    it.each([
        [undefined, false], [{}, false], [{ unlock: false }, false], [{ unlock: true }, true],
        [{ unlock: 'true' as never }, false], [{ unlock: 1 as never }, false],
    ])('reveal params %j send unlock=%s', async (params, expected) => {
        answer(JSON.stringify({ revealed: true }));
        await facet().reveal(ref, params as never);
        expect(ran()[0].input.unlock).toBe(expected);
    });

    it('a timeout of reveal with unlock says that the dialog may still be open; without unlock or for other errors it does not', async () => {
        answer({ killed: true });
        const withUnlock = await runIntoLimit(() => facet().reveal(ref, { unlock: true }));
        expect(withUnlock.error).toMatchObject({ code: 'timeout', message: expect.stringMatching(/dialog may still be open/) });
        const without = await runIntoLimit(() => facet().reveal(ref));
        expect(without.error.code).toBe('timeout');
        expect(without.error.message).not.toMatch(/dialog/);
        answer({ stderr: 'PIM:needsUserInteraction' });
        await expect(facet().reveal(ref, { unlock: true })).rejects.toMatchObject({ code: 'needsUserInteraction' });
    });

    it('only the reveal script can display an item; no read or write script can, and none reads unlock', async () => {
        const scripts: Record<string, string> = {};
        const grab = async (name: string, call: () => Promise<unknown>) => { execFile.mockClear(); answer('[]'); await settle(call()); scripts[name] = ran()[0].script; };
        await grab('list', () => facet().listMessages({ limit: 5 }));
        await grab('get', () => facet().getMessage(ref));
        await grab('search', () => facet().searchMessages({ limit: 5, subject: 's' }));
        await grab('thread', () => facet().getThread({ ref, limit: 5 }));
        await grab('setRead', () => facet().setRead(ref, true));
        await grab('setFlag', () => facet().setFlag(ref, { flag: 'open' }));
        await grab('assign', () => facet().assignScope(ref, 'x'));
        await grab('draft', () => facet().createReplyDraft(ref, { body: 'b', replyAll: false }));
        await grab('save', () => facet().saveAttachment(ref, { attachmentId: '1', directory: work }));
        await grab('reveal', () => facet().reveal(ref, { unlock: true }));
        const code = (s: string) => s.split('\n').filter(l => !/^\s*#/.test(l)).join('\n');
        for (const [name, script] of Object.entries(scripts)) {
            expect(script, name).toBeTruthy();
            if (name === 'reveal') { expect(code(script)).toMatch(/\.Display\(\)/); continue; }
            expect(code(script), name).not.toMatch(/\.Display\(|GetInspector|\.Open\(/);
        }
    });
});

// ---------------------------------------------------------------------------------------------------------------------
// The generated PowerShell run for real, against fake COM objects: locked, unlocked, failing and unusual items
// ---------------------------------------------------------------------------------------------------------------------

const FAKES = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$global:LOG = New-Object System.Collections.ArrayList
$global:ITEMS = @{}
function NewItem($spec) {
    $o = [pscustomobject]@{ MessageClass = 'IPM.Note'; EntryID = 'E'; Subject = 'subj'; ReceivedTime = [datetime]'2026-01-02T10:00:00'; SentOn = [datetime]'0001-01-01T00:00:00'; ConversationID = 'C1'; UnRead = $true; FlagStatus = 0; SenderName = 'Ann'; SenderEmailAddress = 'ann@x.test'; Sender = $null; To = ''; CC = ''; Recipients = @(); Body = 'hello'; Parent = $null; Attachments = @() }
    $pa = [pscustomobject]@{}
    $pa | Add-Member -MemberType ScriptMethod -Name GetProperty -Value { param($p) throw 'no property' }
    $o | Add-Member -MemberType NoteProperty -Name PropertyAccessor -Value $pa
    foreach ($k in $spec.Keys) { $o.$k = $spec[$k] }
    $id = [string]$o.EntryID
    $o | Add-Member -MemberType ScriptMethod -Name Display -Value ([scriptblock]::Create('[void]$global:LOG.Add(''DISPLAY:' + $id + ''')'))
    $o | Add-Member -MemberType ScriptMethod -Name Save -Value ([scriptblock]::Create('[void]$global:LOG.Add(''SAVE:' + $id + ''')'))
    $o | Add-Member -MemberType ScriptMethod -Name Close -Value { param($m) }
    if ($id) { $global:ITEMS[$id] = $o }
    $o
}
# Reading the text of this item is what would raise the PIN dialog on a locked mail
function SetBody($item, $kind) {
    $item.PSObject.Properties.Remove('Body')
    $item | Add-Member -MemberType ScriptProperty -Name Body -Value ([scriptblock]::Create('[void]$global:LOG.Add(''BODY:' + [string]$item.EntryID + '''); ' + $kind))
}
function Win($item) { [pscustomobject]@{ CurrentItem = $item } }
function BadWin() { $w = [pscustomobject]@{}; $w | Add-Member -MemberType ScriptProperty -Name CurrentItem -Value { throw 'window gone' }; $w }
function NewWorld($wins, $badCollection) {
    $inbox = [pscustomobject]@{ Name = 'Inbox'; EntryID = 'F-IN'; Folders = @(); Items = @() }
    $store = [pscustomobject]@{ StoreID = 'S1'; DisplayName = 'Store' }
    $store | Add-Member -MemberType ScriptMethod -Name GetDefaultFolder -Value { param($n) if ($n -eq 6) { return $this.Inbox } throw 'no folder' }
    $store | Add-Member -MemberType NoteProperty -Name Inbox -Value $inbox
    $ns = [pscustomobject]@{ Stores = @($store) }
    $ns | Add-Member -MemberType ScriptMethod -Name GetItemFromID -Value { param($id, $sid) if ($global:ITEMS.ContainsKey($id)) { return $global:ITEMS[$id] } throw 'not found' }
    $ol = [pscustomobject]@{ Session = $ns }
    if ($badCollection) { $ol | Add-Member -MemberType ScriptProperty -Name Inspectors -Value { throw 'no inspectors' } }
    else { $ol | Add-Member -MemberType NoteProperty -Name Inspectors -Value @($wins) }
    $global:ol = $ol
    $store
}
function RunScript($text, $in) {
    $global:in = $in
    try { $r = & ([scriptblock]::Create($text)); if ($r) { return 'OK:' + ($r -join '') } return 'OK:' } catch { return 'ERR:' + $_.Exception.Message }
}
`;

function runPs(code: string): string[] {
    const file = path.join(work, 'harness.ps1');
    fs.writeFileSync(file, `\uFEFF${code}`, 'utf8');
    const res = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], { encoding: 'utf8' });
    expect(res.stderr, res.stderr).toBe('');
    return res.stdout.split(/\r?\n/).filter(l => l !== '');
}

/** The part of a captured script after the Outlook attach: `$ol` and `$in` come from the harness. */
async function body(call: () => Promise<unknown>): Promise<string> {
    execFile.mockReset();
    answer('[]');
    await settle(call());
    const script = ran()[0].script;
    return script.slice(script.indexOf('$ns = $ol.Session'));
}

// ps single-quote escape for embedding a script in the harness
const lit = (s: string) => `@'\n${s}\n'@`;

describe.skipIf(!win)('REQ_OLK_MAILREAD AC-6: get on locked, unlocked and failing S/MIME mail (real PowerShell, fake COM)', () => {
    it('reads an unlocked mail, refuses a locked one without touching it, and ends a failing read as needsUserInteraction', async () => {
        const getScript = await body(() => facet().getMessage(ref));
        const lines = runPs(`${FAKES}
$GET = ${lit(getScript)}
$plain = NewItem @{ EntryID = 'PLAIN' }
$locked = NewItem @{ EntryID = 'LOCKED'; MessageClass = 'IPM.Note.SMIME' }; SetBody $locked '''secret'''
$unl = NewItem @{ EntryID = 'UNL'; MessageClass = 'IPM.Note.SMIME.MultipartSigned'; Body = 'decrypted text' }
$sec = NewItem @{ EntryID = 'SEC'; MessageClass = 'IPM.Note.Secure.Sign'; Body = 'secure text' }
$boom = NewItem @{ EntryID = 'BOOM'; MessageClass = 'IPM.Note.SMIME' }; SetBody $boom 'throw ''dialog cancelled'''
$empty = NewItem @{ EntryID = 'EMPTY'; MessageClass = 'IPM.Note.SMIME'; Body = '' }
$blank = NewItem @{ EntryID = 'BLANK'; MessageClass = 'IPM.Note.SMIME'; Body = "   \`r\`n  " }
$other = NewItem @{ EntryID = 'OTHER'; MessageClass = 'IPM.Note.SMIME'; Body = 'must stay locked' }
$null = NewWorld @((Win $unl), (BadWin), (Win $sec), (Win $boom), (Win $empty), (Win $blank), (Win $plain)) $false
foreach ($id in 'PLAIN', 'LOCKED', 'UNL', 'SEC', 'BOOM', 'EMPTY', 'BLANK', 'OTHER') {
    $r = RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 'e:' + $id })
    $short = if ($r.StartsWith('OK:')) { $j = $r.Substring(3) | ConvertFrom-Json; 'OK/' + $j.status + '/' + $j.body } else { $r }
    $id + '=' + $short
}
'LOG=' + ($global:LOG -join ',')`);
        expect(lines).toEqual([
            'PLAIN=OK/ok/hello',
            'LOCKED=ERR:PIM:needsUserInteraction',
            'UNL=OK/ok/decrypted text',
            'SEC=OK/ok/secure text',
            'BOOM=ERR:PIM:needsUserInteraction',
            'EMPTY=ERR:PIM:needsUserInteraction',
            'BLANK=ERR:PIM:needsUserInteraction',
            'OTHER=ERR:PIM:needsUserInteraction',
            expect.stringMatching(/^LOG=BODY:BOOM(,BODY:BOOM)*$/),
        ]);
    }, 90000);

    it('the unlock probe survives a failing window and a failing window list: nothing unlocks by accident, nothing crashes', async () => {
        const getScript = await body(() => facet().getMessage(ref));
        const lines = runPs(`${FAKES}
$GET = ${lit(getScript)}
$locked = NewItem @{ EntryID = 'LOCKED'; MessageClass = 'IPM.Note.SMIME' }; SetBody $locked '''secret'''
$null = NewWorld @() $true
'NOINSP=' + (RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 'e:LOCKED' }))
$null = NewWorld @((BadWin), (BadWin)) $false
'BADWINS=' + (RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 'e:LOCKED' }))
$null = NewWorld @() $false
'NOWINS=' + (RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 'e:LOCKED' }))
'LOG=' + ($global:LOG -join ',')`);
        expect(lines).toEqual(['NOINSP=ERR:PIM:needsUserInteraction', 'BADWINS=ERR:PIM:needsUserInteraction', 'NOWINS=ERR:PIM:needsUserInteraction', 'LOG=']);
    }, 90000);

    it('a window that shows another mail does not unlock this one, and the empty EntryID of a window never matches an empty one', async () => {
        const getScript = await body(() => facet().getMessage(ref));
        const lines = runPs(`${FAKES}
$GET = ${lit(getScript)}
$a = NewItem @{ EntryID = 'A'; MessageClass = 'IPM.Note.SMIME'; Body = 'A text' }
$b = NewItem @{ EntryID = 'B'; MessageClass = 'IPM.Note.SMIME'; Body = 'B text' }
$nonmail = [pscustomobject]@{ EntryID = '' }
$null = NewWorld @((Win $a), (Win $nonmail)) $false
'A=' + ((RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 'e:A' })).Substring(0, 3))
'B=' + (RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 'e:B' }))
'S=' + (RunScript $GET ([pscustomobject]@{ account = 'S1'; id = 's:Subject|2026-01-02' }))`);
        expect(lines).toEqual(['A=OK:', 'B=ERR:PIM:needsUserInteraction', 'S=ERR:PIM:needsUserInteraction']);
    }, 90000);
});

describe.skipIf(!win)('REQ_OLK_MAILREAD AC-6 (K160): the unlock probe matches a window item by EntryID or Message-ID only', () => {
    it('matches by Message-ID when EntryID differs, and a mail with neither identifier stays locked', async () => {
        const listScript = await body(() => facet().listMessages({ limit: 5 }));
        const helpers = listScript.slice(0, listScript.indexOf('$limit = [int]$in.limit'));
        const lines = runPs(`${FAKES}
${helpers}
function WithMid($item, $mid) {
    $pa = [pscustomobject]@{}
    $pa | Add-Member -MemberType ScriptMethod -Name GetProperty -Value ([scriptblock]::Create('param($p) ''' + $mid + ''''))
    $item.PropertyAccessor = $pa
    $item
}
$winItem = WithMid (NewItem @{ EntryID = 'WIN-NEW'; MessageClass = 'IPM.Note.SMIME'; Subject = 'one'; Body = 'text' }) '<m1@x>'
$sameMid = WithMid (NewItem @{ EntryID = 'OLD'; MessageClass = 'IPM.Note.SMIME'; Subject = 'other'; Body = 'by mid' }) '<m1@x>'
$otherMid = WithMid (NewItem @{ EntryID = 'OTHER'; MessageClass = 'IPM.Note.SMIME'; Subject = 'one'; Body = 'same key, other ids' }) '<m2@x>'
$noIds = NewItem @{ EntryID = ''; MessageClass = 'IPM.Note.SMIME'; Subject = 'one'; Body = 'by key' }
$noIdsOther = NewItem @{ EntryID = ''; MessageClass = 'IPM.Note.SMIME'; Subject = 'different'; Body = 'no match' }
$store = NewWorld @((Win $winItem)) $false
foreach ($it in $sameMid, $otherMid, $noIds, $noIdsOther) { ([string]$it.Subject) + '/' + ([string]$it.EntryID) + '=' + (Summary $it $store $false).status }`);
        expect(lines).toEqual([
            'other/OLD=ok',
            'one/OTHER=needsUserInteraction',
            'one/=needsUserInteraction',
            'different/=needsUserInteraction',
        ]);
    }, 90000);

    it('matches by EntryID even when Message-ID differs, and survives throwing PropertyAccessor; the subject and time never match', async () => {
        const listScript = await body(() => facet().listMessages({ limit: 5 }));
        const helpers = listScript.slice(0, listScript.indexOf('$limit = [int]$in.limit'));
        const lines = runPs(`${FAKES}
${helpers}
function WithMid($item, $mid) {
    $pa = [pscustomobject]@{}
    $pa | Add-Member -MemberType ScriptMethod -Name GetProperty -Value ([scriptblock]::Create('param($p) ''' + $mid + ''''))
    $item.PropertyAccessor = $pa
    $item
}
function WithThrowPa($item) {
    $pa = [pscustomobject]@{}
    $pa | Add-Member -MemberType ScriptMethod -Name GetProperty -Value { throw 'no prop' }
    $item.PropertyAccessor = $pa
    $item
}
$winItem = WithMid (NewItem @{ EntryID = 'WIN-1'; MessageClass = 'IPM.Note.SMIME'; Subject = 's'; ReceivedTime = [datetime]'2026-01-01T10:00:00'; Body = 't' }) '<win@x>'
$winThrow = WithThrowPa (NewItem @{ EntryID = ''; MessageClass = 'IPM.Note.SMIME'; Subject = 'throwwin'; ReceivedTime = [datetime]'2026-01-01T11:00:00'; Body = 't' })
$sameEidOtherMid = WithMid (NewItem @{ EntryID = 'WIN-1'; MessageClass = 'IPM.Note.SMIME'; Subject = 'x'; ReceivedTime = [datetime]'2026-01-01T12:00:00'; Body = 'by eid' }) '<other@x>'
$candThrowPa = WithThrowPa (NewItem @{ EntryID = 'WIN-1'; MessageClass = 'IPM.Note.SMIME'; Subject = 'x'; ReceivedTime = [datetime]'2026-01-01T12:00:00'; Body = 'by eid throw' })
$candMatchesThrowWin = WithThrowPa (NewItem @{ EntryID = ''; MessageClass = 'IPM.Note.SMIME'; Subject = 'throwwin'; ReceivedTime = [datetime]'2026-01-01T11:00:00'; Body = 'by key throw' })
$diffTime = NewItem @{ EntryID = ''; MessageClass = 'IPM.Note.SMIME'; Subject = 's'; ReceivedTime = [datetime]'2026-01-01T10:05:00'; Body = 'wrong time' }
$badBody = WithMid (NewItem @{ EntryID = 'WIN-BAD'; MessageClass = 'IPM.Note.SMIME'; Subject = 'bad'; Body = '' }) '<bad@x>'
$badBody | Add-Member -MemberType ScriptProperty -Name Body -Value { throw 'still locked' } -Force
$store = NewWorld @((Win $winItem), (Win $winThrow), (Win $badBody)) $false
foreach ($it in $sameEidOtherMid, $candThrowPa, $candMatchesThrowWin, $diffTime, $badBody) {
    ([string]$it.Subject) + '/' + ([string]$it.EntryID) + '=' + (Summary $it $store $false).status
}`);
        expect(lines).toEqual([
            'x/WIN-1=ok',
            'x/WIN-1=ok',
            'throwwin/=needsUserInteraction',
            's/=needsUserInteraction',
            'bad/WIN-BAD=needsUserInteraction',
        ]);
    }, 90000);
});
describe.skipIf(!win)('REQ_OLK_SCOPEMODE (K159): with folders on, @Inbox skips the direct child folders of the Inbox in list and search', () => {
    const hierarchy = `
function Fld($id, $name, $subs) { [pscustomobject]@{ EntryID = $id; Name = $name; DefaultItemType = 0; Folders = @($subs) } }
$store = NewWorld @() $false
$store.Inbox.Folders = @((Fld 'A' 'Alpha' @((Fld 'A1' 'Deep' @()))), (Fld 'B' 'Beta' @()))
function Names($scope, $useFld) { ((HierarchyFor $store $scope $useFld) | ForEach-Object { $_.Name }) -join ',' }
'INBOX_ON=' + (Names '@Inbox' $true)
'INBOX_OFF=' + (Names '@Inbox' $false)
'ACTOR_ON=' + (Names 'Alpha' $true)`;

    it.each([
        ['list', () => facet().listMessages({ limit: 5 }), '$limit = [int]$in.limit'],
        ['search', () => facet().searchMessages({ query: 'x', limit: 5 }), '$cand = @()'],
    ])('%s: HierarchyFor drops the direct children but keeps deeper folders, and only with folders on', async (_n, call, cut) => {
        const script = await body(call);
        expect(script).toContain('HierarchyFor $store $in.scope $useFld');
        const helpers = script.slice(0, script.indexOf(cut));
        const lines = runPs(`${FAKES}\n${helpers}\n${hierarchy}`);
        expect(lines).toEqual(['INBOX_ON=Inbox,Deep', 'INBOX_OFF=Inbox,Beta,Alpha,Deep', 'ACTOR_ON=Inbox,Beta,Alpha,Deep']);
    }, 90000);

    it('list uses $listFolders (from HierarchyFor) for all three filter paths and skips only direct children in a 3-level tree', async () => {
        const listScript = await body(() => facet().listMessages({ limit: 5 }));
        expect(listScript).toContain('$listFolders = @(HierarchyFor $store $in.scope $useFld)');
        expect(listScript).toContain('foreach ($folder in $listFolders)');
        expect(listScript).toContain('if ($in.openFlag)');
        expect(listScript).toContain('if ($in.unread)');

        const helpers = listScript.slice(0, listScript.indexOf('$limit = [int]$in.limit'));
        const lines = runPs(`${FAKES}
${helpers}
function Fld($id, $name, $subs) { [pscustomobject]@{ EntryID = $id; Name = $name; DefaultItemType = 0; Folders = @($subs) } }
$store = NewWorld @() $false
$store.Inbox.Folders = @((Fld 'A' 'Alpha' @((Fld 'A1' 'Deep' @((Fld 'A1a' 'Deeper' @()))))), (Fld 'B' 'Beta' @()))
'INBOX_ON=' + (((HierarchyFor $store '@Inbox' $true) | ForEach-Object { $_.Name }) -join ',')
'INBOX_OFF=' + (((HierarchyFor $store '@Inbox' $false) | ForEach-Object { $_.Name }) -join ',')`);
        expect(lines).toEqual(['INBOX_ON=Inbox,Deep,Deeper', 'INBOX_OFF=Inbox,Beta,Alpha,Deep,Deeper']);
    }, 90000);
});
describe.skipIf(!win)('REQ_OLK_MAILREAD AC-6: list summaries of locked and unlocked S/MIME mail', () => {
    it('a locked mail lists as needsUserInteraction with an empty preview and is not read; an unlocked one lists like any other', async () => {
        const listScript = await body(() => facet().listMessages({ limit: 5 }));
        const helpers = listScript.slice(0, listScript.indexOf('$limit = [int]$in.limit'));
        const lines = runPs(`${FAKES}
${helpers}
$null = $null
$locked = NewItem @{ EntryID = 'LOCKED'; MessageClass = 'IPM.Note.SMIME' }; SetBody $locked '''secret'''
$unl = NewItem @{ EntryID = 'UNL'; MessageClass = 'IPM.Note.SMIME'; Body = 'decrypted preview' }
$noid = NewItem @{ EntryID = ''; MessageClass = 'IPM.Note.SMIME'; Body = 'no id' }
$store = NewWorld @((Win $unl), (Win $noid)) $false
foreach ($it in $locked, $unl, $noid) {
    $s = Summary $it $store $false
    ([string]$it.EntryID) + '|' + $s.status + '|' + $s.preview + '|' + $s.id.Substring(0, 2)
}
'LOG=' + ($global:LOG -join ',')`);
        expect(lines).toEqual([
            'LOCKED|needsUserInteraction||e:',
            'UNL|ok|decrypted preview|e:',
            '|needsUserInteraction||s:',    // K160: no EntryID and no Message-ID stays locked
            'LOG=',
        ]);
    }, 90000);

    it('the window list is read once per call and only when a protected mail is met', async () => {
        const listScript = await body(() => facet().listMessages({ limit: 5 }));
        const helpers = listScript.slice(0, listScript.indexOf('$limit = [int]$in.limit'));
        const lines = runPs(`${FAKES}
${helpers}
$plain = NewItem @{ EntryID = 'P' }
$l1 = NewItem @{ EntryID = 'L1'; MessageClass = 'IPM.Note.SMIME' }
$l2 = NewItem @{ EntryID = 'L2'; MessageClass = 'IPM.Note.SMIME' }
$store = NewWorld @() $false
$global:count = 0
$ol.Inspectors = $null
$ol | Add-Member -MemberType ScriptProperty -Name Inspectors -Value { $global:count++; @() } -Force
$null = Summary $plain $store $false
'AFTER_PLAIN=' + $global:count
$null = Summary $l1 $store $false
$null = Summary $l2 $store $false
'AFTER_TWO_LOCKED=' + $global:count`);
        expect(lines).toEqual(['AFTER_PLAIN=0', 'AFTER_TWO_LOCKED=1']);
    }, 90000);
});

describe.skipIf(!win)('REQ_OLK_MAILWRITE AC-7/AC-8: reveal and the write operations on locked and unlocked S/MIME mail', () => {
    it('reveal opens a locked mail only with unlock, an unlocked one always; a plain mail is unaffected by unlock', async () => {
        const revealScript = await body(() => facet().reveal(ref, { unlock: true }));
        const lines = runPs(`${FAKES}
$REVEAL = ${lit(revealScript)}
$locked = NewItem @{ EntryID = 'LOCKED'; MessageClass = 'IPM.Note.SMIME'; UnRead = $true }; SetBody $locked '''secret'''
$unl = NewItem @{ EntryID = 'UNL'; MessageClass = 'IPM.Note.SMIME'; UnRead = $false }
$plain = NewItem @{ EntryID = 'PLAIN'; UnRead = $false }
$null = NewWorld @((Win $unl)) $false
foreach ($id in 'LOCKED', 'UNL', 'PLAIN') {
    foreach ($u in $false, $true) {
        $global:LOG.Clear()
        $r = RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; id = 'e:' + $id; unlock = $u })
        $id + '/' + $u + '=' + $r + ' [' + ($global:LOG -join ',') + ']'
    }
}
$global:LOG.Clear()
'MISSING=' + (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; id = 'e:LOCKED' })) + ' [' + ($global:LOG -join ',') + ']'
'SREF=' + (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; id = 's:x'; unlock = $true })) + ' [' + ($global:LOG -join ',') + ']'`);
        expect(lines).toEqual([
            'LOCKED/False=ERR:PIM:needsUserInteraction []',
            expect.stringMatching(/^LOCKED\/True=OK:.*\[DISPLAY:LOCKED(,SAVE:LOCKED)?\]$/),
            expect.stringMatching(/^UNL\/False=OK:.*\[DISPLAY:UNL\]$/),
            expect.stringMatching(/^UNL\/True=OK:.*\[DISPLAY:UNL\]$/),
            expect.stringMatching(/^PLAIN\/False=OK:.*\[DISPLAY:PLAIN\]$/),
            expect.stringMatching(/^PLAIN\/True=OK:.*\[DISPLAY:PLAIN\]$/),
            'MISSING=ERR:PIM:needsUserInteraction []',
            // an S/MIME mail without an EntryID has only an s: ref; reveal cannot open it even with unlock (residual risk of the Contract)
            'SREF=ERR:PIM:needsUserInteraction []',
        ]);
    }, 90000);

    it('writes refuse a protected mail even when it is unlocked or unlock is smuggled into the input', async () => {
        const setRead = await body(() => facet().setRead(ref, true));
        const lines = runPs(`${FAKES}
$PROP = ${lit(setRead)}
$locked = NewItem @{ EntryID = 'LOCKED'; MessageClass = 'IPM.Note.SMIME' }; SetBody $locked '''secret'''
$unl = NewItem @{ EntryID = 'UNL'; MessageClass = 'IPM.Note.SMIME' }
$null = NewWorld @((Win $unl)) $false
foreach ($id in 'LOCKED', 'UNL') {
    $r = RunScript $PROP ([pscustomobject]@{ account = 'S1'; id = 'e:' + $id; op = 'setRead'; read = $true; unlock = $true })
    $id + '=' + $r
}
'LOG=' + ($global:LOG -join ',')`);
        expect(lines).toEqual(['LOCKED=ERR:PIM:needsUserInteraction', 'UNL=ERR:PIM:needsUserInteraction', 'LOG=']);
    }, 90000);
});
