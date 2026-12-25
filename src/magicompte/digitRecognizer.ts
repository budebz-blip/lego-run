export interface Point2D {
  x: number;
  y: number;
}

export type Stroke = Point2D[];

export interface RecognitionResult {
  digit: number | null;
  confidence: number;
}

const RESAMPLE_N = 32;

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pathLength(pts: Point2D[]): number {
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    d += dist(pts[i - 1], pts[i]);
  }
  return d;
}

function resample(raw: Point2D[], n: number): Point2D[] {
  if (raw.length === 0) return [];
  if (raw.length === 1) return Array.from({ length: n }, () => ({ ...raw[0] }));
  const pts = raw.map((p) => ({ x: p.x, y: p.y }));
  const total = pathLength(pts);
  if (total < 1e-4) return Array.from({ length: n }, () => ({ ...pts[0] }));
  const interval = total / (n - 1);
  let D = 0;
  const out: Point2D[] = [{ ...pts[0] }];
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (d > 1e-6 && D + d >= interval) {
      const t = (interval - D) / d;
      const np: Point2D = {
        x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x),
        y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y),
      };
      out.push(np);
      pts.splice(i, 0, np);
      D = 0;
    } else {
      D += d;
    }
  }
  while (out.length < n) {
    out.push({ ...pts[pts.length - 1] });
  }
  return out.slice(0, n);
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
 * Aspect-preserving normalization into [-0.5, 0.5] centered box so narrow digits like "1"
 * aren't stretched into a square.
 */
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

function polylineToTemplate(coords: Array<[number, number]>): Point2D[] {
  const pts = coords.map(([x, y]) => ({ x, y }));
  return normalizeKeepAspect(resample(pts, RESAMPLE_N)).norm;
}

