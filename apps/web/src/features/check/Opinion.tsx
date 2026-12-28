import { type FormEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { each } from '../../lib/api.ts';
import { askClaude, highestCost, type Opinion as Said } from '../../lib/claude.ts';
import { useSession } from '../store.ts';
import type { Work } from './Check.tsx';
import styles from './Opinion.module.css';

interface Props {
  work: Work;
  dialog: RefObject<HTMLDialogElement | null>;
}

/** A second opinion from Claude, which understands meaning. The visitor brings the key. */
export default function Opinion({ work, dialog }: Props) {
  const addOpinions = useSession((session) => session.addOpinions);
  const [key, setKey] = useState('');
  const [message, setMessage] = useState('');
  const running = useRef<AbortController | null>(null);
  const [isAsking, setAsking] = useState(false);
  useEffect(() => () => running.current?.abort(), []);

  const jobs = work.pages.flatMap((page, source) => {
    const links = work.links.filter((link) => link.source === source);
    return page?.state === 'read' && links.length > 0 ? [{ text: page.text, links }] : [];
  });
  const cost = jobs.reduce(
    (sum, { text, links }) =>
      sum +
      highestCost(
        text,
        links.map(({ claim }) => claim),
      ),
    0,
  );

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    const control = new AbortController();
    running.current = control;
    setAsking(true);
    setMessage('');
    let dropped = 0;
    try {
      await each(jobs, async ({ text, links }) => {
        const claims = links.map(({ claim }) => claim);
        const said = await askClaude(text, claims, key.trim(), control.signal);
        const good = links.flatMap((link, i) => {
          const opinion = said[i];
          if (!opinion) dropped += 1;
          return opinion ? [[link.key, opinion] as [string, Said]] : [];
        });
        addOpinions(Object.fromEntries(good));
      });
      if (dropped === 0) dialog.current?.close();
      else
        setMessage(`${dropped} opinions were dropped, because their quotes are not on the page.`);
    } catch (error) {
      control.abort();
      setMessage(error instanceof Error ? error.message : 'Something went wrong.');
    }
    setAsking(false);
  };

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="ask">
      <form onSubmit={ask}>
        <h2 id="ask">A second opinion</h2>
        <p>
          Claude understands meaning, so it can notice a twisted sentence. It needs your own
          Anthropic key. The claims and the text of the pages go from your browser to Anthropic. The
          key is forgotten when you close this tab.
        </p>
        <label>
          Your Anthropic API key
          <input
            type="password"
            autoComplete="off"
            value={key}
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
        <p>
          {jobs.length} {jobs.length === 1 ? 'page' : 'pages'}, at most ${cost.toFixed(2)}
        </p>
        {message && <p role="alert">{message}</p>}
        <div>
          <button
            type="submit"
            className="button"
            disabled={isAsking || !key.trim() || !jobs.length}
          >
            {isAsking ? 'Claude is reading…' : 'Ask Claude'}
          </button>
          <button
            type="button"
            className="button"
            data-plain
            onClick={() => {
              running.current?.abort();
              dialog.current?.close();
            }}
          >
            Close
          </button>
        </div>
      </form>
    </dialog>
  );
}
