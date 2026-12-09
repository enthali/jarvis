import { describe, expect, it } from 'vitest';
import { computeChordLayout, MIN_RADIUS } from '../../packages/flow/webview/chordLayout';

const onePixelPerCharacter = (text: string): number => text.length;

describe('SPEC_FLOW_CHORDRENDER AC-6: dynamic chord layout', () => {
    it('shrinks outerRadius from measured radial label width while preserving the full label', () => {
        const layout = computeChordLayout({
            width: 400,
            height: 400,
            labels: [{ text: '12345678', angle: Math.PI / 2 }],
            measureText: onePixelPerCharacter,
        });

        expect(layout.outerRadius).toBe(176);
        expect(layout.innerRadius).toBe(156);
        expect(layout.labels).toEqual([
            { text: '12345678', fullText: '12345678', truncated: false },
        ]);
    });

    it('uses angle-aware X and Y bounds rather than only the viewport diameter', () => {
        const layout = computeChordLayout({
            width: 400,
            height: 200,
            labels: [{ text: 'x'.repeat(50), angle: Math.PI / 4 }],
            measureText: onePixelPerCharacter,
        });
        const expected = (92 - 7 / Math.SQRT2) / (1 / Math.SQRT2) - 8 - 50;

        expect(layout.outerRadius).toBeCloseTo(expected, 10);
        expect(layout.labels[0].truncated).toBe(false);
    });

    it('clamps the minimum radius to the viewport and truncates to the available radial space', () => {
        const layout = computeChordLayout({
            width: 160,
            height: 400,
            labels: [{ text: 'x'.repeat(100), angle: Math.PI / 2 }],
            measureText: onePixelPerCharacter,
        });

        expect(layout.outerRadius).toBe(60);
        expect(layout.labels[0]).toEqual({
            text: 'xxx\u2026',
            fullText: 'x'.repeat(100),
            truncated: true,
        });
    });

    it('uses an empty label when even the ellipsis cannot fit', () => {
        const layout = computeChordLayout({
            width: 140,
            height: 400,
            labels: [{ text: 'long label', angle: Math.PI / 2 }],
            measureText: onePixelPerCharacter,
        });

        expect(layout.outerRadius).toBe(54);
        expect(layout.labels[0].text).toBe('');
        expect(layout.labels[0].fullText).toBe('long label');
        expect(layout.labels[0].truncated).toBe(true);
    });

    it('does not split a supplementary character at the ellipsis cutoff', () => {
        const fullText = 'A\u{1F680}B';
        const layout = computeChordLayout({
            width: 158,
            height: 400,
            labels: [{ text: fullText, angle: Math.PI / 2 }],
            measureText: onePixelPerCharacter,
        });

        expect(layout.labels[0].text).toBe('A\u2026');
        expect(layout.labels[0].fullText).toBe(fullText);
        expect(layout.labels[0].text).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    });

    it('does not split a combining character sequence at the ellipsis cutoff', () => {
        const fullText = 'Ae\u0301B';
        const layout = computeChordLayout({
            width: 158,
            height: 400,
            labels: [{ text: fullText, angle: Math.PI / 2 }],
            measureText: onePixelPerCharacter,
        });

        expect(layout.labels[0].text).toBe('A\u2026');
        expect(layout.labels[0].fullText).toBe(fullText);
        expect(layout.labels[0].text).not.toContain('\u0301');
    });

    it('keeps the ring in bounds when the viewport is smaller than the configured minimum', () => {
        const layout = computeChordLayout({
            width: 80,
            height: 80,
            labels: [{ text: '', angle: 0 }],
            measureText: onePixelPerCharacter,
        });

        expect(layout.outerRadius).toBe(24);
        expect(layout.innerRadius).toBeCloseTo(14.4);
    });

    it('chooses the most restrictive angular label bound and recomputes truncation after a viewport resize', () => {
        const labels = [
            { text: 'top-medium', angle: 0 },
            { text: 'Project Manager:syspilot', angle: Math.PI / 2 },
            { text: 'short diagonal', angle: 3 * Math.PI / 4 },
        ];
        const measureText = (text: string) => text.length * 5;

        const wide = computeChordLayout({ width: 600, height: 400, labels, measureText });
        expect(wide.labels.every(label => !label.truncated)).toBe(true);
        expect(wide.outerRadius).toBeGreaterThanOrEqual(MIN_RADIUS);

        const narrow = computeChordLayout({ width: 180, height: 400, labels, measureText });
        expect(narrow.outerRadius).toBe(MIN_RADIUS);
        expect(narrow.labels.find(label => label.fullText === 'Project Manager:syspilot')).toMatchObject({
            truncated: true,
        });
        expect(narrow.labels.find(label => label.fullText === 'Project Manager:syspilot')?.text.endsWith('…')).toBe(true);
        expect(narrow.labels.map(label => label.fullText)).toEqual(labels.map(label => label.text));
    });
});
