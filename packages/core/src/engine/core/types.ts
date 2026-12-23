// Implementation: SPEC_ENG_API, SPEC_ENG_REGISTER_TOOL, SPEC_ENG_TOOLREGISTRY, SPEC_ENG_ACTORLIST
// Requirements: REQ_ENG_CONTRACT, REQ_ENG_TOOLNS, REQ_ENG_ACTORLIST

import type * as vscode from 'vscode';

/**
 * Handler signature for tools registered with the engine.
 */
export type ToolHandler = (
    options: vscode.LanguageModelToolInvocationOptions<unknown>,
    token: vscode.CancellationToken
) => Promise<vscode.LanguageModelToolResult>;

/**
 * Descriptor for a registered tool (SPEC_ENG_TOOLREGISTRY).
 */
export interface ToolDescriptor {
    name: string;
    description: string;
}

/** Retained for JarvisCoreApi v2 binary/type compatibility; the legacy scheduler is retired. */
export interface HeartbeatStep {
    type: string;
    [key: string]: unknown;
}

export interface HeartbeatJob {
    name: string;
    schedule: string;
    steps: HeartbeatStep[];
    enabled?: boolean;
}

/**
 * Configuration for provisionModuleAssets (SPEC_MOD_SKILL_PROVISION).
 */
export interface ModuleAssetConfig {
    /** Required name prefix for every asset this module provisions. Also scopes the workspaceState key. */
    namespace: string;
    /** Absolute path to the bundled skills folder. Omit if none. */
    skillsSourceDir?: string;
    /** Absolute path to the bundled instructions folder. Omit if none. */
    instructionsSourceDir?: string;
    /** Instruction filenames to omit and remove from previously provisioned manifests. */
    excludeInstructions?: string[];
    /** Skill folder names to omit and remove from previously provisioned manifests. */
    excludeSkills?: string[];
    /** Directly toggled asset names whose unowned files should be reported. */
    notifyUnownedAssets?: readonly string[];
    /** Default true. False de-provisions — see SPEC_MOD_SKILL_MANIFEST. */
    enabled?: boolean;
}

/**
 * An Actor as exposed by the Jarvis core API (SPEC_ENG_ACTORLIST).
 */
export interface JarvisActor {
    name: string;
    summary: string;
    /** The Actor's own agent, equal to name (SPEC_ACTOR_WHOAMI). */
    agent: string;
    folder: string;
    id: string;
    /** Canonical address (SPEC_ACTOR_ADDRESS); '' when the name or worktree contains '@'. */
    address: string;
    /** Name of the Git worktree the Actor belongs to; absent for an Actor of the workspace. */
    worktree?: string;
}

/**
 * One item contributed by an add-on under an Actor subfolder (SPEC_ENG_ACTORCHILDREN).
 */
export interface ActorChildItem {
    id: string;
    label: string;
    description?: string;
    tooltip?: string;
    icon?: vscode.ThemeIcon;
    contextValue?: string;
    command?: vscode.Command;
}

/**
 * Provider contributing one collapsible subfolder under each matching Actor node (SPEC_ENG_ACTORCHILDREN).
 */
export interface ActorChildProvider {
    readonly id: string;
    readonly label: string;
    readonly icon?: vscode.ThemeIcon;
    readonly onDidChange?: vscode.Event<void>;
    getChildren(actor: JarvisActor): ActorChildItem[] | Promise<ActorChildItem[]>;
}

/**
 * The public API surface exported by the Jarvis core extension.
 * Add-ons obtain this via `vscode.extensions.getExtension('enthali.jarvis-core')!.exports`.
 */
export interface JarvisCoreApi {
    /** Contract version — add-ons MUST check before using newer fields. */
    readonly version: 2;

    registerTool(name: string, description: string, handler: ToolHandler): vscode.Disposable;

    // --- Actor listing API (SPEC_ENG_ACTORLIST) ---

    /** Pure projection of the Actor scanner cache — no fs access, [] if none. */
    listActors(): JarvisActor[];

    /**
     * Show an icon on one Actor node until the returned Disposable is disposed
     * (SPEC_ENG_ACTORMARK). Marks on the same Actor stack: the most recent one still
     * set is shown, and disposing a mark restores the one beneath it. Additive: add-ons
     * check that the member exists before calling it.
     */
    markActor(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable;

    /**
     * Show a status icon on one Actor node until the returned Disposable is disposed
     * (SPEC_ENG_ACTORINDICATOR). Weaker than the activity state and than marks. Additive:
     * add-ons check that the member exists before calling it.
     */
    indicateActor(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable;

    /** Fires after every completed Actor scan, changed or not (SPEC_ENG_ACTORINDICATOR). Additive. */
    readonly onDidScanActors: vscode.Event<void>;

    /**
     * Register a collapsible subfolder under each Actor node (SPEC_ENG_ACTORCHILDREN).
     * Additive: version stays 2; add-ons check that the member exists before calling it.
     */
    registerActorChildren(provider: ActorChildProvider): vscode.Disposable;

    /**
     * Add a colon-delimited sub-tag to an Actor node's `contextValue` until disposed
     * (SPEC_ENG_ACTORCONTEXTTAG). Additive: version stays 2; add-ons check that the member
     * exists before calling it.
     */
    tagActorContext(actorId: string, tag: string): vscode.Disposable;

    // --- Heartbeat job API (SPEC_ENG_HEARTBEAT_JOBAPI) ---

    /** Idempotent upsert of a heartbeat job (PERSISTENT — survives restart/uninstall). */
    registerJob(job: HeartbeatJob): Promise<void>;
    /** Remove a heartbeat job by name. */
    unregisterJob(name: string): Promise<void>;
    /** Return all currently persisted heartbeat jobs. */
    listJobs(): HeartbeatJob[];

    // --- Tool registry API (SPEC_ENG_TOOLREGISTRY) ---

    /** Return a snapshot of all currently registered tools. */
    getRegisteredTools(): ToolDescriptor[];
    /** Invoke a registered tool directly (no LM round-trip). Throws if not registered. */
    invokeTool(name: string, options: vscode.LanguageModelToolInvocationOptions<unknown>, token: vscode.CancellationToken): Promise<vscode.LanguageModelToolResult>;

    // --- Cross-actor messaging API (SPEC_ENG_API AC-8) ---

    /**
     * Queue a message for delivery to a destination actor/session.
     * Unlike the jarvis_sendMessage LM tool, this does not require `sender` to
     * be an existing actor/session name — it is intended for system/add-on
     * originated notifications (e.g. jarvis-pim) that have no actor of
     * their own. Delivery still goes through the standard auto-delivery queue.
     */
    sendMessage(destination: string, sender: string, text: string): void;

    // --- Module asset provisioning (SPEC_MOD_SKILL_PROVISION) ---

    provisionModuleAssets(context: vscode.ExtensionContext, config: ModuleAssetConfig): Promise<void>;

    /** Resolve a folder to the main repository root for linked Git worktrees. */
    resolveWorkspaceRoot(folderPath?: string): string | undefined;
}

