// Implementation: SPEC_PIM_TASKEDITOR
// Requirements: REQ_PIM_TASKEDITOR
// Sidebar tree provider for `jarvisTasks`: lists personal/unassigned tasks (!task.scope), no fake Actor.

import * as vscode from 'vscode';
import type { Task } from './ITaskProvider';
import type { TaskService } from './TaskService';

export class TaskTreeProvider implements vscode.TreeDataProvider<Task>, vscode.Disposable {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<Task | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    private readonly _sub: { dispose(): void };

    constructor(private readonly _taskService: TaskService) {
        this._sub = _taskService.onDidUpdate(() => this._onDidChangeTreeData.fire(undefined));
    }

    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }

    dispose(): void {
        this._sub.dispose();
        this._onDidChangeTreeData.dispose();
    }

    getTreeItem(task: Task): vscode.TreeItem {
        const item = new vscode.TreeItem(task.subject || '(No subject)', vscode.TreeItemCollapsibleState.None);
        const descParts: string[] = [];
        if (task.isComplete || task.status === 'completed') {
            descParts.push('completed');
        } else if (task.dueDate) {
            descParts.push(task.dueDate.slice(0, 10));
        }
        if (task.list && task.list !== '@Default') {
            descParts.push(task.list);
        }
        if (descParts.length > 0) {
            item.description = descParts.join(' · ');
        }
        const tipLines = [task.subject || '(No subject)', `Status: ${task.status}`];
        if (task.dueDate) { tipLines.push(`Due: ${task.dueDate.slice(0, 10)}`); }
        if (task.list) { tipLines.push(`List: ${task.list === '@Default' ? 'Default' : task.list}`); }
        item.tooltip = tipLines.join('\n');
        item.iconPath = new vscode.ThemeIcon(task.isComplete || task.status === 'completed' ? 'check' : 'circle-outline');
        item.contextValue = 'jarvisTask';
        item.command = {
            command: 'jarvis.openTaskFocused',
            title: 'Open Task',
            arguments: [{ id: task.id, source: task.source }],
        };
        return item;
    }

    async getChildren(element?: Task): Promise<Task[]> {
        if (element || !this._taskService.hasProviders()) { return []; }
        try {
            return await this._taskService.getTasks({ unassignedOnly: true });
        } catch {
            return [];
        }
    }
}
