import { useRef, useState } from 'react';
import { report } from '../../lib/report.ts';
import { resultOf, useSession } from '../store.ts';
import type { Work } from './Check.tsx';
import Opinion from './Opinion.tsx';
import styles from './Summary.module.css';

const COUNTS = [
  ['holds', 'hold'],
  ['loose', 'loose'],
  ['off', 'came off'],
  ['missing', 'without a page'],
  ['closed', 'could not be opened'],
  ['opening', 'still opening'],
] as const;

export default function Summary({ work }: { work: Work }) {
  const pullAll = useSession((session) => session.pullAll);
  const [isCopied, setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { links, pulled } = work;

  const states = links
    .filter(({ key }) => pulled.includes(key))
    .map((link) => resultOf(work, link).state);
  const counts = COUNTS.flatMap(([state, word]) => {
    const count = states.filter((s) => s === state).length;
    return count > 0 ? [`${count} ${word}`] : [];
  });
  const isDone = pulled.length === links.length;

  const copy = async () => {
    await navigator.clipboard.writeText(report(work));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={styles.summary}>
      <a href="#start">Check another answer</a>
      <p className={styles.counts} aria-live="polite">
        {counts.length > 0
          ? `${pulled.length} of ${links.length} pulled: ${counts.join(', ')}`
          : `${links.length} ${links.length === 1 ? 'thread' : 'threads'} to pull. Click a button in the text, or drag it.`}
      </p>
      <div className={styles.actions}>
        {isDone ? (
          <>
            <button type="button" className="button" data-plain onClick={copy}>
              {isCopied ? 'Copied' : 'Copy the result'}
            </button>
            <button type="button" className="button" onClick={() => dialog.current?.showModal()}>
              Ask Claude too
            </button>
          </>
        ) : (
          <button type="button" className="button" onClick={pullAll}>
            Pull all
          </button>
        )}
      </div>
      <Opinion work={work} dialog={dialog} />
    </div>
  );
}