function buildTemplates(): Array<{ digit: number; pts: Point2D[]; aspect?: number }> {
  const circle = (startAngle: number, dir: 1 | -1): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= 24; i++) {
      const a = startAngle + (dir * i * Math.PI * 2) / 24;
      out.push([0.5 + Math.cos(a) * 0.36, 0.5 + Math.sin(a) * 0.48]);
    }
    return out;
  };

  return [
    // 0 (counter-clockwise & clockwise)
    { digit: 0, pts: polylineToTemplate(circle(-Math.PI / 2, -1)) },
    { digit: 0, pts: polylineToTemplate(circle(-Math.PI / 2, 1)) },

    // 1 (straight vertical, slight slant, serif top)
    { digit: 1, pts: polylineToTemplate([[0.5, 0.05], [0.5, 0.95]]), aspect: 0.18 },
    { digit: 1, pts: polylineToTemplate([[0.58, 0.05], [0.45, 0.95]]), aspect: 0.2 },
    { digit: 1, pts: polylineToTemplate([[0.32, 0.28], [0.52, 0.05], [0.52, 0.95]]), aspect: 0.32 },

    // 2 (standard curved & z-like kid version)
    {
      digit: 2,
      pts: polylineToTemplate([
        [0.2, 0.28],
        [0.32, 0.1],
        [0.62, 0.08],
        [0.8, 0.24],
        [0.72, 0.48],
        [0.45, 0.7],
        [0.18, 0.92],
        [0.85, 0.92],
      ]),
    },
    {
      digit: 2,
      pts: polylineToTemplate([
        [0.22, 0.14],
        [0.78, 0.14],
        [0.78, 0.36],
        [0.2, 0.9],
        [0.84, 0.9],
      ]),
    },

    // 3
    {
      digit: 3,
      pts: polylineToTemplate([
        [0.22, 0.16],
        [0.58, 0.08],
        [0.78, 0.24],
        [0.56, 0.47],
        [0.38, 0.49],
        [0.66, 0.56],
        [0.82, 0.74],
        [0.62, 0.92],
        [0.22, 0.86],
      ]),
    },

    // 4 (single-stroke L-up-down & open top)
    {
      digit: 4,
      pts: polylineToTemplate([
        [0.68, 0.08],
        [0.18, 0.64],
        [0.86, 0.64],
        [0.68, 0.08],
        [0.68, 0.94],
      ]),
    },
    {
      digit: 4,
      pts: polylineToTemplate([
        [0.22, 0.1],
        [0.22, 0.58],
        [0.84, 0.58],
        [0.66, 0.1],
        [0.66, 0.94],
      ]),
    },
    {
      digit: 4,
      pts: polylineToTemplate([
        [0.62, 0.08],
        [0.18, 0.62],
        [0.84, 0.62],
      ]),
    },

    // 5 (top-left-down-curve & down-curve-top)
    {
      digit: 5,
      pts: polylineToTemplate([
        [0.78, 0.1],
        [0.24, 0.1],
        [0.22, 0.46],
        [0.56, 0.42],
        [0.8, 0.58],
        [0.72, 0.84],
        [0.44, 0.93],
        [0.18, 0.82],
      ]),
    },
    {
      digit: 5,
      pts: polylineToTemplate([
        [0.26, 0.12],
        [0.22, 0.46],
        [0.56, 0.42],
        [0.8, 0.6],
        [0.68, 0.86],
        [0.4, 0.92],
        [0.18, 0.8],
        [0.28, 0.12],
        [0.8, 0.12],
      ]),
    },

    // 6
    {
      digit: 6,
      pts: polylineToTemplate([
        [0.7, 0.1],
        [0.4, 0.22],
        [0.2, 0.52],
        [0.22, 0.8],
        [0.5, 0.94],
        [0.78, 0.78],
        [0.74, 0.52],
        [0.46, 0.46],
        [0.22, 0.62],
      ]),
    },

    // 7 (simple & French crossed-7 style!)
    {
      digit: 7,
      pts: polylineToTemplate([
        [0.18, 0.12],
        [0.82, 0.12],
        [0.42, 0.92],
      ]),
    },
    {
      digit: 7,
      pts: polylineToTemplate([
        [0.18, 0.12],
        [0.82, 0.12],
        [0.44, 0.92],
        [0.34, 0.52],
        [0.74, 0.52],
      ]),
    },

    // 8 (figure-8)
    {
      digit: 8,
      pts: polylineToTemplate([
        [0.5, 0.48],
        [0.28, 0.34],
        [0.28, 0.16],
        [0.5, 0.08],
        [0.72, 0.16],
        [0.72, 0.34],
        [0.5, 0.48],
        [0.22, 0.66],
        [0.24, 0.86],
        [0.5, 0.94],
        [0.76, 0.86],
        [0.78, 0.66],
        [0.5, 0.48],
      ]),
    },

    // 9
    {
      digit: 9,
      pts: polylineToTemplate([
        [0.76, 0.32],
        [0.64, 0.12],
        [0.36, 0.12],
        [0.2, 0.3],
        [0.34, 0.48],
        [0.66, 0.48],
        [0.78, 0.28],
        [0.74, 0.62],
        [0.62, 0.92],
      ]),
    },
    {
      digit: 9,
      pts: polylineToTemplate([
        [0.72, 0.28],
        [0.48, 0.08],
        [0.22, 0.26],
        [0.34, 0.48],
        [0.7, 0.44],
        [0.66, 0.92],
      ]),
    },
  ];
}

const TEMPLATES = buildTemplates();

function meanDist(a: Point2D[], b: Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += dist(a[i], b[i]);
  }
  return sum / a.length;
}

function isClosedLoop(pts: Point2D[]): boolean {
  if (pts.length < 6) return false;
  const b = bounds(pts);
  const diag = Math.hypot(b.w, b.h);
  const endGap = dist(pts[0], pts[pts.length - 1]);
  return endGap < diag * 0.34 && b.w / b.h > 0.32;
}

