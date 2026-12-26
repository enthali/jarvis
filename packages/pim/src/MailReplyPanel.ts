// Implementation: DES_PIM_MAILREPLY
// Requirements: REQ_PIM_MAILREPLY

import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { PimError } from './api';
import type { MailAddress, MailMessage } from './MailFacet';
import { replyProposalVersion, type MailReplyProposal, type MailReplyStore } from './MailReplyStore';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const MAIL_REPLY_VIEW_TYPE = 'jarvis.mailReply';
const EDIT_DEBOUNCE_MS = 300;
const NOT_FOUND = 'The original mail can no longer be found. Your reply text is kept here.';

export type MailReplyHostMessage =
    | {
        type: 'proposal'; id: string; subject: string; from: MailAddress; replyAll: boolean; cc: string[]; text: string;
        revision: number; replace: boolean;   // replace: an Actor's text, shown even over what the User typed
    }
    | { type: 'original'; id: string; original: Pick<MailMessage, 'from' | 'to' | 'cc' | 'received' | 'body'> }
    | { type: 'error'; id: string; message: string }
    | { type: 'busy'; busy: boolean };

export type MailReplyViewMessage =
    | { type: 'ready' }
    | { type: 'edit'; id: string; text: string; revision: number }
    | { type: 'open'; id: string; text: string; revision: number }
    | { type: 'discard'; id: string }
    | { type: 'copy'; text: string };

export interface MailReplyDeps {
    store: MailReplyStore;
    registry: PimProviderRegistry;
    copy(text: string): Thenable<void>;
    warn(message: string): void;
}

const isGone = (err: unknown): boolean => err instanceof PimError && (err.code === 'staleRef' || err.code === 'notFound');
const reason = (err: unknown): string => err instanceof PimError ? err.message : 'request failed';

/** Host side of the Mail Reply panel for one proposal at a time. */
export class MailReplySession {
    private id = '';
    private ready = false;
    private busy = false;
    private revision = 0;   // counts Actor replacements; panel input from before the last one is stale
    private pending: { id: string; text: string } | undefined;
    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor(
        private readonly deps: MailReplyDeps,
        private readonly post: (message: MailReplyHostMessage) => void,
        private readonly close: () => void,
    ) {}

    async select(id: string): Promise<void> {
        await this.flush();
        this.id = id;
        if (this.ready) { await this.present(); }
    }

    async handle(message: MailReplyViewMessage): Promise<void> {
        switch (message.type) {
            case 'ready':
                this.ready = true;
                await this.flush();
                return this.present();
            case 'edit':
                if (message.revision >= this.revision) { this.edit(message.id, message.text); }
                return;
            case 'open':
                // Clicked while still seeing the text an Actor has just replaced: show the new one first.
                if (message.revision < this.revision) { return; }
                this.drop();
                this.pending = { id: message.id, text: message.text };
                return this.openDraft(message.id);
            case 'discard':
                this.drop();
                await this.deps.store.remove(message.id);
                return this.close();
            case 'copy': return void await this.deps.copy(message.text);
        }
    }

    /** A change reaches an open panel; the webview keeps text the User is typing. */
    storeChanged(): void {
        if (this.busy || !this.id) { return; }
        const proposal = this.deps.store.get(this.id);
        if (proposal) { this.postProposal(proposal); } else { this.close(); }
    }

    /** An Actor replaced the shown proposal against the version it had read. */
    replaced(id: string): void {
        if (id !== this.id) { return; }
        this.drop();
        this.revision += 1;
        const proposal = this.deps.store.get(id);
        if (proposal) { this.postProposal(proposal, true); }
    }

    /** Writes the User's text that still waits for the debounce. */
    async flush(): Promise<void> {
        const pending = this.pending;
        this.drop();
        if (pending) { await this.deps.store.setDraftText(pending.id, pending.text); }
    }

    private drop(): void {
        clearTimeout(this.timer);
        this.pending = undefined;
    }

    private edit(id: string, text: string): void {
        if (!this.deps.store.get(id)) { return; }
        this.drop();
        this.pending = { id, text };
        this.timer = setTimeout(() => { void this.flush(); }, EDIT_DEBOUNCE_MS);
    }

    private postProposal(proposal: MailReplyProposal, replace = false): void {
        this.post({
            type: 'proposal', id: proposal.id, subject: proposal.originalSubject, from: proposal.originalFrom,
            replyAll: proposal.replyAll, cc: proposal.cc, text: proposal.draftText, revision: this.revision, replace,
        });
    }

    private async present(): Promise<void> {
        const id = this.id;
        const proposal = this.deps.store.get(id);
        if (!proposal) { return this.close(); }
        this.postProposal(proposal);
        if (this.busy) { this.post({ type: 'busy', busy: true }); }
        try {
            const mail = this.deps.registry.get(proposal.originalRef.provider)?.mail;
            if (!mail) { throw new PimError('unavailable', 'the mail provider is not available'); }
            const message = await mail.getMessage(proposal.originalRef);
            if (message.status !== 'ok') { throw new PimError('needsUserInteraction', 'the mail is protected'); }
            if (this.id !== id) { return; }
            const { from, to, cc, received, body } = message;
            this.post({ type: 'original', id, original: { from, to, cc, received, body } });
        } catch (err) {
            if (this.id !== id) { return; }
            this.post({ type: 'error', id, message: isGone(err) ? NOT_FOUND : `The original mail could not be read: ${reason(err)}` });
        }
    }

