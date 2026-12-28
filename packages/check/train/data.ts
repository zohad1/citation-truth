import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/**
 * Citations of four AI search engines, each judged by a person.
 * Liu, Zhang and Liang (2023), "Evaluating Verifiability in Generative Search Engines", MIT licence.
 */
const HOME =
  'https://github.com/nelson-liu/evaluating-verifiability-in-generative-search-engines/raw/main/verifiability_judgments';
const CACHE = new URL('../../../.cache/judgements/', import.meta.url);

export interface Row {
  statement: string;
  source_text: string;
  source_url: string;
  source_title: string | null;
  source_content_title: string | null;
  source_localized_evidence: string | null;
  source_supports_statement: 'complete_support' | 'partial_support' | 'no_support';
}

export async function rows(part: 'train' | 'dev' | 'test'): Promise<Row[]> {
  const name = `verifiability_judgments_${part}.jsonl.gz`;
  const file = new URL(name, CACHE);
  if (!existsSync(file)) {
    mkdirSync(CACHE, { recursive: true });
    const response = await fetch(`${HOME}/${name}`);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    writeFileSync(file, new Uint8Array(await response.arrayBuffer()));
  }
  return gunzipSync(readFileSync(file))
    .toString('utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

export const claimOf = (row: Row) => row.statement.replace(/\*\*|\[\d+\]/g, '').trim();
