export interface Point2D {
  x: number;
  y: number;
}

export type Stroke = Point2D[];

export interface RecognitionResult {
  digit: number | null;
  confidence: number;
}

const GRID = 16;
const GRID_LEN = GRID * GRID;
const CLOUD_N = 36;

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function bounds(pts: Point2D[]): { minX: number; maxX: number; minY: number; maxY: number; w: number; h: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    w: Math.max(1e-3, maxX - minX),
    h: Math.max(1e-3, maxY - minY),
  };
}

/**
 * Resample a multi-stroke drawing into `n` points distributed across all strokes
 * proportional to stroke length (without creating fake connecting lines between lifted strokes!).
 */
function resampleMultiStroke(strokes: Stroke[], n: number): Point2D[] {
  const segLens: number[] = [];
  let total = 0;
  for (const s of strokes) {
    let l = 0;
    for (let i = 1; i < s.length; i++) l += dist(s[i - 1], s[i]);
    segLens.push(l);
    total += l;
  }
  if (total < 1e-4) {
    const first = strokes[0]?.[0] ?? { x: 0, y: 0 };
    return Array.from({ length: n }, () => ({ ...first }));
  }

  const out: Point2D[] = [];
  for (let si = 0; si < strokes.length; si++) {
    const s = strokes[si];
    if (s.length === 0) continue;
    const targetCount = Math.max(1, Math.round((segLens[si] / total) * n));
    if (s.length === 1 || segLens[si] < 1e-4) {
      out.push({ ...s[0] });
      continue;
    }
    const step = segLens[si] / Math.max(1, targetCount - 1);
    let acc = 0;
    let prev = s[0];
    out.push({ ...prev });
    let emitted = 1;
    for (let i = 1; i < s.length && emitted < targetCount; i++) {
      let curr = s[i];
      let d = dist(prev, curr);
      while (acc + d >= step && d > 1e-6 && emitted < targetCount) {
        const t = (step - acc) / d;
        const np = {
          x: prev.x + t * (curr.x - prev.x),
          y: prev.y + t * (curr.y - prev.y),
        };
        out.push(np);
        emitted++;
        prev = np;
        d = dist(prev, curr);
        acc = 0;
      }
      acc += d;
      prev = curr;
    }
    while (emitted < targetCount) {
      out.push({ ...s[s.length - 1] });
      emitted++;
    }
  }
  return out;
}

/** Aspect-preserving normalization into [-0.5, 0.5] centered box. */
function normalizeKeepAspect(pts: Point2D[]): { norm: Point2D[]; aspect: number } {
  const b = bounds(pts);
  const scale = Math.max(b.w, b.h);
  const cx = (b.minX + b.maxX) * 0.5;
  const cy = (b.minY + b.maxY) * 0.5;
  return {
    norm: pts.map((p) => ({
      x: (p.x - cx) / scale,
      y: (p.y - cy) / scale,
    })),
    aspect: b.w / b.h,
  };
}

/**
 * Draw strokes onto a 16x16 floating-point bitmap with soft anti-aliased thickness
 * and a light blur so wobbly, shifted, or slightly slanted kid strokes match cleanly.
 * Completely independent of stroke order, direction, starting point, and pen lifts!
 */
