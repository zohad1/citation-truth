import { resultOf, type useSession } from '../features/store.ts';
import { VERDICT } from './words.ts';

type Work = NonNullable<ReturnType<typeof useSession.getState>['work']>;

/** The result as plain text, to send to somebody or to the assistant that wrote the answer. */
export function report(work: Work): string {
  const lines = work.links.map((link) => {
    const { state, missing = [], passage, opinion } = resultOf(work, link);
    const url = work.sources[link.source]?.url;
    const lost = missing.length > 0 && !opinion ? `\n  Not on the page: ${missing.join(', ')}` : '';
    const quote = state === 'loose' || state === 'off' ? `\n  Closest part: “${passage}”` : '';
    return `- [${VERDICT[state]}] ${link.claim}\n  ${url}${lost}${quote}`;
  });
  return `${lines.join('\n')}\n\nChecked by comparing words. Read the pages before you decide.\n`;
}
