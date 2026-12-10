import * as vscode from 'vscode';
import { isScheduledHeartbeat, type AhpAutomationsPort } from '../../engine/ahp/automations';
import type { JarvisAutomationEntry } from '../../engine/ahp/automations';
import { heartbeatName } from './heartbeatRuntime';

export interface JobNode {
    kind: 'job';
    entry: JarvisAutomationEntry;
}

export type HeartbeatTreeNode = JobNode;

export class HeartbeatTreeProvider implements vscode.TreeDataProvider<JobNode>, vscode.Disposable {
    private readonly onChange = new vscode.EventEmitter<JobNode | undefined>();
    readonly onDidChangeTreeData = this.onChange.event;
    private readonly stopChanged: () => void;

    constructor(private readonly automations: AhpAutomationsPort) {
        this.stopChanged = automations.onChanged(() => this.reload());
    }

    dispose(): void {
        this.stopChanged();
        this.onChange.dispose();
    }

    reload(): void { this.onChange.fire(undefined); }

    getChildren(element?: JobNode): JobNode[] {
        if (element) { return []; }
        return this.automations.list({ kind: 'heartbeat' }).filter(isScheduledHeartbeat)
            .map(entry => ({ kind: 'job' as const, entry }));
    }

    getTreeItem(element: JobNode): vscode.TreeItem {
        const entry = element.entry;
        const item = new vscode.TreeItem(heartbeatName(entry), vscode.TreeItemCollapsibleState.None);
        const schedule = typeof entry.meta['jarvis.schedule'] === 'string'
            ? entry.meta['jarvis.schedule'] as string
            : `${entry.meta['jarvis.intervalSec'] ?? 60}s`;
        item.description = entry.enabled
            ? `${entry.actor} · ${schedule} · ${formatNextRun(entry.nextRunAt ?? entry.runAt)}`
            : `${entry.actor} · ${schedule} · ⏸ paused`;
        item.iconPath = new vscode.ThemeIcon(entry.enabled ? 'pulse' : 'debug-pause');
        item.contextValue = entry.enabled ? 'heartbeatJob' : 'heartbeatJobPaused';
        item.command = {
            command: 'jarvis.openMessageActorChat',
            title: 'Open Actor chat',
            arguments: [{ destination: entry.actor }],
        };
        return item;
    }
}

function formatNextRun(runAt: string): string {
    const time = new Date(runAt);
    if (!Number.isFinite(time.getTime())) { return runAt; }
    return time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
