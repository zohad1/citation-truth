import { useEffect } from 'react';
import styles from './App.module.css';
import Check from './features/check/Check.tsx';
import { EXAMPLES } from './features/start/examples.ts';
import Start from './features/start/Start.tsx';
import { useSession } from './features/store.ts';

export default function App() {
  const work = useSession((session) => session.work);

  useEffect(() => {
    const go = () => {
      const { openExample, home } = useSession.getState();
      const id = location.hash.slice(1);
      if (EXAMPLES.some((example) => example.id === id)) void openExample(id);
      else home();
    };
    go();
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);

  return (
    <div className={styles.page}>
      {work ? <Check work={work} /> : <Start />}
      <footer className={styles.footer}>
        <p>
          Your text stays on your device. Our server only gets the addresses of the cited pages, and
          forgets them after ten minutes.
        </p>
        <a href="https://github.com/zohad1/citation-truth">Source code and method</a>
      </footer>
    </div>
  );
}
