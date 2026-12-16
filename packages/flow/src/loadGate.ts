// Implementation: SPEC_FLOW_ARCHIVEWATCH (LoadGate)
// Requirements: REQ_FLOW_WEBVIEWPANEL, REQ_FLOW_LOGVIEWER

export interface LoadGate {
    /** Asks for a load; coalesced. */
    request(): void;
    /** Discards the result of any load in flight (root changed). */
    invalidate(): void;
    dispose(): void;
}

/**
 * Runs `load` at most once at a time (AC-5). A request made while a load is in flight schedules exactly one
 * further load; while `mayLoad()` is false a request is remembered and runs on the next `request()` that finds
 * `mayLoad()` true. `load` receives `isCurrent()`, false once `invalidate()` or `dispose()` ran after it started.
 * A failing load is reported to `onError` and ends that run (AC-6).
 */
export function createLoadGate(
    load: (isCurrent: () => boolean) => Promise<void>,
    mayLoad: () => boolean,
    onError: (error: unknown) => void = () => {}
): LoadGate {
    let running = false;
    let due = false;
    let generation = 0;
    let disposed = false;

    function pump(): void {
        if (disposed || running || !due || !mayLoad()) { return; }
        due = false;
        running = true;
        const started = generation;
        const isCurrent = (): boolean => !disposed && generation === started;
        let run: Promise<void>;
        try {
            run = load(isCurrent);
        } catch (e) {
            run = Promise.reject(e);
        }
        run.catch(onError).finally(() => {
            running = false;
            pump();
        });
    }

    return {
        request(): void {
            due = true;
            pump();
        },
        invalidate(): void {
            generation++;
        },
        dispose(): void {
            disposed = true;
        },
    };
}
