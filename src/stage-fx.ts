import { length, maxBallSpeed, pockets, radius, width, type Ball } from './physics';
import { alpha, radial } from './stage-canvas';

type Snapshot = { x: number; z: number; vx: number; vz: number; pocketed: boolean };
export type Impact = { kind: 'cue' | 'ball' | 'rail'; x: number; z: number; nx: number; nz: number; strength: number; a: number; b?: number };

/**
 * Finds what the balls hit between two frames from nothing but their positions and speeds. The table
 * is drawn from the live game, from a replay and from an online host's messages, and only the first
 * of those knows its own contacts; reading them here gives all three the same sparks.
 */
export function readImpacts(before: readonly Snapshot[], after: readonly Snapshot[], dt: number): Impact[] {
  if (before.length !== after.length || dt <= 0 || dt > 0.12) return [];
  const kicked: { index: number; dvx: number; dvz: number; change: number }[] = [];
  for (let i = 0; i < after.length; i++) {
    const was = before[i], is = after[i];
    if (was.pocketed || is.pocketed) continue;
    // A ball that was picked up and put down elsewhere has not hit anything.
    if (Math.hypot(is.x - was.x, is.z - was.z) > maxBallSpeed * dt + 0.03) continue;
    const dvx = is.vx - was.vx, dvz = is.vz - was.vz, change = Math.hypot(dvx, dvz);
    // Cloth alone slows a ball by about 2 m/s each second.
    if (change > 0.14 + 2.4 * dt) kicked.push({ index: i, dvx, dvz, change });
  }
  const impacts: Impact[] = [];
  const used = new Set<number>();
  for (const first of kicked) {
    if (used.has(first.index)) continue;
    const a = after[first.index];
    const speedA = Math.hypot(before[first.index].vx, before[first.index].vz);
    let partner: typeof kicked[number] | undefined, nearest = Infinity;
    for (const other of kicked) {
      if (other === first || used.has(other.index)) continue;
      const b = after[other.index];
      const gap = Math.hypot(b.x - a.x, b.z - a.z) - 2 * radius;
      const reach = (first.change + other.change + speedA) * dt + 0.012;
      if (gap < reach && gap < nearest) { nearest = gap; partner = other; }
    }
    if (partner) {
      const b = after[partner.index], apart = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      used.add(first.index);
      used.add(partner.index);
      impacts.push({ kind: 'ball', a: first.index, b: partner.index, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
        nx: (b.x - a.x) / apart, nz: (b.z - a.z) / apart, strength: Math.max(first.change, partner.change) });
      continue;
    }
    used.add(first.index);
    const nx = first.dvx / first.change, nz = first.dvz / first.change;
    if (first.index === 0 && speedA < 0.02) {
      impacts.push({ kind: 'cue', a: 0, x: before[0].x - nx * radius, z: before[0].z - nz * radius, nx, nz, strength: first.change });
    } else if (Math.abs(a.x) > width / 2 - radius - 0.08 || Math.abs(a.z) > length / 2 - radius - 0.08) {
      impacts.push({ kind: 'rail', a: first.index, x: a.x - nx * radius, z: a.z - nz * radius, nx, nz, strength: first.change });
    }
  }
  return impacts;
}

export type FxStyle = {
  look: 'lit' | 'toon' | 'neon';
  /** Outline of the toon shapes. */
  line: string;
  accent: string;
  cloth: string;
};
type Particle = {
  shape: 'spark' | 'puff' | 'shard' | 'ring' | 'star' | 'flash' | 'pow' | 'bolt';
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; size: number; grow: number;
  color: string; turn: number; spin: number; drag: number;
};
export type Burst = 'thunder' | 'shockwave' | 'bomb' | 'magnet' | 'pot';
const maxParticles = 260;

/** Sparks, dust, rings, trails and the shake of the table. All in table metres, y down. */
export class StageEffects {
  /** Reduced motion: nothing flies, nothing shakes. */
  calm = false;
  /** Low graphics keeps the rings and drops the clouds of particles. */
  rich = true;
  private particles: Particle[] = [];
  private trails: { x: number; y: number; at: number }[][] = [];
  private last: Snapshot[] = [];
  private lastAt = -1;
  private jolt = 0;
  private joltAge = 0;
  constructor(private style: FxStyle, private random: () => number = Math.random) {}

