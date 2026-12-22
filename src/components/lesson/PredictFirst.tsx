"use client";
/**
 * Predict first: the student picks what they expect (often a graph shape)
 * before running the simulation, and the answer is revealed once they have
 * both picked and watched the run to the end. Making a prediction first is
 * what turns watching into a test of their own idea.
 *
 * Nothing here is graded or saved: the pick lives in this component only.
 */
import { CheckCircle2, Lightbulb, RefreshCcw } from "lucide-react";
import { useCallback, useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { sketchY, type SketchShape } from "@/modules/simulations/sketches";
import { SimulationEmbed } from "./SimulationEmbed";

export interface PredictChoice {
  label: ReactNode;
  sketch?: SketchShape;
}

/** A small graph of one shape: axis, dashed zero line, the curve and its starting point. */
function Sketch({ shape }: { shape: SketchShape }) {
  const w = 120;
  const h = 46;
  const pad = 6;
  const toY = (v: number) => h / 2 - (v * (h - 2 * pad)) / 2;
  const points: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    points.push(`${(pad + u * (w - 2 * pad)).toFixed(1)},${toY(sketchY(shape, u)).toFixed(1)}`);
  }
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} className="block h-12 w-full">
      <line x1={pad} x2={pad} y1={2} y2={h - 2} className="stroke-faint" />
      <line x1={pad} x2={w - 2} y1={h / 2} y2={h / 2} className="stroke-faint" strokeDasharray="3 3" />
      <polyline points={points.join(" ")} fill="none" className="stroke-current" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pad} cy={toY(sketchY(shape, 0))} r={3.5} className="fill-current" />
    </svg>
  );
}

export function PredictFirst({
  simId,
  params,
  lessonId,
  question,
  choices,
  answer,
  reveal,
}: {
  simId: string;
  params?: Record<string, number | string>;
  lessonId: string;
  question: ReactNode;
  choices: PredictChoice[];
  answer: number;
  reveal: ReactNode;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [watched, setWatched] = useState(false);
  const name = useId();
  const revealed = picked !== null && watched;
  const onRunComplete = useCallback(() => setWatched(true), []);

  const status = revealed
    ? picked === answer
      ? "Your prediction matches what happened."
      : "Not quite: here is what happened."
    : picked !== null
      ? "Prediction made. Now run the simulation and watch it to the end."
      : watched
        ? "You've watched it. Pick what you expected to see, and the answer will show."
        : "Pick what you expect before you run it.";

  return (
    <div className="space-y-4">
      <fieldset className="rounded-xl border border-line bg-surface-2 p-4">
        <legend className="sr-only">Predict first</legend>
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent">
          <Lightbulb aria-hidden="true" className="size-4" />
          Predict first
        </p>
        <div className="mt-1.5 text-[0.9375rem] font-medium text-ink">{question}</div>
        <div className={cn("mt-3 grid gap-2", choices.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3")}>
          {choices.map((choice, i) => {
            const isPicked = picked === i;
            const isAnswer = revealed && i === answer;
            return (
              <label
                key={i}
                className={cn(
                  "flex min-h-12 cursor-pointer flex-col gap-1.5 rounded-lg border-2 bg-surface p-2.5 text-sm text-ink-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                  isAnswer ? "border-good" : isPicked ? "border-accent" : "border-line hover:border-line-strong",
                  revealed && !isAnswer && !isPicked && "opacity-60",
                  revealed && "cursor-default",
                )}
              >
                <input
                  type="radio"
                  name={name}
                  className="sr-only"
                  checked={isPicked}
                  disabled={revealed}
                  onChange={() => setPicked(i)}
                />
                {choice.sketch ? (
                  <span className={isAnswer ? "text-good" : isPicked ? "text-accent" : "text-ink-2"}>
                    <Sketch shape={choice.sketch} />
                  </span>
                ) : null}
                <span className="flex items-start gap-1.5">
                  {isAnswer ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-good" /> : null}
                  <span className="min-w-0">{choice.label}</span>
                  {isAnswer ? <span className="sr-only"> (what happened)</span> : null}
                  {isPicked && !revealed ? <span className="sr-only"> (your prediction)</span> : null}
                </span>
              </label>
            );
          })}
        </div>
        <p aria-live="polite" className="mt-3 text-sm text-muted">
          {status}
        </p>
        {revealed ? (
          <div className="mt-2 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink-2">
            {reveal}
            <button
              type="button"
              className="mt-2 inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-sm font-medium text-accent hover:underline"
              onClick={() => {
                setPicked(null);
                setWatched(false);
              }}
            >
              <RefreshCcw aria-hidden="true" className="size-4" />
              Predict again
            </button>
          </div>
        ) : null}
      </fieldset>
      <SimulationEmbed simId={simId} params={params} lessonId={lessonId} onRunComplete={onRunComplete} />
    </div>
  );
}
