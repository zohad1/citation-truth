/**
 * node packages/check/train/examples.ts   writes the ready-made examples of the site.
 *
 * Three are real answers of AI search engines from 2023, with the texts that they cited and what a
 * person said about each link. All cited pages are free to share: Wikipedia or the US government.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Page } from '../../../apps/api/src/page.ts';
import { readAnswer } from '../src/index.ts';
import { rows } from './data.ts';

const OUT = new URL('../../../apps/web/public/examples/', import.meta.url);
const ANNOTATIONS =
  'https://github.com/nelson-liu/evaluating-verifiability-in-generative-search-engines/raw/main/human_evaluation_annotations.jsonl';
const CACHED = new URL('../../../.cache/human.jsonl', import.meta.url);

const REAL = [
  { id: 'chess', answer: '7d99b65ba95e32', engine: 'neeva', name: 'Neeva' },
  { id: 'sleep', answer: '4d0439da6254ce', engine: 'bing_chat', name: 'Bing Chat' },
  { id: 'congress', answer: 'b86d83935cd8d9', engine: 'neeva', name: 'Neeva' },
];

interface Annotated {
  id: string;
  query: string;
  response: string;
  citations: { text: string; link_target: string }[];
  annotation: {
    statement_to_annotation: Record<
      string,
      { citation_annotations: { citation_text: string; citation_supports: string }[] | null }
    >;
  };
}

const TITLES: Record<string, string> = {
  'Citation Completely Supports Statement': 'holds',
  'Citation Partially Supports Statement': 'loose',
  'Citation Provides No Support for Statement': 'off',
};

if (!existsSync(CACHED)) {
  mkdirSync(new URL('.', CACHED), { recursive: true });
  writeFileSync(CACHED, await (await fetch(ANNOTATIONS)).text());
}
const answers: Annotated[] = readFileSync(CACHED, 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line));
const pages = new Map(
  (await Promise.all((['train', 'dev', 'test'] as const).map(rows)))
    .flat()
    .map((row) => [row.source_url, row]),
);

mkdirSync(OUT, { recursive: true });
for (const { id, answer: start, engine, name } of REAL) {
  const found = answers.find((a) => a.id.startsWith(start) && a.id.endsWith(engine));
  if (!found) throw new Error(`No answer ${start}`);
  const { query, response, citations, annotation } = found;
  const links = new Map(citations.map(({ text, link_target }) => [text, link_target]));
  const list = [...links].map(([text, url]) => `${text} ${url}`).join('\n');
  const text = `${response.replace(/\s*Is there anything else.*$/s, '')}\n\nSources:\n${list}`;

  // What a person said, in the order of claims and sources of our own reading.
  const labels = Object.values(annotation.statement_to_annotation).flatMap(
    ({ citation_annotations }) =>
      (citation_annotations ?? []).map((c) => TITLES[c.citation_supports] as string),
  );
  const read = readAnswer(text);
  const links2 = read.paragraphs.flat().flatMap(({ sources }) => sources);
  if (links2.length !== labels.length)
    throw new Error(`${id}: ${links2.length} ≠ ${labels.length}`);

  const texts = read.sources.map(({ url }): Page => {
    const page = pages.get(url);
    if (!page) throw new Error(`${id}: no text of ${url}`);
    const title = page.source_title ?? page.source_content_title ?? '';
    return { state: 'read', url, title, text: page.source_text };
  });
  const example = {
    id,
    question: query,
    engine: name,
    year: 2023,
    text,
    pages: texts,
    people: labels,
  };
  writeFileSync(new URL(`${id}.json`, OUT), JSON.stringify(example));
  console.log(
    id,
    labels.join(' '),
    read.paragraphs.flat().map((claim) => claim.text),
  );
}
