import * as vscode from 'vscode';

export interface ModelEntry { vendor: string; model: string }

export function toModelEntries(models: readonly vscode.LanguageModelChat[]): ModelEntry[] {
    return models
        .map(model => ({ vendor: model.vendor, model: model.id }))
        .sort((a, b) =>
            a.vendor.localeCompare(b.vendor, undefined, { sensitivity: 'base' }) ||
            a.model.localeCompare(b.model, undefined, { sensitivity: 'base' })
        );
}

export async function listAvailableModels(): Promise<ModelEntry[]> {
    return toModelEntries(await vscode.lm.selectChatModels());
}

export function formatModelEntry(entry: ModelEntry): string {
    return `vendor="${entry.vendor}" model="${entry.model}"`;
}
