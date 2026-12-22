/**
 * A cart released from rest in a bowl-shaped track (AP Physics 1, energy).
 *
 *   track: y(x) = H·((x − L/2)/(L/2))²      U = m·g·y, zero at the bottom
 *
 * Kinetic, gravitational potential and thermal energy are tracked as the cart
 * rolls. Friction uses the incline model, μ·m·g·cos θ along the track; it
 * leaves out the extra normal force a curved track adds, which AP problems
 * also ignore. The motion is integrated along the track in small midpoint
 * steps and sampled 60 times a second, so scrubbing the time slider is a
 * lookup. SI units, g = 9.8 m/s².
 */

import { G } from "./projectile";

export const TRACK_HEIGHT = 5;
export const TRACK_LENGTH = 10;

export interface CartParams {
  /** Release height above the bottom (m), at most TRACK_HEIGHT */
  h: number;
  /** Mass (kg) */
  m: number;
  /** Coefficient of kinetic friction */
  mu: number;
}

export const DEFAULT_CART: CartParams = { h: 4, m: 2, mu: 0 };

export interface CartSample {
  t: number;
  x: number;
  y: number;
  speed: number;
  /** Kinetic energy (J) */
  k: number;
  /** Gravitational potential energy (J), zero at the bottom */
  u: number;
  /** Thermal energy made by friction so far (J) */
  thermal: number;
  /** K + U */
  mechanical: number;
  /** K + U + thermal: constant */
  total: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function trackY(x: number): number {
  const u = (x - TRACK_LENGTH / 2) / (TRACK_LENGTH / 2);
  return TRACK_HEIGHT * u * u;
}

export function trackSlope(x: number): number {
  return (2 * TRACK_HEIGHT * (x - TRACK_LENGTH / 2)) / ((TRACK_LENGTH / 2) * (TRACK_LENGTH / 2));
}

/** Where on the left side of the bowl the track is at height h. */
export function releaseX(h: number): number {
  return (
    TRACK_LENGTH / 2 - (TRACK_LENGTH / 2) * Math.sqrt(clamp(h, 0, TRACK_HEIGHT) / TRACK_HEIGHT)
  );
}

const STEPS_PER_SECOND = 2000;
const SAMPLES_PER_SECOND = 60;

export function cartRun(p: CartParams, duration: number): CartSample[] {
  const { m, mu } = p;
  const dt = 1 / STEPS_PER_SECOND;
  const perSample = STEPS_PER_SECOND / SAMPLES_PER_SECOND;
  let x = releaseX(p.h);
  let w = 0; // speed along the track, signed in +x
  let thermal = 0;
  const samples: CartSample[] = [];

  const sample = (t: number) => {
    const y = trackY(x);
    const k = 0.5 * m * w * w;
    const u = m * G * y;
    samples.push({
      t,
      x,
      y,
      speed: Math.abs(w),
      k,
      u,
      thermal,
      mechanical: k + u,
      total: k + u + thermal,
    });
  };
  const accel = (xx: number, ww: number) => {
    const s = trackSlope(xx);
    const n = Math.sqrt(1 + s * s);
    const along = (-G * s) / n; // gravity along the track
    const friction = (mu * G) / n; // μ·g·cos θ
    if (Math.abs(ww) > 1e-6) return along - (ww > 0 ? friction : -friction);
    return Math.abs(along) <= friction ? 0 : along - (along > 0 ? friction : -friction);
  };

  sample(0);
  const steps = Math.round(duration * STEPS_PER_SECOND);
  for (let i = 1; i <= steps; i++) {
    const s0 = trackSlope(x);
    const n0 = Math.sqrt(1 + s0 * s0);
    const a0 = accel(x, w);
    const xm = x + (0.5 * dt * w) / n0;
    const wm = w + 0.5 * dt * a0;
    const sm = trackSlope(xm);
    const nm = Math.sqrt(1 + sm * sm);
    let wNew = w + dt * accel(xm, wm);
    // Friction cannot reverse the motion: where it is strong enough to hold
    // the cart, it stops there.
    if (mu > 0 && w !== 0 && wNew * w < 0) {
      const sh = trackSlope(x);
      const nh = Math.sqrt(1 + sh * sh);
      if (Math.abs((G * sh) / nh) <= (mu * G) / nh) wNew = 0;
    }
    const ds = dt * wm;
    x += ds / nm;
    thermal += ((mu * m * G) / nm) * Math.abs(ds);
    w = wNew;
    if (i % perSample < 1) sample(i * dt);
  }
  if (samples.length < Math.round(duration * SAMPLES_PER_SECOND) + 1) sample(duration);
  return samples;
}

export function cartAt(samples: readonly CartSample[], t: number): CartSample {
  return samples[clamp(Math.round(t * SAMPLES_PER_SECOND), 0, samples.length - 1)];
}
