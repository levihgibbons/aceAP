"use client";

import clsx from "clsx";
import { useMemo, useReducer } from "react";
import {
  DEFAULT_SPRING,
  oscillator,
  springAt,
  type SpringParams,
} from "@/modules/simulations/oscillation";
import { ClockControls, useSimClock } from "./clock";
import {
  Curve,
  Dot,
  HLine,
  LiveSummary,
  Plot,
  SimFrame,
  SliderField,
  Stat,
  VLine,
  formatFixed,
  formatNumber,
  numberParam,
  spoken,
  useMeasuredWidth,
} from "./Plot";
import type { SimParams, SimulationProps } from "./types";

/*
 * Spring Lab: a block on a spring, pulled to x = +A and released. Arrows for
 * velocity and acceleration, energy bars, and x, v and a stacked on one time
 * axis so their phases line up: v is zero where x is largest, and a always
 * points opposite x.
 */

const fixed = (value: number) => formatFixed(value, 2);
const trimmed = (value: number) => formatNumber(value, 2);
const joules = (value: number) => `${formatFixed(value, 2)} J`;

interface LabState extends SpringParams {
  cycles: number;
}

function initialise(params: SimParams | undefined): LabState {
  return {
    A: numberParam(params, "A", DEFAULT_SPRING.A, 0.05, 0.3),
    m: numberParam(params, "m", DEFAULT_SPRING.m, 0.25, 4),
    k: numberParam(params, "k", DEFAULT_SPRING.k, 10, 100),
    cycles: numberParam(params, "cycles", 3, 1, 6),
  };
}

function reducer(state: LabState, action: { key: keyof SpringParams; value: number }): LabState {
  return { ...state, [action.key]: action.value };
}

function Arrow({ x1, x2, y, className }: { x1: number; x2: number; y: number; className: string }) {
  if (Math.abs(x2 - x1) < 3)
    return <circle cx={x1} cy={y} r={2.5} className={clsx(className, "fill-current")} />;
  const dir = Math.sign(x2 - x1);
  return (
    <g className={className}>
      <line
        x1={x1}
        x2={x2 - dir * 6}
        y1={y}
        y2={y}
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <polygon
        points={`${x2},${y} ${x2 - dir * 8},${y - 5} ${x2 - dir * 8},${y + 5}`}
        fill="currentColor"
      />
    </g>
  );
}

function Scene({
  x,
  v,
  a,
  A,
  vmax,
  amax,
  ariaLabel,
}: {
  x: number;
  v: number;
  a: number;
  A: number;
  vmax: number;
  amax: number;
  ariaLabel: string;
}) {
  const [containerRef, width] = useMeasuredWidth<HTMLDivElement>();
  const height = 150;
  if (width === null) return <div ref={containerRef} className="w-full" style={{ height }} />;
  const wall = 24;
  const center = wall + (width - wall) * 0.5;
  const ppm = ((width - wall) * 0.32) / 0.3; // 0.3 m, the largest amplitude, fits on each side
  const floor = height - 28;
  const bw = 46;
  const bh = 38;
  const bx = center + x * ppm;
  // zigzag from the wall to the block
  const coils = 12;
  const y = floor - bh / 2;
  const end = bx - bw / 2;
  const pts = [`${wall},${y}`];
  for (let i = 1; i < coils; i++)
    pts.push(`${wall + ((end - wall) * i) / coils},${y + (i % 2 ? -9 : 9)}`);
  pts.push(`${end},${y}`);
  const arrowLen = 60;

  return (
    <div ref={containerRef} className="w-full" style={{ height }}>
      <svg
        role="img"
        aria-label={ariaLabel}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block select-none"
      >
        <g aria-hidden="true">
          <rect x={0} y={floor - 70} width={wall} height={70} className="fill-sunken stroke-line" />
          <line
            x1={0}
            x2={width}
            y1={floor}
            y2={floor}
            className="stroke-line-strong"
            strokeWidth={2}
          />
          {[-A, 0, A].map((mark) => (
            <g key={mark}>
              <line
                x1={center + mark * ppm}
                x2={center + mark * ppm}
                y1={floor - bh - 26}
                y2={floor + 6}
                className="stroke-faint"
                strokeDasharray="4 3"
              />
              <text
                x={center + mark * ppm}
                y={floor + 19}
                textAnchor="middle"
                className="fill-muted text-[11px]"
              >
                {mark === 0 ? "x = 0" : mark > 0 ? "+A" : "−A"}
              </text>
            </g>
          ))}
          <polyline
            points={pts.join(" ")}
            fill="none"
            className="stroke-ink-2"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <rect
            x={bx - bw / 2}
            y={floor - bh}
            width={bw}
            height={bh}
            rx={4}
            className="fill-surface stroke-ink"
            strokeWidth={2}
          />
          <Arrow
            x1={bx}
            x2={bx + (v / vmax) * arrowLen}
            y={floor - bh - 18}
            className="text-chart-1"
          />
          <Arrow
            x1={bx}
            x2={bx + (a / amax) * arrowLen}
            y={floor - bh - 6}
            className="text-chart-2"
          />
        </g>
      </svg>
    </div>
  );
}

