// Implementation: SPEC_MSG_TREEPROVIDER
// Requirements: REQ_MSG_EXPLORER, REQ_MSG_DELETE, REQ_EXP_TREEVIEW

import * as vscode from 'vscode';
import { readQueue, readDeliveryPaused } from '../../engine/sessions/messageQueue';

// ---------------------------------------------------------------------------
// Node types
// ---------------------------------------------------------------------------

export interface SessionGroupNode {
    kind: 'session';
    label: string;
    destination: string;
    children: MessageLeafNode[];
    paused: boolean;
}

export interface MessageLeafNode {
    kind: 'message';
    destination: string;
    sender: string;
    text: string;
    id: string; // filename in inbox/ (SPEC_MSG_QUEUESTORE)
}

interface EmptyNode {
    kind: 'empty';
    label: string;
}

export type MessageNode = SessionGroupNode | MessageLeafNode | EmptyNode;

// ---------------------------------------------------------------------------
// Tree Data Provider
// ---------------------------------------------------------------------------

export class MessageTreeProvider implements vscode.TreeDataProvider<MessageNode> {

    private _onDidChangeTreeData = new vscode.EventEmitter<MessageNode | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    private filterPending = false;

    constructor(
        private readonly _queuePath: () => string,
        private readonly _actorAddresses: () => string[],
    ) {}

    reload(): void {
        this._onDidChangeTreeData.fire(undefined);
    }

    setFilterPending(value: boolean): void {
        if (this.filterPending === value) { return; }
        this.filterPending = value;
        this.reload();
    }

    getChildren(element?: MessageNode): MessageNode[] {
        if (!element) {
            const messagesPath = this._queuePath();
            const messages = readQueue(messagesPath);
            const paused = new Set(readDeliveryPaused());
            const groups = new Map<string, MessageLeafNode[]>();
            for (let i = 0; i < messages.length; i++) {
                const m = messages[i];
                if (!groups.has(m.destination)) { groups.set(m.destination, []); }
                groups.get(m.destination)!.push({
                    kind: 'message',
                    destination: m.destination,
                    sender: m.sender.trim() || 'unknown',
                    text: m.text,
                    id: m.id,
                });
            }
            const actors = [...new Set(this._actorAddresses())]
                .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
            const actorSet = new Set(actors);
            const destinations = [...actors, ...[...groups.keys()].filter(destination => !actorSet.has(destination))]
                .filter(destination => !this.filterPending || (groups.get(destination)?.length ?? 0) > 0);
            if (destinations.length === 0) {
                return [{ kind: 'empty', label: this.filterPending ? 'No pending messages (filter active)' : 'nothing to deliver' }];
            }
            return destinations.map(destination => {
                const children = groups.get(destination) ?? [];
                return {
                    kind: 'session',
                    label: `${destination} (${children.length})`,
                    destination,
                    children,
                    paused: paused.has(destination),
                };
            });
        }

        if (element.kind === 'session') {
            return element.children;
        }

        return [];
    }

    getTreeItem(element: MessageNode): vscode.TreeItem {
        if (element.kind === 'session') {
            const item = new vscode.TreeItem(
                element.label,
                vscode.TreeItemCollapsibleState.Collapsed
            );
            item.contextValue = element.paused ? 'jarvisSessionPaused' : 'jarvisSessionAutoDeliver';
            item.iconPath = element.paused
                ? new vscode.ThemeIcon('debug-pause')
                : new vscode.ThemeIcon('play', new vscode.ThemeColor('charts.green'));
            item.command = {
                command: 'jarvis.openMessageActorChat',
                title: 'Open Session',
                arguments: [element]
            };
            return item;
        }

        if (element.kind === 'message') {
            const sender = element.sender.trim() || 'unknown';
            const truncated = element.text.length > 80
                ? element.text.slice(0, 77) + '...'
                : element.text;
            const item = new vscode.TreeItem(
                sender,
                vscode.TreeItemCollapsibleState.None
            );
            item.description = truncated;
            item.tooltip = `From: ${sender}\n${element.text}`;
            item.contextValue = 'messageItem';
            // Implementation: SPEC_EXP_MESSAGE_OPENFILE
            item.command = {
                command: 'jarvis.openMessageFile',
                title: 'Open in messages file',
                arguments: [element]
            };
            return item;
        }

        // empty node
        const item = new vscode.TreeItem(
            element.label,
            vscode.TreeItemCollapsibleState.None
        );
        return item;
    }
}

