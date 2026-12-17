import * as vscode from 'vscode';
import type { JarvisPimApi } from 'jarvis-pim';
import { createOutlookProvider, DISPLAY_NAME, facetKey } from './OutlookProvider';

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
            provider = createOutlookProvider(facets, log);
            registration = api.registerProvider(provider);
        }
        registeredKey = key;
    };

    syncProvider();
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('jarvis.outlook')) { syncProvider(); }
        }),
        new vscode.Disposable(stop),
    );
}

export function deactivate(): void {
    provider?.dispose();
}
