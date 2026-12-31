// Implementation: DES_KAN_EDIT (pure drag-and-drop delta helpers)
// Requirements: REQ_KAN_EDIT

export type LaneByMode = { kind: 'none' } | { kind: 'field'; field: string } | { kind: 'labels' };

export interface DropDelta {
    changes: Record<string, string | string[]>;
    unsetFields: string[];
}

export interface DropDeltaInput {
    currentStatus: string;
    targetStatus: string;
    currentLabels?: string[];
    laneBy: LaneByMode;
    sourceLaneId?: string;
    targetLaneId?: string;
}

/** Parses comma-separated label input into unique non-empty strings preserving order. */
export function parseLabelsInput(raw: string): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const part of raw.split(',')) {
        const trimmed = part.trim();
        if (trimmed && !seen.has(trimmed)) {
            seen.add(trimmed);
            out.push(trimmed);
        }
    }
    return out;
}

function uniqueStrings(labels: string[] | undefined): string[] {
    if (!Array.isArray(labels)) { return []; }
    const out: string[] = [];
    const seen = new Set<string>();
    for (const label of labels) {
        if (typeof label === 'string' && !seen.has(label)) {
            seen.add(label);
            out.push(label);
        }
    }
    return out;
}

/**
 * Computes the next labels array when dropping a card across Labels swimlanes.
 * Returns null when source and target lanes are identical.
 */
export function computeLabelLaneDrop(
    labels: string[] | undefined,
    sourceLaneId: string,
    targetLaneId: string
): string[] | null {
    if (sourceLaneId === targetLaneId) { return null; }

    const current = uniqueStrings(labels);
    const sourceLabel = sourceLaneId.startsWith('label:') ? sourceLaneId.slice('label:'.length) : undefined;
    const targetLabel = targetLaneId.startsWith('label:') ? targetLaneId.slice('label:'.length) : undefined;

    if (sourceLaneId === 'unlabelled' && targetLabel !== undefined) {
        return current.includes(targetLabel) ? current : [...current, targetLabel];
    }

    if (sourceLabel !== undefined && targetLaneId === 'unlabelled') {
        return current.filter(l => l !== sourceLabel);
    }

    if (sourceLabel !== undefined && targetLabel !== undefined) {
        const hasTarget = current.includes(targetLabel);
        const next: string[] = [];
        let replaced = false;
        for (const label of current) {
            if (label === sourceLabel) {
                if (!hasTarget && !replaced) {
                    next.push(targetLabel);
                    replaced = true;
                }
            } else {
                next.push(label);
            }
        }
        if (!replaced && !hasTarget) {
            next.push(targetLabel);
        }
        return next;
    }

    return null;
}

/**
 * Computes the atomic { changes, unsetFields } delta for a column or swimlane drop.
 * Returns null when no field changed (same-cell no-op).
 */
export function computeDropDelta(input: DropDeltaInput): DropDelta | null {
    const changes: Record<string, string | string[]> = {};
    const unsetFields: string[] = [];

    if (input.targetStatus !== input.currentStatus) {
        changes.status = input.targetStatus;
    }

    if (
        input.laneBy.kind === 'field'
        && input.sourceLaneId !== undefined
        && input.targetLaneId !== undefined
        && input.sourceLaneId !== input.targetLaneId
    ) {
        if (input.targetLaneId === 'uncategorized') {
            unsetFields.push(input.laneBy.field);
        } else if (input.targetLaneId.startsWith('option:')) {
            changes[input.laneBy.field] = input.targetLaneId.slice('option:'.length);
        }
    } else if (
        input.laneBy.kind === 'labels'
        && input.sourceLaneId !== undefined
        && input.targetLaneId !== undefined
        && input.sourceLaneId !== input.targetLaneId
    ) {
        const nextLabels = computeLabelLaneDrop(input.currentLabels, input.sourceLaneId, input.targetLaneId);
        if (nextLabels !== null) {
            changes.labels = nextLabels;
        }
    }

    if (Object.keys(changes).length === 0 && unsetFields.length === 0) {
        return null;
    }
    return { changes, unsetFields };
}
