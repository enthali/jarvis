// Verifies: REQ_COM_AGENTHOST AC-7/AC-8, SPEC_COM_AHPDISCOVERY, SPEC_COM_TOOLS (K164)
import { describe, expect, it } from 'vitest';
import { WebSocketServer, type WebSocket } from 'ws';
import type { AddressInfo } from 'net';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { AhpConnection } from '../../packages/core/src/engine/ahp/connection';
import { AhpClient } from '../../packages/core/src/engine/ahp/client';
import { MessagePath } from '../../packages/core/src/engine/ahp/messagePath';
import { sessionListFingerprint } from '../../packages/core/src/engine/ahp/sessionState';
import { registryEntriesDir, type AgentHostEntry } from '../../packages/core/src/engine/ahp/registry';

interface StartedServer {
    entry: AgentHostEntry;
    messages: Record<string, unknown>[];
    getSocket: () => WebSocket | undefined;
    close: () => Promise<void>;
}

async function startMockServer(handler: (ws: WebSocket, msg: Record<string, unknown>) => void): Promise<StartedServer> {
    const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
    await new Promise<void>(resolve => wss.once('listening', () => resolve()));
    const port = (wss.address() as AddressInfo).port;
    const messages: Record<string, unknown>[] = [];
    let current: WebSocket | undefined;
    wss.on('connection', ws => {
        current = ws;
        ws.on('message', data => {
            const msg = JSON.parse(data.toString('utf8')) as Record<string, unknown>;
            messages.push(msg);
            handler(ws, msg);
        });
    });
    return {
        entry: {
            pid: process.pid,
            protocolVersion: '1.0.0',
            connectionToken: 'tok',
            endpoint: { type: 'tcp', host: '127.0.0.1', port },
            filePath: '',
        },
        messages,
        getSocket: () => current,
        close: () => new Promise<void>(resolve => {
            current?.terminate();
            wss.close(() => resolve());
        }),
    };
}

function until(check: () => boolean, label: string, timeoutMs = 4000): Promise<void> {
    return new Promise((resolve, reject) => {
        const deadline = Date.now() + timeoutMs;
        const tick = (): void => {
            if (check()) { resolve(); return; }
            if (Date.now() > deadline) { reject(new Error(`timed out: ${label}`)); return; }
            setTimeout(tick, 10);
        };
        tick();
    });
}

describe('K164: AHP keepalive, reverse ping, dead-transport timeout', () => {
    it('answers host reverse ping with result: null and answers other host methods with -32601', async () => {
        const replies: Record<string, unknown>[] = [];
        const srv = await startMockServer((_ws, msg) => {
            if (msg.id !== undefined && msg.method === undefined) { replies.push(msg); }
        });
        const conn = await AhpConnection.connect(srv.entry, { keepaliveIntervalMs: 0 });
        try {
            await until(() => srv.getSocket() !== undefined, 'socket connected');
            srv.getSocket()!.send(JSON.stringify({ jsonrpc: '2.0', id: 77, method: 'ping', params: {} }));
            srv.getSocket()!.send(JSON.stringify({ jsonrpc: '2.0', id: 78, method: 'unknown/method', params: {} }));
            await until(() => replies.length === 2, 'two replies');
            expect(replies[0]).toEqual({ jsonrpc: '2.0', id: 77, result: null });
            expect(replies[1]).toMatchObject({ jsonrpc: '2.0', id: 78, error: { code: -32601 } });
        } finally {
            conn.close();
            await srv.close();
        }
    });

    it('sends outbound JSON-RPC ping after keepaliveIntervalMs when idle', async () => {
        const srv = await startMockServer((ws, msg) => {
            if (msg.method === 'ping' && msg.id !== undefined) {
                ws.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: null }));
            }
        });
        const conn = await AhpConnection.connect(srv.entry, { keepaliveIntervalMs: 60, keepaliveTimeoutMs: 500 });
        try {
            await until(() => srv.messages.filter(m => m.method === 'ping').length >= 2, 'two pings sent');
            expect(srv.messages.find(m => m.method === 'ping')).toMatchObject({ jsonrpc: '2.0', method: 'ping', params: {} });
        } finally {
            conn.close();
            await srv.close();
        }
    });

    it('closes the transport promptly when no inbound data arrives within keepaliveTimeoutMs', async () => {
        const srv = await startMockServer(() => { /* silently drop all pings */ });
        const conn = await AhpConnection.connect(srv.entry, { keepaliveIntervalMs: 40, keepaliveTimeoutMs: 120 });
        let closeReason = '';
        conn.onClose(reason => { closeReason = reason; });
        try {
            await until(() => closeReason !== '', 'closed by keepalive timeout');
            expect(closeReason).toContain('keepalive timeout');
        } finally {
            await srv.close();
        }
    });
});

