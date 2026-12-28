import type { Page } from '@citation-truth/api/page';

/** Our server opens the page, because browsers may not read other sites. */
export async function openPage(url: string, signal: AbortSignal): Promise<Page> {
  try {
    const response = await fetch('/api/pages', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
      signal,
    });
    if (!response.ok) return { state: 'closed', url, reason: 'unreachable' };
    return await response.json();
  } catch {
    return { state: 'closed', url, reason: 'unreachable' };
  }
}

const AT_ONCE = 4;

/** Does the same for every item, but only a few at a time. */
export async function each<T>(items: T[], work: (item: T, i: number) => Promise<void>) {
  const queue = items.entries();
  const worker = async () => {
    for (const [i, item] of queue) await work(item, i);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
}
