/** Small tools for reading text. The same ones are used in training and on the site. */

const COMMON = new Set(
  `a an the of to in on for and or but is are was were be been being it its this that these those
  with as by at from has have had he she they his her their him them we you i not no can could will
  would should may might do does did than then so such also which who whom whose what when where how
  why if into about over after before more most other some any all one`.split(/\s+/),
);

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

export function sentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => [...segmenter.segment(line)].map(({ segment }) => segment.trim()))
    .filter((sentence) => sentence.length > 1);
}

/** The words that carry meaning, in order, without accents and common endings. */
export function words(text: string): string[] {
  const plain = text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
  return (plain.match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => !COMMON.has(word))
    .map((word) => (word.length > 4 ? word.replace(/(ing|ed|es|s|ly)$/, '') : word));
}

/** Years, amounts and other numbers, as they are written. */
export function numbers(text: string): string[] {
  return text.match(/\d[\d.,]*\d|\d/g) ?? [];
}

/** Words with a capital that do not start a sentence. */
export function names(text: string): string[] {
  return [...text.matchAll(/(?<=[a-z,;:'’)] )\p{Lu}[\p{L}'’-]+/gu)].map(([name]) => name);
}

const LONGEST_PAGE = 200_000;
const SENTENCES = 3;
const ENOUGH = 450;
const LONGEST = 900;

/** Overlapping pieces of up to three sentences. One starts at every sentence. */
export function passages(page: string): string[] {
  const all = sentences(page.slice(0, LONGEST_PAGE));
  if (all.length === 0) return [page.slice(0, LONGEST)];
  return all.map((first, i) => {
    let piece = first;
    for (let j = i + 1; j < Math.min(i + SENTENCES, all.length) && piece.length < ENOUGH; j++) {
      piece += ` ${all[j]}`;
    }
    return piece.slice(0, LONGEST);
  });
}

export interface Ranked {
  passage: string;
  /** From 0 to 1: the share of the claim's words, where rare words count more. */
  score: number;
  /** The number of its first sentence. */
  start: number;
}

/** The passages that share most with a claim, best first. */
export function rank(claim: string, pieces: string[]): Ranked[] {
  const wanted = [...new Set(words(claim))];
  const sets = pieces.map((piece) => new Set(words(piece)));
  const weights = wanted.map((word) => {
    const known = sets.reduce((count, set) => count + Number(set.has(word)), 0);
    return Math.log(1 + (pieces.length + 1) / (known + 0.5));
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  return (
    sets
      .map((set, i) => {
        const shared = wanted.reduce(
          (sum, word, k) => sum + (set.has(word) ? (weights[k] ?? 0) : 0),
          0,
        );
        return { passage: pieces[i] as string, score: shared / total, start: i };
      })
      // Of equal pieces, the last one starts closest to the words that matter.
      .sort((a, b) => b.score - a.score || b.start - a.start)
  );
}
