import { COLOURS } from '../../lib/words.ts';

export const EXAMPLES = [
  { id: 'chess', title: 'Why is the bishop the best piece after the queen?', from: 'Neeva, 2023' },
  { id: 'sleep', title: 'How does the brain choose how long to sleep?', from: 'Bing Chat, 2023' },
  { id: 'congress', title: 'What do congressional staff do?', from: 'Neeva, 2023' },
  { id: 'k2', title: 'How high is K2, and who climbed it first?', from: 'Written for this site' },
].map((example, i) => ({ ...example, colour: COLOURS[i] as string }));
