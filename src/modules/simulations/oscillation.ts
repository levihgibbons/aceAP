/**
 * A mass on an ideal horizontal spring (AP Physics 1, oscillations).
 *
 *   x(t) = A·cos ωt     v(t) = −Aω·sin ωt     a(t) = −ω²·x     ω = √(k/m)
 *
 * No friction. Pulled to x = +A and released at t = 0. Framework-free; the
 * Spring Lab's animation, energy bars and stacked graphs read from here.
 */

export interface SpringParams {
  /** Amplitude (m) */
  A: number;
  /** Mass (kg) */
  m: number;
  /** Spring constant (N/m) */
  k: number;
}

export const DEFAULT_SPRING: SpringParams = { A: 0.2, m: 1, k: 40 };

export interface Oscillator extends SpringParams {
  omega: number;
  /** T = 2π√(m/k) (s) */
  period: number;
  /** ½kA² (J) */
  energy: number;
}

export function oscillator(p: SpringParams = DEFAULT_SPRING): Oscillator {
  const omega = Math.sqrt(p.k / p.m);
  return { ...p, omega, period: (2 * Math.PI) / omega, energy: 0.5 * p.k * p.A * p.A };
}

export interface SpringState {
  t: number;
  x: number;
  v: number;
  a: number;
  /** Kinetic energy (J) */
  kinetic: number;
  /** Elastic potential energy, ½kx² (J) */
  elastic: number;
}

export function springAt(o: Oscillator, t: number): SpringState {
  const x = o.A * Math.cos(o.omega * t);
  const v = -o.A * o.omega * Math.sin(o.omega * t);
  return {
    t,
    x,
    v,
    a: -o.omega * o.omega * x,
    kinetic: 0.5 * o.m * v * v,
    elastic: 0.5 * o.k * x * x,
  };
}
