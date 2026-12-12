// Implementation: SPEC_PIM_CACHE
// Requirements: REQ_PIM_CACHE

export class DomainCache<T> {
    private _data: T | undefined;
    private _refreshFn: () => Promise<T>;
    private _generation = 0;

    constructor(refreshFn: () => Promise<T>) {
        this._refreshFn = refreshFn;
    }

    get(): T | undefined {
        return this._data;
    }

    invalidate(): void {
        this._generation++;
        this._data = undefined;
    }

    async refresh(): Promise<T> {
        const generation = this._generation;
        const data = await this._refreshFn();
        if (generation === this._generation) {
            this._data = data;
        }
        return data;
    }
}
