import * as vscode from 'vscode';
import type { JarvisPimApi } from 'jarvis-pim';
import { createOutlookProvider, DISPLAY_NAME, facetKey } from './OutlookProvider';
import { resolveScopeMode } from './OutlookScopeSync';

let provider: ReturnType<typeof createOutlookProvider> | undefined;

export function activate(context: vscode.ExtensionContext): void {
    const log = vscode.window.createOutputChannel(DISPLAY_NAME, { log: true });
    context.subscriptions.push(log);
    const pimExtension = vscode.extensions.getExtension<JarvisPimApi>('enthali.jarvis-pim');
    const api = pimExtension?.exports;
    if (!api || api.version !== 2) {
        log.error('[Outlook COM] Jarvis PIM API v2 unavailable — skipping provider registration.');
        return;
    }

    let registration: vscode.Disposable | undefined;
    let registeredKey = '';
    let bothOffWarned = false;
    const getScopeMode = () => {
        const config = vscode.workspace.getConfiguration('jarvis');
        return resolveScopeMode(
            {
                useFolders: config.get<boolean>('outlook.scope.useFolders', true),
                useCategories: config.get<boolean>('outlook.scope.useCategories', false),
            },
            () => {
                if (bothOffWarned) { return; }
                bothOffWarned = true;
                const message = 'Both jarvis.outlook.scope.useFolders and jarvis.outlook.scope.useCategories are off; using folders until one is turned on.';
                log.warn(`[Outlook COM] ${message}`);
                void vscode.window.showWarningMessage(message);
            },
        );
    };
    const isEnabled = () => vscode.workspace.getConfiguration('jarvis').get<boolean>('outlook.enabled', false);
    const stop = (): void => {
        registration?.dispose();
        provider?.dispose();
        registration = undefined;
        provider = undefined;
    };
    const syncProvider = (): void => {
        const config = vscode.workspace.getConfiguration('jarvis');
        const enabled = config.get<boolean>('outlook.enabled', false);
        const facets = {
            mail: enabled,
            tasks: enabled && config.get<boolean>('outlook.tasks.enabled', true),
            categories: enabled && config.get<boolean>('outlook.categories.enabled', false),
        };
        const key = facetKey(facets);
        if (key === registeredKey) { return; }
        stop();
        if (key) {
            provider = createOutlookProvider(facets, log, {
                getScopeMode,
                isEnabled,
                reportSyncFindings: typeof api.reportSyncFindings === 'function'
                    ? report => api.reportSyncFindings!(report)
                    : undefined,
            });
            registration = api.registerProvider(provider);
        }
        registeredKey = key;
    };

    syncProvider();
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('jarvis.outlook')) { syncProvider(); }
            if (event.affectsConfiguration('jarvis.outlook.enabled') || event.affectsConfiguration('jarvis.outlook.scope')) {
                provider?.markScopeSyncDirty();
            }
        }),
        new vscode.Disposable(stop),
    );
}

export function deactivate(): void {
    provider?.dispose();
}
