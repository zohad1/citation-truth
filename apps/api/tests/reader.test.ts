import { pipeline, Readable } from 'node:stream';
import { describe, expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createArchive } from '../src/archive.ts';
import { createDownloader } from '../src/download.ts';
import type { Page } from '../src/page.ts';
import { createReader, withMemory } from '../src/reader.ts';
import { html, LINE, site } from './site.ts';

const download = createDownloader((ip) => ip === '127.0.0.1', 1500);
const nobody = async () => null;

function* endless() {
  while (true) yield 'x'.repeat(65_536);
}

describe('reading a page', async () => {
  const home = await site({
    '/river':
      html(`<nav>Home About</nav><article><h1>River</h1>${`<p>${LINE.repeat(6)}</p>`.repeat(6)}
      <script>alert(1)</script></article><footer>Cookies</footer>`),
    '/facts': html(`<table>${'<tr><td>Length</td><td>46.7 miles</td></tr>'.repeat(20)}</table>`),
    '/text': (_, response) =>
      response.writeHead(200, { 'content-type': 'text/plain' }).end(LINE.repeat(9)),
    '/latin': (_, response) =>
      response
        .writeHead(200, { 'content-type': 'text/html; charset=iso-8859-1' })
        .end(
          Buffer.from(
            `<html><body><p>${'Café in Zürich. '.repeat(20)}</p></body></html>`,
            'latin1',
          ),
        ),
    '/app': html('<div id="root"></div>'),
    '/login': (_, response) => response.writeHead(403).end(),
    '/broken': (_, response) => response.writeHead(500).end(),
    '/image': (_, response) => response.writeHead(200, { 'content-type': 'image/png' }).end('x'),
    '/pdf': (_, response) =>
      response.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF-1.7 not really'),
    '/slow': () => {},
    '/circle': (_, response) => response.writeHead(302, { location: '/circle' }).end(),
    '/endless': (_, response) => {
      response.writeHead(200, { 'content-type': 'text/html' });
      // Stops by itself when the reader hangs up.
      pipeline(Readable.from(endless()), response, () => {});
    },
  });
  const read = createReader(download, nobody);

  test('keeps the article and leaves out the rest', async () => {
    const page = (await read(`${home}/river`)) as Extract<Page, { state: 'read' }>;
    expect(page.state).toBe('read');
    expect(page.title).toBe('A river');
    expect(page.text).toContain('Farmington River');
    expect(page.text).not.toMatch(/alert|Cookies/);
  });

  test('keeps cells and rows of tables apart', async () => {
    expect(await read(`${home}/facts`)).toMatchObject({
      state: 'read',
      text: expect.stringContaining('Length 46.7 miles\nLength'),
    });
  });

  test('understands plain text and old alphabets', async () => {
    expect(await read(`${home}/text`)).toMatchObject({ state: 'read' });
    expect(await read(`${home}/latin`)).toMatchObject({
      text: expect.stringContaining('Café in Zürich'),
    });
  });

  test.each([
    ['/app', 'empty'],
    ['/login', 'refused'],
    ['/broken', 'unreachable'],
    ['/image', 'format'],
    ['/pdf', 'format'],
    ['/slow', 'slow'],
    ['/circle', 'unreachable'],
    ['/endless', 'large'],
  ])('says why %s could not be read', async (path, reason) => {
    expect(await read(home + path)).toEqual({ state: 'closed', url: home + path, reason });
  });
});

describe('a page that is missing', async () => {
  const home = await site({ '/copy': html(`<p>${LINE.repeat(9)}</p>`) });
  const url = `${home}/gone`;

  test('was never there, when the archive does not know it', async () => {
    expect(await createReader(download, nobody)(url)).toEqual({
      state: 'missing',
      url,
      never: true,
    });
  });

  test('is read from its copy', async () => {
    const read = createReader(download, async () => ({ url: `${home}/copy`, date: '2023-04-05' }));
    expect(await read(url)).toMatchObject({ state: 'read', url, copyFrom: '2023-04-05' });
  });

  test('was once there, even if the copy cannot be read', async () => {
    const read = createReader(download, async () => ({ url: `${home}/no`, date: '2023-04-05' }));
    expect(await read(url)).toEqual({ state: 'missing', url, never: false });
  });

  test('stays unknown when the archive does not answer', async () => {
    const read = createReader(download, () => Promise.reject(new Error('slow')));
    expect(await read(url)).toEqual({ state: 'missing', url, never: null });
  });
});

test('the archive is asked for the newest good copy', async () => {
  const answer = (rows: unknown) =>
    vi.fn(async (url: string) => ({
      url,
      type: '',
      body: new TextEncoder().encode(JSON.stringify(rows)),
    }));
  const known = answer([
    ['timestamp', 'original'],
    ['20230405060708', 'https://a.org/x'],
  ]);
  expect(await createArchive(known)('https://a.org/x?y=1&z=2')).toEqual({
    url: 'https://web.archive.org/web/20230405060708id_/https://a.org/x',
    date: '2023-04-05',
  });
  expect(known.mock.calls[0]?.[0]).toContain('url=https%3A%2F%2Fa.org%2Fx%3Fy%3D1%26z%3D2');
  expect(await createArchive(answer([]))('https://a.org/x')).toBeNull();
});

test('a page is opened once, and forgotten when many others came', async () => {
  const open = vi.fn(
    async (url: string): Promise<Page> => ({ state: 'missing', url, never: true }),
  );
  const read = withMemory(open, 2);
  await Promise.all([read('a'), read('a')]);
  expect(open).toHaveBeenCalledTimes(1);
  await read('b');
  await read('c');
  await read('a');
  expect(open).toHaveBeenCalledTimes(4);
});

describe('the server', () => {
  const page: Page = { state: 'read', url: 'https://a.org', title: 'A', text: 'Text' };
  const post = async (payload: object, requestsPerMinute = 50, read = async () => page) => {
    const app = await createApp({ read, requestsPerMinute });
    return app.inject({ method: 'POST', url: '/api/pages', payload });
  };

  test('answers with the page', async () => {
    const answer = await post({ url: 'https://a.org' });
    expect(answer.statusCode).toBe(200);
    expect(answer.json()).toEqual(page);
    expect(answer.headers['cache-control']).toBe('no-store');
  });

  test.each([{}, { url: 5 }, { url: 'ftp://a.org' }, { url: 'https://a.org', more: 1 }])(
    'refuses %j',
    async (payload) => {
      expect((await post(payload)).statusCode).toBe(400);
    },
  );

  test('does not tell what broke inside', async () => {
    const answer = await post({ url: 'https://a.org' }, 50, () =>
      Promise.reject(new Error('secret')),
    );
    expect(answer.statusCode).toBe(500);
    expect(answer.body).not.toContain('secret');
  });

  test('has a limit for each visitor', async () => {
    const app = await createApp({ read: async () => page, requestsPerMinute: 2 });
    const send = () =>
      app.inject({ method: 'POST', url: '/api/pages', payload: { url: 'https://a.org' } });
    expect([
      (await send()).statusCode,
      (await send()).statusCode,
      (await send()).statusCode,
    ]).toEqual([200, 200, 429]);
  });
});