  get active() { return this.particles.length > 0 || this.jolt > 0.02 || this.trails.some(trail => trail.length > 1); }
  setStyle(style: FxStyle) { this.style = style; }
  clear() { this.particles = []; this.trails = []; this.last = []; this.jolt = 0; }

  /** Reads one drawn frame: `now` is in seconds of real time. */
  observe(balls: readonly Ball[], now: number, colorOf: (index: number) => string) {
    const dt = this.lastAt < 0 ? 0 : now - this.lastAt;
    this.advance(Math.min(dt, 0.05));
    if (!this.calm && this.last.length === balls.length) {
      for (const impact of readImpacts(this.last, balls, dt)) this.hit(impact, colorOf);
      balls.forEach((ball, i) => {
        if (ball.pocketed && !this.last[i].pocketed && dt < 0.12) this.pot(ball, i, colorOf(i));
      });
    }
    this.follow(balls, now);
    this.last = balls.map(({ x, z, vx, vz, pocketed }) => ({ x, z, vx, vz, pocketed }));
    this.lastAt = now;
  }

  private follow(balls: readonly Ball[], now: number) {
    balls.forEach((ball, i) => {
      const trail = this.trails[i] ??= [];
      const previous = trail[trail.length - 1];
      const speed = Math.hypot(ball.vx, ball.vz);
      if (this.calm || ball.pocketed || (previous && Math.hypot(ball.x - previous.x, -ball.z - previous.y) > 0.35)) trail.length = 0;
      else if (speed > 0.9) trail.push({ x: ball.x, y: -ball.z, at: now });
      while (trail.length && now - trail[0].at > 0.13) trail.shift();
    });
    this.trails.length = balls.length;
  }

  private advance(dt: number) {
    if (dt <= 0) return;
    for (const p of this.particles) {
      p.age += dt;
      const keep = Math.exp(-p.drag * dt);
      p.vx *= keep;
      p.vy *= keep;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
    }
    this.particles = this.particles.filter(p => p.age < p.life);
    this.joltAge += dt;
    this.jolt *= Math.exp(-dt * 9);
  }

  private add(shape: Particle['shape'], x: number, y: number, more: Partial<Particle> = {}) {
    if (this.particles.length >= maxParticles) this.particles.shift();
    this.particles.push({ shape, x, y, vx: 0, vy: 0, age: 0, life: 0.4, size: 0.01, grow: 0, color: '#ffffff', turn: this.random() * 6.28, spin: 0, drag: 5, ...more });
  }
  private spray(shape: Particle['shape'], x: number, y: number, count: number, speed: number, more: () => Partial<Particle>, along?: number, spread = Math.PI) {
    if (!this.rich) count = Math.ceil(count / 4);
    for (let i = 0; i < count; i++) {
      const angle = (along ?? 0) + (this.random() * 2 - 1) * spread, pace = speed * (0.35 + this.random() * 0.65);
      this.add(shape, x, y, { vx: Math.cos(angle) * pace, vy: Math.sin(angle) * pace, ...more() });
    }
  }
  /** Rocks the table by up to `strength` pixels' worth. */
  shake(strength: number) {
    if (this.calm || this.style.look === 'neon') return;
    this.jolt = Math.min(1, Math.max(this.jolt, strength));
    this.joltAge = 0;
  }
  /** How far the table is thrown right now, in units of its largest shake. */
  get offset() {
    if (this.jolt < 0.02) return { x: 0, y: 0 };
    return { x: Math.sin(this.joltAge * 71) * this.jolt, y: Math.cos(this.joltAge * 83 + 1) * this.jolt };
  }