describe('K164: distinct multi-window clientIds, rate-limited mismatch warn, publishTools fingerprint', () => {
    it('gives two AhpClient instances distinct clientIds', async () => {
        const clientIds: string[] = [];
        const srv = await startMockServer((ws, msg) => {
            if (msg.method === 'initialize') {
                const params = msg.params as { clientId?: string };
                if (params.clientId) { clientIds.push(params.clientId); }
                ws.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '1.0.0', snapshots: [{ resource: 'ahp-root://', state: { agents: [] } }] } }));
            } else if (msg.id !== undefined) {
                ws.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { items: [] } }));
            }
        });
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-k164-'));
        const regDir = registryEntriesDir(dir);
        fs.mkdirSync(regDir, { recursive: true });
        fs.writeFileSync(path.join(regDir, 'host.json'), JSON.stringify({
            schemaVersion: 2,
            type: 'editor',
            pid: srv.entry.pid,
            instanceId: 'inst-k164',
            protocolVersion: '1.0.0',
            connectionToken: 'tok',
            endpoint: srv.entry.endpoint,
        }));
        const c1 = new AhpClient({ userDataDir: dir, log: () => {}, isPidAlive: () => true, keepaliveIntervalMs: 0, workerMode: 'inline' });
        const c2 = new AhpClient({ userDataDir: dir, log: () => {}, isPidAlive: () => true, keepaliveIntervalMs: 0, workerMode: 'inline' });
        try {
            c1.start();
            c2.start();
            await until(() => clientIds.length === 2, 'two clients initialized');
            expect(clientIds[0]).not.toBe(clientIds[1]);
        } finally {
            c1.dispose();
            c2.dispose();
            await srv.close();
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('logs one rate-limited warn per (chat, toolName, foreignClientId) tuple and resets on attach()', () => {
        const warns: string[] = [];
        const mp = new MessagePath({
            workspaceFolder: 'C:/ws',
            actors: () => [],
            inbox: () => [],
            archive: () => {},
            tools: [{ name: 'jarvis_sendMessage', description: '', inputSchema: { type: 'object' }, run: async () => ({ ok: true }) }],
        }, (sev, text) => { if (sev === 'warn') { warns.push(text); } });

        const link = { clientId: 'jarvis-core-new', request: async () => ({}), dispatch: () => 1 };
        mp.attach(link);

        const foreignStart = {
            channel: 'ahp-chat://c1',
            action: {
                type: 'chat/toolCallStart',
                toolCallId: 'tc1',
                turnId: 't1',
                toolName: 'jarvis_sendMessage',
                toolInput: {},
                contributor: { clientId: 'jarvis-core-old' },
            },
        };
        mp.handleNotification('action', foreignStart);
        mp.handleNotification('action', foreignStart);
        expect(warns).toHaveLength(1);
        expect(warns[0]).toContain('pre-reconnect session or another VS Code window');

        // Different tool or chat emits once more
        mp.handleNotification('action', { ...foreignStart, channel: 'ahp-chat://c2' });
        expect(warns).toHaveLength(2);

        // attach() resets rate-limit set
        mp.attach(link);
        mp.handleNotification('action', foreignStart);
        expect(warns).toHaveLength(3);
    });

    it('sessionListFingerprint ignores unrelated fields and order but changes on URI or workingDirectory', () => {
        const base = [
            { resource: 's1', title: 'A', workingDirectory: 'C:/ws1', summary: 'x' },
            { resource: 's2', title: 'B', workingDirectory: 'C:/ws2', summary: 'y' },
        ];
        const reorderedChangedTitle = [
            { resource: 's2', title: 'B-new', workingDirectory: 'C:/ws2', summary: 'z' },
            { resource: 's1', title: 'A-new', workingDirectory: 'C:/ws1', summary: 'w' },
        ];
        const changedDir = [
            { resource: 's1', title: 'A', workingDirectory: 'C:/ws1-other', summary: 'x' },
            { resource: 's2', title: 'B', workingDirectory: 'C:/ws2', summary: 'y' },
        ];
        expect(sessionListFingerprint(base)).toBe(sessionListFingerprint(reorderedChangedTitle));
        expect(sessionListFingerprint(base)).not.toBe(sessionListFingerprint(changedDir));
    });
});
