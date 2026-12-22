/**
 * Small graph shapes for predict-first choices ("which graph shows vy?").
 * Each maps u ∈ [0, 1] across the sketch to a height in [−1, 1], with 0 on
 * the dashed zero line. Framework-free so content validation can check the
 * names authors use.
 */

export const SKETCH_SHAPES = [
  "flat-positive",
  "flat-zero",
  "line-down",
  "line-down-positive",
  "line-up",
  "hump",
  "valley",
  "decay",
  "ramp-then-flat",
  "drop-then-flat",
  "cos",
  "sin",
  "negative-sin",
  "negative-cos",
] as const;

export type SketchShape = (typeof SKETCH_SHAPES)[number];

/** Height of a sketch at u (0 to 1 across). One full cycle for the periodic shapes. */
export function sketchY(shape: SketchShape, u: number): number {
  const turn = 2 * Math.PI * u;
  switch (shape) {
    case "flat-positive":
      return 0.6;
    case "flat-zero":
      return 0;
    case "line-down":
      return 0.8 - 1.6 * u;
    case "line-down-positive":
      return 0.8 - 0.5 * u;
    case "line-up":
      return -0.2 + 0.9 * u;
    case "hump":
      return 0.8 * Math.sin(Math.PI * u);
    case "valley":
      return 0.8 - 0.8 * Math.sin(Math.PI * u);
    case "decay":
      return 0.8 * Math.exp(-2.2 * u);
    case "ramp-then-flat":
      return u < 0.4 ? -0.7 + 3.25 * u : 0.6;
    case "drop-then-flat":
      return u < 0.35 ? 0.6 : u < 0.5 ? 0.6 - ((u - 0.35) / 0.15) * 0.7 : -0.1;
    case "cos":
      return 0.8 * Math.cos(turn);
    case "sin":
      return 0.8 * Math.sin(turn);
    case "negative-sin":
      return -0.8 * Math.sin(turn);
    case "negative-cos":
      return -0.8 * Math.cos(turn);
  }
}
