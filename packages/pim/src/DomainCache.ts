// Implementation: SPEC_PIM_CACHE
// Requirements: REQ_PIM_CACHE

export class DomainCache<T> {
    private _data: T | undefined;
    private _refreshFn: () => Promise<T>;
    private _generation = 0;
    private _pending: Promise<T> | undefined;
    private _pendingGeneration: number | undefined;

    constructor(refreshFn: () => Promise<T>) {
        this._refreshFn = refreshFn;
    }

    get(): T | undefined {
        return this._data;
    }

    invalidate(): void {
        this._generation++;
        this._data = undefined;
        this._pending = undefined;
        this._pendingGeneration = undefined;
    }

    refresh(): Promise<T> {
        if (this._pending && this._pendingGeneration === this._generation) {
            return this._pending;
        }
        const generation = this._generation;
        const promise = this._refreshFn().then(
            data => {
                if (generation === this._generation) {
                    this._data = data;
                    this._pending = undefined;
                    this._pendingGeneration = undefined;
                }
                return data;
            },
            err => {
                if (generation === this._generation) {
                    this._pending = undefined;
                    this._pendingGeneration = undefined;
                }
                throw err;
            },
        );
        this._pending = promise;
        this._pendingGeneration = generation;
        return promise;
    }
}