function rasterizeStrokes(strokes: Stroke[], pad = 1.6): Float32Array {
  const flat = strokes.flat();
  const b = bounds(flat);
  const scale = (GRID - pad * 2) / Math.max(b.w, b.h);
  const cx = (b.minX + b.maxX) * 0.5;
  const cy = (b.minY + b.maxY) * 0.5;
  const half = (GRID - 1) * 0.5;

  const grid = new Float32Array(GRID_LEN);

  const stamp = (gx: number, gy: number): void => {
    const x0 = Math.max(0, Math.floor(gx - 1.6));
    const x1 = Math.min(GRID - 1, Math.ceil(gx + 1.6));
    const y0 = Math.max(0, Math.floor(gy - 1.6));
    const y1 = Math.min(GRID - 1, Math.ceil(gy + 1.6));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d2 = (x - gx) * (x - gx) + (y - gy) * (y - gy);
        const v = Math.exp(-d2 / 1.25);
        const idx = y * GRID + x;
        if (v > grid[idx]) grid[idx] = v;
      }
    }
  };

  for (const s of strokes) {
    for (let i = 0; i < s.length; i++) {
      const p0 = s[i];
      const gx0 = (p0.x - cx) * scale + half;
      const gy0 = (p0.y - cy) * scale + half;
      if (i === 0 || s.length === 1) {
        stamp(gx0, gy0);
      } else {
        const prev = s[i - 1];
        const gxP = (prev.x - cx) * scale + half;
        const gyP = (prev.y - cy) * scale + half;
        const segLen = Math.hypot(gx0 - gxP, gy0 - gyP);
        const steps = Math.max(1, Math.ceil(segLen * 2));
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          stamp(gxP + (gx0 - gxP) * t, gyP + (gy0 - gyP) * t);
        }
      }
    }
  }

  // Normalize to unit L2 norm for cosine similarity
  let sumSq = 0;
  for (let i = 0; i < GRID_LEN; i++) sumSq += grid[i] * grid[i];
  const inv = sumSq > 1e-6 ? 1 / Math.sqrt(sumSq) : 1;
  for (let i = 0; i < GRID_LEN; i++) grid[i] *= inv;
  return grid;
}

function cosineSim(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < GRID_LEN; i++) dot += a[i] * b[i];
  return dot;
}

/**
 * Order-independent symmetric Chamfer distance between two normalized point clouds.
 * Works regardless of stroke direction, starting point, or pen lifts!
 */
function symmetricCloudDist(a: Point2D[], b: Point2D[]): number {
  let sumAB = 0;
  for (let i = 0; i < a.length; i++) {
    let best = Infinity;
    for (let j = 0; j < b.length; j++) {
      const d = dist(a[i], b[j]);
      if (d < best) best = d;
    }
    sumAB += best;
  }
  let sumBA = 0;
  for (let j = 0; j < b.length; j++) {
    let best = Infinity;
    for (let i = 0; i < a.length; i++) {
      const d = dist(a[i], b[j]);
      if (d < best) best = d;
    }
    sumBA += best;
  }
  return 0.5 * (sumAB / a.length + sumBA / b.length);
}

interface DigitTemplate {
  digit: number;
  bitmap: Float32Array;
  cloud: Point2D[];
  aspect: number;
}

function makeTemplate(digit: number, rawStrokes: Array<Array<[number, number]>>): DigitTemplate {
  const strokes: Stroke[] = rawStrokes.map((st) => st.map(([x, y]) => ({ x, y })));
  const cloud = normalizeKeepAspect(resampleMultiStroke(strokes, CLOUD_N)).norm;
  const b = bounds(strokes.flat());
  return {
    digit,
    bitmap: rasterizeStrokes(strokes),
    cloud,
    aspect: b.w / b.h,
  };
}

function ellipseStroke(cx: number, cy: number, rx: number, ry: number, steps = 20): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i * Math.PI * 2) / steps;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/** Slight horizontal shear to tolerate tilted kid handwriting. */
function shear(stroke: Array<[number, number]>, amount: number): Array<[number, number]> {
  return stroke.map(([x, y]) => [x + (0.5 - y) * amount, y]);
}

