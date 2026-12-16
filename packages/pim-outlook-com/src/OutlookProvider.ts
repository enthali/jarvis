// Implementation: SPEC_OLK_SETTINGS
// Requirements: REQ_OLK_ENABLE

import type { PimProvider, ProviderCapabilities } from 'jarvis-pim';
import { OutlookCategoryProvider } from './OutlookCategoryProvider';
import { getScopeStatus } from './OutlookActorMail';
import { OutlookMailFacet, PROVIDER_ID } from './OutlookMailFacet';
import { OutlookTaskProvider } from './OutlookTaskProvider';
import type { Log } from './ComRunner';

export const DISPLAY_NAME = 'Jarvis PIM - Outlook COM';

export interface EnabledFacets { mail: boolean; tasks: boolean; categories: boolean }

/** Identifies the facet set; the provider is registered again only when this changes. */
export function facetKey(enabled: EnabledFacets): string {
    return [enabled.mail && 'mail', enabled.tasks && 'tasks', enabled.categories && 'categories']
        .filter(Boolean).join('+');
}

export function createOutlookProvider(enabled: EnabledFacets, log: Log): PimProvider {
    const mailFacet = new OutlookMailFacet(log);
    const capabilities: ProviderCapabilities = {
        ...(enabled.mail ? { mail: ['list', 'get', 'scopes', 'scopeStatus'] as const } : {}),
        ...(enabled.tasks ? { tasks: ['read', 'create', 'update', 'delete'] as const } : {}),
        ...(enabled.categories ? { categories: ['read', 'set', 'delete', 'rename'] as const } : {}),
    };
    return {
        id: PROVIDER_ID,
        displayName: DISPLAY_NAME,
        capabilities,
        accounts: options => mailFacet.accounts(options),
        ...(enabled.mail ? {
            mail: {
                listMessages: (query, options) => mailFacet.listMessages(query, options),
                getMessage: (ref, options) => mailFacet.getMessage(ref, options),
                listScopes: (account, options) => mailFacet.listScopes(account, options),
                getScopeStatus: (scopes, options) => getScopeStatus(scopes, options, log),
            },
        } : {}),
        ...(enabled.tasks ? { tasks: new OutlookTaskProvider(log as never) } : {}),
        ...(enabled.categories ? { categories: new OutlookCategoryProvider(log as never) } : {}),
    };
}
