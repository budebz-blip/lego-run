import { describe, expect, it } from 'vitest';
import { recognizeDigit, type Stroke } from '../src/magicompte/digitRecognizer';
import { generateMathChallenge } from '../src/magicompte/mathEngine';

function circleStroke(cx: number, cy: number, rx: number, ry: number): Stroke {
  const pts: Stroke = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 - (i * Math.PI * 2) / 24;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

describe('magicompte mathEngine', () => {
  it('generates only additions/subtractions with answers strictly in 0..10 and 4 unique choices', () => {
    let prev: string | undefined;
    let addCount = 0;
    let subCount = 0;
    for (let i = 0; i < 200; i++) {
      const ch = generateMathChallenge(prev);
      expect(ch.answer).toBeGreaterThanOrEqual(0);
      expect(ch.answer).toBeLessThanOrEqual(10);
      if (ch.op === '+') {
        addCount++;
        expect(ch.a + ch.b).toBe(ch.answer);
      } else {
        subCount++;
        expect(ch.a - ch.b).toBe(ch.answer);
      }
      expect(ch.choices).toHaveLength(4);
      expect(new Set(ch.choices).size).toBe(4);
      expect(ch.choices).toContain(ch.answer);
      for (const c of ch.choices) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(10);
      }
      if (prev) {
        expect(ch.text).not.toBe(prev);
      }
      prev = ch.text;
    }
    expect(addCount).toBe(100);
    expect(subCount).toBe(100);
  });

  it('scales math challenges up with maxNumber for higher levels', () => {
    for (const maxNum of [11, 12, 15]) {
      let prev: string | undefined;
      let sawAbove10 = false;
      for (let i = 0; i < 80; i++) {
        const ch = generateMathChallenge(prev, Math.random, maxNum);
        expect(ch.answer).toBeGreaterThanOrEqual(0);
        expect(ch.answer).toBeLessThanOrEqual(maxNum);
        if (ch.answer > 10 || ch.a > 10) sawAbove10 = true;
        expect(ch.choices).toHaveLength(4);
        expect(new Set(ch.choices).size).toBe(4);
        expect(ch.choices).toContain(ch.answer);
        for (const c of ch.choices) {
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThanOrEqual(maxNum);
        }
        prev = ch.text;
      }
      expect(sawAbove10).toBe(true);
    }
  });
});

describe('magicompte digitRecognizer', () => {
  it('recognizes manuscript 0, 1, 2, 3, 7, and two-digit 10', () => {
    expect(recognizeDigit([circleStroke(120, 80, 32, 46)]).digit).toBe(0);

    expect(
      recognizeDigit([
        [
          { x: 120, y: 20 },
          { x: 120, y: 65 },
          { x: 120, y: 120 },
        ],
      ]).digit,
    ).toBe(1);

    expect(
      recognizeDigit([
        [
          { x: 80, y: 40 },
          { x: 105, y: 20 },
          { x: 140, y: 22 },
          { x: 150, y: 50 },
          { x: 115, y: 85 },
          { x: 80, y: 120 },
          { x: 155, y: 120 },
        ],
      ]).digit,
    ).toBe(2);

    expect(
      recognizeDigit([
        [
          { x: 80, y: 25 },
          { x: 125, y: 18 },
          { x: 148, y: 38 },
          { x: 120, y: 65 },
          { x: 152, y: 92 },
          { x: 125, y: 118 },
          { x: 82, y: 112 },
        ],
      ]).digit,
    ).toBe(3);

    expect(
      recognizeDigit([
        [
          { x: 80, y: 20 },
          { x: 150, y: 20 },
          { x: 108, y: 120 },
        ],
      ]).digit,
    ).toBe(7);

    // Two-digit "10": narrow "1" on the left + closed "0" on the right
    expect(
      recognizeDigit([
        [
          { x: 78, y: 24 },
          { x: 78, y: 74 },
          { x: 78, y: 124 },
        ],
        circleStroke(152, 74, 30, 48),
      ]).digit,
    ).toBe(10);
  });

  it('recognizes reversed strokes and kid-style 4, 5, 6, 7, 8, and 9', () => {
    // Reversed "0" starting from the bottom
    expect(
      recognizeDigit([
        [...circleStroke(120, 80, 34, 46)].reverse(),
      ]).digit,
    ).toBe(0);

    // Two-stroke open "4"
    expect(
      recognizeDigit([
        [
          { x: 80, y: 24 },
          { x: 80, y: 80 },
          { x: 145, y: 80 },
        ],
        [
          { x: 130, y: 24 },
          { x: 130, y: 124 },
        ],
      ]).digit,
    ).toBe(4);

    // Two-stroke "5" (down+belly first, top bar second)
    expect(
      recognizeDigit([
        [
          { x: 84, y: 24 },
          { x: 82, y: 66 },
          { x: 122, y: 64 },
          { x: 146, y: 84 },
          { x: 134, y: 112 },
          { x: 100, y: 120 },
          { x: 78, y: 106 },
        ],
        [
          { x: 84, y: 24 },
          { x: 144, y: 24 },
        ],
      ]).digit,
    ).toBe(5);

    // Single-stroke "6"
    expect(
      recognizeDigit([
        [
          { x: 132, y: 20 },
          { x: 102, y: 38 },
          { x: 82, y: 72 },
          { x: 86, y: 104 },
          { x: 116, y: 120 },
          { x: 142, y: 102 },
          { x: 138, y: 74 },
          { x: 110, y: 66 },
          { x: 84, y: 84 },
        ],
      ]).digit,
    ).toBe(6);

    // French crossed "7"
    expect(
      recognizeDigit([
        [
          { x: 76, y: 24 },
          { x: 144, y: 24 },
          { x: 102, y: 120 },
        ],
        [
          { x: 92, y: 70 },
          { x: 138, y: 70 },
        ],
      ]).digit,
    ).toBe(7);

    // Kid-style "8" drawn as two stacked circles
    expect(
      recognizeDigit([
        circleStroke(112, 48, 22, 20),
        circleStroke(112, 94, 28, 24),
      ]).digit,
    ).toBe(8);

    // Two-stroke "9" (loop + vertical stem)
    expect(
      recognizeDigit([
        circleStroke(106, 48, 26, 22),
        [
          { x: 132, y: 28 },
          { x: 132, y: 122 },
        ],
      ]).digit,
    ).toBe(9);
  });
});