function buildTemplates(): DigitTemplate[] {
  const t: DigitTemplate[] = [];
  const addWithSlant = (digit: number, strokes: Array<Array<[number, number]>>): void => {
    t.push(makeTemplate(digit, strokes));
    t.push(makeTemplate(digit, strokes.map((s) => shear(s, 0.16))));
    t.push(makeTemplate(digit, strokes.map((s) => shear(s, -0.1))));
  };

  // 0 (oval, wider oval, rounder circle)
  addWithSlant(0, [ellipseStroke(0.5, 0.5, 0.34, 0.45)]);
  t.push(makeTemplate(0, [ellipseStroke(0.5, 0.5, 0.42, 0.44)]));
  t.push(makeTemplate(0, [ellipseStroke(0.5, 0.5, 0.25, 0.46)]));

  // 1 (vertical, serif top, serif + base)
  addWithSlant(1, [[[0.5, 0.06], [0.5, 0.94]]]);
  addWithSlant(1, [[[0.3, 0.28], [0.52, 0.06], [0.52, 0.94]]]);
  addWithSlant(1, [[[0.3, 0.26], [0.52, 0.06], [0.52, 0.92]], [[0.28, 0.92], [0.74, 0.92]]]);

  // 2 (rounded top, Z-style, looped bottom)
  addWithSlant(2, [[
    [0.2, 0.28], [0.3, 0.12], [0.58, 0.08], [0.78, 0.22],
    [0.74, 0.45], [0.46, 0.68], [0.18, 0.92], [0.84, 0.92],
  ]]);
  addWithSlant(2, [[
    [0.2, 0.16], [0.78, 0.16], [0.76, 0.38], [0.18, 0.9], [0.84, 0.9],
  ]]);
  t.push(makeTemplate(2, [[
    [0.22, 0.32], [0.36, 0.1], [0.68, 0.12], [0.8, 0.32],
    [0.64, 0.56], [0.22, 0.9], [0.82, 0.9],
  ]]));

  // 3 (rounded & flat-top)
  addWithSlant(3, [[
    [0.22, 0.18], [0.54, 0.08], [0.78, 0.24], [0.58, 0.46],
    [0.36, 0.49], [0.64, 0.54], [0.82, 0.74], [0.6, 0.92], [0.2, 0.84],
  ]]);
  addWithSlant(3, [[
    [0.22, 0.12], [0.78, 0.12], [0.46, 0.46], [0.74, 0.56],
    [0.82, 0.78], [0.56, 0.92], [0.22, 0.82],
  ]]);

  // 4 (closed triangle, open top, classic 2-stroke)
  addWithSlant(4, [
    [[0.68, 0.08], [0.18, 0.64], [0.86, 0.64]],
    [[0.68, 0.08], [0.68, 0.94]],
  ]);
  addWithSlant(4, [
    [[0.22, 0.1], [0.22, 0.58], [0.84, 0.58]],
    [[0.66, 0.1], [0.66, 0.94]],
  ]);
  t.push(makeTemplate(4, [
    [[0.58, 0.1], [0.16, 0.62], [0.84, 0.62]],
    [[0.58, 0.1], [0.58, 0.94]],
  ]));

  // 5 (single stroke, 2-stroke, wide belly)
  addWithSlant(5, [[
    [0.78, 0.1], [0.24, 0.1], [0.22, 0.46], [0.56, 0.42],
    [0.8, 0.58], [0.72, 0.84], [0.44, 0.93], [0.18, 0.82],
  ]]);
  addWithSlant(5, [
    [[0.24, 0.1], [0.22, 0.48], [0.58, 0.44], [0.82, 0.62], [0.7, 0.86], [0.4, 0.92], [0.18, 0.8]],
    [[0.24, 0.1], [0.8, 0.1]],
  ]);
  t.push(makeTemplate(5, [[
    [0.78, 0.14], [0.26, 0.14], [0.26, 0.46], [0.62, 0.46],
    [0.82, 0.66], [0.66, 0.9], [0.24, 0.88],
  ]]));

  // 6 (curved tail & straighter diagonal tail)
  addWithSlant(6, [[
    [0.68, 0.08], [0.38, 0.24], [0.2, 0.54], [0.22, 0.8],
    [0.5, 0.94], [0.78, 0.78], [0.74, 0.52], [0.46, 0.46], [0.22, 0.64],
  ]]);
  addWithSlant(6, [[
    [0.52, 0.08], [0.24, 0.52], [0.22, 0.82], [0.5, 0.94],
    [0.78, 0.8], [0.76, 0.54], [0.48, 0.48], [0.24, 0.62],
  ]]);

  // 7 (simple, French crossed-7, serif 7)
  addWithSlant(7, [[[0.18, 0.12], [0.82, 0.12], [0.42, 0.92]]]);
  addWithSlant(7, [
    [[0.18, 0.12], [0.82, 0.12], [0.44, 0.92]],
    [[0.32, 0.52], [0.74, 0.52]],
  ]);
  t.push(makeTemplate(7, [
    [[0.16, 0.14], [0.84, 0.14], [0.5, 0.92]],
    [[0.34, 0.54], [0.76, 0.54]],
  ]));

  // 8 (figure-8 & two stacked circles — very common for kids!)
  addWithSlant(8, [[
    [0.5, 0.48], [0.28, 0.34], [0.28, 0.16], [0.5, 0.08], [0.72, 0.16],
    [0.72, 0.34], [0.5, 0.48], [0.22, 0.66], [0.24, 0.86], [0.5, 0.94],
    [0.76, 0.86], [0.78, 0.66], [0.5, 0.48],
  ]]);
  addWithSlant(8, [
    ellipseStroke(0.5, 0.28, 0.22, 0.2, 16),
    ellipseStroke(0.5, 0.72, 0.28, 0.22, 16),
  ]);

  // 9 (curved loop + straight stem, open & closed, rounded hook)
  addWithSlant(9, [[
    [0.76, 0.3], [0.62, 0.1], [0.36, 0.1], [0.2, 0.28], [0.34, 0.48],
    [0.66, 0.48], [0.76, 0.28], [0.74, 0.64], [0.62, 0.94],
  ]]);
  addWithSlant(9, [
    ellipseStroke(0.46, 0.28, 0.26, 0.2, 16),
    [[0.72, 0.12], [0.72, 0.94]],
  ]);
  t.push(makeTemplate(9, [[
    [0.72, 0.28], [0.46, 0.08], [0.22, 0.28], [0.36, 0.5],
    [0.72, 0.42], [0.66, 0.76], [0.44, 0.92], [0.24, 0.84],
  ]]));

  return t;
}

