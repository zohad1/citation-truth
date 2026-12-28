import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { extractText, getDocumentProxy } from 'unpdf';
import { type Download, Unread } from './download.ts';

const LONGEST = 200_000;
/** Less text than this is a menu, a cookie notice or a page that needs a browser. */
const SHORTEST = 200;
const PDF_PAGES = 80;

export interface Extract {
  title: string;
  text: string;
}

const tidy = (text: string) =>
  text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

function decode({ type, body }: Download): string {
  const start = new TextDecoder('latin1').decode(body.subarray(0, 2048));
  const name =
    /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /charset=["']?([\w-]+)/i.exec(start)?.[1];
  try {
    return new TextDecoder(name ?? 'utf-8').decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

const BLOCKS = 'p,li,h1,h2,h3,h4,h5,h6,tr,div,section,article,blockquote,pre,dt,dd,figcaption,br';

/** Not part of the text. The last two are footnote marks and edit links of Wikipedia. */
const JUNK = 'script,style,noscript,template,svg,sup.reference,.mw-editsection';

/** Text with a line for each block. Otherwise the cells and paragraphs would run together. */
function textOf(html: string): string {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  for (const block of document.querySelectorAll(BLOCKS)) block.append('\n');
  for (const cell of document.querySelectorAll('td,th')) cell.append(' ');
  return tidy(document.body.textContent ?? '');
}

function fromHtml(html: string): Extract {
  const { document } = parseHTML(html);
  const title = tidy(document.title ?? '');
  for (const junk of document.querySelectorAll(JUNK)) junk.remove();
  const whole = document.body?.innerHTML ?? '';
  // The library changes the document, so the whole page was copied before.
  const article = new Readability(document as unknown as Document).parse();
  const text = textOf(article?.content ?? '');
  const all = textOf(whole);
  // Pages of short facts and tables look like menus to the library. Then everything is used.
  const isGood = text.length > 1500 || text.length > all.length * 0.4;
  return { title: tidy(article?.title ?? '') || title, text: isGood ? text : all };
}

async function fromPdf(body: Uint8Array<ArrayBuffer>): Promise<Extract> {
  const pdf = await getDocumentProxy(body);
  if (pdf.numPages > PDF_PAGES) throw new Unread('large');
  const { text } = await extractText(pdf, { mergePages: false });
  const { info } = await pdf.getMetadata();
  const title = String((info as { Title?: unknown }).Title ?? '');
  // Words that were cut at the end of a line are joined again.
  return { title, text: tidy(text.join('\n').replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2')) };
}

export async function extract(download: Download): Promise<Extract> {
  const { type, body } = download;
  const isPdf = type.includes('pdf') || String.fromCharCode(...body.subarray(0, 5)) === '%PDF-';
  let result: Extract;
  if (isPdf) {
    result = await fromPdf(body).catch((error) => {
      throw error instanceof Unread ? error : new Unread('format');
    });
  } else if (/html|xml/.test(type) || type === '') {
    result = fromHtml(decode(download));
  } else if (type.startsWith('text/')) {
    result = { title: '', text: tidy(decode(download)) };
  } else {
    throw new Unread('format');
  }
  if (result.text.length < SHORTEST) throw new Unread('empty');
  return { title: result.title.slice(0, 300), text: result.text.slice(0, LONGEST) };
}