  private hit({ kind, x, z, nx, nz, strength }: Impact, colorOf: (index: number) => string) {
    const y = -z, { look, cloth } = this.style;
    const force = Math.min(1, strength / 5.5);
    if (kind === 'cue') {
      if (look === 'neon') return;
      // Chalk hangs in the air where the tip struck.
      this.spray('puff', x, y, 5 + Math.round(force * 9), 0.25 + force * 0.5, () => ({ life: 0.45 + this.random() * 0.35, size: 0.012 + this.random() * 0.014, grow: 0.05, color: look === 'toon' ? '#ffffff' : '#8cc4dc', drag: 6 }),
        Math.atan2(-nz, nx) + Math.PI, 0.9);
      if (strength > 4.6) this.shake(0.35);
      return;
    }
    if (kind === 'rail') {
      if (strength < 1.2) return;
      this.spray('puff', x, y, Math.round(2 + force * 7), 0.2 + force * 0.5, () => ({ life: 0.3 + this.random() * 0.25, size: 0.008 + this.random() * 0.012, grow: 0.045, color: look === 'toon' ? '#ffffff' : cloth, drag: 6 }), Math.atan2(-nz, nx), 1.1);
      if (strength > 6.5) this.shake(0.25);
      return;
    }
    if (strength < 0.9) return;
    if (look === 'neon') { this.add('ring', x, y, { size: 0.02, grow: 0.12 + force * 0.2, life: 0.3, color: this.style.accent }); return; }
    if (look === 'toon') {
      if (strength > 2.2) this.add('pow', x, y, { size: 0.03 + force * 0.075, life: 0.16 + force * 0.12, color: strength > 4.5 ? '#ff9233' : '#ffe14d' });
      this.spray('shard', x, y, Math.round(force * 7), 0.5 + force * 1.3, () => ({ life: 0.28 + this.random() * 0.2, size: 0.007 + this.random() * 0.006, color: '#ffffff' }));
    } else {
      this.add('flash', x, y, { size: 0.035 + force * 0.075, life: 0.09 + force * 0.09, color: '#fff3d4' });
      this.spray('spark', x, y, Math.round(2 + force * 14), 0.7 + force * 2.2, () => ({ life: 0.16 + this.random() * 0.26, size: 0.0018 + this.random() * 0.0022, color: this.random() < 0.5 ? '#fff6dc' : '#ffcf7a', drag: 7 }));
    }
    if (strength > 3.4) this.add('ring', x, y, { size: 0.03, grow: 0.5 * force, life: 0.26, color: look === 'toon' ? '#ffffff' : '#fff1cf' });
    if (strength > 3.8) this.shake(Math.min(1, (strength - 3) / 3.4));
  }

  private pot(ball: Ball, index: number, color: string) {
    const pocket = pockets.reduce((best, p) => Math.hypot(p.x - ball.x, p.z - ball.z) < Math.hypot(best.x - ball.x, best.z - ball.z) ? p : best);
    this.burst('pot', pocket.x, pocket.z, index ? color : '#d8dee8', index ? 1 : 0.4);
  }

  /** A show of its own: a potted ball, or one of the powers. */
  burst(kind: Burst, x: number, z: number, color = this.style.accent, force = 1) {
    if (this.calm) return;
    const y = -z, { look } = this.style;
    if (kind === 'pot') {
      const inward = Math.atan2(-y, -x);
      this.add('ring', x, y, { size: 0.06, grow: 0.42 * force, life: 0.42, color });
      if (look === 'neon') return;
      if (look === 'lit') this.add('flash', x, y, { size: 0.2 * force, life: 0.22, color });
      this.spray(look === 'toon' ? 'star' : 'spark', x, y, Math.round((look === 'toon' ? 10 : 20) * force), 1.15, () => ({
        life: 0.4 + this.random() * 0.4, size: look === 'toon' ? 0.012 + this.random() * 0.014 : 0.0024 + this.random() * 0.002,
        color: this.random() < 0.6 ? color : '#ffffff', spin: this.random() * 9 - 4.5, drag: 3.6,
      }), inward, 1.15);
      return;
    }
    const wide = kind === 'magnet' ? 0.34 : kind === 'thunder' ? 0.3 : 1.25;
    this.add('ring', x, y, { size: kind === 'magnet' ? 0.3 : 0.05, grow: kind === 'magnet' ? -0.55 : wide, life: 0.5, color });
    if (look === 'neon') return;
    this.add('ring', x, y, { size: 0.02, grow: wide * 0.66, life: 0.62, color: '#ffffff' });
    this.add(look === 'toon' ? 'pow' : 'flash', x, y, { size: kind === 'magnet' ? 0.1 : 0.24, life: 0.26, color });
    if (kind === 'thunder') for (let i = 0; i < 5; i++) this.add('bolt', x, y, { size: 0.12 + this.random() * 0.16, life: 0.2 + this.random() * 0.16, color, turn: i * 1.26 + this.random() });
    if (kind === 'bomb' || kind === 'shockwave') {
      this.spray(look === 'toon' ? 'puff' : 'spark', x, y, look === 'toon' ? 14 : 34, 2.1, () => ({ life: 0.4 + this.random() * 0.35, size: look === 'toon' ? 0.02 + this.random() * 0.02 : 0.003, grow: look === 'toon' ? 0.05 : 0, color: this.random() < 0.6 ? color : '#ffe9b0', drag: 4 }));
      this.shake(0.9);
    }
  }

