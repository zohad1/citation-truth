/** npm run evaluate   compares the judge with people, on answers that it never saw in training. */
import { judge, type Verdict } from '../src/judge.ts';
import { words } from '../src/text.ts';
import { claimOf, rows } from './data.ts';

/** How often a yes scores higher than a no. 0.5 is guessing, 1 is perfect. */
function area(scores: number[], isYes: boolean[]): number {
  const yes = scores.filter((_, i) => isYes[i]);
  const no = scores.filter((_, i) => !isYes[i]);
  let wins = 0;
  for (const a of yes) for (const b of no) wins += a > b ? 1 : a === b ? 0.5 : 0;
  return wins / (yes.length * no.length);
}

const percent = (value: number) => `${(value * 100).toFixed(0)}%`;

for (const part of ['dev', 'test'] as const) {
  const all = await rows(part);
  const start = performance.now();
  const results = all.map((row) => judge(claimOf(row), row.source_text));
  const time = (performance.now() - start) / all.length;
  const labels = all.map((row) => row.source_supports_statement);
  const full = labels.map((label) => label === 'complete_support');
  const some = labels.map((label) => label !== 'no_support');
  console.log(`\n${part}: ${all.length} citations, ${time.toFixed(1)} ms each`);
  console.log(
    'area, full support:',
    area(
      results.map((r) => r.full),
      full,
    ).toFixed(3),
  );
  console.log(
    'area, any support: ',
    area(
      results.map((r) => r.some),
      some,
    ).toFixed(3),
  );

  const verdicts: Verdict[] = ['holds', 'loose', 'off'];
  for (const label of ['complete_support', 'partial_support', 'no_support']) {
    const of = results.filter((_, i) => labels[i] === label);
    const cells = verdicts.map(
      (v) => `${v} ${percent(of.filter((r) => r.verdict === v).length / of.length)}`,
    );
    console.log(label.padEnd(17), String(of.length).padStart(4), cells.join('  '));
  }

  // Does the passage that we show overlap with the evidence that a person marked?
  const marked = all.flatMap((row, i) => {
    if (!full[i] || !row.source_localized_evidence) return [];
    const shown = new Set(words((results[i] as { passage: string }).passage));
    return row.source_localized_evidence
      .split('\n')
      .map(words)
      .filter((line) => line.length > 3)
      .some((line) => line.filter((word) => shown.has(word)).length / line.length > 0.7)
      ? [1]
      : [0];
  });
  const right = marked.reduce<number>((sum, value) => sum + value, 0) / marked.length;
  console.log(`shows a passage that the person marked: ${percent(right)} of ${marked.length}`);
}
