export type MathOp = '+' | '-';

export interface MathChallenge {
  a: number;
  b: number;
  op: MathOp;
  answer: number;
  /** Display string rendered in glowing fiery letters (e.g. "3 + 4 = ?") */
  text: string;
  /** 4 shuffled unique answer options in 0..10 for button mode */
  choices: number[];
}

export function generateChoices(
  answer: number,
  rng: () => number = Math.random,
  count = 4,
  maxNumber = 10,
): number[] {
  const cap = Math.max(4, Math.floor(maxNumber));
  const chosen = new Set<number>([answer]);
  // Prefer plausible nearby distractors first so button mode teaches real mental math
  const candidates: number[] = [];
  for (let delta = 1; delta <= cap; delta++) {
    if (answer + delta <= cap) candidates.push(answer + delta);
    if (answer - delta >= 0) candidates.push(answer - delta);
  }

  // Pick mostly close values with slight randomness
  const pool = candidates.slice(0, Math.min(candidates.length, 6));
  while (chosen.size < count && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    chosen.add(pool.splice(idx, 1)[0]);
  }
  while (chosen.size < count) {
    const n = Math.floor(rng() * (cap + 1));
    chosen.add(n);
  }

  const out = Array.from(chosen);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Generates an addition or subtraction question whose result is strictly in [0, maxNumber].
 * Avoids repeating the previous question text when possible.
 */
export function generateMathChallenge(
  prevText?: string,
  rng: () => number = Math.random,
  maxNumber = 10,
): MathChallenge {
  const cap = Math.max(4, Math.floor(maxNumber));
  const op: MathOp = prevText?.includes(' + ')
    ? '-'
    : prevText?.includes(' - ')
      ? '+'
      : rng() < 0.5
        ? '+'
        : '-';
  for (let attempt = 0; attempt < 24; attempt++) {
    let a = 0;
    let b = 0;
    let answer = 0;

    if (op === '+') {
      // Avoid too many trivial 0+0 questions while still allowing 0..cap answers
      answer = 1 + Math.floor(rng() * cap); // 1..cap
      a = Math.floor(rng() * (answer + 1));
      b = answer - a;
      if (a === 0 && rng() < 0.65) {
        a = Math.max(1, Math.floor(rng() * answer));
        b = answer - a;
      }
      if (b === 0 && rng() < 0.65 && answer > 1) {
        b = Math.max(1, Math.floor(rng() * answer));
        a = answer - b;
      }
    } else {
      a = 1 + Math.floor(rng() * cap); // 1..cap
      b = 1 + Math.floor(rng() * a); // 1..a -> answer in 0..cap-1
      if (b === a && rng() < 0.5 && a > 1) {
        b = Math.max(1, a - 1);
      }
      answer = a - b;
    }

    const text = `${a} ${op} ${b} = ?`;
    if (text === prevText && attempt < 20) continue;
    return {
      a,
      b,
      op,
      answer,
      text,
      choices: generateChoices(answer, rng, 4, cap),
    };
  }

  // Deterministic fallback
  const fallbackAnswer = Math.min(7, cap);
  const fallbackA = Math.min(3, fallbackAnswer);
  const fallbackB = fallbackAnswer - fallbackA;
  return {
    a: fallbackA,
    b: fallbackB,
    op: '+',
    answer: fallbackAnswer,
    text: `${fallbackA} + ${fallbackB} = ?`,
    choices: generateChoices(fallbackAnswer, rng, 4, cap),
  };
}