function Bars({
  kinetic,
  elastic,
  total,
  ariaLabel,
}: {
  kinetic: number;
  elastic: number;
  total: number;
  ariaLabel: string;
}) {
  const rows = [
    { label: "Kinetic", value: kinetic, className: "fill-chart-1" },
    { label: "Spring", value: elastic, className: "fill-chart-5" },
    { label: "Total", value: total, className: "fill-ink-2" },
  ];
  return (
    <svg role="img" aria-label={ariaLabel} viewBox="0 0 300 96" className="block h-24 w-full">
      <g aria-hidden="true">
        {rows.map((row, i) => (
          <g key={row.label} transform={`translate(0,${i * 32})`}>
            <text x={0} y={18} className="fill-muted text-[11px]">
              {row.label}
            </text>
            <rect x={62} y={6} width={170} height={16} rx={2} className="fill-sunken" />
            <rect
              x={62}
              y={6}
              width={total > 0 ? (170 * row.value) / total : 0}
              height={16}
              rx={2}
              className={row.className}
            />
            <text x={238} y={18} className="fill-ink text-[11px] font-semibold tabular-nums">
              {joules(row.value)}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

export default function SpringLab({
  params,
  compact = false,
  onInteract,
  onRunComplete,
}: SimulationProps) {
  const [state, set] = useReducer(reducer, params, initialise);
  const { A, m, k, cycles } = state;
  const o = useMemo(() => oscillator({ A, m, k }), [A, m, k]);
  const duration = cycles * o.period;
  const clock = useSimClock(duration, { onRunComplete, onInteract });
  const t = Math.round(clock.time * 1000) / 1000;
  const now = springAt(o, t);
  const vmax = A * o.omega;
  const amax = A * o.omega * o.omega;

  const xOf = useMemo(() => (s: number) => springAt(o, s).x, [o]);
  const vOf = useMemo(() => (s: number) => springAt(o, s).v, [o]);
  const aOf = useMemo(() => (s: number) => springAt(o, s).a, [o]);

  const change = (key: keyof SpringParams, value: number) => {
    set({ key, value });
    clock.reset();
  };

  const liveT = clock.running ? Math.floor(t / (o.period / 4)) * (o.period / 4) : t;
  const live = springAt(o, liveT);
  const summary =
    `${clock.running ? "Running. " : ""}At t = ${trimmed(liveT)} s (period ${trimmed(o.period)} s) the block is at x = ${trimmed(live.x)} m, ` +
    `v = ${trimmed(live.v)} m/s, a = ${trimmed(live.a)} m/s². Kinetic ${joules(live.kinetic)}, spring ${joules(live.elastic)}, total ${joules(o.energy)}.`;

  const plots = [
    {
      label: "x (m)",
      f: xOf,
      now: now.x,
      max: A,
      stroke: "stroke-ink",
      fill: "fill-ink",
      words: "Position",
    },
    {
      label: "v (m/s)",
      f: vOf,
      now: now.v,
      max: vmax,
      stroke: "stroke-chart-1",
      fill: "fill-chart-1",
      words: "Velocity",
    },
    {
      label: "a (m/s²)",
      f: aOf,
      now: now.a,
      max: amax,
      stroke: "stroke-chart-2",
      fill: "fill-chart-2",
      words: "Acceleration",
    },
  ];

  return (
    <SimFrame
      title="Spring Lab"
      description="A block on a frictionless spring, pulled to x = +A and let go. The three graphs share one time axis."
      compact={compact}
    >
      <div className={compact ? "space-y-3" : "space-y-4"}>
        <div className="grid gap-3 @lg:grid-cols-[3fr_2fr]">
          <div className="rounded-lg border border-line bg-surface-2 px-1 pt-1">
            <Scene
              x={now.x}
              v={now.v}
              a={now.a}
              A={A}
              vmax={vmax}
              amax={amax}
              ariaLabel={spoken(
                `Block on a spring at x = ${trimmed(live.x)} metres, velocity ${trimmed(live.v)} metres per second, acceleration ${trimmed(live.a)} metres per second squared.`,
              )}
            />
            <p className="flex flex-wrap gap-x-4 px-2 pb-1.5 text-xs text-muted">
              <span className="text-chart-1">upper arrow: velocity</span>
              <span className="text-chart-2">lower arrow: acceleration</span>
            </p>
          </div>
          <div className="flex items-center rounded-lg border border-line bg-surface-2 px-3 py-2">
            <Bars
              kinetic={now.kinetic}
              elastic={now.elastic}
              total={o.energy}
              ariaLabel={`Energy: kinetic ${joules(live.kinetic)}, spring ${joules(live.elastic)}, total ${joules(o.energy)}.`}
            />
          </div>
        </div>

        <ClockControls
          clock={clock}
          step={0.01}
          valueText={`${trimmed(t)} seconds, x ${trimmed(now.x)} metres, v ${trimmed(now.v)} metres per second`}
        />

        <dl
          className={clsx(
            "grid grid-cols-2 gap-2",
            compact ? "@md:grid-cols-4" : "@lg:grid-cols-4",
          )}
        >
          <Stat label="Period T" value={`${fixed(o.period)} s`} />
          <Stat label="x" value={`${fixed(now.x)} m`} />
          <Stat label="v" value={`${fixed(now.v)} m/s`} />
          <Stat label="a" value={`${fixed(now.a)} m/s²`} />
        </dl>

        <div className="space-y-1">
          {plots.map((p) => (
            <Plot
              key={p.label}
              xDomain={[0, duration]}
              yDomain={[-p.max * 1.15, p.max * 1.15]}
              height={compact ? 96 : 110}
              yLabel={p.label}
              xLabel={p.label.startsWith("a") ? "Time (s)" : undefined}
              ariaLabel={spoken(
                `${p.words} versus time over ${trimmed(cycles)} periods. At ${trimmed(liveT)} seconds: ${trimmed(p.f(liveT))}.`,
              )}
            >
              <HLine y={0} className="stroke-faint" dash="2 3" />
              <Curve f={p.f} className="stroke-faint" strokeWidth={1.25} dash="5 4" />
              <Curve f={p.f} to={t} className={p.stroke} strokeWidth={2.25} />
              <VLine x={t} className="stroke-ink-2" dash="4 3" strokeWidth={1.25} />
              <Dot x={t} y={p.now} r={4.5} className={`${p.fill} stroke-surface`} />
            </Plot>
          ))}
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Settings
          </legend>
          <div className="grid gap-x-5 gap-y-1 @xl:grid-cols-3">
            <SliderField
              label="Amplitude A"
              value={A}
              min={0.05}
              max={0.3}
              step={0.05}
              onChange={(value) => change("A", value)}
              display={`${trimmed(A)} m`}
              valueText={`${trimmed(A)} metres`}
            />
            <SliderField
              label="Mass m"
              value={m}
              min={0.25}
              max={4}
              step={0.25}
              onChange={(value) => change("m", value)}
              display={`${trimmed(m)} kg`}
              valueText={`${trimmed(m)} kilograms`}
            />
            <SliderField
              label="Spring constant k"
              value={k}
              min={10}
              max={100}
              step={5}
              onChange={(value) => change("k", value)}
              display={`${trimmed(k)} N/m`}
              valueText={`${trimmed(k)} newtons per metre`}
            />
          </div>
        </fieldset>

        <LiveSummary text={summary} />
      </div>
    </SimFrame>
  );
}