  /** Streaks behind fast balls, painted under them. `ctx` is in table metres. */
  drawTrails(ctx: CanvasRenderingContext2D, now: number, colorOf: (index: number) => string) {
    const toon = this.style.look === 'toon';
    this.trails.forEach((trail, index) => {
      if (trail.length < 2) return;
      const color = colorOf(index);
      ctx.lineCap = 'butt';
      for (let i = 1; i < trail.length; i++) {
        const fresh = 1 - (now - trail[i].at) / 0.14;
        if (fresh <= 0) continue;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.strokeStyle = alpha(color, fresh * (toon ? 0.5 : 0.34));
        ctx.lineWidth = radius * 2 * (0.25 + 0.65 * fresh);
        ctx.stroke();
      }
    });
  }

  draw(ctx: CanvasRenderingContext2D) {
    const { look, line } = this.style;
    const toon = look === 'toon';
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const p of this.particles) {
      const t = p.age / p.life, fade = 1 - t, size = Math.max(0.0005, p.size + p.grow * (1 - (1 - t) ** 2));
      ctx.globalCompositeOperation = !toon && p.shape !== 'puff' ? 'lighter' : 'source-over';
      if (p.shape === 'spark') {
        ctx.strokeStyle = alpha(p.color, fade);
        ctx.lineWidth = p.size * 2 * (0.4 + fade * 0.6);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
        ctx.stroke();
      } else if (p.shape === 'flash') {
        ctx.fillStyle = radial(ctx, p.x, p.y, 0, size, [[0, alpha('#ffffff', fade * 0.9)], [0.3, alpha(p.color, fade * 0.6)], [1, alpha(p.color, 0)]]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, 7);
        ctx.fill();
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = alpha(p.color, fade * (toon ? 0.95 : 0.7));
        ctx.lineWidth = (toon ? 0.014 : 0.009) * fade + 0.001;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, 7);
        ctx.stroke();
      } else if (p.shape === 'puff') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * (toon ? Math.min(1, fade * 2) : 1), 0, 7);
        if (toon) {
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.strokeStyle = line;
          ctx.lineWidth = 0.004;
          ctx.stroke();
        } else {
          ctx.fillStyle = radial(ctx, p.x, p.y, 0, size, [[0, alpha(p.color, fade * 0.42)], [1, alpha(p.color, 0)]]);
          ctx.fill();
        }
      } else if (p.shape === 'bolt') {
        ctx.strokeStyle = alpha(p.color, fade);
        ctx.lineWidth = 0.009 * fade + 0.002;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        for (let i = 1; i <= 4; i++) {
          const along = p.size * i / 4, aside = (i % 2 ? 1 : -1) * p.size * 0.13;
          ctx.lineTo(p.x + Math.cos(p.turn) * along - Math.sin(p.turn) * aside, p.y + Math.sin(p.turn) * along + Math.cos(p.turn) * aside);
        }
        ctx.stroke();
      } else {
        // Stars, shards and the jagged flash of a comic-book hit.
        const points = p.shape === 'pow' ? 9 : p.shape === 'star' ? 5 : 2;
        const outer = p.shape === 'pow' ? size * (0.6 + 0.4 * Math.min(1, t * 4)) : size * Math.min(1, fade * 2.2);
        const inner = outer * (p.shape === 'pow' ? 0.56 : p.shape === 'star' ? 0.46 : 0.35);
        ctx.beginPath();
        for (let i = 0; i < points * 2; i++) {
          const angle = p.turn + i * Math.PI / points, r = i % 2 ? inner : outer;
          ctx.lineTo(p.x + Math.cos(angle) * r, p.y + Math.sin(angle) * r);
        }
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = line;
        ctx.lineWidth = p.shape === 'pow' ? 0.007 : 0.004;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
