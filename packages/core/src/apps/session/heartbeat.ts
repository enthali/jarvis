// Implementation: SPEC_AUT_JOBSCHEMA, SPEC_AUT_SCHEDULERLOOP, SPEC_AUT_EXECUTOR,
//                 SPEC_AUT_MANUALCOMMAND, SPEC_AUT_STATUSBARITEM, SPEC_AUT_OUTPUTCHANNEL,
//                 SPEC_AUT_AGENTEXEC, SPEC_AUT_QUEUEEXEC, SPEC_CFG_PATHRESOLVER,
//                 SPEC_AUT_JOBREG, SPEC_AUT_HEARTBEAT_LOAD_VALIDATION,
//                 SPEC_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR, SPEC_AUT_HEARTBEAT_RESOLVER_REUSE,
//                 SPEC_AUT_LISTMODELS, SPEC_AUT_STEP_OUTPUT_VARS
// Requirements:   REQ_AUT_JOBCONFIG, REQ_AUT_SCHEDULER, REQ_AUT_JOBEXEC,
//                 REQ_AUT_MANUALRUN, REQ_AUT_STATUSBAR, REQ_AUT_OUTPUT,
//                 REQ_CFG_FIXEDPATHS, REQ_CFG_HEARTBEATINTERVAL, REQ_MSG_QUEUE,
//                 REQ_AUT_JOBREG, REQ_AUT_HEARTBEAT_LOAD_VALIDATION,
//                 REQ_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR, REQ_AUT_HEARTBEAT_RESOLVER_REUSE,
//                 REQ_AUT_AGENTMODEL, REQ_AUT_LISTMODELS, REQ_AUT_STEP_OUTPUT_VARS

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as cp from 'child_process';
import * as path from 'path';
import * as configPaths from '../../engine/core/configPaths';
import * as yaml from 'js-yaml';
import { appendMessage } from '../../engine/sessions/messageQueue';
import { MessageTreeProvider } from './messageTreeProvider';
import { HeartbeatTreeProvider, JobNode } from './heartbeatTreeProvider';
import { getValidDestinations } from '../../engine/sessions/sessionLookup';

// ---------------------------------------------------------------------------
// Types (SPEC_AUT_JOBSCHEMA)
// ---------------------------------------------------------------------------

export interface HeartbeatStep {
    type: 'python' | 'powershell' | 'command' | 'agent' | 'queue';
    run?: string;         // script path or VS Code command ID (omitted for agent/queue)
    prompt?: string;      // agent: path to prompt file
    outputFile?: string;  // agent: path to write LLM response
    append?: boolean;     // agent: append to outputFile instead of overwrite
    vendor?: string;      // agent: vendor of the language model (required at execution)
    model?: string;       // agent: model id as listed by jarvis.listModels (required at execution)
    destination?: string; // queue: target chat tab label
    sender?: string;      // queue: originating session or component
    text?: string;        // queue: message content
    outputVar?: string;   // capture stdout (scripts) or response text (agent) into this named variable
}

export interface HeartbeatJob {
    name: string;
    schedule: string; // 5-field cron string or "manual"
    steps: HeartbeatStep[];
    // SPEC_AUT_JOBSCHEMA — pause flag, omitted means enabled
    enabled?: boolean;
}

export interface ExecResult {
    success: boolean;
    stepType?: HeartbeatStep['type'];
    error?: string;
    output?: string;  // captured stdout (scripts) or response text (agent)
    stderr?: string;  // captured stderr (script steps only)
    code?: string;    // spawn error code (e.g. ENOENT), set only when the process could not start
}

// ---------------------------------------------------------------------------
// Job loader (SPEC_AUT_JOBSCHEMA)
// ---------------------------------------------------------------------------

const VAR_NAME_RE = /^[A-Za-z_]\w*$/;

