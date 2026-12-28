/** npm run train   learns from 8,834 human judgements how much each clue should count. */
import { writeFileSync } from 'node:fs';
import { CLUES, findClues } from '../src/clues.ts';
import type { Weights } from '../src/judge.ts';
import { claimOf, rows } from './data.ts';

const STEPS = 4000;
const RATE = 0.5;
const SMOOTH = 1e-4;

/** Logistic regression. Both answers count the same, however often they appear. */
function learn(samples: number[][], answers: boolean[]): Weights {
  const size = CLUES.length;
  const mean = CLUES.map(
    (_, k) => samples.reduce((s, x) => s + (x[k] as number), 0) / samples.length,
  );
  const spread = CLUES.map(
    (_, k) =>
      Math.sqrt(
        samples.reduce((s, x) => s + ((x[k] as number) - (mean[k] as number)) ** 2, 0) /
          samples.length,
      ) || 1,
  );
  const data = samples.map((x) =>
    x.map((v, k) => (v - (mean[k] as number)) / (spread[k] as number)),
  );
  const yes = answers.filter(Boolean).length;
  const importance = answers.map((is) => 0.5 / (is ? yes : answers.length - yes));

  const each = new Array<number>(size).fill(0);
  let bias = 0;
  for (let step = 0; step < STEPS; step++) {
    const slope = new Array<number>(size).fill(0);
    let slopeOfBias = 0;
    data.forEach((x, i) => {
      const sum = x.reduce((s, v, k) => s + v * (each[k] as number), bias);
      const error = (1 / (1 + Math.exp(-sum)) - Number(answers[i])) * (importance[i] as number);
      for (let k = 0; k < size; k++) slope[k] = (slope[k] as number) + error * (x[k] as number);
      slopeOfBias += error;
    });
    for (let k = 0; k < size; k++) {
      each[k] = (each[k] as number) - RATE * ((slope[k] as number) + SMOOTH * (each[k] as number));
    }
    bias -= RATE * slopeOfBias;
  }

  // Back to the units of the clues, so that the judge needs no means.
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const plain = each.map((weight, k) => weight / (spread[k] as number));
  return {
    bias: round(plain.reduce((sum, weight, k) => sum - weight * (mean[k] as number), bias)),
    each: plain.map(round),
  };
}

const train = await rows('train');
const samples = train.map((row) => findClues(claimOf(row), row.source_text).values);
const labels = train.map((row) => row.source_supports_statement);
const weights = {
  full: learn(
    samples,
    labels.map((label) => label === 'complete_support'),
  ),
  some: learn(
    samples,
    labels.map((label) => label !== 'no_support'),
  ),
};
writeFileSync(
  new URL('../src/weights.json', import.meta.url),
  `${JSON.stringify(weights, null, 2)}\n`,
);
CLUES.forEach((clue, k) => {
  console.log(clue.padEnd(38), weights.full.each[k], weights.some.each[k]);
});
