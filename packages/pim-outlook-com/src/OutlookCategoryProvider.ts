// Implementation: SPEC_OLK_COMBRIDGE
// Requirements: REQ_OLK_COMBRIDGE

import type { Category, CategoryFacet } from 'jarvis-pim';
import type { ComWorker, Log } from './ComRunner';

function resolveColor(name: string, requestedColor: number): number {
    if (requestedColor !== 0) { return requestedColor; }
    const lower = name.toLowerCase();
    if (lower.includes('project')) { return 8; }   // olCategoryColorBlue
    if (lower.includes('event')) { return 10; }    // olCategoryColorPink
    return 0;                                       // olCategoryColorNone
}

export const GET_CATEGORIES_SCRIPT = `
$ns = $ol.GetNamespace('MAPI')
$cats = $ns.Categories
$result = @()
foreach ($c in $cats) {
    $result += [PSCustomObject]@{
        Id    = $c.CategoryID
        Name  = $c.Name
        Color = [int]$c.Color
    }
}
$result | ConvertTo-Json -Compress`;

export const SET_CATEGORY_SCRIPT = `
$ns = $ol.GetNamespace('MAPI')
$name = [string]$in.name
$color = [int]$in.color
$existing = $ns.Categories | Where-Object { $_.Name -eq $name }
if ($existing) {
    $existing.Color = $color
} else {
    $null = $ns.Categories.Add($name, $color)
}`;

export const DELETE_CATEGORY_SCRIPT = `
$ns = $ol.GetNamespace('MAPI')
$nameOrId = [string]$in.name
$cat = $ns.Categories | Where-Object {
    $_.CategoryID -eq $nameOrId -or $_.Name -eq $nameOrId
} | Select-Object -First 1
if ($cat) { $ns.Categories.Remove($cat.CategoryID) }`;

export const RENAME_CATEGORY_SCRIPT = `
$ns = $ol.GetNamespace('MAPI')
$oldNameOrId = [string]$in.oldName
$newName = [string]$in.newName
$cat = $ns.Categories | Where-Object {
    $_.CategoryID -eq $oldNameOrId -or $_.Name -eq $oldNameOrId
} | Select-Object -First 1
if ($cat) {
    $color = [int]$cat.Color
    $ns.Categories.Remove($cat.CategoryID)
    $null = $ns.Categories.Add($newName, $color)
}`;

export class OutlookCategoryProvider implements CategoryFacet {
    readonly source = 'outlook';

    constructor(private _log: Log, private _worker: ComWorker) {}

    async getCategories(): Promise<Category[]> {
        if (process.platform !== 'win32') {
            return [];
        }
        const output = await this._worker.request(GET_CATEGORIES_SCRIPT, {});
        const trimmed = output.trim();
        if (!trimmed || trimmed === 'null') {
            return [];
        }
        const raw = JSON.parse(trimmed);
        const items: Array<{ Id: unknown; Name: unknown; Color: unknown }> = Array.isArray(raw) ? raw : [raw];
        return items.map(item => ({
            id: String(item.Id),
            name: String(item.Name),
            color: Number(item.Color),
            source: this.source
        }));
    }

    async setCategory(name: string, color: number): Promise<void> {
        if (process.platform !== 'win32') {
            throw new Error('Windows + Outlook Classic required');
        }
        const resolvedColor = resolveColor(name, color);
        await this._worker.request(SET_CATEGORY_SCRIPT, { name, color: resolvedColor });
    }

    async deleteCategory(name: string): Promise<void> {
        if (process.platform !== 'win32') {
            throw new Error('Windows + Outlook Classic required');
        }
        await this._worker.request(DELETE_CATEGORY_SCRIPT, { name });
    }

    async renameCategory(oldName: string, newName: string): Promise<void> {
        if (process.platform !== 'win32') {
            throw new Error('Windows + Outlook Classic required');
        }
        await this._worker.request(RENAME_CATEGORY_SCRIPT, { oldName, newName });
    }
}
