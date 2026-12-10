export interface ChordLayoutLabel {
    text: string;
    angle: number;
}

export interface ChordLayoutOptions {
    minRadius?: number;
    edgePadding?: number;
    labelGap?: number;
    labelHalfHeight?: number;
    ringThickness?: number;
}

export interface ChordLayoutResultLabel {
    text: string;
    fullText: string;
    truncated: boolean;
}

export interface ChordLayoutResult {
    outerRadius: number;
    innerRadius: number;
    labels: ChordLayoutResultLabel[];
}

export const MIN_RADIUS = 60;
export const EDGE_PADDING = 8;
export const LABEL_GAP = 8;
export const LABEL_HALF_HEIGHT = 7;
export const RING_THICKNESS = 20;

interface LayoutLabel {
    fullText: string;
    angle: number;
    width: number;
}

function axisBounds(
    angle: number,
    halfWidth: number,
    halfHeight: number,
    labelHalfHeight: number
): { x: number; y: number } {
    const sin = Math.abs(Math.sin(angle));
    const cos = Math.abs(Math.cos(angle));
    return {
        x: sin > 1e-6 ? (halfWidth - labelHalfHeight * cos) / sin : Infinity,
        y: cos > 1e-6 ? (halfHeight - labelHalfHeight * sin) / cos : Infinity,
    };
}

function ellipsize(text: string, available: number, measureText: (text: string) => number): string {
    const ellipsis = '\u2026';
    if (available < 0 || measureText(ellipsis) > available) { return ''; }
    const clusters = Array.from(
        new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text),
        part => part.segment
    );
    for (let end = clusters.length - 1; end >= 0; end--) {
        const candidate = clusters.slice(0, end).join('') + ellipsis;
        if (measureText(candidate) <= available) { return candidate; }
    }
    return ellipsis;
}

export function computeChordLayout({
    width,
    height,
    labels,
    measureText,
    options = {},
}: {
    width: number;
    height: number;
    labels: ChordLayoutLabel[];
    measureText: (text: string) => number;
    options?: ChordLayoutOptions;
}): ChordLayoutResult {
    const edgePadding = options.edgePadding ?? EDGE_PADDING;
    const labelGap = options.labelGap ?? LABEL_GAP;
    const labelHalfHeight = options.labelHalfHeight ?? LABEL_HALF_HEIGHT;
    const ringThickness = options.ringThickness ?? RING_THICKNESS;
    const configuredMinRadius = options.minRadius ?? MIN_RADIUS;
    const halfWidth = Math.max(0, width / 2 - edgePadding);
    const halfHeight = Math.max(0, height / 2 - edgePadding);
    const maxRadius = Math.max(0, Math.min(halfWidth, halfHeight) - labelGap);
    const minRadius = Math.min(configuredMinRadius, maxRadius);
    const measured: LayoutLabel[] = labels.map(label => ({
        fullText: label.text,
        angle: label.angle,
        width: Math.max(0, measureText(label.text)),
    }));

    const radiusCaps = measured.flatMap(label => {
        const bounds = axisBounds(label.angle, halfWidth, halfHeight, labelHalfHeight);
        return [bounds.x - labelGap - label.width, bounds.y - labelGap - label.width];
    });
    const fitRadius = radiusCaps.length > 0 ? Math.min(maxRadius, ...radiusCaps) : maxRadius;
    const outerRadius = Math.max(minRadius, fitRadius);
    const innerRadius = Math.max(0, outerRadius - Math.min(ringThickness, outerRadius * 0.4));
    const resultLabels = measured.map(label => {
        const bounds = axisBounds(label.angle, halfWidth, halfHeight, labelHalfHeight);
        const available = Math.max(
            0,
            Math.min(bounds.x, bounds.y) - outerRadius - labelGap
        );
        const truncated = label.width > available;
        return {
            text: truncated ? ellipsize(label.fullText, available, measureText) : label.fullText,
            fullText: label.fullText,
            truncated,
        };
    });

    return { outerRadius, innerRadius, labels: resultLabels };
}
