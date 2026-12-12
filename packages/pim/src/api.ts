import type * as vscode from 'vscode';
import type { Category, ICategoryProvider } from './ICategoryProvider';
import type { FolderMail, IMailProvider } from './IMailProvider';
import type { ITaskProvider, Task, TaskPriority, TaskStatus } from './ITaskProvider';

export type { Category, ICategoryProvider, FolderMail, IMailProvider, ITaskProvider, Task, TaskPriority, TaskStatus };

export interface JarvisPimApi {
    readonly version: 1;
    registerCategoryProvider(provider: ICategoryProvider): vscode.Disposable;
    registerTaskProvider(provider: ITaskProvider): vscode.Disposable;
    registerMailProvider(provider: IMailProvider): vscode.Disposable;
}
