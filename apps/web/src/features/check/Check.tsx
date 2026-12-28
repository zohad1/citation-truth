import type { useSession } from '../store.ts';
import styles from './Check.module.css';
import Cloth from './Cloth.tsx';
import Source from './Source.tsx';
import Summary from './Summary.tsx';
import Threads from './Threads.tsx';

export type Work = NonNullable<ReturnType<typeof useSession.getState>['work']>;

export default function Check({ work }: { work: Work }) {
  return (
    <main className={styles.check}>
      <Summary work={work} />
      <div className={styles.stage}>
        <Threads />
        <Cloth work={work} />
        <ol className={styles.sources} aria-label="Sources">
          {work.sources.map((source, i) => (
            <Source key={source.url} work={work} source={i} />
          ))}
        </ol>
      </div>
    </main>
  );
}
