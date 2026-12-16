// Minimal vscode mock for vitest tests
import * as os from 'os';
import * as path from 'path';
import { pathToFileURL } from 'url';

const mockWorkspaceRoot = path.join(os.tmpdir(), 'jarvis-vitest-workspace');

export class TreeItem {
    label?: string;
    collapsibleState?: number;
    contextValue?: string;
    tooltip?: string;
    description?: string;
    command?: { command: string; title: string; arguments?: unknown[] };
    iconPath?: unknown;
    resourceUri?: unknown;

    constructor(label: string | undefined, collapsibleState?: number) {
        this.label = label;
        this.collapsibleState = collapsibleState;
    }
}

export const TreeItemCollapsibleState = {
    None: 0,
    Collapsed: 1,
    Expanded: 2,
};

export class ThemeIcon {
    static readonly File = new ThemeIcon('file');
    static readonly Folder = new ThemeIcon('folder');
    readonly id: string;
    readonly color?: ThemeColor;
    constructor(id: string, color?: ThemeColor) {
        this.id = id;
        this.color = color;
    }
}

export class ThemeColor {
    readonly id: string;
    constructor(id: string) {
        this.id = id;
    }
}

export class EventEmitter {
    private _listeners: ((...args: unknown[]) => void)[] = [];
    event = (listener: (...args: unknown[]) => void) => {
        this._listeners.push(listener);
        return { dispose: () => { this._listeners = this._listeners.filter(l => l !== listener); } };
    };
    fire(...args: unknown[]) {
        for (const l of this._listeners) { l(...args); }
    }
    dispose() { this._listeners = []; }
}

export class RelativePattern {
    constructor(public base: unknown, public pattern: string) {}
}

export class Disposable {
    static from(...disposables: { dispose: () => void }[]): Disposable {
        return new Disposable(() => { for (const d of disposables) { d.dispose(); } });
    }
    constructor(private _callOnDispose: () => void) {}
    dispose() { this._callOnDispose(); }
}

export const Uri = {
    file: (path: string) => ({ fsPath: path, scheme: 'file', path, toString: (skipEncoding?: boolean) => { void skipEncoding; return `file://${path}`; } }),
    parse: (s: string) => ({ fsPath: s.replace(/^file:\/\//, ''), scheme: 'file', path: s, toString: (skipEncoding?: boolean) => { void skipEncoding; return s; } }),
    joinPath: (base: { fsPath?: string; path?: string }, ...parts: string[]) => {
        const basePath = base.fsPath ?? base.path ?? '';
        const joined = [basePath, ...parts].join('/');
        return { fsPath: joined, scheme: 'file', path: joined, toString: () => `file://${joined}` };
    },
    from: (components: { scheme: string; path: string; query?: string }) => ({
        scheme: components.scheme,
        path: components.path,
        query: components.query ?? '',
        fsPath: components.path,
        toString: () => `${components.scheme}:${components.path}${components.query ? '?' + components.query : ''}`,
    }),
};

export class FileSystemError extends Error {
    code: string;
    constructor(messageOrUri?: string) {
        super(messageOrUri);
        this.code = 'FileNotFound';
    }
    static FileNotFound(messageOrUri?: string): FileSystemError { return new FileSystemError(messageOrUri); }
}

export const workspace = {
    workspaceFolders: [
        { uri: { fsPath: mockWorkspaceRoot, scheme: 'file', toString: (_skip?: boolean) => { void _skip; return pathToFileURL(mockWorkspaceRoot).toString(); } } },
        { uri: { fsPath: '/ws', scheme: 'file', toString: (_skip?: boolean) => { void _skip; return 'file:///ws'; } } },
    ],
    getConfiguration: () => ({
        get: () => undefined,
    }),
    onDidChangeConfiguration: () => ({ dispose: () => {} }),
    createFileSystemWatcher: (_pattern?: unknown) => {
        void _pattern;
        const subscribe = () => ({ dispose: () => {} });
        return { onDidCreate: subscribe, onDidChange: subscribe, onDidDelete: subscribe, dispose: () => {} };
    },
    fs: {
        stat: async () => ({ type: 1, size: 0, ctime: 0, mtime: 0 }),
    },
};

export const window = {
    createTreeView: () => ({ dispose: () => {} }),
    createOutputChannel: () => ({ dispose: () => {}, info: () => {}, warn: () => {}, error: () => {} }),
    showInformationMessage: (..._args: unknown[]) => { void _args; return Promise.resolve(undefined); },
    showWarningMessage: (..._args: unknown[]) => { void _args; return Promise.resolve(undefined); },
    showErrorMessage: (..._args: unknown[]) => { void _args; return Promise.resolve(undefined); },
};

export class CancellationTokenSource {
    token = { isCancellationRequested: false, onCancellationRequested: () => ({ dispose: () => {} }) };
    dispose() {}
}

export const commands = {
    registerCommand: () => ({ dispose: () => {} }),
    executeCommand: async () => {},
    getCommands: async () => [] as string[],
};

export const lm = {
    registerTool: (_name: string, _impl: unknown) => { void _name; void _impl; return { dispose: () => {} }; },
};

export const extensions = {
    getExtension: (_id: string) => { void _id; return undefined as { exports: unknown } | undefined; },
};

export const ViewColumn = {
    One: 1,
    Two: 2,
    Three: 3,
};

export class LanguageModelToolResult {
    content: unknown[];
    constructor(content: unknown[]) { this.content = content; }
}

export class LanguageModelTextPart {
    value: string;
    constructor(value: string) { this.value = value; }
}
