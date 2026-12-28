import { sentences } from './text.ts';

/** Takes an AI answer apart: what it claims, and where it says it got that from. */

export interface Source {
  url: string;
  title: string;
}

export interface Claim {
  text: string;
  /** Places in the list of sources. Empty when the answer gives no source for it. */
  sources: number[];
}

export interface Answer {
  /** Paragraphs of claims. */
  paragraphs: Claim[][];
  sources: Source[];
}

// Marks from the private area of Unicode stand for sources while the text is cut into sentences.
const FIRST = 0xe000;
const MARK = /[\uE000-\uF8FF]/g;
const URL_PART = String.raw`[^\s<>"()[\]{}]`;
const LINK = String.raw`https?:\/\/(?:${URL_PART}|\([^\s()]*\))+`;
const LIST_HEADING = /^\W*(sources?|references?|citations?|works cited|links)\W*$/i;
/** "[1]: https://…", "[^1]: Title https://…", "1. [Title](https://…)" and similar lines. */
const LIST_LINE = /^\s*(?:[-*]\s*)?(?:\[\^?(\d{1,3})\][:.]?|(\d{1,3})[.):])\s+(.*)$/;
const ONLY_A_LINK = new RegExp(
  String.raw`^\W*(?:\[([^\]]*)\]\(<?(${LINK})>?[^)]*\)|<?(${LINK})>?)\W*$`,
);

const trimLink = (url: string) => url.replace(/[.,;:!?*]+$/, '');

function titleOf(line: string): string {
  return line
    .replace(new RegExp(LINK, 'g'), '')
    .replace(/[[\]()<>*"“”]/g, '')
    .replace(/^[\s:.–—-]+|[\s:,–—-]+$/g, '')
    .trim();
}

export function readAnswer(input: string): Answer {
  const sources: Source[] = [];
  const byNumber = new Map<string, number>();
  const add = (url: string, title: string): number => {
    const clean = trimLink(url);
    const known = sources.findIndex((source) => source.url === clean);
    if (known >= 0) {
      const source = sources[known] as Source;
      if (!source.title) source.title = title;
      return known;
    }
    return sources.push({ url: clean, title }) - 1;
  };

  // First the list of sources, which usually stands at the end.
  const lines = input.replaceAll('\r', '').split('\n');
  let isInList = false;
  const kept = lines.filter((line) => {
    if (LIST_HEADING.test(line.trim())) {
      isInList = true;
      return false;
    }
    const url = line.match(new RegExp(LINK))?.[0];
    const [, bracket, plain, rest] = line.match(LIST_LINE) ?? [];
    const number = bracket ?? plain;
    const isEntry = number && url && (bracket || isInList || ONLY_A_LINK.test(rest ?? ''));
    if (isEntry) {
      byNumber.set(number, add(url, titleOf(rest ?? '')));
      return false;
    }
    if (isInList && url) {
      const next = String(byNumber.size + 1);
      if (!byNumber.has(next))
        byNumber.set(next, add(url, titleOf(line.replace(/^\s*[-*]\s*/, ''))));
      return false;
    }
    return true;
  });

  const mark = (source: number) => String.fromCharCode(FIRST + source);
  const byNumbers = (text: string, list: string) => {
    const known = list
      .split(/\s*,\s*/)
      .map((number) => byNumber.get(number.replace('^', '')))
      .filter((source) => source !== undefined);
    return known.length > 0 ? known.map(mark).join('') : text;
  };

  const paragraphs: Claim[][] = [];
  for (const line of kept) {
    const marked = line
      .replace(/【(\d{1,3})[^】]*】/g, '[$1]')
      .replace(new RegExp(String.raw`\[\[\^?\d{1,3}\]\]\((${LINK})\)`, 'g'), (_, url) =>
        mark(add(url, '')),
      )
      // "(source)" after a claim: the text of the link is no part of the claim.
      .replace(
        new RegExp(String.raw`\(\s*\[([^\]]*)\]\(<?(${LINK})>?[^)]*\)\s*\)`, 'g'),
        (_, title, url) => mark(add(url, title)),
      )
      .replace(
        new RegExp(String.raw`!?\[([^\]]*)\]\(<?(${LINK})>?[^)]*\)`, 'g'),
        (_, title, url) => {
          const isNumber = /^\W*\d{0,3}\W*$/.test(title);
          return (isNumber ? '' : title) + mark(add(url, isNumber ? '' : title));
        },
      )
      .replace(/\[(\^?\d{1,3}(?:\s*,\s*\^?\d{1,3})*)\]/g, byNumbers)
      .replace(new RegExp(`[(<]?(${LINK})[)>]?`, 'g'), (_, url) => mark(add(url, '')));

    const clean = marked
      .replace(/^\s*(?:#{1,6}|>|[-*•]|\d{1,2}[.)])\s+/, '')
      .replace(/\*\*|__|`/g, '')
      .replace(/(?<!\w)[*_](?=\S)|(?<=\S)[*_](?!\w)/g, '')
      // A mark after the full stop belongs to the sentence before it.
      .replace(/([.!?]+["”’)]*)\s*([\uE000-\uF8FF](?:\s*[\uE000-\uF8FF])*)\s*/g, '$2$1 ')
      .replace(/\s+(?=[\uE000-\uF8FF])/g, '');

    const claims = sentences(clean)
      .map((sentence) => ({
        text: sentence
          .replace(MARK, '')
          .replace(/\s+/g, ' ')
          .replace(/\s([.,;:!?])/g, '$1')
          .trim(),
        sources: [...new Set((sentence.match(MARK) ?? []).map((c) => c.charCodeAt(0) - FIRST))],
      }))
      .filter(({ text }) => /\p{L}/u.test(text));
    if (claims.length > 0) paragraphs.push(claims);
  }
  return { paragraphs, sources };
}
