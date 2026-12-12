import * as vscode from 'vscode';
import type { JarvisPimApi } from 'jarvis-pim';
import { OutlookActorMail } from './OutlookActorMail';
import { OutlookCategoryProvider } from './OutlookCategoryProvider';
import { OutlookTaskProvider } from './OutlookTaskProvider';

export function activate(context: vscode.ExtensionContext): void {
    const log = vscode.window.createOutputChannel('Jarvis PIM — Outlook COM', { log: true });
    context.subscriptions.push(log);
    const pimExtension = vscode.extensions.getExtension<JarvisPimApi>('enthali.jarvis-pim');
    const api = pimExtension?.exports;
    if (!api || api.version !== 1) {
        log.error('[Outlook COM] Jarvis PIM API v1 unavailable — skipping provider registration.');
        return;
    }

    let categoryRegistration: vscode.Disposable | undefined;
    let taskRegistration: vscode.Disposable | undefined;
    let mailRegistration: vscode.Disposable | undefined;
    const syncProviders = (): void => {
        const config = vscode.workspace.getConfiguration('jarvis');
        const enabled = config.get<boolean>('outlook.enabled', false);
        const wantCategories = enabled && config.get<boolean>('outlook.categories.enabled', false);
        const wantTasks = enabled && config.get<boolean>('outlook.tasks.enabled', true);
        const wantMail = enabled;

        if (wantCategories && !categoryRegistration) {
            categoryRegistration = api.registerCategoryProvider(new OutlookCategoryProvider(log));
        } else if (!wantCategories && categoryRegistration) {
            categoryRegistration.dispose();
            categoryRegistration = undefined;
        }
        if (wantTasks && !taskRegistration) {
            taskRegistration = api.registerTaskProvider(new OutlookTaskProvider(log));
        } else if (!wantTasks && taskRegistration) {
            taskRegistration.dispose();
            taskRegistration = undefined;
        }
        if (wantMail && !mailRegistration) {
            mailRegistration = api.registerMailProvider(new OutlookActorMail(log));
        } else if (!wantMail && mailRegistration) {
            mailRegistration.dispose();
            mailRegistration = undefined;
        }
    };

    syncProviders();
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('jarvis.outlook')) { syncProviders(); }
        }),
        new vscode.Disposable(() => {
            categoryRegistration?.dispose();
            taskRegistration?.dispose();
            mailRegistration?.dispose();
        }),
    );
}

export function deactivate(): void {
    // Registrations are disposed from the extension context.
}
