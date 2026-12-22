/**
 * Projectile motion near Earth's surface, without air resistance (AP Physics 1).
 *
 *   x(t) = vx·t                 vx = v0·cos θ  (constant)
 *   y(t) = h0 + vy0·t − ½gt²    vy(t) = vy0 − g·t
 *
 * Launched from height h0 at speed v0 and angle θ above the horizontal; the
 * flight ends when it reaches the ground, y = 0. SI units, g = 9.8 m/s² as in
 * the lessons. Framework-free; the Projectile Lab reads everything from here.
 */

export const G = 9.8;

export interface LaunchParams {
  /** Launch speed (m/s) */
  v0: number;
  /** Launch angle above the horizontal (degrees) */
  angle: number;
  /** Launch height above the ground (m) */
  h0: number;
}

export const DEFAULT_LAUNCH: LaunchParams = { v0: 20, angle: 50, h0: 0 };

export interface Flight {
  vx: number;
  vy0: number;
  h0: number;
  /** Time to reach the ground (s) */
  tFlight: number;
  /** Time to the highest point (s); 0 when launched level or downward */
  tTop: number;
  /** Horizontal distance at landing (m) */
  range: number;
  /** Highest point above the ground (m) */
  maxHeight: number;
}

export function flight(p: LaunchParams = DEFAULT_LAUNCH): Flight {
  const th = (p.angle * Math.PI) / 180;
  let vx = p.v0 * Math.cos(th);
  let vy0 = p.v0 * Math.sin(th);
  // cos 90° and sin 0° are not exactly zero in floating point.
  if (Math.abs(vx) < 1e-9) vx = 0;
  if (Math.abs(vy0) < 1e-9) vy0 = 0;
  const h0 = Math.max(0, p.h0);
  const tFlight = (vy0 + Math.sqrt(vy0 * vy0 + 2 * G * h0)) / G;
  const tTop = vy0 > 0 ? vy0 / G : 0;
  return {
    vx,
    vy0,
    h0,
    tFlight,
    tTop,
    range: vx * tFlight,
    maxHeight: h0 + vy0 * tTop - 0.5 * G * tTop * tTop,
  };
}

export interface ProjectileState {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

export function projectileAt(f: Flight, t: number): ProjectileState {
  const vy = f.vy0 - G * t;
  return {
    t,
    x: f.vx * t,
    y: f.h0 + f.vy0 * t - 0.5 * G * t * t,
    vx: f.vx,
    vy,
    speed: Math.hypot(f.vx, vy),
  };
}
