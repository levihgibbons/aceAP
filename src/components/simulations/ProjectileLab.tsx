"use client";

import clsx from "clsx";
import { useMemo, useReducer } from "react";
import {
  DEFAULT_LAUNCH,
  flight,
  projectileAt,
  type Flight,
  type LaunchParams,
} from "@/modules/simulations/projectile";
import { ClockControls, useSimClock } from "./clock";
import {
  Curve,
  Dot,
  HLine,
  LegendItem,
  LiveSummary,
  Plot,
  PlotLabel,
  SimFrame,
  SliderField,
  Stat,
  VLine,
  clamp,
  formatFixed,
  formatNumber,
  niceTicks,
  numberParam,
  padRange,
  spoken,
  useMeasuredWidth,
} from "./Plot";
import type { SimParams, SimulationProps } from "./types";

/*
 * Projectile Lab: a ball launched from the ground or a ledge, drawn to scale.
 * Its velocity is split into vx and vy arrows, with shadow balls on the ground
 * and on the wall that show the two motions on their own. Graphs of y, vx and
 * vy share the time axis. The point: the horizontal motion is steady, the
 * vertical motion is free fall, and neither affects the other.
 */

const fixed = (value: number) => formatFixed(value, 2);
const trimmed = (value: number) => formatNumber(value, 2);

function initialise(params: SimParams | undefined): LaunchParams {
  return {
    v0: numberParam(params, "v0", DEFAULT_LAUNCH.v0, 1, 30),
    angle: numberParam(params, "angle", DEFAULT_LAUNCH.angle, 0, 90),
    h0: numberParam(params, "h0", DEFAULT_LAUNCH.h0, 0, 20),
  };
}

function reducer(
  state: LaunchParams,
  action: { key: keyof LaunchParams; value: number },
): LaunchParams {
  return { ...state, [action.key]: action.value };
}

/* ── Scene ────────────────────────────────────────────────────────────────── */

function Arrow({
  x1,
  y1,
  x2,
  y2,
  className,
  width = 2.5,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  className: string;
  width?: number;
}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3) return null;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const head = Math.min(9, len * 0.45);
  const bx = x2 - ux * head;
  const by = y2 - uy * head;
  return (
    <g className={className}>
      <line
        x1={x1}
        y1={y1}
        x2={bx}
        y2={by}
        stroke="currentColor"
        strokeWidth={width}
        strokeLinecap="round"
      />
      <polygon
        points={`${x2},${y2} ${bx - uy * head * 0.55},${by + ux * head * 0.55} ${bx + uy * head * 0.55},${by - ux * head * 0.55}`}
        fill="currentColor"
      />
    </g>
  );
}

function Scene({ f, t, ariaLabel }: { f: Flight; t: number; ariaLabel: string }) {
  const [containerRef, width] = useMeasuredWidth<HTMLDivElement>();
  if (width === null) return <div ref={containerRef} className="w-full" style={{ height: 220 }} />;

  // One metre is the same length across and up, so the path's shape is true.
  // The width sets the scale; the scene is only as tall as the flight needs.
  const margin = { top: 16, right: 16, bottom: 30, left: 56 };
  const innerW = width - margin.left - margin.right;
  const spanX = Math.max(f.range, 1) * 1.08;
  const spanY = Math.max(f.maxHeight, 1) * 1.15;
  const ppm = Math.min(innerW / spanX, 280 / spanY);
  const innerH = clamp(spanY * ppm, 110, 280);
  const height = innerH + margin.top + margin.bottom;
  const sx = (x: number) => margin.left + x * ppm;
  const sy = (y: number) => margin.top + innerH - y * ppm;

  const now = projectileAt(f, t);
  const ticks = niceTicks(0, innerW / ppm, Math.max(3, Math.round(innerW / 80)));
  const path: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const p = projectileAt(f, (f.tFlight * i) / 80);
    path.push(`${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`);
  }
  const marks = [];
  for (let s = 0.25; s < t - 1e-9; s += 0.25) marks.push(projectileAt(f, s));

  const vmax = Math.max(Math.hypot(f.vx, f.vy0), 1);
  const k = Math.min(70, innerH * 0.4) / vmax;
  const bx = sx(now.x);
  const by = sy(now.y);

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
          {/* ground, with metre ticks */}
          <line
            x1={margin.left - 40}
            x2={width - margin.right}
            y1={sy(0)}
            y2={sy(0)}
            className="stroke-line-strong"
            strokeWidth={2}
          />
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={sx(tick)}
                x2={sx(tick)}
                y1={sy(0)}
                y2={sy(0) + 5}
                className="stroke-faint"
              />
              <text
                x={sx(tick)}
                y={sy(0) + 18}
                textAnchor="middle"
                className="fill-muted text-[11px] tabular-nums"
              >
                {formatNumber(tick, 1)}
              </text>
            </g>
          ))}
          {/* the ledge */}
          {f.h0 > 0 ? (
            <rect
              x={margin.left - 24}
              y={sy(f.h0)}
              width={24}
              height={f.h0 * ppm}
              className="fill-sunken stroke-line"
            />
          ) : null}
          {/* the whole path, then a mark every quarter second so far */}
          <path
            d={path.join("")}
            fill="none"
            className="stroke-faint"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          {marks.map((m, i) => (
            <circle
              key={i}
              cx={sx(m.x)}
              cy={sy(m.y)}
              r={2.5}
              className="fill-ink-2"
              opacity={0.55}
            />
          ))}
          {/* shadows: the same instant, horizontal motion only and vertical motion only */}
          <circle cx={bx} cy={sy(0)} r={5} className="fill-chart-1" opacity={0.6} />
          <line
            x1={margin.left - 40}
            x2={margin.left - 40}
            y1={margin.top}
            y2={sy(0)}
            className="stroke-line"
          />
          <circle cx={margin.left - 40} cy={by} r={5} className="fill-chart-2" opacity={0.6} />
          {/* the ball and its velocity, split into parts */}
          <Arrow x1={bx} y1={by} x2={bx + now.vx * k} y2={by} className="text-chart-1" />
          <Arrow x1={bx} y1={by} x2={bx} y2={by - now.vy * k} className="text-chart-2" />
          <Arrow
            x1={bx}
            y1={by}
            x2={bx + now.vx * k}
            y2={by - now.vy * k}
            className="text-ink"
            width={1.75}
          />
          <circle cx={bx} cy={by} r={8} className="fill-ink stroke-surface" strokeWidth={2} />
          <text
            x={width - margin.right}
            y={sy(0) + 18}
            textAnchor="end"
            className="fill-muted text-[11px]"
          >
            x (m)
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ── Component ────────────────────────────────────────────────────────────── */