export function loadJobs(filePath: string, outputChannel: vscode.LogOutputChannel): HeartbeatJob[] {
    try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const data = yaml.load(raw) as { jobs: HeartbeatJob[] };
        const jobs = data?.jobs ?? [];
        // SPEC_AUT_STEP_OUTPUT_VARS AC-8: validate outputVar names at load time
        for (const job of jobs) {
            for (const step of job.steps) {
                if (step.outputVar && !VAR_NAME_RE.test(step.outputVar)) {
                    outputChannel.warn(
                        `[Heartbeat] job "${job.name}": invalid outputVar "${step.outputVar}" — ignored`
                    );
                    step.outputVar = undefined;
                }
            }
        }
        return jobs;
    } catch (e) {
        outputChannel.warn(`[Heartbeat] Failed to load config: ${e}`);
        return [];
    }
}

// ---------------------------------------------------------------------------
// Config path resolution (SPEC_CFG_PATHRESOLVER)
// ---------------------------------------------------------------------------

function resolveConfigPath(): string {
    return configPaths.getHeartbeatPath() ?? '';
}

// ---------------------------------------------------------------------------
// Cron micro-matcher (SPEC_AUT_SCHEDULERLOOP)
// ---------------------------------------------------------------------------

function matchesCronField(field: string, value: number): boolean {
    if (field === '*') { return true; }
    if (field.startsWith('*/')) { return value % parseInt(field.slice(2)) === 0; }
    if (field.includes('-')) {
        const [a, b] = field.split('-').map(Number);
        return value >= a && value <= b;
    }
    if (field.includes(',')) {
        return field.split(',').map(Number).includes(value);
    }
    return parseInt(field) === value;
}

function matchesCron(expr: string, now: Date): boolean {
    const [min, hour, dom, month, dow] = expr.split(' ');
    return matchesCronField(min,   now.getMinutes())
        && matchesCronField(hour,  now.getHours())
        && matchesCronField(dom,   now.getDate())
        && matchesCronField(month, now.getMonth() + 1)
        && matchesCronField(dow,   now.getDay());
}

// ---------------------------------------------------------------------------
// Status bar helpers (SPEC_AUT_STATUSBARITEM)
// ---------------------------------------------------------------------------

function nextFireMinutes(expr: string, from: Date): number {
    for (let delta = 1; delta <= 10080; delta++) {
        const candidate = new Date(from.getTime() + delta * 60000);
        if (matchesCron(expr, candidate)) { return delta; }
    }
    return -1;
}

function updateStatusBar(jobs: HeartbeatJob[], now: Date, item: vscode.StatusBarItem): void {
    const scheduled = jobs.filter(j => j.schedule !== 'manual');
    if (scheduled.length === 0) {
        item.text = 'Heartbeat: idle';
        return;
    }
    let best: { name: string; delta: number } | undefined;
    for (const job of scheduled) {
        const delta = nextFireMinutes(job.schedule, now);
        if (delta >= 0 && (!best || delta < best.delta)) {
            best = { name: job.name, delta };
        }
    }
    if (best) {
        const fireTime = new Date(now.getTime() + best.delta * 60000);
        const hhmm = fireTime.toTimeString().slice(0, 5);
        item.text = `$(clock) ${best.name} ${hhmm}`;
    } else {
        item.text = 'Heartbeat: idle'; // jobs exist but none fire within 7 days
    }
}

// ---------------------------------------------------------------------------
// Step executor (SPEC_AUT_EXECUTOR)
// ---------------------------------------------------------------------------