function recognizeSingleCluster(strokes: Stroke[]): RecognitionResult {
  const flat: Point2D[] = [];
  for (const s of strokes) {
    for (const p of s) flat.push(p);
  }
  if (flat.length < 3) return { digit: null, confidence: 0 };

  const b = bounds(flat);
  // Very tiny accidental dot
  if (Math.max(b.w, b.h) < 12) return { digit: null, confidence: 0 };

  const aspect = b.w / b.h;
  const resampled = resample(flat, RESAMPLE_N);
  const { norm } = normalizeKeepAspect(resampled);

  // Fast geometric detection for a crisp single-stroke vertical "1"
  if (strokes.length === 1 && aspect < 0.42) {
    const startY = resampled[0].y;
    const endY = resampled[resampled.length - 1].y;
    const vertSpan = Math.abs(endY - startY);
    if (vertSpan > b.h * 0.72) {
      return { digit: 1, confidence: 0.92 };
    }
  }

  // Score against all templates (comparing both forward and reversed stroke order)
  let bestDigit = 0;
  let bestScore = Infinity;
  const normRev = [...norm].reverse();

  for (const tpl of TEMPLATES) {
    let d = Math.min(meanDist(norm, tpl.pts), meanDist(normRev, tpl.pts));
    // Gentle aspect bonus/penalty for narrow "1"
    if (tpl.digit === 1) {
      d += Math.abs(aspect - (tpl.aspect ?? 0.2)) * 0.35;
    } else if (aspect < 0.28) {
      d += 0.25;
    }
    if (d < bestScore) {
      bestScore = d;
      bestDigit = tpl.digit;
    }
  }

  // Structural refinement for common kid look-alikes
  const firstStroke = strokes[0];
  if (strokes.length === 1 && isClosedLoop(firstStroke) && aspect > 0.35 && aspect < 1.2) {
    // Distinguish 0 vs 8 by checking if center has crossings / pinch
    let nearCenter = 0;
    for (let i = 4; i < norm.length - 4; i++) {
      if (Math.abs(norm[i].y) < 0.14 && Math.abs(norm[i].x) < 0.2) nearCenter++;
    }
    if (nearCenter >= 3) {
      bestDigit = 8;
      bestScore = Math.min(bestScore, 0.22);
    } else if (bestScore > 0.15) {
      bestDigit = 0;
      bestScore = Math.min(bestScore, 0.2);
    }
  }

  // Multi-stroke French/kid hints:
  // Two-stroke 4 (L + vertical) or two-stroke 5 (down-curve + top bar) or two-stroke 7 (top-down + crossbar)
  if (strokes.length === 2) {
    const s0b = bounds(strokes[0]);
    const s1b = bounds(strokes[1]);
    const s0Flat = s0b.h / s0b.w < 0.38;
    const s1Flat = s1b.h / s1b.w < 0.38;
    const s1Vert = s1b.w / s1b.h < 0.42;

    if (s1Flat && s1b.minY < b.minY + b.h * 0.3 && s0b.h > b.h * 0.6) {
      // Top horizontal bar drawn second -> 5!
      bestDigit = 5;
      bestScore = Math.min(bestScore, 0.22);
    } else if (s1Flat && Math.abs((s1b.minY + s1b.maxY) * 0.5 - (b.minY + b.h * 0.5)) < b.h * 0.2 && s0b.h > b.h * 0.65) {
      // Middle crossbar drawn second -> 7!
      bestDigit = 7;
      bestScore = Math.min(bestScore, 0.22);
    } else if (s1Vert && !s0Flat && s0b.w > b.w * 0.45 && s1b.h > b.h * 0.6) {
      // L-shape + vertical line -> 4!
      bestDigit = 4;
      bestScore = Math.min(bestScore, 0.22);
    }
  }

  const confidence = Math.max(0, Math.min(1, 1 - bestScore / 0.55));
  return { digit: bestDigit, confidence };
}

/**
 * Recognizes a handwritten digit in 0..10 from one or more strokes.
 * Supports two-digit "10" when a narrow "1" cluster appears to the left of a closed "0" cluster.
 */
export function recognizeDigit(rawStrokes: Stroke[]): RecognitionResult {
  const strokes = rawStrokes.filter((s) => s.length >= 2);
  if (strokes.length === 0) return { digit: null, confidence: 0 };

  // Check for two-digit "10": left cluster = narrow "1", right cluster = closed "0"
  if (strokes.length >= 2) {
    const sorted = [...strokes].sort((a, b) => bounds(a).minX - bounds(b).minX);
    const left = sorted[0];
    const right = sorted.slice(1);
    const lb = bounds(left);
    const rb = bounds(right.flat());
    const allB = bounds(strokes.flat());
    const separated = rb.minX > lb.minX + lb.w * 0.45 && allB.w > allB.h * 0.55;
    if (separated) {
      const lRes = recognizeSingleCluster([left]);
      const rRes = recognizeSingleCluster(right);
      if (lRes.digit === 1 && rRes.digit === 0) {
        return {
          digit: 10,
          confidence: Math.min(lRes.confidence, rRes.confidence, 0.92),
        };
      }
    }
  }

  return recognizeSingleCluster(strokes);
}