export default function ProjectileLab({
  params,
  compact = false,
  onInteract,
  onRunComplete,
}: SimulationProps) {
  const [launch, set] = useReducer(reducer, params, initialise);
  const f = useMemo(() => flight(launch), [launch]);
  const duration = Math.max(0.2, f.tFlight);
  const clock = useSimClock(duration, { onRunComplete, onInteract });
  const t = clamp(Math.round(clock.time * 100) / 100, 0, duration);
  const now = projectileAt(f, t);

  const yOf = useMemo(() => (s: number) => projectileAt(f, s).y, [f]);
  const vxOf = useMemo(() => () => f.vx, [f]);
  const vyOf = useMemo(() => (s: number) => projectileAt(f, s).vy, [f]);
  const vMax = Math.max(Math.abs(f.vx), Math.abs(f.vy0), Math.abs(projectileAt(f, duration).vy), 1);
  const vDomain = padRange(-vMax, vMax, 0.08, 2);
  const yDomain = padRange(0, f.maxHeight, 0.12, 1);

  const change = (key: keyof LaunchParams, value: number) => {
    set({ key, value });
    clock.reset();
  };

  const liveT = clock.running ? Math.floor(t * 2) / 2 : t;
  const live = projectileAt(f, liveT);
  const summary =
    `${clock.running ? "Running. " : ""}At t = ${trimmed(liveT)} s the ball is ${trimmed(live.x)} m across and ${trimmed(Math.max(0, live.y))} m up. ` +
    `vx = ${trimmed(live.vx)} m/s (never changes); vy = ${trimmed(live.vy)} m/s. ` +
    `It lands after ${trimmed(f.tFlight)} s, ${trimmed(f.range)} m away; its highest point is ${trimmed(f.maxHeight)} m.`;

  const sceneLabel = spoken(
    `Launch drawn to scale: ${trimmed(launch.v0)} metres per second at ${trimmed(launch.angle)} degrees from ${trimmed(launch.h0)} metres up. ` +
      `At ${trimmed(liveT)} seconds the ball is ${trimmed(live.x)} metres across and ${trimmed(Math.max(0, live.y))} metres up, ` +
      `with horizontal velocity ${trimmed(live.vx)} and vertical velocity ${trimmed(live.vy)} metres per second.`,
  );
  const graphTail = `At ${trimmed(liveT)} seconds: `;
  const plotHeight = compact ? 150 : 170;
  const common = { xDomain: [0, duration] as const, height: plotHeight, xLabel: "Time (s)" };

  return (
    <SimFrame
      title="Projectile Lab"
      description="A ball launched with no air resistance, drawn to scale. Its velocity is split into a horizontal part and a vertical part."
      compact={compact}
    >
      <div className={compact ? "space-y-3" : "space-y-4"}>
        <div className="rounded-lg border border-line bg-surface-2 px-1 pt-1">
          <Scene f={f} t={t} ariaLabel={sceneLabel} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-2 pb-1.5">
            <LegendItem label="vx, and the ground shadow" className="stroke-chart-1" />
            <LegendItem label="vy, and the wall shadow" className="stroke-chart-2" />
            <LegendItem label="v" className="stroke-ink" strokeWidth={1.75} />
          </div>
        </div>

        <ClockControls
          clock={clock}
          step={0.02}
          valueText={`${trimmed(t)} seconds, ${trimmed(now.x)} metres across, ${trimmed(Math.max(0, now.y))} metres up`}
        />

        <dl
          className={clsx(
            "grid grid-cols-2 gap-2",
            compact ? "@md:grid-cols-5" : "@lg:grid-cols-5",
          )}
        >
          <Stat label="Time t" value={`${fixed(t)} s`} />
          <Stat label="Across x" value={`${fixed(now.x)} m`} />
          <Stat label="Height y" value={`${fixed(Math.max(0, now.y))} m`} />
          <Stat label="vx" value={`${fixed(now.vx)} m/s`} />
          <Stat label="vy" value={`${fixed(now.vy)} m/s`} className="col-span-2 @md:col-span-1" />
        </dl>

        <div
          className={clsx("grid gap-3", compact ? "@min-[30rem]:grid-cols-3" : "@lg:grid-cols-3")}
        >
          <div className="min-w-0">
            <Plot
              {...common}
              yDomain={yDomain}
              yLabel="Height y (m)"
              ariaLabel={spoken(
                `Height versus time: a parabola peaking at ${trimmed(f.maxHeight)} metres at ${trimmed(f.tTop)} seconds. ${graphTail}${trimmed(Math.max(0, live.y))} metres.`,
              )}
            >
              <Curve f={yOf} className="stroke-faint" strokeWidth={1.5} dash="5 4" />
              <Curve f={yOf} to={t} className="stroke-chart-3" strokeWidth={2.5} />
              <VLine x={t} className="stroke-ink-2" dash="4 3" strokeWidth={1.25} />
              <Dot x={t} y={Math.max(0, now.y)} className="fill-chart-3 stroke-surface" />
            </Plot>
          </div>
          <div className="min-w-0">
            <Plot
              {...common}
              yDomain={vDomain}
              yLabel="vx (m/s)"
              ariaLabel={spoken(
                `Horizontal velocity versus time: flat at ${trimmed(f.vx)} metres per second the whole flight.`,
              )}
            >
              <HLine y={0} className="stroke-faint" dash="2 3" />
              <Curve f={vxOf} className="stroke-faint" strokeWidth={1.5} dash="5 4" />
              <Curve f={vxOf} to={t} className="stroke-chart-1" strokeWidth={2.5} />
              <VLine x={t} className="stroke-ink-2" dash="4 3" strokeWidth={1.25} />
              <Dot x={t} y={now.vx} className="fill-chart-1 stroke-surface" />
            </Plot>
          </div>
          <div className="min-w-0">
            <Plot
              {...common}
              yDomain={vDomain}
              yLabel="vy (m/s)"
              ariaLabel={spoken(
                `Vertical velocity versus time: a straight line from ${trimmed(f.vy0)} metres per second, falling 9.8 every second. ${graphTail}${trimmed(live.vy)} metres per second.`,
              )}
            >
              <HLine y={0} className="stroke-faint" dash="2 3" />
              <Curve f={vyOf} className="stroke-faint" strokeWidth={1.5} dash="5 4" />
              <Curve f={vyOf} to={t} className="stroke-chart-2" strokeWidth={2.5} />
              <VLine x={t} className="stroke-ink-2" dash="4 3" strokeWidth={1.25} />
              <Dot x={t} y={now.vy} className="fill-chart-2 stroke-surface" />
              {f.tTop > 0 && f.tTop < duration ? (
                <PlotLabel
                  x={f.tTop}
                  y={0}
                  text="top: vy = 0"
                  dx={6}
                  dy={-8}
                  anchor="auto"
                  className="fill-ink-2"
                />
              ) : null}
            </Plot>
          </div>
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Launch
          </legend>
          <div className="grid gap-x-5 gap-y-1 @xl:grid-cols-3">
            <SliderField
              label={<>Launch speed v&#8320;</>}
              value={launch.v0}
              min={1}
              max={30}
              step={0.5}
              onChange={(value) => change("v0", value)}
              display={`${trimmed(launch.v0)} m/s`}
              valueText={spoken(`${trimmed(launch.v0)} metres per second`)}
            />
            <SliderField
              label="Launch angle"
              value={launch.angle}
              min={0}
              max={90}
              step={1}
              onChange={(value) => change("angle", value)}
              display={`${trimmed(launch.angle)}°`}
              valueText={`${trimmed(launch.angle)} degrees`}
            />
            <SliderField
              label="Launch height"
              value={launch.h0}
              min={0}
              max={20}
              step={0.5}
              onChange={(value) => change("h0", value)}
              display={`${trimmed(launch.h0)} m`}
              valueText={`${trimmed(launch.h0)} metres`}
            />
          </div>
        </fieldset>

        <LiveSummary text={summary} />
      </div>
    </SimFrame>
  );
}
