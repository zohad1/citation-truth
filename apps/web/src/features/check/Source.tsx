import { words } from '@citation-truth/check';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { colourOf, hostOf, MEANING, REASON } from '../../lib/words.ts';
import Card from '../card/Card.tsx';
import { resultOf, useSession } from '../store.ts';
import type { Work } from './Check.tsx';
import styles from './Source.module.css';

const PEOPLE = { holds: 'fully supported', loose: 'partly supported', off: 'not supported' };

/** Words of the claim are marked in the passage, so that it can be compared at a glance. */
function Passage({ text, claim }: { text: string; claim: string }) {
  const wanted = new Set(words(claim));
  let at = 0;
  return (
    <blockquote>
      {text.split(/([\p{L}\p{N}]+)/u).map((piece) => {
        const key = at;
        at += piece.length;
        return words(piece).some((word) => wanted.has(word)) ? (
          <mark key={key}>{piece}</mark>
        ) : (
          piece
        );
      })}
    </blockquote>
  );
}

function PasteText({ source }: { source: number }) {
  const setText = useSession((session) => session.setText);
  const [text, setOwn] = useState('');
  const save = (event: FormEvent) => {
    event.preventDefault();
    setText(source, text);
  };
  return (
    <form className={styles.paste} onSubmit={save}>
      <label>
        Open it yourself and paste its text here
        <textarea value={text} onChange={(event) => setOwn(event.target.value)} />
      </label>
      <button type="submit" className="button" disabled={text.trim().length < 40}>
        Use this text
      </button>
    </form>
  );
}

export default function Source({ work, source }: { work: Work; source: number }) {
  const { url, title } = work.sources[source] as Work['sources'][number];
  const page = work.pages[source];
  const active = work.links.find(({ key }) => key === work.active && key.endsWith(`-${source}`));
  const result = active && resultOf(work, active);
  const said = active && work.example?.people?.[work.links.indexOf(active)];
  const item = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!active?.key) return;
    // On a phone the card lies over the text, so the claim has to move up. Elsewhere, the card moves.
    const isOver = matchMedia('(max-width: 900px)').matches;
    const target = isOver ? document.querySelector(`[data-knob="${active.key}"]`) : item.current;
    target?.scrollIntoView({ block: isOver ? 'end' : 'nearest', behavior: 'smooth' });
  }, [active?.key]);

  const name = (page?.state === 'read' && page.title) || title || hostOf(url);
  return (
    <li ref={item} className={styles.source} data-active={Boolean(active)}>
      <Card
        colour={colourOf(source)}
        isOpen={Boolean(active)}
        title={
          <div className={styles.head}>
            <span className={styles.hole} data-hole={source} />
            <div>
              <a href={url} target="_blank" rel="noreferrer">
                {name}
              </a>
              <span>
                {source + 1} · {hostOf(url)}
              </span>
            </div>
          </div>
        }
      >
        {active && result && (
          <div className={styles.paper} role="status">
            <h2>{result.opinion ? 'Claude says:' : MEANING[result.state]}</h2>
            {result.opinion && <p>{result.opinion.why}</p>}
            {page?.state === 'closed' && (
              <>
                <p>{REASON[page.reason]}</p>
                <PasteText source={source} />
              </>
            )}
            {page?.state === 'missing' && (
              <p>
                {page.never === true &&
                  'The Internet Archive has never seen it either. It may have been invented.'}
                {page.never === false && 'It once did: the Internet Archive has seen it.'}
                {page.never === null &&
                  'The Internet Archive did not answer, so it may have moved.'}
              </p>
            )}
            {result.passage && <Passage text={result.passage} claim={active.claim} />}
            {!result.opinion && result.missing && result.missing.length > 0 && (
              <p>
                Nowhere on the page: <strong>{result.missing.join(', ')}</strong>
              </p>
            )}
            {page?.state === 'read' && page.copyFrom && (
              <p>The page is gone. This is a copy of the Internet Archive from {page.copyFrom}.</p>
            )}
            {said && (
              <p className={styles.said}>
                A person who read this page in 2023 said: <strong>{PEOPLE[said]}</strong>
              </p>
            )}
          </div>
        )}
      </Card>
    </li>
  );
}