function spawnStep(
    executable: string,
    args: string[],
    outputChannel: vscode.LogOutputChannel,
    stepType: HeartbeatStep['type'],
    spawnFn: typeof cp.spawn = cp.spawn
): Promise<ExecResult> {
    return new Promise(resolve => {
        const proc = spawnFn(executable, args, { shell: false });
        // Stderr tail capture (heartbeat-venv-autodetect CR, REQ_AUT_OUTPUT AC-5):
        // bounded ring buffer of the last 3 stderr lines, folded into
        // ExecResult.error on non-zero exit. Full stream still logged in
        // full at debug level below — this buffer is memory-only.
        const stderrTail: string[] = [];
        // SPEC_AUT_STEP_OUTPUT_VARS: full stdout/stderr accumulation for
        // output/stderr variable capture (separate from the bounded error tail).
        let stdoutFull = '';
        let stderrFull = '';
        proc.stdout.on('data', (d: Buffer) => {
            const text = d.toString();
            stdoutFull += text;
            outputChannel.debug('[Heartbeat] stdout: ' + text.trimEnd());
        });
        proc.stderr.on('data', (d: Buffer) => {
            const text = d.toString();
            stderrFull += text;
            const trimmed = text.trimEnd();
            outputChannel.debug('[Heartbeat] stderr: ' + trimmed);
            for (const line of trimmed.split('\n')) {
                stderrTail.push(line);
                if (stderrTail.length > 3) { stderrTail.shift(); }
            }
        });
        proc.on('close', (code: number | null) => {
            if (code !== 0) {
                const tail = stderrTail.join('\n');
                resolve({ success: false, stepType, error: `exit ${code ?? 'null'}${tail ? '\n' + tail : ''}`, output: stdoutFull, stderr: stderrFull });
            } else {
                resolve({ success: true, output: stdoutFull, stderr: stderrFull });
            }
        });
        proc.on('error', (err: NodeJS.ErrnoException) => {
            resolve({ success: false, stepType, error: err.message, code: err.code });
        });
    });
}

/** pwsh first; Windows PowerShell when pwsh cannot be started; a clear error when neither can (SPEC_AUT_EXECUTOR, REQ_AUT_JOBEXEC AC-2). */
export async function runPowerShellStep(
    scriptPath: string,
    outputChannel: vscode.LogOutputChannel,
    spawnFn: typeof cp.spawn = cp.spawn
): Promise<ExecResult> {
    const args = ['-NonInteractive', '-File', scriptPath];
    let result = await spawnStep('pwsh', args, outputChannel, 'powershell', spawnFn);
    if (result.code === 'ENOENT') {
        result = await spawnStep('powershell', args, outputChannel, 'powershell', spawnFn);
    }
    if (result.code === 'ENOENT') {
        return { success: false, stepType: 'powershell', error: 'PowerShell not found: neither "pwsh" nor "powershell" can be started. Install PowerShell to run powershell steps.' };
    }
    return result;
}

function resolveScriptPath(run: string, configDir: string): string {
    if (path.isAbsolute(run)) { return run; }
    return path.join(configDir, run);
}

// ---------------------------------------------------------------------------
// Python interpreter resolution (SPEC_AUT_EXECUTOR, heartbeat-venv-autodetect CR,
// REQ_AUT_JOBEXEC AC-1)
// ---------------------------------------------------------------------------

function resolvePythonInterpreter(): string {
    const configured = vscode.workspace
        .getConfiguration('python')
        .get<string>('defaultInterpreterPath', '');
    if (configured) { return configured; }

    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (workspaceRoot) {
        const candidates = process.platform === 'win32'
            ? ['.venv/Scripts/python.exe', 'venv/Scripts/python.exe']
            : ['.venv/bin/python', 'venv/bin/python'];
        for (const rel of candidates) {
            const candidate = path.join(workspaceRoot, rel);
            if (fs.existsSync(candidate)) { return candidate; }
        }
    }

    return 'python';
}

// ---------------------------------------------------------------------------
// Language model choice (SPEC_AUT_AGENTEXEC, SPEC_AUT_LISTMODELS)
// ---------------------------------------------------------------------------

export interface ModelEntry { vendor: string; model: string }

/** Entries exactly as a step names them (vendor, model = id), sorted by vendor then model. */
export function toModelEntries(models: readonly vscode.LanguageModelChat[]): ModelEntry[] {
    return models
        .map(m => ({ vendor: m.vendor, model: m.id }))
        .sort((a, b) =>
            a.vendor.localeCompare(b.vendor, undefined, { sensitivity: 'base' }) ||
            a.model.localeCompare(b.model, undefined, { sensitivity: 'base' }));
}

export async function listAvailableModels(): Promise<ModelEntry[]> {
    return toModelEntries(await vscode.lm.selectChatModels());
}

// The one notation of an entry shown to the user: the command and the failure message.
export function formatModelEntry(e: ModelEntry): string {
    return `vendor="${e.vendor}" model="${e.model}"`;
}

