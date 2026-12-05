// Implementation: SPEC_REC_LIVEVIEW
// Requirements: REQ_REC_LIVEVIEW, REQ_REC_BUTTON, REQ_REC_STATUSBAR

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { normalizeTranscriptPath, type PendingNotificationStore } from './pendingNotifications';
import { formatElapsed, RecordingSession, RecordingState, WordCounter } from './session';

export function secondaryColumn(groupCount: number): number {
    return Math.max(2, groupCount);
}

export function buildHtml(nonce: string, cspSource: string): string {
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<style nonce="${nonce}">
body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 8px; display: flex; flex-direction: column; height: 100vh; box-sizing: border-box; margin: 0; }
#bar { display: flex; align-items: center; gap: 16px; padding-bottom: 8px; }
button { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; padding: 6px 14px; cursor: pointer; }
button:disabled { opacity: 0.5; cursor: default; }
#text { flex: 1; overflow-y: auto; white-space: pre-wrap; border: 1px solid var(--vscode-panel-border); padding: 8px; font-family: var(--vscode-editor-font-family); }
</style></head><body data-csp="${cspSource}">
<div id="bar"><button id="end" disabled>End recording</button><span id="actor"></span><span id="elapsed">00:00</span><span id="words">0 words</span></div>
<div id="text"></div>
<script nonce="${nonce}">
const vscodeApi = acquireVsCodeApi();
const text = document.getElementById('text');
const btn = document.getElementById('end');
function setWords(n) { document.getElementById('words').textContent = n + (n === 1 ? ' word' : ' words'); }
let pendingId;
function setState(s, hasPending, notified) {
  if (s === 'running') { btn.disabled = false; btn.textContent = 'End recording'; }
  else if (s === 'finishing') { btn.disabled = true; btn.textContent = 'Finishing\\u2026'; }
  else if (pendingId && hasPending) { btn.disabled = false; btn.textContent = 'Notify Actor'; }
  else { btn.disabled = true; btn.textContent = notified ? 'Actor notified' : 'Recording ended'; }
}
function add(s) { text.appendChild(document.createTextNode(s)); text.scrollTop = text.scrollHeight; }
btn.addEventListener('click', () => vscodeApi.postMessage(btn.textContent === 'Notify Actor' ? { type: 'notify', id: pendingId } : { type: 'end' }));
window.addEventListener('message', e => {
  const m = e.data;
  if (m.type === 'init') {
    pendingId = m.pendingId;
    document.getElementById('actor').textContent = m.actor;
    document.getElementById('elapsed').textContent = m.elapsed;
    text.textContent = ''; add(m.text); setWords(m.words); setState(m.state, Boolean(m.pendingId && m.pending !== false), Boolean(m.notified));
  } else if (m.type === 'text') { add(m.delta); setWords(m.words); }
  else if (m.type === 'tick') { document.getElementById('elapsed').textContent = m.elapsed; }
  else if (m.type === 'state') { if (m.pendingId !== undefined) { pendingId = m.pendingId; } setState(m.state, Boolean(pendingId && m.pending !== false), Boolean(m.notified)); }
});
vscodeApi.postMessage({ type: 'ready' });
</script></body></html>`;
}

interface Snapshot {
    actorName: string;
    text: string;
    words: number;
    elapsed: string;
    transcriptPath?: string;
    pendingId?: string;
}

interface PanelRecord {
    panel: vscode.WebviewPanel;
    snapshot: Snapshot;
    active: boolean;
}

export class LiveView implements vscode.Disposable {
    private activePanel: PanelRecord | undefined;
    private readonly finishedPanels = new Map<string, PanelRecord>();
    private suppressClose = new WeakSet<vscode.WebviewPanel>();
    private lastState: RecordingState = 'idle';
    private readonly subs: vscode.Disposable[] = [];

    constructor(
        private readonly session: RecordingSession,
        private readonly pending: PendingNotificationStore,
        private readonly notify: (id: string) => Promise<void>,
        private readonly actorNameForFolder: (transcriptPath: string) => string | undefined = () => undefined,
    ) {
        const change = session.onDidChange(() => this.onSessionChange());
        const append = session.onDidAppend(a => {
            if (!this.activePanel) { return; }
            this.post(this.activePanel.panel, { type: 'text', delta: a.delta, words: a.words });
        });
        const pendingChange = pending.onDidChange(() => {
            for (const record of this.finishedPanels.values()) {
                const id = record.snapshot.pendingId;
                if (id && !pending.has(id)) {
                    record.snapshot.pendingId = id;
                    this.post(record.panel, { type: 'state', state: 'done', pending: false, notified: pending.wasSent(id) });
                }
            }
        });
        this.subs.push(new vscode.Disposable(() => { change.dispose(); append.dispose(); pendingChange.dispose(); }));
    }

    openAtStart(): void {
        this.createActive(true);
    }

    show(): void {
        if (!this.session.isActive) { return; }
        if (this.activePanel) { this.activePanel.panel.reveal(undefined, false); return; }
        this.createActive(false);
    }

    async openFinished(transcriptPath: string, actorName?: string): Promise<void> {
        const key = normalizeTranscriptPath(transcriptPath);
        const activePath = this.session.transcriptPath ?? this.activePanel?.snapshot.transcriptPath;
        if (activePath && normalizeTranscriptPath(activePath) === key && this.session.isActive) {
            if (this.activePanel) {
                this.activePanel.panel.reveal(undefined, false);
            } else {
                this.createActive(false);
            }
            return;
        }
        const existing = this.finishedPanels.get(key);
        if (existing) { existing.panel.reveal(undefined, false); return; }
        let text: string;
        try { text = fs.readFileSync(transcriptPath, 'utf8'); }
        catch (err) {
            void vscode.window.showWarningMessage(`Cannot open Recorder transcript ${transcriptPath}: ${err instanceof Error ? err.message : String(err)}`);
            return;
        }
        const counter = new WordCounter();
        counter.add(text);
        const pending = this.pending.findByTranscriptPath(transcriptPath);
        const snapshot: Snapshot = {
            actorName: actorName ?? pending?.actorName ?? this.actorNameForFolder(transcriptPath) ?? path.basename(path.dirname(path.dirname(transcriptPath))),
            text,
            words: counter.count,
            elapsed: '—',
            transcriptPath,
            pendingId: pending?.id,
        };
        this.createFinished(snapshot);
    }

    dispose(): void {
        this.disposeRecord(this.activePanel);
        for (const record of this.finishedPanels.values()) { this.disposeRecord(record); }
        this.finishedPanels.clear();
        for (const sub of this.subs.splice(0)) { sub.dispose(); }
    }

    private createActive(preserveFocus: boolean): void {
        const actor = this.session.actor;
        if (!actor) { return; }
        const record = this.createPanel(
            {
                actorName: actor.name,
                text: this.session.text,
                words: this.session.wordCount,
                elapsed: formatElapsed(this.session.elapsedMs()),
                transcriptPath: this.session.transcriptPath,
                pendingId: this.session.lastPendingId,
            },
            preserveFocus,
            true,
        );
        this.activePanel = record;
    }

    private createFinished(snapshot: Snapshot): PanelRecord {
        const key = snapshot.transcriptPath ? normalizeTranscriptPath(snapshot.transcriptPath) : crypto.randomUUID();
        const record = this.createPanel(snapshot, false, false);
        this.finishedPanels.set(key, record);
        return record;
    }

    private createPanel(snapshot: Snapshot, preserveFocus: boolean, active: boolean): PanelRecord {
        const time = snapshot.transcriptPath ? /_(\d{2})(\d{2})(\d{2})(?:-\d+)?\.txt$/i.exec(snapshot.transcriptPath) : undefined;
        const suffix = time ? ` (${time[1]}:${time[2]})` : '';
        const panel = vscode.window.createWebviewPanel(
            'jarvis.recorder.transcript',
            `Recording: ${snapshot.actorName}${suffix}`,
            { viewColumn: secondaryColumn(vscode.window.tabGroups.all.length), preserveFocus },
            { enableScripts: true },
        );
        const record: PanelRecord = { panel, snapshot, active };
        panel.webview.html = buildHtml(crypto.randomBytes(16).toString('base64'), panel.webview.cspSource);
        panel.webview.onDidReceiveMessage((message: { type: string; id?: string }) => {
            if (message.type === 'ready') { this.sendInit(record); }
            else if (message.type === 'end' && record.active) { void this.session.end('user'); }
            else if (message.type === 'notify' && message.id) { void this.notify(message.id); }
        });
        panel.onDidDispose(() => this.onPanelDisposed(record));
        return record;
    }

    private sendInit(record: PanelRecord): void {
        let snapshot = record.snapshot;
        let state: RecordingState | 'done' = 'done';
        if (record.active) {
            state = this.session.state;
            snapshot = {
                actorName: this.session.actor?.name ?? record.snapshot.actorName,
                text: this.session.text,
                words: this.session.wordCount,
                elapsed: formatElapsed(this.session.elapsedMs()),
                transcriptPath: this.session.transcriptPath,
                pendingId: this.session.lastPendingId,
            };
            record.snapshot = snapshot;
        }
        const persistedPending = snapshot.transcriptPath
            ? this.pending.findByTranscriptPath(snapshot.transcriptPath)
            : undefined;
        const pendingId = persistedPending?.id ?? snapshot.pendingId;
        if (!record.active) { record.snapshot.pendingId = pendingId; }
        this.post(record.panel, {
            type: 'init',
            actor: snapshot.actorName,
            text: snapshot.text,
            words: snapshot.words,
            elapsed: snapshot.elapsed,
            state: state === 'running' ? 'running' : state === 'finishing' ? 'finishing' : 'done',
            pendingId,
            pending: pendingId ? this.pending.has(pendingId) : false,
            notified: pendingId ? this.pending.wasSent(pendingId) : false,
        });
    }

    private onSessionChange(): void {
        const state = this.session.state;
        if (state !== this.lastState) {
            const previous = this.lastState;
            this.lastState = state;
            if (state === 'running' && previous === 'idle') { this.openAtStart(); }
            else if (state === 'finishing' && this.activePanel) {
                this.post(this.activePanel.panel, { type: 'state', state: 'finishing' });
            } else if (state === 'idle' && previous !== 'idle') {
                const active = this.activePanel;
                if (active) {
                    active.active = false;
                    active.snapshot = {
                        actorName: this.session.actor?.name ?? active.snapshot.actorName,
                        text: this.session.text,
                        words: this.session.wordCount,
                        elapsed: formatElapsed(this.session.elapsedMs()),
                        transcriptPath: this.session.transcriptPath,
                        pendingId: this.session.lastPendingId,
                    };
                    const key = active.snapshot.transcriptPath ? normalizeTranscriptPath(active.snapshot.transcriptPath) : crypto.randomUUID();
                    const reopened = this.finishedPanels.get(key);
                    if (reopened && reopened !== active) {
                        this.disposeRecord(reopened);
                        this.finishedPanels.delete(key);
                    }
                    this.finishedPanels.set(key, active);
                    this.activePanel = undefined;
                    this.post(active.panel, {
                        type: 'state',
                        state: 'done',
                        pendingId: active.snapshot.pendingId,
                        pending: active.snapshot.pendingId ? this.pending.has(active.snapshot.pendingId) : false,
                        notified: active.snapshot.pendingId ? this.pending.wasSent(active.snapshot.pendingId) : false,
                    });
                }
            }
        }
        if ((state === 'running' || state === 'finishing') && this.activePanel) {
            this.post(this.activePanel.panel, { type: 'tick', elapsed: formatElapsed(this.session.elapsedMs()) });
        }
    }

    private onPanelDisposed(record: PanelRecord): void {
        if (this.activePanel === record) {
            this.activePanel = undefined;
            if (!this.suppressClose.has(record.panel)) { void this.onClosed(record.snapshot.actorName); }
            return;
        }
        for (const [key, open] of this.finishedPanels) {
            if (open === record) { this.finishedPanels.delete(key); return; }
        }
    }

    private async onClosed(actorName: string): Promise<void> {
        if (this.session.state !== 'running' || this.session.isShuttingDown) { return; }
        const answer = await vscode.window.showWarningMessage(
            `End the recording for ${actorName}?`, { modal: true }, 'End recording', 'Keep recording');
        if (answer === 'End recording') { await this.session.end('user'); }
        else if (this.session.state === 'running') { this.show(); }
    }

    private disposeRecord(record: PanelRecord | undefined): void {
        if (!record) { return; }
        this.suppressClose.add(record.panel);
        try { record.panel.dispose(); } finally { this.suppressClose.delete(record.panel); }
    }

    private post(panel: vscode.WebviewPanel, message: unknown): void {
        try { void panel.webview.postMessage(message); } catch { /* panel is going away */ }
    }
}