const TEMPLATES = buildTemplates();

function recognizeSingleCluster(strokes: Stroke[]): RecognitionResult {
  const flat = strokes.flat();
  if (flat.length < 2) return { digit: null, confidence: 0 };

  const b = bounds(flat);
  // Ignore tiny accidental dots
  if (Math.max(b.w, b.h) < 12) return { digit: null, confidence: 0 };

  const aspect = b.w / b.h;
  const userBitmap = rasterizeStrokes(strokes);
  const resampled = resampleMultiStroke(strokes, CLOUD_N);
  const { norm: userCloud } = normalizeKeepAspect(resampled);

  // Fast crisp check for a narrow vertical "1"
  if (aspect < 0.36) {
    if (strokes.length === 1) {
      const s = strokes[0];
      if (Math.abs(s[s.length - 1].y - s[0].y) > b.h * 0.65) {
        return { digit: 1, confidence: 0.95 };
      }
    } else if (aspect < 0.24) {
      return { digit: 1, confidence: 0.9 };
    }
  }

  // Score every digit by taking the best template match using a hybrid of:
  //  - 16x16 blurred image cosine similarity (completely stroke-order independent!)
  //  - Order-independent symmetric Chamfer point-cloud distance
  //  - Aspect-ratio sanity for narrow "1"
  const bestPerDigit = new Float64Array(10).fill(-Infinity);

  for (const tpl of TEMPLATES) {
    const imgSim = cosineSim(userBitmap, tpl.bitmap);
    const cloudD = symmetricCloudDist(userCloud, tpl.cloud);
    const cloudSim = Math.max(0, 1 - cloudD / 0.32);
    let score = imgSim * 0.68 + cloudSim * 0.32;

    if (tpl.digit === 1) {
      if (aspect > 0.65) score -= 0.18;
      else if (aspect < 0.38) score += 0.08;
    } else if (aspect < 0.25) {
      score -= 0.22;
    }

    if (score > bestPerDigit[tpl.digit]) {
      bestPerDigit[tpl.digit] = score;
    }
  }

  // Helpful regional density checks for classic look-alike pairs (0 vs 8, 3 vs 8)
  const regionMean = (x0: number, x1: number, y0: number, y1: number): number => {
    let sum = 0;
    let cnt = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        sum += userBitmap[y * GRID + x];
        cnt++;
      }
    }
    return cnt > 0 ? sum / cnt : 0;
  };
  const centerInk = regionMean(6, 9, 6, 9);
  const midLeftInk = regionMean(1, 5, 5, 10);

  if (bestPerDigit[0] > 0.55 && bestPerDigit[8] > 0.55) {
    if (centerInk > 0.065) {
      bestPerDigit[8] += 0.09;
    } else if (centerInk < 0.032) {
      bestPerDigit[0] += 0.09;
    }
  }
  // A closed left wall favors 0/8/6 over 3
  if (bestPerDigit[3] > 0.5 && midLeftInk < 0.028) {
    bestPerDigit[3] += 0.05;
  }

  // French/kid two-stroke bonus for crossed 7, two-stroke 5, and two-stroke 4
  if (strokes.length === 2) {
    const s0b = bounds(strokes[0]);
    const s1b = bounds(strokes[1]);
    const s1Flat = s1b.h / s1b.w < 0.4;
    const s0Flat = s0b.h / s0b.w < 0.4;
    const flatStroke = s1Flat ? s1b : s0Flat ? s0b : null;
    const tallStroke = s1Flat ? s0b : s0Flat ? s1b : null;
    if (flatStroke && tallStroke && tallStroke.h > b.h * 0.6) {
      const flatMidY = (flatStroke.minY + flatStroke.maxY) * 0.5;
      if (flatMidY < b.minY + b.h * 0.28) {
        bestPerDigit[5] += 0.08;
      } else if (Math.abs(flatMidY - (b.minY + b.h * 0.5)) < b.h * 0.2) {
        bestPerDigit[7] += 0.1;
      }
    }
  }

  let bestDigit = 0;
  let bestScore = -Infinity;
  for (let d = 0; d <= 9; d++) {
    if (bestPerDigit[d] > bestScore) {
      bestScore = bestPerDigit[d];
      bestDigit = d;
    }
  }

  const confidence = Math.max(0, Math.min(1, (bestScore - 0.25) / 0.65));
  return { digit: bestDigit, confidence };
}

