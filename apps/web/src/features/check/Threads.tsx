import { useEffect, useRef } from 'react';
import { colourOf } from '../../lib/words.ts';
import { type Result, resultOf, useSession } from '../store.ts';
import { Rope, type Spot, type Tie } from './rope.ts';
import styles from './Threads.module.css';

const TIE: Record<Result['state'], Tie> = {
  opening: 'slack',
  closed: 'slack',
  holds: 'taut',
  loose: 'loose',
  off: 'cut',
  missing: 'cut',
};

/** Where a finger or a mouse holds the end of a thread. */
export const grabbed: { key: string | null; at: Spot } = { key: null, at: { x: 0, y: 0 } };
const WAKE = 'threads:wake';
export const wakeThreads = () => dispatchEvent(new Event(WAKE));

/** Draws the threads behind the words. They only move when something has changed. */
export default function Threads() {
  const work = useSession((session) => session.work);
  const holder = useRef<SVGSVGElement>(null);
  const ropes = useRef(new Map<string, Rope>());
  const latest = useRef(work);
  latest.current = work;

  useEffect(() => {
    const svg = holder.current;
    const stage = svg?.parentElement;
    if (!svg || !stage) return;
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    const draw = () => {
      frame = 0;
      const { current } = latest;
      if (!current) return;
      const origin = stage.getBoundingClientRect();
      const middle = (selector: string): Spot | null => {
        const box = stage.querySelector(selector)?.getBoundingClientRect();
        if (!box || box.width === 0) return null;
        return { x: box.x + box.width / 2 - origin.x, y: box.y + box.height / 2 - origin.y };
      };
      let isMoving = false;
      for (const link of current.links) {
        const lines = svg.querySelectorAll(`[data-thread="${link.key}"] path`);
        const to = middle(`[data-hole="${link.source}"]`);
        const knob = middle(`[data-knob="${link.key}"]`);
        const isPulled = current.pulled.includes(link.key);
        // On a phone only the card in use can be seen, and so only its thread.
        if (!to || !knob) {
          for (const line of lines) line.setAttribute('d', '');
          ropes.current.delete(link.key);
          continue;
        }
        const { key, at } = grabbed;
        const from = key === link.key ? { x: at.x - origin.x, y: at.y - origin.y } : knob;
        const rope = ropes.current.get(link.key) ?? new Rope(from, to);
        ropes.current.set(link.key, rope);
        rope.setTie(isPulled ? TIE[resultOf(current, link).state] : 'slack');
        let speed = rope.step(from, to);
        for (let i = 0; isCalm.matches && i < 240; i++) speed = rope.step(from, to);
        if (speed > 0.12 && !isCalm.matches) isMoving = true;
        const path = rope.path();
        for (const line of lines) line.setAttribute('d', path);
      }
      if (isMoving) frame = requestAnimationFrame(draw);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const watcher = new ResizeObserver(wake);
    watcher.observe(stage);
    addEventListener(WAKE, wake);
    addEventListener('scroll', wake, { passive: true, capture: true });
    const stop = useSession.subscribe(() => setTimeout(wake));
    wake();
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      removeEventListener(WAKE, wake);
      removeEventListener('scroll', wake, { capture: true });
      stop();
    };
  }, []);

  return (
    <svg ref={holder} className={styles.threads} aria-hidden="true">
      {work?.links.map(({ key, source }) => (
        <g key={key} data-thread={key} stroke={colourOf(source)}>
          <path className={styles.yarn} />
          <path className={styles.twist} />
        </g>
      ))}
    </svg>
  );
}
