/** Threads that hang, hold or fall. A thread is a chain of points with a fixed length. */

export interface Spot {
  x: number;
  y: number;
}

const POINTS = 16;
const GRAVITY = 0.42;
const AIR = 0.93;
const PASSES = 14;
/** How much of a thread that came off still hangs from the cloth. */
const REST = 120;

export type Tie = 'slack' | 'taut' | 'loose' | 'cut';
const LENGTH = { slack: 1.05, taut: 0.99, loose: 1.22 };

export class Rope {
  private readonly points: (Spot & { oldX: number; oldY: number })[];
  private length: number;
  private tie: Tie = 'slack';

  constructor(from: Spot, to: Spot) {
    this.length = Math.hypot(to.x - from.x, to.y - from.y) * LENGTH.slack;
    this.points = Array.from({ length: POINTS }, (_, i) => {
      const share = i / (POINTS - 1);
      const x = from.x + (to.x - from.x) * share;
      const y = from.y + (to.y - from.y) * share + Math.sin(share * Math.PI) * 14;
      return { x, y, oldX: x, oldY: y };
    });
  }

  setTie(tie: Tie) {
    if (tie === this.tie) return;
    this.tie = tie;
    // A tug: the middle jumps, and the rest follows.
    const jump = { slack: 0, taut: -26, loose: 8, cut: -12 }[tie];
    for (const [i, point] of this.points.entries()) {
      point.oldY -= jump * Math.sin((i / (POINTS - 1)) * Math.PI);
    }
  }

  /** Moves on by one frame, and returns how far the fastest point went. */
  step(from: Spot, to: Spot): number {
    const { points, tie } = this;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const goal = tie === 'cut' ? REST : distance * LENGTH[tie];
    this.length += (goal - this.length) * 0.12;
    const part = this.length / (POINTS - 1);

    let fastest = Math.abs(goal - this.length) > 0.5 ? 1 : 0;
    for (const point of points) {
      const dx = (point.x - point.oldX) * AIR;
      const dy = (point.y - point.oldY) * AIR;
      point.oldX = point.x;
      point.oldY = point.y;
      point.x += dx;
      // A thread under tension hardly sags.
      point.y += dy + (tie === 'taut' ? GRAVITY / 12 : GRAVITY);
    }
    for (let pass = 0; pass < PASSES; pass++) {
      Object.assign(points[0] as Spot, from);
      if (tie !== 'cut') Object.assign(points[POINTS - 1] as Spot, to);
      for (let i = 1; i < POINTS; i++) {
        const a = points[i - 1] as Spot;
        const b = points[i] as Spot;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const now = Math.hypot(dx, dy) || 0.001;
        const move = (now - part) / now / 2;
        a.x += dx * move;
        a.y += dy * move;
        b.x -= dx * move;
        b.y -= dy * move;
      }
    }
    Object.assign(points[0] as Spot, from);
    if (tie !== 'cut') Object.assign(points[POINTS - 1] as Spot, to);
    for (const { x, y, oldX, oldY } of points) {
      fastest = Math.max(fastest, Math.abs(x - oldX), Math.abs(y - oldY));
    }
    return fastest;
  }

  /** A soft line for an SVG path. */
  path(): string {
    const at = (i: number) => this.points[i] as Spot;
    let path = `M${at(0).x.toFixed(1)} ${at(0).y.toFixed(1)}`;
    for (let i = 1; i < POINTS - 1; i++) {
      const [a, b] = [at(i), at(i + 1)];
      const end = i === POINTS - 2 ? b : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      path += `Q${a.x.toFixed(1)} ${a.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
    }
    return path;
  }
}
