// Implementation: SPEC_COM_CLIENTMODULE (K169 dedicated worker IPC protocol)
// No `vscode` import: this folder must stay movable into a process of its own.

import type { AhpSeverity, SessionSummary } from './protocol';

export const DEFAULT_IPC_QUEUE_MAX = 1_000;
export const DEFAULT_IPC_QUEUE_MAX_AGE_MS = 300_000;
export const DEFAULT_SHUTDOWN_TIMEOUT_MS = 2_000;
export const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
export const DEFAULT_RPC_TIMEOUT_OVERHEAD_MS = 5_000;
export const DEFAULT_RETRY_BASE_DELAY_MS = 1_000;
export const DEFAULT_RETRY_MAX_DELAY_MS = 8_000;

export interface SerializedRpcError {
    name?: string;
    message: string;
    code?: number;
    method?: string;
    data?: unknown;
}

export interface WorkerStartConfig {
    userDataDir: string;
    fallbackUserDataDirs?: string[];
    clientId: string;
    clientName?: string;
    clientVersion?: string;
    retryBaseDelayMs?: number;
    retryMaxDelayMs?: number;
    connectTimeoutMs?: number;
    requestTimeoutMs?: number;
    keepaliveIntervalMs?: number;
    keepaliveTimeoutMs?: number;
    ipcQueueMax?: number;
    ipcQueueMaxAgeMs?: number;
}

export type ParentToWorkerMessage =
    | { type: 'start'; config: WorkerStartConfig }
    | { type: 'rpc.request'; id: number; method: string; params: unknown; timeoutMs?: number }
    | { type: 'rpc.dispatch'; channel: string; clientSeq: number; action: object }
    | { type: 'ack'; seq: number }
    | { type: 'shutdown' };

export type WorkerToParentMessage =
    | { type: 'ready'; connectionId: number; initResult: unknown; sessions: SessionSummary[]; cutOff: boolean }
    | { type: 'disconnected'; connectionId: number; reason: string }
    | { type: 'rpc.response'; id: number; ok: true; result: unknown }
    | { type: 'rpc.response'; id: number; ok: false; error: SerializedRpcError }
    | { type: 'notification'; seq: number; method: string; params: unknown }
    | { type: 'log'; seq: number; severity: AhpSeverity; text: string }
    | { type: 'shutdown.complete' };
