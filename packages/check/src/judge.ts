import { findClues } from './clues.ts';
import weights from './weights.json' with { type: 'json' };

/** holds: fully supported. loose: partly. off: the page does not say it. */
export type Verdict = 'holds' | 'loose' | 'off';

export interface Judgement {
  verdict: Verdict;
  /** The part of the page that comes closest to the claim. */
  passage: string;
  missing: string[];
  /** From 0 to 1. How likely people would say that the page supports all or some of the claim. */
  full: number;
  some: number;
}

export interface Weights {
  bias: number;
  each: number[];
}

export function chance(values: number[], { bias, each }: Weights): number {
  const sum = values.reduce((total, value, i) => total + value * (each[i] as number), bias);
  return 1 / (1 + Math.exp(-sum));
}

export function judge(claim: string, page: string): Judgement {
  const { values, best, missing } = findClues(claim, page);
  const full = chance(values, weights.full);
  const some = chance(values, weights.some);
  // A page cannot fully support a name or a number that it never mentions.
  const isFull = full >= 0.5 && missing.length === 0;
  const verdict = some < 0.5 ? 'off' : isFull ? 'holds' : 'loose';
  return { verdict, passage: best.passage, missing, full, some };
}
