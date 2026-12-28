import type { ReactNode } from 'react';
import styles from './Card.module.css';

const END =
  'M18 40C18 29 0 30 0 17C0 5 13 0 27 4C44 9 60 5 88 5C120 5 131 0 160 0C189 0 200 5 232 5C260 5 276 9 293 4C307 0 320 5 320 17C320 30 302 29 302 40Z';

interface Props {
  colour: string;
  title: ReactNode;
  children: ReactNode;
  /** Whether the winding is hidden behind a paper with text. */
  isOpen?: boolean;
}

/** A die-cut card with thread wound around its waist, as haberdashers used to sell it. */
export default function Card({ colour, title, children, isOpen = false }: Props) {
  return (
    <div className={styles.card} style={{ '--yarn': colour } as React.CSSProperties}>
      <svg
        className={styles.end}
        viewBox="0 0 320 40"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={END} />
      </svg>
      <div className={styles.head}>{title}</div>
      <div className={styles.waist} data-open={isOpen}>
        {children}
      </div>
      <svg
        className={styles.end}
        viewBox="0 0 320 40"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={END} transform="matrix(1 0 0 -1 0 40)" />
      </svg>
    </div>
  );
}
