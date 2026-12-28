import type { Closed } from '@citation-truth/api/page';
import type { Result } from '../features/store.ts';

export const VERDICT: Record<Result['state'], string> = {
  holds: 'holds',
  loose: 'loose',
  off: 'came off',
  missing: 'no such page',
  closed: 'could not open',
  opening: 'opening',
};

export const MEANING: Record<Result['state'], string> = {
  holds: 'The page seems to say this.',
  loose: 'The page says something close, but not all of it.',
  off: 'The page does not seem to say this. This is the closest part:',
  missing: 'This page does not exist.',
  closed: 'We could not open this page.',
  opening: 'Opening the page…',
};

export const REASON: Record<Closed, string> = {
  refused: 'The site does not let programs read this page, or asks for a login.',
  slow: 'The site did not answer in time.',
  large: 'The page is too large.',
  format: 'This is not a web page, a text or a PDF.',
  empty: 'We found no text on this page.',
  address: 'This is not a public web address.',
  unreachable: 'The site could not be reached.',
};

export const hostOf = (url: string) =>
  URL.parse(url)?.hostname.replace(/^(www|en|en\.m)\./, '') ?? url;

/** Thread colours. White text is readable on all of them. */
export const COLOURS = [
  '#b51b30',
  '#1c4f9c',
  '#0b6e5b',
  '#6b3a8f',
  '#8a5200',
  '#37405c',
  '#a12a6c',
];
export const colourOf = (source: number) => COLOURS[source % COLOURS.length] as string;
