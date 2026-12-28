import { names, numbers, passages, type Ranked, rank, words } from './text.ts';

/** What the judge looks at. The order must stay the same as in weights.json. */
export const CLUES = [
  'rare words in the best passage',
  'words in one passage',
  'words on the page',
  'pairs of words in one passage',
  'three words in a row in one passage',
  'words in the same order',
  'numbers on the page',
  'names on the page',
  'names in one passage',
  'length of the claim',
  'length of the page',
  'the claim says no or not',
  'pairs of words on the page',
] as const;

const PASSAGES = 4;

function runs(list: string[], length: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + length <= list.length; i++) out.add(list.slice(i, i + length).join(' '));
  return out;
}

/** The share of `wanted` that is in `found`. */
function share(wanted: Set<string>, found: Set<string>): number {
  if (wanted.size === 0) return 1;
  let count = 0;
  for (const item of wanted) if (found.has(item)) count++;
  return count / wanted.size;
}

/** The length of the longest list of words that both have in the same order. */
function sameOrder(a: string[], b: string[]): number {
  let before = new Array<number>(b.length + 1).fill(0);
  for (const word of a) {
    const now = [0];
    for (let j = 1; j <= b.length; j++) {
      const longer = (before[j - 1] as number) + 1;
      now[j] = word === b[j - 1] ? longer : Math.max(before[j] as number, now[j - 1] as number);
    }
    before = now;
  }
  return before[b.length] as number;
}

export interface Clues {
  values: number[];
  best: Ranked;
  /** Numbers and names of the claim that are nowhere on the page. */
  missing: string[];
}

export function findClues(claim: string, page: string): Clues {
  const ranked = rank(claim, passages(page));
  const best = ranked[0] as Ranked;
  const top = ranked.slice(0, PASSAGES).map(({ passage }) => words(passage));
  const most = (measure: (passage: string[]) => number) => Math.max(...top.map(measure));

  const list = words(claim);
  const unique = new Set(list);
  const [pairs, threes] = [runs(list, 2), runs(list, 3)];
  const pageWords = words(page);
  const pageSet = new Set(pageWords);
  const plainPage = page.replace(/(?<=\d),(?=\d)/g, '');

  const claimNumbers = numbers(claim);
  // Commas between digits do not matter.
  const lostNumbers = claimNumbers.filter((n) => !plainPage.includes(n.replaceAll(',', '')));
  const claimNames = names(claim).filter((name) => words(name)[0]);
  const isOn = (set: Set<string>) => (name: string) => set.has(words(name)[0] as string);
  const lostNames = claimNames.filter((name) => !isOn(pageSet)(name));
  const nameShare = (set: Set<string>) =>
    claimNames.length === 0 ? 1 : claimNames.filter(isOn(set)).length / claimNames.length;

  const values = [
    best.score,
    most((passage) => share(unique, new Set(passage))),
    share(unique, pageSet),
    most((passage) => share(pairs, runs(passage, 2))),
    most((passage) => share(threes, runs(passage, 3))),
    list.length === 0 ? 0 : most((passage) => sameOrder(list, passage) / list.length),
    claimNumbers.length === 0 ? 1 : 1 - lostNumbers.length / claimNumbers.length,
    nameShare(pageSet),
    most((passage) => nameShare(new Set(passage))),
    Math.min(list.length, 40) / 40,
    Math.min(Math.log10(page.length + 1), 6) / 6,
    /\b(not|no|never|without|unlike|however)\b|n't/i.test(claim) ? 1 : 0,
    share(pairs, runs(pageWords, 2)),
  ];
  return { values, best, missing: [...new Set([...lostNumbers, ...lostNames])] };
}