// A value that is not a non-empty string counts as missing.
function nonEmpty(v: unknown): string | undefined {
    return typeof v === 'string' && v !== '' ? v : undefined;
}

function modelUnavailableMessage(
    vendor: string | undefined, model: string | undefined, available: ModelEntry[]
): string {
    const q = (v: string | undefined) => v === undefined ? '(missing)' : `"${v}"`;
    const list = available.length > 0
        ? '\n' + available.map(formatModelEntry).join('\n')
        : ' (none)';
    return `language model not available: vendor=${q(vendor)}, model=${q(model)}\n` +
           `Available:${list}`;
}

// ---------------------------------------------------------------------------
// Agent step executor (SPEC_AUT_AGENTEXEC)
// ---------------------------------------------------------------------------

async function executeAgentStep(
    step: HeartbeatStep,
    outputChannel: vscode.LogOutputChannel,
    configDir: string
): Promise<ExecResult> {
    const promptPath = resolveScriptPath(step.prompt!, configDir);
    outputChannel.info(`[Heartbeat] agent: prompt=${promptPath}`);
    try {
        const promptText = fs.readFileSync(promptPath, 'utf8');
        const all = await vscode.lm.selectChatModels();
        const vendor = nonEmpty(step.vendor);
        const modelId = nonEmpty(step.model);
        const model = vendor && modelId
            ? all.find(m => m.vendor === vendor && m.id === modelId)
            : undefined;
        if (!model) {
            return {
                success: false, stepType: 'agent',
                error: modelUnavailableMessage(vendor, modelId, toModelEntries(all)),
            };
        }
        outputChannel.info(`[Heartbeat] agent: model=${model.vendor}/${model.id}`);
        const messages = [vscode.LanguageModelChatMessage.User(promptText)];
        const response = await model.sendRequest(messages, {});
        let text = '';
        for await (const chunk of response.text) { text += chunk; }
        outputChannel.debug(`[Heartbeat] agent: response length=${text.length}`);
        if (step.outputFile) {
            const outPath = resolveScriptPath(step.outputFile, configDir);
            if (step.append) {
                fs.appendFileSync(outPath, text);
            } else {
                fs.writeFileSync(outPath, text);
            }
            outputChannel.info(`[Heartbeat] agent: written to ${outPath}`);
        }
        return { success: true, output: text };
    } catch (e) {
        return { success: false, stepType: 'agent', error: (e as Error).message };
    }
}

// ---------------------------------------------------------------------------
// Load-time destination validation (SPEC_AUT_HEARTBEAT_LOAD_VALIDATION)
// ---------------------------------------------------------------------------

async function validateLoadedJobs(
    jobs: HeartbeatJob[],
    outputChannel: vscode.LogOutputChannel,
    scanner?: { actors: { name: string }[] }
): Promise<void> {
    const validNames = await getValidDestinations(scanner);
    for (const job of jobs) {
        job.steps.forEach((step, idx) => {
            if (step.type === 'queue' && step.destination) {
                if (!validNames.includes(step.destination)) {
                    const msg =
                        `[Heartbeat] Invalid queue destination: ` +
                        `job="${job.name}" step=${idx} destination="${step.destination}"`;
                    outputChannel.warn(msg);
                    vscode.window.showWarningMessage(`Jarvis: ${msg}`);
                }
            }
        });
    }
}

// ---------------------------------------------------------------------------
// Step output interpolation (SPEC_AUT_STEP_OUTPUT_VARS)
// ---------------------------------------------------------------------------

