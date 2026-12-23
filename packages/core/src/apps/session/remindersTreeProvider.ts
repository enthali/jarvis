// Implementation: SPEC_MSG_REMINDERSVIEW
// Requirements: REQ_MSG_REMINDERS_VIEW

import * as vscode from 'vscode';
import type { AhpAutomationsPort } from '../../engine/ahp/automations';
import { formatFullTimestamp, nextTriggerPrefix } from './nextTriggerLabel';

export interface Reminder {
    id: string;
    text: string;
    session: string;
    deliverAt: string;
}

export interface ReminderNode {
    kind: 'reminder';
    reminder: Reminder;
}

export class RemindersTreeProvider implements vscode.TreeDataProvider<ReminderNode> {

    private _onDidChangeTreeData = new vscode.EventEmitter<ReminderNode | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    private readonly stopChanged: () => void;

    constructor(private readonly automations: AhpAutomationsPort) {
        this.stopChanged = automations.onChanged(() => this.reload());
    }

    dispose(): void {
        this.stopChanged();
        this._onDidChangeTreeData.dispose();
    }

    reload(): void {
        this._onDidChangeTreeData.fire(undefined);
    }

    getChildren(element?: ReminderNode): ReminderNode[] {
        if (element) { return []; }
        const reminders = this.automations.list({ kind: 'reminder' }).map(entry => ({
            id: entry.id,
            text: entry.text,
            session: entry.actor,
            deliverAt: entry.runAt,
        }));
        return reminders.map(r => ({ kind: 'reminder' as const, reminder: r }));
    }

    getTreeItem(element: ReminderNode): vscode.TreeItem {
        const r = element.reminder;
        const truncated = r.text.length > 60 ? r.text.slice(0, 57) + '...' : r.text;
        const item = new vscode.TreeItem(
            `${nextTriggerPrefix(r.deliverAt)}${truncated} \u2014 ${r.session}`,
            vscode.TreeItemCollapsibleState.None
        );
        item.tooltip = [
            r.text,
            `Actor: ${r.session}`,
            `Delivery: ${formatFullTimestamp(r.deliverAt)}`,
        ].join('\n');
        item.description = formatCountdown(r.deliverAt);
        item.iconPath = new vscode.ThemeIcon('bell');
        item.contextValue = 'jarvisReminder';
        item.command = {
            command: 'jarvis.openMessageActorChat',
            title: 'Open Actor chat',
            arguments: [{ destination: r.session }]
        };
        return item;
    }
}

function formatCountdown(deliverAt: string): string {
    const ms = new Date(deliverAt).getTime() - Date.now();
    if (ms < 0) { return 'overdue'; }
    if (ms < 60_000) { return `in ${Math.round(ms / 1000)}s`; }
    return `in ${Math.round(ms / 60_000)} min`;
}
