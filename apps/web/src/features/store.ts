import type { Page } from '@citation-truth/api/page';
import { type Claim, judge, readAnswer, type Source, type Verdict } from '@citation-truth/check';
import { create } from 'zustand';
import { each, openPage } from '../lib/api.ts';
import type { Opinion } from '../lib/claude.ts';

/** One thread: a claim, sewn to one source. */
export interface Link {
  key: string;
  claim: string;
  source: number;
}

export interface Example {
  id: string;
  question: string;
  /** Missing when the answer was written for this site. */
  engine?: string;
  year?: number;
  text: string;
  pages: Page[];
  /** What a person said about each link, in order. */
  people?: Verdict[];
}

export interface Result {
  state: Verdict | 'opening' | 'missing' | 'closed';
  passage?: string;
  missing?: string[];
  opinion?: Opinion;
}

interface Work {
  paragraphs: Claim[][];
  sources: Source[];
  links: Link[];
  /** `null` while a page is being opened. */
  pages: (Page | null)[];
  example: Example | null;
  pulled: string[];
  active: string | null;
  opinions: Record<string, Opinion>;
}

interface Session {
  work: Work | null;
  hasFailed: boolean;
  /** The text on the first page, kept when somebody goes back. */
  draft: string;
  problem: 'links' | 'long' | null;
  setDraft: (draft: string) => void;
  check: () => void;
  openExample: (id: string) => Promise<void>;
  home: () => void;
  pull: (key: string) => void;
  pullAll: () => void;
  /** Text that the visitor copied from a page that we could not open. */
  setText: (source: number, text: string) => void;
  addOpinions: (opinions: Record<string, Opinion>) => void;
}

export const MOST_SOURCES = 40;
const LONGEST_ANSWER = 60_000;

function toWork(text: string, example: Example | null): Work {
  const { paragraphs, sources } = readAnswer(text);
  const links = paragraphs
    .flat()
    .flatMap(({ text, sources }, i) =>
      sources.map((source) => ({ key: `${i}-${source}`, claim: text, source })),
    );
  const pages = example?.pages ?? sources.map(() => null);
  return { paragraphs, sources, links, pages, example, pulled: [], active: null, opinions: {} };
}

let running = new AbortController();

export const useSession = create<Session>((set, get) => {
  const update = (change: (work: Work) => Partial<Work>) => {
    const { work } = get();
    if (work) set({ work: { ...work, ...change(work) } });
  };
  const setPage = (source: number, page: Page) =>
    update(({ pages }) => ({ pages: pages.with(source, page) }));

  return {
    work: null,
    hasFailed: false,
    draft: '',
    problem: null,

    setDraft: (draft) => set({ draft, problem: null }),

    check: () => {
      const { draft } = get();
      if (draft.length > LONGEST_ANSWER) return set({ problem: 'long' });
      const work = toWork(draft, null);
      if (work.links.length === 0) return set({ problem: 'links' });
      if (work.sources.length > MOST_SOURCES) return set({ problem: 'long' });
      running.abort();
      running = new AbortController();
      const { signal } = running;
      set({ work, problem: null });
      // A step in the history, so that "back" leads to the first page.
      history.pushState(null, '', '#yours');
      scrollTo(0, 0);
      void each(work.sources, async ({ url }, i) => {
        if (signal.aborted) return;
        const page = await openPage(url, signal);
        if (!signal.aborted) setPage(i, page);
      });
    },

    openExample: async (id) => {
      running.abort();
      set({ hasFailed: false });
      try {
        const response = await fetch(`/examples/${id}.json`);
        if (!response.ok) throw new Error(String(response.status));
        const example: Example = await response.json();
        // Somebody may have gone back while it was loading.
        if (location.hash === `#${id}`) set({ work: toWork(example.text, example) });
      } catch {
        set({ hasFailed: true });
      }
    },

    home: () => {
      running.abort();
      set({ work: null, hasFailed: false });
    },

    pull: (key) =>
      update(({ pulled }) => ({
        active: key,
        pulled: pulled.includes(key) ? pulled : [...pulled, key],
      })),

    pullAll: () => update(({ links }) => ({ pulled: links.map(({ key }) => key) })),

    setText: (source, text) => {
      const url = get().work?.sources[source]?.url ?? '';
      setPage(source, { state: 'read', url, title: '', text });
    },

    addOpinions: (opinions) =>
      update((work) => ({
        opinions: { ...work.opinions, ...opinions },
        pulled: [...new Set([...work.pulled, ...Object.keys(opinions)])],
      })),
  };
});

/** Judging takes a few milliseconds, and the page and the claim never change. */
const judged = new WeakMap<Page, Map<string, Result>>();

function judgeOnce(claim: string, page: Page): Result {
  if (page.state !== 'read') return { state: page.state };
  const known = judged.get(page) ?? new Map<string, Result>();
  judged.set(page, known);
  const result = known.get(claim);
  if (result) return result;
  const { verdict, passage, missing } = judge(claim, page.text);
  const fresh: Result = { state: verdict, passage, missing };
  known.set(claim, fresh);
  return fresh;
}

export function resultOf(work: Work, { key, claim, source }: Link): Result {
  const page = work.pages[source];
  if (!page) return { state: 'opening' };
  const result = judgeOnce(claim, page);
  const opinion = work.opinions[key];
  if (!opinion) return result;
  return { ...result, state: opinion.verdict, passage: opinion.quote || result.passage, opinion };
}
