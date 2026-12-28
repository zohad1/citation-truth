import type { PointerEvent } from 'react';
import { colourOf, VERDICT } from '../../lib/words.ts';
import { type Link, resultOf, useSession } from '../store.ts';
import type { Work } from './Check.tsx';
import styles from './Cloth.module.css';
import { grabbed, wakeThreads } from './Threads.tsx';

/** How far a thread must be drawn before it counts as pulled. */
const TUG = 18;

function Knob({ link, work }: { link: Link; work: Work }) {
  const pull = useSession((session) => session.pull);
  const { key, source, claim } = link;
  const isPulled = work.pulled.includes(key);
  const state = isPulled ? resultOf(work, link).state : null;

  const grab = (start: PointerEvent<HTMLButtonElement>) => {
    if (start.pointerType === 'touch') return;
    const move = (event: globalThis.PointerEvent) => {
      const far = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY);
      if (far < 4) return;
      grabbed.key = key;
      grabbed.at = { x: event.clientX, y: event.clientY };
      wakeThreads();
      if (far > TUG && useSession.getState().work?.active !== key) pull(key);
    };
    const end = () => {
      grabbed.key = null;
      wakeThreads();
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };

  return (
    <span className={styles.tie}>
      <button
        type="button"
        className={styles.knob}
        style={{ background: colourOf(source) }}
        data-knob={key}
        aria-pressed={work.active === key}
        aria-label={`Pull thread ${source + 1}: ${claim}`}
        onPointerDown={grab}
        onClick={() => pull(key)}
      >
        {source + 1}
      </button>
      {state && (
        <span className={styles.verdict} data-state={state}>
          {VERDICT[state]}
        </span>
      )}
    </span>
  );
}

const ORDER = ['off', 'missing', 'loose', 'opening', 'closed', 'holds'] as const;

/** The answer. Claims are sewn on: stitches show whether they hold. */
export default function Cloth({ work }: { work: Work }) {
  const { example, paragraphs, links } = work;
  let number = -1;
  return (
    <article className={styles.cloth}>
      {example ? (
        <>
          <h1>{example.question}</h1>
          <p className={styles.credit}>
            {example.engine
              ? `Answer of ${example.engine}, an AI search engine, in ${example.year}`
              : 'Written for this site, with mistakes planted in it'}
          </p>
        </>
      ) : (
        <h1>Your answer</h1>
      )}
      {paragraphs.map((claims) => (
        <p key={claims[0]?.text} className={styles.text}>
          {claims.map(({ text }) => {
            number += 1;
            const start = `${number}-`;
            const own = links.filter(({ key }) => key.startsWith(start));
            const states = own
              .filter(({ key }) => work.pulled.includes(key))
              .map((link) => resultOf(work, link).state);
            // One good source is enough for a claim.
            const best = ORDER.findLast((state) => states.includes(state));
            const sewn = {
              className: styles.sewn,
              'data-state': own.length === 0 ? 'bare' : (best ?? 'new'),
              'data-active': own.some(({ key }) => key === work.active),
            };
            // The last word stays on one line with its buttons.
            const cut = own.length > 0 ? text.lastIndexOf(' ') + 1 : text.length;
            return (
              <span key={start}>
                <span {...sewn}>{text.slice(0, cut)}</span>
                {own.length > 0 && (
                  <span className={styles.end}>
                    <span {...sewn}>{text.slice(cut)}</span>
                    {own.map((link) => (
                      <Knob key={link.key} link={link} work={work} />
                    ))}
                  </span>
                )}{' '}
              </span>
            );
          })}
        </p>
      ))}
      {links.length > 0 && paragraphs.flat().some(({ sources }) => sources.length === 0) && (
        <p className={styles.bare}>
          <span className={styles.sewn} data-state="bare">
            Grey sentences
          </span>{' '}
          have no link at all.
        </p>
      )}
      {work.pulled.length > 0 && (
        <p className={styles.note}>
          This compares words, not meaning. In a test with 1,097 links that people had judged, it
          caught 77% of those without support, and let 73% of the good ones hold. Read the passage
          before you decide.
        </p>
      )}
    </article>
  );
}