/**
 * Recognizes a handwritten digit in 0..10 from one or more strokes.
 * Uses a stroke-order-independent 16x16 blurred-image cosine matcher combined with
 * symmetric point-cloud distance, tuned for kids' handwriting (including French crossed 7
 * and two-circle 8).
 */
export function recognizeDigit(rawStrokes: Stroke[]): RecognitionResult {
  const strokes = rawStrokes.filter((s) => s.length >= 2);
  if (strokes.length === 0) return { digit: null, confidence: 0 };

  // Detect two-digit "10": try splitting strokes horizontally into left ("1") + right ("0")
  if (strokes.length >= 2) {
    const sorted = [...strokes].sort((a, b) => bounds(a).minX - bounds(b).minX);
    const allB = bounds(strokes.flat());
    for (let split = 1; split < sorted.length; split++) {
      const left = sorted.slice(0, split);
      const right = sorted.slice(split);
      const lb = bounds(left.flat());
      const rb = bounds(right.flat());
      const separated = rb.minX > lb.maxX - Math.min(lb.w, rb.w) * 0.18 && allB.w > allB.h * 0.5;
      if (!separated) continue;
      const lRes = recognizeSingleCluster(left);
      const rRes = recognizeSingleCluster(right);
      if (lRes.digit === 1 && rRes.digit === 0 && lRes.confidence > 0.35 && rRes.confidence > 0.35) {
        return {
          digit: 10,
          confidence: Math.min(lRes.confidence, rRes.confidence, 0.94),
        };
      }
    }
  }

  return recognizeSingleCluster(strokes);
}
