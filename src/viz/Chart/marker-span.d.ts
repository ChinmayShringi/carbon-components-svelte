import type { ChartScales } from "./model.js";

export type MarkerSpan = {
  /** The ends as the x scale takes them: epoch ms, numbers or slot indexes. */
  from: number;
  to: number;
  /** The ends in pixels, inside the plot. */
  start: number;
  end: number;
  /** Whether the span goes on past that end of the plot. */
  startsBefore: boolean;
  endsAfter: boolean;
};

export function spanOf(
  scales: ChartScales,
  a: number,
  b: number,
): MarkerSpan | null;

export function placeSpanLabel(
  scales: ChartScales,
  span: MarkerSpan,
  label: string,
): { x: number; y: number; anchor: "start" | "end" };
