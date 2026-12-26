// Implementation: DES_PIM_MAILREPLY
// Requirements: REQ_PIM_MAILREPLY
// Mail content reaches the DOM through textContent only; no HTML of a mail is ever rendered.

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

interface Address { name: string; address: string }
type HostMessage =
    | {
        type: 'proposal'; id: string; subject: string; from: Address; replyAll: boolean; cc: string[]; text: string;
        revision: number; replace: boolean;
    }
    | { type: 'original'; id: string; original: { from: Address; to: Address[]; cc: Address[]; received: string; body: string } }
    | { type: 'error'; id: string; message: string }
    | { type: 'busy'; busy: boolean };

const vscode = acquireVsCodeApi();

function element<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, className = '', text = ''): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    parent.appendChild(node);
    return node;
}

const app = document.getElementById('app')!;
const subject = element('h2', app);
const mode = element('div', app, 'mode');
const text = element('textarea', app);
text.rows = 10;
text.setAttribute('aria-label', 'Reply text');
const banner = element('div', app, 'error');
banner.setAttribute('role', 'alert');
banner.hidden = true;
const bannerText = element('span', banner);
const copy = element('button', banner, 'secondary', 'Copy reply');
const actions = element('div', app, 'actions');
const openButton = element('button', actions, '', 'Open in Outlook');
const discard = element('button', actions, 'secondary', 'Discard');
const original = element('section', app, 'original');
element('h3', original, '', 'Original mail');
const headers = element('dl', original);
const body = element('pre', original);

let id = '';
let dirty = false;
let revision = 0;

const show = (address: Address): string => address.name && address.name !== address.address
    ? `${address.name}${address.address ? ` <${address.address}>` : ''}`
    : address.address || address.name;

function header(label: string, value: string): void {
    if (!value) { return; }
    element('dt', headers, '', label);
    element('dd', headers, '', value);
}

window.addEventListener('message', (event: MessageEvent<HostMessage>) => {
    const message = event.data;
    if (message.type === 'busy') {
        text.disabled = openButton.disabled = discard.disabled = message.busy;
        return;
    }
    if (message.type === 'proposal') {
        if (message.id !== id) {
            id = message.id;
            dirty = false;
            banner.hidden = true;
            headers.textContent = '';
            body.textContent = 'Loading the original mail…';
        }
        if (message.replace) { dirty = false; }
        revision = message.revision;
        if (!dirty) { text.value = message.text; }
        subject.textContent = message.subject || '(no subject)';
        mode.textContent = `${message.replyAll ? 'Reply all' : 'Reply'} to ${show(message.from)}`
            + (message.cc.length ? ` · additional Cc: ${message.cc.join(', ')}` : '');
        return;
    }
    if (message.id !== id) { return; }
    if (message.type === 'error') {
        bannerText.textContent = message.message;
        banner.hidden = false;
        if (!headers.childElementCount) { body.textContent = ''; }
        return;
    }
    const mail = message.original;
    const received = new Date(mail.received);
    headers.textContent = '';
    header('From', show(mail.from));
    header('To', mail.to.map(show).join('; '));
    header('Cc', mail.cc.map(show).join('; '));
    header('Sent', Number.isNaN(received.getTime()) ? mail.received : received.toLocaleString());
    body.textContent = mail.body;
});

text.addEventListener('input', () => {
    dirty = true;
    vscode.postMessage({ type: 'edit', id, text: text.value, revision });
});
openButton.addEventListener('click', () => {
    banner.hidden = true;
    vscode.postMessage({ type: 'open', id, text: text.value, revision });
});
discard.addEventListener('click', () => vscode.postMessage({ type: 'discard', id }));
copy.addEventListener('click', () => vscode.postMessage({ type: 'copy', text: text.value }));

vscode.postMessage({ type: 'ready' });
