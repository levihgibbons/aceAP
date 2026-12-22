"use client";

import clsx from "clsx";
import { Pause, Play, RotateCcw, Snail, StepBack, StepForward } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { SliderField, buttonClass, clamp, formatFixed, spoken } from "./Plot";

/*
 * A shared clock for the timed labs (Projectile, Energy, Spring): play, pause,
 * reset, slow motion and a time slider, with step buttons instead of
 * animation when the device asks for reduced motion. The model decides what
 * happens at each time; this only decides what time it is. Nothing plays on
 * its own.
 */

interface ClockState {
  time: number;
  playing: boolean;
  slow: boolean;
}

type ClockAction =
  | { type: "tick"; dt: number; duration: number }
  | { type: "play"; duration: number }
  | { type: "pause" }
  | { type: "reset" }
  | { type: "scrub"; time: number; duration: number }
  | { type: "slow"; on: boolean };

/** Slow motion runs the clock at a quarter of real time. */
export const SLOW_FACTOR = 0.25;

function reducer(state: ClockState, action: ClockAction): ClockState {
  switch (action.type) {
    case "tick": {
      if (!state.playing) return state;
      const time = state.time + action.dt * (state.slow ? SLOW_FACTOR : 1);
      return time >= action.duration
        ? { ...state, time: action.duration, playing: false }
        : { ...state, time };
    }
    case "play":
      return { ...state, playing: true, time: state.time >= action.duration ? 0 : state.time };
    case "pause":
      return state.playing ? { ...state, playing: false } : state;
    case "reset":
      return { ...state, time: 0, playing: false };
    case "scrub":
      return { ...state, time: clamp(action.time, 0, action.duration), playing: false };
    case "slow":
      return { ...state, slow: action.on };
  }
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

export interface SimClock {
  time: number;
  duration: number;
  playing: boolean;
  /** Playing and animating (false while reduced motion is on). */
  running: boolean;
  slow: boolean;
  reducedMotion: boolean;
  atEnd: boolean;
  play: () => void;
  pause: () => void;
  reset: () => void;
  scrub: (time: number) => void;
  setSlow: (on: boolean) => void;
}

/**
 * @param duration length of a run in seconds
 * @param onRunComplete called each time the clock reaches the end of the run,
 *   however it got there (playing, stepping or scrubbing)
 * @param onInteract called on every control the student uses
 */
export function useSimClock(
  duration: number,
  { onRunComplete, onInteract }: { onRunComplete?: () => void; onInteract?: () => void } = {},
): SimClock {
  const [state, dispatch] = useReducer(reducer, { time: 0, playing: false, slow: false });
  const reducedMotion = usePrefersReducedMotion();
  const running = state.playing && !reducedMotion;

  // Real elapsed time drives the clock, paused while the tab is hidden.
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last: number | null = null;
    const step = (now: number) => {
      if (last !== null)
        dispatch({ type: "tick", dt: clamp((now - last) / 1000, 0, 0.1), duration });
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const onVisibility = () => {
      if (document.hidden) dispatch({ type: "pause" });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [running, duration]);

  // A new setting that shortens the run must not leave the clock past its end.
  useEffect(() => {
    if (state.time > duration) dispatch({ type: "scrub", time: duration, duration });
  }, [duration, state.time]);

  const atEnd = state.time >= duration - 1e-9;
  const completeRef = useRef(onRunComplete);
  useEffect(() => {
    completeRef.current = onRunComplete;
  }, [onRunComplete]);
  useEffect(() => {
    if (atEnd) completeRef.current?.();
  }, [atEnd]);

  const act = useCallback(
    (action: ClockAction) => {
      dispatch(action);
      onInteract?.();
    },
    [onInteract],
  );

  return {
    time: state.time,
    duration,
    playing: state.playing,
    running,
    slow: state.slow,
    reducedMotion,
    atEnd,
    play: () => act({ type: "play", duration }),
    pause: () => act({ type: "pause" }),
    reset: () => act({ type: "reset" }),
    scrub: (time) => act({ type: "scrub", time, duration }),
    setSlow: (on) => act({ type: "slow", on }),
  };
}

/** Play / pause, reset, slow motion and the time slider for a SimClock. */
export function ClockControls({
  clock,
  valueText,
  step = 0.05,
}: {
  clock: SimClock;
  /** Spoken description of the moment the slider is on, e.g. "1.2 seconds, height 4 metres". */
  valueText: string;
  step?: number;
}) {
  const { time, duration, running, reducedMotion, atEnd, slow } = clock;
  const runLabel = running ? "Pause" : atEnd ? "Run again" : time > 0 ? "Resume" : "Run";
  const stepBy = Math.max(step * 4, duration / 20);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div className="flex flex-wrap gap-2">
          {reducedMotion ? (
            <>
              <button
                type="button"
                className={buttonClass("secondary")}
                onClick={() => clock.scrub(time - stepBy)}
                disabled={time <= 0}
              >
                <StepBack aria-hidden="true" className="size-4" />
                Back
              </button>
              <button
                type="button"
                className={buttonClass("primary")}
                onClick={() => clock.scrub(time + stepBy)}
                disabled={atEnd}
              >
                <StepForward aria-hidden="true" className="size-4" />
                Forward
              </button>
            </>
          ) : (
            <button
              type="button"
              className={clsx(buttonClass("primary"), "min-w-30")}
              onClick={() => (running ? clock.pause() : clock.play())}
            >
              {running ? (
                <Pause aria-hidden="true" className="size-4" />
              ) : (
                <Play aria-hidden="true" className="size-4" />
              )}
              {runLabel}
            </button>
          )}
          <button type="button" className={buttonClass("secondary")} onClick={clock.reset}>
            <RotateCcw aria-hidden="true" className="size-4" />
            Reset
          </button>
          {reducedMotion ? null : (
            <button
              type="button"
              aria-pressed={slow}
              className={buttonClass("chip", slow)}
              onClick={() => clock.setSlow(!slow)}
            >
              <Snail aria-hidden="true" className="size-4" />
              Slow motion
            </button>
          )}
        </div>
        <div className="min-w-48 flex-1">
          <SliderField
            label="Time t"
            value={Math.round(time / step) * step}
            min={0}
            max={duration}
            step={step}
            // A range input stops at the last whole step below max; treat that as the end.
            onChange={(value) => clock.scrub(value > duration - step ? duration : value)}
            display={`${formatFixed(time, 2)} s`}
            valueText={spoken(valueText)}
          />
        </div>
      </div>
      {reducedMotion ? (
        <p className="text-xs text-muted">
          Animation is off because your device asks for reduced motion. Step through time with the
          buttons or the slider.
        </p>
      ) : null}
    </div>
  );
}