    /** Saves the draft first, then shows it; the proposal goes only after the draft exists. */
    private async openDraft(id: string): Promise<void> {
        if (this.busy) { return; }
        this.busy = true;
        this.post({ type: 'busy', busy: true });
        try {
            await this.flush();
            const proposal = this.deps.store.get(id);
            if (!proposal) { return; }
            const mail = this.deps.registry.get(proposal.originalRef.provider)?.mail;
            let draft;
            try {
                if (!mail?.createReplyDraft) { throw new PimError('unsupported', 'the mail provider cannot create a reply'); }
                draft = await mail.createReplyDraft(proposal.originalRef, {
                    body: proposal.draftText, replyAll: proposal.replyAll, ...(proposal.cc.length > 0 && { cc: proposal.cc }),
                });
            } catch (err) {
                const unsure = !(err instanceof PimError) || err.code === 'unavailable' || err.code === 'timeout';
                const message = isGone(err) ? NOT_FOUND
                    : `The reply was not created: ${reason(err)}${unsure ? '. Check the Drafts folder before trying again.' : ''}`;
                this.post({ type: 'error', id, message });
                return;
            }
            // A proposal that changed meanwhile is not the one that became this draft; it stays waiting.
            const current = this.deps.store.get(id);
            if (current && replyProposalVersion(current) === replyProposalVersion(proposal)) { await this.deps.store.remove(id); }
            try {
                if (!mail.reveal) { throw new PimError('unsupported', 'the mail provider cannot show a draft'); }
                await mail.reveal(draft.ref);
            } catch (err) {
                this.deps.warn(`The reply is saved in the Drafts folder but could not be opened: ${reason(err)}`);
            }
            // Stay open on a proposal that is still waiting, and on another one the User has switched to.
            if (this.id === id && !this.deps.store.get(id)) { this.close(); }
        } finally {
            this.busy = false;
            this.post({ type: 'busy', busy: false });
        }
    }
}

function buildHtml(webview: vscode.Webview, webviewRoot: vscode.Uri): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const script = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'mailReply.js'));
    const style = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'mailReply.css'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource};">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Mail Reply</title>
<link rel="stylesheet" href="${style}">
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
}

/** The one Mail Reply panel, reused for every proposal. */
export class MailReplyPanel implements vscode.Disposable {
    private panel: vscode.WebviewPanel | undefined;
    private session: MailReplySession | undefined;
    private readonly subscriptions: vscode.Disposable[];

    constructor(private readonly extensionUri: vscode.Uri, private readonly deps: MailReplyDeps) {
        this.subscriptions = [
            deps.store.onDidChange(() => this.session?.storeChanged()),
            deps.store.onDidReplace(id => this.session?.replaced(id)),
        ];
    }

    /** Stores what the User typed and the debounce still holds, so a reader sees what the panel shows. */
    async flush(): Promise<void> {
        await this.session?.flush();
    }

    async openForActor(actorName: string): Promise<void> {
        const waiting = this.deps.store.list().filter(proposal => proposal.scope === actorName);
        let id: string | undefined = waiting[0]?.id;
        if (waiting.length > 1) {
            const picked = await vscode.window.showQuickPick(
                waiting.map(proposal => ({
                    label: proposal.originalSubject || '(no subject)',
                    description: proposal.originalFrom.name || proposal.originalFrom.address,
                    id: proposal.id,
                })),
                { placeHolder: `Reply proposals of ${actorName}` },
            );
            id = picked?.id;
        }
        if (!id) { return; }
        if (!this.panel) { this.create(vscode.ViewColumn.Active); }
        this.panel!.reveal();
        await this.session!.select(id);
    }

    /** Shows a proposal beside the chat without taking the focus (`show: true`). */
    async showBeside(id: string): Promise<void> {
        if (!this.panel) {
            this.create({ viewColumn: vscode.ViewColumn.Beside, preserveFocus: true });
        } else {
            // A visible panel stays put; a hidden one must not come up on top of the chat.
            this.panel.reveal(this.panel.visible ? this.panel.viewColumn : vscode.ViewColumn.Beside, true);
        }
        await this.session!.select(id);
    }

    private create(showOptions: vscode.ViewColumn | { viewColumn: vscode.ViewColumn; preserveFocus: boolean }): void {
        const webviewRoot = vscode.Uri.joinPath(this.extensionUri, 'out', 'webview');
        const panel = vscode.window.createWebviewPanel(MAIL_REPLY_VIEW_TYPE, 'Mail Reply', showOptions, {
            enableScripts: true, localResourceRoots: [webviewRoot],
        });
        let open = true;
        const session = new MailReplySession(
            this.deps,
            message => { if (open) { void panel.webview.postMessage(message); } },
            () => { if (open) { panel.dispose(); } },
        );
        panel.webview.onDidReceiveMessage((message: MailReplyViewMessage) => { void session.handle(message); });
        panel.onDidDispose(() => {
            open = false;
            void session.flush();
            if (this.panel === panel) { this.panel = undefined; this.session = undefined; }
        });
        panel.webview.html = buildHtml(panel.webview, webviewRoot);
        this.panel = panel;
        this.session = session;
    }

    dispose(): void {
        for (const subscription of this.subscriptions) { subscription.dispose(); }
        this.panel?.dispose();
    }
}
