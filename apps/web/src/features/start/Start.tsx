import Card from '../card/Card.tsx';
import { MOST_SOURCES, useSession } from '../store.ts';
import { EXAMPLES } from './examples.ts';
import styles from './Start.module.css';

const PROBLEM = {
  links: 'There are no links in this text. Ask your assistant to add a link to every claim.',
  long: `This is too long. The limit is ${MOST_SOURCES} sources and about 10,000 words.`,
};

export default function Start() {
  const { draft, problem, hasFailed, setDraft, check } = useSession();
  return (
    <main className={styles.start}>
      <div className={styles.title}>
        <h1>
          Pull the <em>thread.</em>
        </h1>
        <svg viewBox="0 0 600 90" aria-hidden="true">
          <path d="M4 20C90 78 190 84 270 44C316 20 350 4 368 26C388 52 338 74 330 48C322 18 420 10 596 62" />
        </svg>
        <p>AI answers come with links. Pull one, and see whether the page really says it.</p>
      </div>

      <form
        className={styles.cloth}
        onSubmit={(event) => {
          event.preventDefault();
          check();
        }}
      >
        <label htmlFor="answer">Paste an answer, with its links</label>
        <textarea
          id="answer"
          value={draft}
          spellCheck={false}
          aria-describedby={problem ? 'problem' : undefined}
          onChange={(event) => setDraft(event.target.value)}
        />
        {problem && (
          <p id="problem" role="alert">
            {PROBLEM[problem]}
          </p>
        )}
        <button type="submit" className="button" disabled={!draft.trim()}>
          Check the links
        </button>
      </form>

      <section className={styles.examples} aria-labelledby="examples">
        <h2 id="examples">Or start with one of these</h2>
        {hasFailed && <p role="alert">This example could not be loaded. Please try again.</p>}
        <ul>
          {EXAMPLES.map(({ id, title, from, colour }) => (
            <li key={id}>
              <a href={`#${id}`}>
                <Card colour={colour} title={<strong>{title}</strong>}>
                  <span className={styles.from}>{from}</span>
                </Card>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
