"use client";

import clsx from "clsx";
import { useMemo, useReducer } from "react";
import { G } from "@/modules/simulations/projectile";
import {
  DEFAULT_CART,
  TRACK_HEIGHT,
  TRACK_LENGTH,
  cartAt,
  cartRun,
  releaseX,
  trackSlope,
  trackY,
  type CartParams,
} from "@/modules/simulations/energy";
import { ClockControls, useSimClock } from "./clock";
import {
  Curve,
  LegendItem,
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
 * Energy Lab: a cart released from rest in a bowl. Live bars show kinetic,
 * gravitational potential (zero at the bottom), thermal (from friction) and
 * total energy; below, the same against time, with K + U dashed. Mass scales
 * every bar but not the motion; friction moves energy from K + U into
 * thermal, and the total never changes.
 */

const joules = (value: number) => `${formatNumber(Math.round(value), 0)} J`;
const trimmed = (value: number) => formatNumber(value, 2);

interface LabState extends CartParams {
  duration: number;
}

function initialise(params: SimParams | undefined): LabState {
  return {
    h: numberParam(params, "h", DEFAULT_CART.h, 1, TRACK_HEIGHT),
    m: numberParam(params, "m", DEFAULT_CART.m, 1, 5),
    mu: numberParam(params, "mu", DEFAULT_CART.mu, 0, 0.3),
    duration: numberParam(params, "duration", 10, 3, 20),
  };
}

function reducer(state: LabState, action: { key: keyof CartParams; value: number }): LabState {
  return { ...state, [action.key]: action.value };
}

/** Kinetic, potential, thermal: one colour each, never the theme's text colour. */
const SERIES = {
  k: { label: "Kinetic K", fill: "fill-chart-1", stroke: "stroke-chart-1" },
  u: { label: "Potential U", fill: "fill-chart-5", stroke: "stroke-chart-5" },
  thermal: { label: "Thermal", fill: "fill-chart-2", stroke: "stroke-chart-2" },
  total: { label: "Total", fill: "fill-ink-2", stroke: "stroke-ink-2" },
} as const;

/* ── Track ────────────────────────────────────────────────────────────────── */

function Track({ x, h, ariaLabel }: { x: number; h: number; ariaLabel: string }) {
  const [containerRef, width] = useMeasuredWidth<HTMLDivElement>();
  const height = 190;
  if (width === null) return <div ref={containerRef} className="w-full" style={{ height }} />;
  const margin = { top: 26, right: 18, bottom: 22, left: 18 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const sx = (v: number) => margin.left + (v / TRACK_LENGTH) * innerW;
  const sy = (v: number) => margin.top + innerH - (v / TRACK_HEIGHT) * innerH;
  const path: string[] = [];
  for (let i = 0; i <= 100; i++) {
    const v = (TRACK_LENGTH * i) / 100;
    path.push(`${i ? "L" : "M"}${sx(v).toFixed(1)},${sy(trackY(v)).toFixed(1)}`);
  }
  // The cart sits on the track, tilted with it.
  const angle =
    (Math.atan((-trackSlope(x) * (innerH / TRACK_HEIGHT)) / (innerW / TRACK_LENGTH)) * 180) /
    Math.PI;
  const cx = sx(x);
  const cy = sy(trackY(x));
  const rx = sx(releaseX(h));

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
          <line
            x1={margin.left}
            x2={width - margin.right}
            y1={sy(h)}
            y2={sy(h)}
            className="stroke-faint"
            strokeDasharray="5 4"
          />
          <text
            x={Math.min(Math.max(rx, 90), width - 90)}
            y={sy(h) - 7}
            textAnchor="middle"
            className="fill-ink-2 text-[11px] font-medium"
          >
            released from {trimmed(h)} m
          </text>
          <path
            d={path.join("")}
            fill="none"
            className="stroke-line-strong"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <text
            x={sx(TRACK_LENGTH / 2)}
            y={height - 5}
            textAnchor="middle"
            className="fill-muted text-[11px]"
          >
            U = 0 at the bottom
          </text>
          <g transform={`translate(${cx},${cy}) rotate(${-angle})`}>
            <rect x={-13} y={-17} width={26} height={12} rx={3} className="fill-chart-1" />
            <circle cx={-7} cy={-3} r={3} className="fill-ink" />
            <circle cx={7} cy={-3} r={3} className="fill-ink" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ── Bars ─────────────────────────────────────────────────────────────────── */

function EnergyBars({
  values,
  max,
  ariaLabel,
}: {
  values: Record<keyof typeof SERIES, number>;
  max: number;
  ariaLabel: string;
}) {
  const [containerRef, width] = useMeasuredWidth<HTMLDivElement>();
  const height = 190;
  if (width === null) return <div ref={containerRef} className="w-full" style={{ height }} />;
  const keys = Object.keys(SERIES) as (keyof typeof SERIES)[];
  const top = 22;
  const bottom = height - 24;
  const gap = Math.max(8, width * 0.06);
  const bw = (width - gap * (keys.length + 1)) / keys.length;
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
          <line
            x1={0}
            x2={width}
            y1={bottom + 0.5}
            y2={bottom + 0.5}
            className="stroke-line-strong"
          />
          {keys.map((key, i) => {
            const x = gap + i * (bw + gap);
            const h = Math.max(0, Math.min(1, values[key] / max)) * (bottom - top);
            return (
              <g key={key}>
                <rect
                  x={x}
                  y={bottom - h}
                  width={bw}
                  height={h}
                  rx={2}
                  className={SERIES[key].fill}
                />
                <text
                  x={x + bw / 2}
                  y={bottom - h - 5}
                  textAnchor="middle"
                  className="fill-ink text-[12px] font-semibold tabular-nums"
                >
                  {joules(values[key])}
                </text>
                <text
                  x={x + bw / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-muted text-[11px]"
                >
                  {SERIES[key].label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

/* ── Component ────────────────────────────────────────────────────────────── */

export default function EnergyLab({
  params,
  compact = false,
  onInteract,
  onRunComplete,
}: SimulationProps) {
  const [state, set] = useReducer(reducer, params, initialise);
  const { h, m, mu, duration } = state;
  const run = useMemo(() => cartRun({ h, m, mu }, duration), [h, m, mu, duration]);
  const clock = useSimClock(duration, { onRunComplete, onInteract });
  const t = Math.round(clock.time * 100) / 100;
  const now = cartAt(run, t);
  const e0 = m * G * h;

  const of = useMemo(
    () => ({
      k: (s: number) => cartAt(run, s).k,
      u: (s: number) => cartAt(run, s).u,
      thermal: (s: number) => cartAt(run, s).thermal,
      mechanical: (s: number) => cartAt(run, s).mechanical,
      total: (s: number) => cartAt(run, s).total,
    }),
    [run],
  );

  const change = (key: keyof CartParams, value: number) => {
    set({ key, value });
    clock.reset();
  };

  const liveT = clock.running ? Math.floor(t) : t;
  const live = cartAt(run, liveT);
  const summary =
    `${clock.running ? "Running. " : ""}At t = ${trimmed(liveT)} s the cart is ${trimmed(live.y)} m up, moving at ${trimmed(live.speed)} m/s. ` +
    `Kinetic ${joules(live.k)}, potential ${joules(live.u)}, thermal ${joules(live.thermal)}; total ${joules(live.total)}.`;

  return (
    <SimFrame
      title="Energy Lab"
      description="A cart released from rest in a bowl. Watch where its energy goes."
      compact={compact}
    >
      <div className={compact ? "space-y-3" : "space-y-4"}>
        <div className="grid gap-3 @lg:grid-cols-[3fr_2fr]">
          <div className="rounded-lg border border-line bg-surface-2 px-1 pt-1">
            <Track
              x={now.x}
              h={h}
              ariaLabel={spoken(
                `Bowl-shaped track. The cart was released from ${trimmed(h)} metres and is now ${trimmed(live.y)} metres up, moving at ${trimmed(live.speed)} metres per second.`,
              )}
            />
          </div>
          <div className="rounded-lg border border-line bg-surface-2 px-2 pt-1">
            <EnergyBars
              values={{ k: now.k, u: now.u, thermal: now.thermal, total: now.total }}
              max={e0 * 1.08}
              ariaLabel={`Energy bars: kinetic ${joules(live.k)}, potential ${joules(live.u)}, thermal ${joules(live.thermal)}, total ${joules(live.total)}.`}
            />
          </div>
        </div>

        <ClockControls
          clock={clock}
          step={0.05}
          valueText={`${trimmed(t)} seconds, ${trimmed(now.y)} metres up, kinetic ${joules(now.k)}`}
        />

        <dl
          className={clsx(
            "grid grid-cols-2 gap-2",
            compact ? "@md:grid-cols-4" : "@lg:grid-cols-4",
          )}
        >
          <Stat label="Speed" value={`${formatFixed(now.speed, 2)} m/s`} />
          <Stat label="Height" value={`${formatFixed(now.y, 2)} m`} />
          <Stat label="K + U" value={joules(now.mechanical)} />
          <Stat label="K + U + thermal" value={joules(now.total)} />
        </dl>

        <div className="min-w-0">
          <Plot
            xDomain={[0, duration]}
            yDomain={[0, e0 * 1.08]}
            height={compact ? 170 : 210}
            xLabel="Time (s)"
            yLabel="Energy (J)"
            ariaLabel={`Energy versus time. The total stays at ${joules(e0)}. ${mu > 0 ? "K + U shrinks a little every trip while thermal energy grows by the same amount." : "With no friction K + U stays at the total, while K and U trade back and forth."}`}
          >
            <Curve f={of.total} className={SERIES.total.stroke} strokeWidth={2} />
            <Curve f={of.mechanical} to={t} className="stroke-ink" strokeWidth={1.5} dash="6 4" />
            <Curve f={of.u} to={t} className={SERIES.u.stroke} strokeWidth={2.25} samples={600} />
            <Curve f={of.thermal} to={t} className={SERIES.thermal.stroke} strokeWidth={2.25} />
            <Curve f={of.k} to={t} className={SERIES.k.stroke} strokeWidth={2.25} samples={600} />
            <VLine x={t} className="stroke-ink-2" dash="4 3" strokeWidth={1.25} />
          </Plot>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <LegendItem label="Kinetic K" className={SERIES.k.stroke} />
            <LegendItem label="Potential U" className={SERIES.u.stroke} />
            <LegendItem label="Thermal" className={SERIES.thermal.stroke} />
            <LegendItem label="K + U" className="stroke-ink" dash="6 4" strokeWidth={1.5} />
            <LegendItem label="Total" className={SERIES.total.stroke} />
          </div>
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Settings
          </legend>
          <div className="grid gap-x-5 gap-y-1 @xl:grid-cols-3">
            <SliderField
              label="Release height"
              value={h}
              min={1}
              max={TRACK_HEIGHT}
              step={0.5}
              onChange={(value) => change("h", value)}
              display={`${trimmed(h)} m`}
              valueText={`${trimmed(h)} metres`}
            />
            <SliderField
              label="Mass"
              value={m}
              min={1}
              max={5}
              step={0.5}
              onChange={(value) => change("m", value)}
              display={`${trimmed(m)} kg`}
              valueText={`${trimmed(m)} kilograms`}
            />
            <SliderField
              label="Friction μ"
              value={mu}
              min={0}
              max={0.3}
              step={0.05}
              onChange={(value) => change("mu", value)}
              display={formatFixed(mu, 2)}
              valueText={`friction coefficient ${formatFixed(mu, 2)}`}
              hint="Friction here is μmg·cos θ along the track."
            />
          </div>
        </fieldset>

        <LiveSummary text={summary} />
      </div>
    </SimFrame>
  );
}
