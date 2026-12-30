// @ts-check
// Where a span of the x axis is on the plot, for `ChartMarker`.
import { labelWidth } from "./label-layout.js";

const GAP = 6;
/** From the edge of the plot to the baseline of a label in it. */
const BASELINE = 14;

/**
 * The span in pixels along the x axis. Slots, as bars have, are in it as a
 * whole. `null` when it is not on the plot.
 * @param {import("./model.d.ts").ChartScales} scales
 * @param {number} a
 * @param {number} b
 * @returns {import("./marker-span.d.ts").MarkerSpan | null}
 */
export function spanOf(scales, a, b) {
  const { x, plot, horizontal, kind, step = 0 } = scales;
  const [low, high] = horizontal ? [plot.y0, plot.y1] : [plot.x0, plot.x1];
  let from = Math.min(a, b);
  let to = Math.max(a, b);
  let before = false;
  let after = false;
  if (kind === "category") {
    const values = scales.bandValues ?? scales.categories.map((_, i) => i);
    before = from < values[0];
    after = to > values[values.length - 1];
    [from, to] = [
      values.findIndex((value) => value >= from),
      values.filter((value) => value <= to).length - 1,
    ];
    if (from === -1 || to < from) return null;
  }
  const start = x.map(from) - step / 2;
  const end = x.map(to) + step / 2;
  if (!(end >= low && start <= high)) return null;
  return {
    from,
    to,
    start: Math.max(start, low),
    end: Math.min(end, high),
    startsBefore: before || start < low - 0.5,
    endsAfter: after || end > high + 0.5,
  };
}

/**
 * Where the label of a span goes: outside it at the start, else at the end,
 * else in it.
 * @param {import("./model.d.ts").ChartScales} scales
 * @param {import("./marker-span.d.ts").MarkerSpan} span
 * @param {string} label
 * @returns {{ x: number; y: number; anchor: "start" | "end" }}
 */
export function placeSpanLabel({ plot, horizontal }, { start, end }, label) {
  if (horizontal) {
    const room = BASELINE + GAP;
    const y =
      start - room >= plot.y0
        ? start - GAP
        : end + room <= plot.y1
          ? end + BASELINE
          : start + BASELINE;
    return { x: plot.x1 - GAP, y, anchor: "end" };
  }
  const width = labelWidth(label) + GAP;
  const y = plot.y0 + BASELINE;
  if (start - width >= plot.x0) return { x: start - GAP, y, anchor: "end" };
  if (end + width <= plot.x1) return { x: end + GAP, y, anchor: "start" };
  return { x: start + GAP, y, anchor: "start" };
}