function interpolateStep(step: HeartbeatStep, vars: Record<string, string>): HeartbeatStep {
    if (Object.keys(vars).length === 0) { return step; }
    const clone = { ...step };
    const fields: (keyof HeartbeatStep)[] = ['run', 'prompt', 'outputFile', 'destination', 'sender', 'text', 'vendor', 'model'];
    for (const f of fields) {
        const value = clone[f];
        if (typeof value === 'string') {
            (clone[f] as string | undefined) = value.replace(/\$\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
        }
    }
    return clone;
}

// ---------------------------------------------------------------------------
// Queue step executor (SPEC_AUT_QUEUEEXEC, SPEC_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR)
// ---------------------------------------------------------------------------

async function executeQueueStep(
    step: HeartbeatStep,
    outputChannel: vscode.LogOutputChannel,
    queuePath: string,
    messageTreeProvider: MessageTreeProvider,
    scanner?: { actors: { name: string }[]; resolveAddress?: (input: string) => { status: string; actor?: { address?: string } } }
): Promise<ExecResult> {
    // Fire-time destination re-validation (REQ_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR)
    const validNames = await getValidDestinations(scanner);
    if (step.destination && !validNames.includes(step.destination)) {
        outputChannel.warn(
            `[Heartbeat] queue step skipped — invalid destination: "${step.destination}"`
        );
        return { success: true }; // soft skip: job continues
    }
    try {
        const found = scanner?.resolveAddress?.(step.destination!);
        const destination = (found?.status === 'found' && found.actor?.address) || step.destination!;
        appendMessage(queuePath, destination, step.sender || 'heartbeat', step.text!);
        messageTreeProvider.reload();
        outputChannel.info(
            `[Heartbeat] queue: destination="${step.destination}" sender="${step.sender || 'heartbeat'}" text="${step.text}"`
        );
        return { success: true };
    } catch (e) {
        return {
            success: false,
            stepType: 'queue',
            error: (e as Error).message
        };
    }
}

async function runStep(
    step: HeartbeatStep,
    outputChannel: vscode.LogOutputChannel,
    configDir: string,
    queuePath: string,
    messageTreeProvider: MessageTreeProvider,
    scanner?: { actors: { name: string }[] }
): Promise<ExecResult> {
    if (step.type === 'agent') {
        return executeAgentStep(step, outputChannel, configDir);
    }

    if (step.type === 'queue') {
        return executeQueueStep(step, outputChannel, queuePath, messageTreeProvider, scanner);
    }

    if (step.type === 'python') {
        const interp = resolvePythonInterpreter();
        return spawnStep(interp, [resolveScriptPath(step.run!, configDir)], outputChannel, 'python');
    }

    if (step.type === 'powershell') {
        return runPowerShellStep(resolveScriptPath(step.run!, configDir), outputChannel);
    }

    // command
    try {
        const registeredCommands = await vscode.commands.getCommands(true);
        if (!registeredCommands.includes(step.run!)) {
            outputChannel.warn(`[Heartbeat] command step skipped — command not registered: "${step.run}"`);
            return { success: true };
        }
        outputChannel.info(`[Heartbeat] command: ${step.run}`);
        await vscode.commands.executeCommand(step.run!);
        return { success: true };
    } catch (e) {
        return { success: false, stepType: 'command', error: (e as Error).message };
    }
}

export async function executeJob(
    job: HeartbeatJob,
    outputChannel: vscode.LogOutputChannel,
    configDir: string,
    queuePath: string,
    messageTreeProvider: MessageTreeProvider,
    scanner?: { actors: { name: string }[] }
): Promise<ExecResult> {
    const vars: Record<string, string> = {};
    for (const step of job.steps) {
        const interpolated = interpolateStep(step, vars);
        const result = await runStep(interpolated, outputChannel, configDir, queuePath, messageTreeProvider, scanner);
        if (result.output && interpolated.outputVar) {
            vars[interpolated.outputVar] = result.output;
            outputChannel.info(`[Heartbeat] var ${interpolated.outputVar} set by ${interpolated.type} step`);
        }
        if (result.stderr !== undefined) {
            vars['LAST_STDERR'] = result.stderr;
            outputChannel.info(`[Heartbeat] var LAST_STDERR set by ${interpolated.type} step`);
        }
        if (!result.success) { return result; }
    }
    return { success: true };
}

// ---------------------------------------------------------------------------
// Failure notification (SPEC_AUT_OUTPUTCHANNEL)
// ---------------------------------------------------------------------------

export function notifyFailure(
    job: HeartbeatJob,
    result: ExecResult,
    outputChannel: vscode.LogOutputChannel
): void {
    const msg = `Jarvis: job "${job.name}" failed — ${result.stepType} ${result.error}`;
    vscode.window.showErrorMessage(msg);
    outputChannel.error(`[Heartbeat] ${msg}`);
}

// ---------------------------------------------------------------------------
// Manual run command (SPEC_AUT_MANUALCOMMAND)
// ---------------------------------------------------------------------------

export async function runManualJob(
    jobs: HeartbeatJob[],
    outputChannel: vscode.LogOutputChannel,
    configDir: string,
    queuePath: string,
    messageTreeProvider: MessageTreeProvider,
    scanner?: { actors: { name: string }[] }
): Promise<void> {
    const manual = jobs.filter(j => j.schedule === 'manual');
    if (manual.length === 0) {
        vscode.window.showInformationMessage('Jarvis: no manual jobs configured.');
        return;
    }
    const pick = await vscode.window.showQuickPick(
        manual.map(j => j.name),
        { placeHolder: 'Select a job to run' }
    );
    if (!pick) { return; }
    const job = manual.find(j => j.name === pick)!;
    const result = await executeJob(job, outputChannel, configDir, queuePath, messageTreeProvider, scanner);
    if (!result.success) { notifyFailure(job, result, outputChannel); }
}

// ---------------------------------------------------------------------------
// Scheduler (SPEC_AUT_SCHEDULERLOOP)
// ---------------------------------------------------------------------------

export class HeartbeatScheduler {
    private timer: NodeJS.Timeout | undefined;
    private lastFired = new Map<string, number>();
    private jobs: HeartbeatJob[] = [];
    private configDir: string = '';
    private outputChannel: vscode.LogOutputChannel | undefined;
    private statusBarItem: vscode.StatusBarItem | undefined;
    private context: vscode.ExtensionContext | undefined;
    private queuePath: string = '';
    private messageTreeProvider: MessageTreeProvider | undefined;
    private heartbeatTreeProvider: HeartbeatTreeProvider | undefined;
    private scanner: { actors: { name: string }[] } | undefined;

    get currentJobs(): HeartbeatJob[] { return this.jobs; }
    get currentConfigDir(): string { return this.configDir; }
    get currentQueuePath(): string { return this.queuePath; }

    setTreeProvider(provider: HeartbeatTreeProvider): void {
        this.heartbeatTreeProvider = provider;
    }

    // Implementation: SPEC_AUT_JOBREG
    // Requirements: REQ_AUT_JOBREG
    async registerJob(job: HeartbeatJob): Promise<void> {
        const configPath = resolveConfigPath();
        let data: { jobs: HeartbeatJob[] } = { jobs: [] };
        try {
            const raw = fs.readFileSync(configPath, 'utf8');
            data = (yaml.load(raw) as { jobs: HeartbeatJob[] }) ?? { jobs: [] };
            if (!data.jobs) { data.jobs = []; }
        } catch { /* file missing or unparseable — start fresh */ }

        const idx = data.jobs.findIndex(j => j.name === job.name);
        if (idx >= 0) { data.jobs[idx] = job; } else { data.jobs.push(job); }

        fs.mkdirSync(path.dirname(configPath), { recursive: true });
        fs.writeFileSync(configPath, yaml.dump(data), 'utf8');
        this.reload();
        this.heartbeatTreeProvider?.setJobs(this.jobs);
    }

    // Implementation: SPEC_AUT_JOBREG
    // Requirements: REQ_AUT_JOBREG
    async unregisterJob(name: string): Promise<void> {
        const configPath = resolveConfigPath();
        let data: { jobs: HeartbeatJob[] };
        try {
            const raw = fs.readFileSync(configPath, 'utf8');
            data = (yaml.load(raw) as { jobs: HeartbeatJob[] }) ?? { jobs: [] };
            if (!data.jobs) { return; }
        } catch { return; }

        const idx = data.jobs.findIndex(j => j.name === name);
        if (idx < 0) { return; }
        data.jobs.splice(idx, 1);

        fs.writeFileSync(configPath, yaml.dump(data), 'utf8');
        this.reload();
        this.heartbeatTreeProvider?.setJobs(this.jobs);
    }

    reload(): void {
        if (!this.context || !this.outputChannel) { return; }
        const configPath = resolveConfigPath();
        this.configDir = path.dirname(configPath);
        this.jobs = loadJobs(configPath, this.outputChannel);
        // Fire-and-forget load-time validation (SPEC_AUT_HEARTBEAT_LOAD_VALIDATION)
        validateLoadedJobs(this.jobs, this.outputChannel, this.scanner).catch(() => { /* silent */ });
    }

    // Implementation: SPEC_AUT_PAUSECOMMAND
    // Requirements: REQ_AUT_PAUSE
    async setJobEnabled(name: string, enabled: boolean): Promise<void> {
        if (!this.context) { return; }
        const configPath = resolveConfigPath();
        let data: { jobs: HeartbeatJob[] };
        try {
            const raw = fs.readFileSync(configPath, 'utf8');
            data = (yaml.load(raw) as { jobs: HeartbeatJob[] }) ?? { jobs: [] };
            if (!data.jobs) { return; }
        } catch { return; }

        const job = data.jobs.find(j => j.name === name);
        if (!job) { return; }
        if (enabled) {
            delete job.enabled; // omit field \u2192 default true (clean YAML)
        } else {
            job.enabled = false;
        }

        fs.writeFileSync(configPath, yaml.dump(data), 'utf8');
        this.reload();
        this.heartbeatTreeProvider?.setJobs(this.jobs);
    }

    start(
        context: vscode.ExtensionContext,
        outputChannel: vscode.LogOutputChannel,
        statusBarItem: vscode.StatusBarItem,
        queuePath: string,
        messageTreeProvider: MessageTreeProvider,
        scanner?: { actors: { name: string }[] }
    ): void {
        this.context = context;
        this.outputChannel = outputChannel;
        this.statusBarItem = statusBarItem;
        this.queuePath = queuePath;
        this.messageTreeProvider = messageTreeProvider;
        this.scanner = scanner;

        const configPath = resolveConfigPath();
        this.configDir = path.dirname(configPath);
        this.jobs = loadJobs(configPath, outputChannel);

        const interval = Math.max(
            10,
            vscode.workspace.getConfiguration('jarvis').get<number>('heartbeatInterval', 60)
        );

        this.timer = setInterval(() => this.tick(), interval * 1000);

        // Run one initial status bar update
        updateStatusBar(this.jobs, new Date(), statusBarItem);
    }

    private tick(): void {
        if (!this.outputChannel || !this.statusBarItem || !this.context || !this.messageTreeProvider) { return; }

        // Reload config on each tick (picks up file changes)
        const configPath = resolveConfigPath();
        this.configDir = path.dirname(configPath);
        this.jobs = loadJobs(configPath, this.outputChannel);

        const now = new Date();
        const minuteKey = Math.floor(now.getTime() / 60000);

        for (const job of this.jobs) {
            if (job.enabled === false) { continue; } // SPEC_AUT_SCHEDULERLOOP — skip paused
            if (job.schedule === 'manual') { continue; }
            if (!matchesCron(job.schedule, now)) { continue; }
            if (this.lastFired.get(job.name) === minuteKey) { continue; }
            this.lastFired.set(job.name, minuteKey);

            // dispatch — silent idle: no log when nothing runs
            const ch = this.outputChannel;
            const configDir = this.configDir;
            const qp = this.queuePath;
            const mtp = this.messageTreeProvider;
            executeJob(job, ch, configDir, qp, mtp, this.scanner).then(result => {
                if (!result.success) { notifyFailure(job, result, ch); }
            });
        }

        updateStatusBar(this.jobs, now, this.statusBarItem);

        // Refresh tree view with updated next-run times
        if (this.heartbeatTreeProvider) {
            this.heartbeatTreeProvider.setJobs(this.jobs);
        }
    }

    dispose(): void {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
    }
}

// ---------------------------------------------------------------------------
// Activation entry point
// ---------------------------------------------------------------------------

export function activateHeartbeat(
    context: vscode.ExtensionContext,
    messageTreeProvider: MessageTreeProvider,
    resolveMessagesPath: () => string,
    outputChannel: vscode.LogOutputChannel,
    scanner?: { actors: { name: string }[] }
): HeartbeatScheduler {
    // Status bar item (SPEC_AUT_STATUSBARITEM)
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
    statusBarItem.text = 'Heartbeat: idle';
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);

    // Scheduler
    const scheduler = new HeartbeatScheduler();
    scheduler.start(context, outputChannel, statusBarItem, resolveMessagesPath(), messageTreeProvider, scanner);
    // One load-time validation after the first start (SPEC_AUT_HEARTBEAT_LOAD_VALIDATION)
    validateLoadedJobs(scheduler.currentJobs, outputChannel, scanner).catch(() => { /* silent */ });
    context.subscriptions.push({ dispose: () => scheduler.dispose() });

    // Heartbeat tree view (SPEC_AUT_HEARTBEATPROVIDER)
    const heartbeatTreeProvider = new HeartbeatTreeProvider();
    heartbeatTreeProvider.setJobs(scheduler.currentJobs);
    scheduler.setTreeProvider(heartbeatTreeProvider);
    const heartbeatView = vscode.window.createTreeView('jarvisHeartbeat', {
        treeDataProvider: heartbeatTreeProvider,
        showCollapseAll: true
    });
    context.subscriptions.push(heartbeatView);

    // Manual run command (SPEC_AUT_MANUALCOMMAND)
    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.runHeartbeatJob', () => {
            scheduler.reload();
            return runManualJob(
                scheduler.currentJobs, outputChannel, scheduler.currentConfigDir,
                scheduler.currentQueuePath, messageTreeProvider, scanner
            );
        })
    );

    // Run single job from tree (SPEC_AUT_RUNJOBCOMMAND)
    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.runJob', (node: JobNode) => {
            vscode.window.showInformationMessage(`Heartbeat '${node.job.name}' gestartet...`);
            executeJob(node.job, outputChannel, scheduler.currentConfigDir,
                scheduler.currentQueuePath, messageTreeProvider, scanner)
                .then(result => {
                    if (!result.success) { notifyFailure(node.job, result, outputChannel); }
                });
        })
    );

    // Pause job (SPEC_AUT_PAUSECOMMAND)
    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.pauseHeartbeatJob', async (node: JobNode) => {
            await scheduler.setJobEnabled(node.job.name, false);
            heartbeatTreeProvider.setJobs(scheduler.currentJobs);
            vscode.window.showInformationMessage(`Heartbeat '${node.job.name}' pausiert.`);
        })
    );

    // Resume job and run once (SPEC_AUT_PAUSECOMMAND)
    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.resumeHeartbeatJob', async (node: JobNode) => {
            await scheduler.setJobEnabled(node.job.name, true);
            heartbeatTreeProvider.setJobs(scheduler.currentJobs);
            const resumed = scheduler.currentJobs.find(j => j.name === node.job.name);
            if (resumed) {
                vscode.window.showInformationMessage(
                    `Heartbeat '${resumed.name}' fortgesetzt und gestartet.`
                );
                executeJob(resumed, outputChannel, scheduler.currentConfigDir,
                    scheduler.currentQueuePath, messageTreeProvider, scanner)
                    .then(result => {
                        if (!result.success) { notifyFailure(resumed, result, outputChannel); }
                    });
            }
        })
    );

    // Refresh heartbeat tree (SPEC_AUT_RUNJOBCOMMAND)
    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.refreshHeartbeat', () => {
            scheduler.reload();
            heartbeatTreeProvider.setJobs(scheduler.currentJobs);
        })
    );

    // Config change handler — restart scheduler (SPEC_CFG_HEARTBEATSETTINGS)
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('jarvis.heartbeatInterval')) {
                scheduler.dispose();
                scheduler.start(context, outputChannel, statusBarItem, resolveMessagesPath(), messageTreeProvider, scanner);
                heartbeatTreeProvider.setJobs(scheduler.currentJobs);
            }
        })
    );

    return scheduler;
}
