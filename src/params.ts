// The param-bag contract: darktable's saturation-curve params under the
// stage's qualified keys. They are the GPU uniforms as they are: the nodes as
// a vec2[20] array with a count, the rest as ints and a float. A value of the
// wrong type or out of range reads as its default, key by key, as the GPU
// binds it, so the panel and the shader always see the same curve.
//
// Beside them, `knots` holds the curve's spline solved from those params, as
// a vec3[20] of x, y and tangent. The shader only evaluates it: Direct3D 11
// can't link the tangent solvers per pixel. It is never read back; every
// writer goes through bagPatch, so presets, copy and paste and masks carry
// knots that match the params beside them.

import {
  DEFAULT_PARAMS,
  INTERPOLATIONS,
  MAX_NODES,
  MODES,
  SELECT_BY,
  STRENGTH_LIMIT,
  curveKnots,
  type CurveNode,
  type Params,
} from "./model";
import type { SplineKnots } from "./spline";

export const EXT_ID = "saturation-curve";
export const STAGE_ID = `${EXT_ID}.lab`;

export const PARAM_KEYS = ["selectBy", "mode", "strength", "interpolation", "count", "nodes", "knots"] as const;
export type ParamKey = (typeof PARAM_KEYS)[number];

export const qualified = (key: ParamKey): string => `${STAGE_ID}.${key}`;

type BagValue = number | number[];

/** The nodes as the uniform holds them: x, y pairs, unused pairs zero. */
export function flattenNodes(nodes: readonly CurveNode[]): number[] {
  const out = new Array<number>(2 * MAX_NODES).fill(0);
  nodes.slice(0, MAX_NODES).forEach((n, k) => {
    out[2 * k] = n.x;
    out[2 * k + 1] = n.y;
  });
  return out;
}

/** The solved knots as the uniform holds them: x, y, tangent triples, the last
 *  repeated through the unused ones. An edit saved by 1.0.0 has no knots, so the
 *  shader reads the declared default with the edit's own node count; repeated,
 *  the flat default's last knot keeps that curve flat, where zeros would read as
 *  knots at 0. */
export function flattenKnots({ x, y, dy }: SplineKnots): number[] {
  const out = new Array<number>(3 * MAX_NODES).fill(0);
  const last = Math.min(x.length, MAX_NODES) - 1;
  for (let k = 0; k < MAX_NODES; k++) {
    const i = Math.min(k, last);
    out[3 * k] = x[i];
    out[3 * k + 1] = y[i];
    out[3 * k + 2] = dy[i];
  }
  return out;
}

export function bagPatch(p: Params): Record<string, BagValue> {
  return {
    [qualified("selectBy")]: p.selectBy,
    [qualified("mode")]: p.mode,
    [qualified("strength")]: p.strength,
    [qualified("interpolation")]: p.interpolation,
    [qualified("count")]: Math.min(p.nodes.length, MAX_NODES),
    [qualified("nodes")]: flattenNodes(p.nodes),
    [qualified("knots")]: flattenKnots(curveKnots(p)),
  };
}

function readChoice<T extends number>(v: unknown, choices: Readonly<Record<string, T>>, fallback: T): T {
  return Object.values(choices).find((c) => c === v) ?? fallback;
}

/** `bag` is the host's untyped per-photo bag (any extension writes to it). */
export function readParams(bag: Readonly<Record<string, unknown>>): Params {
  const strength = bag[qualified("strength")];
  const count = bag[qualified("count")];
  const stored = bag[qualified("nodes")];
  const flat =
    Array.isArray(stored) && stored.length === 2 * MAX_NODES && stored.every((v) => typeof v === "number" && Number.isFinite(v))
      ? (stored as number[])
      : flattenNodes(DEFAULT_PARAMS.nodes);
  const n =
    typeof count === "number" && Number.isFinite(count)
      ? Math.min(MAX_NODES, Math.max(1, Math.round(count)))
      : DEFAULT_PARAMS.nodes.length;
  const nodes: CurveNode[] = [];
  for (let k = 0; k < n; k++) nodes.push({ x: flat[2 * k], y: flat[2 * k + 1] });
  return {
    selectBy: readChoice(bag[qualified("selectBy")], SELECT_BY, DEFAULT_PARAMS.selectBy),
    mode: readChoice(bag[qualified("mode")], MODES, DEFAULT_PARAMS.mode),
    strength:
      typeof strength === "number" && Number.isFinite(strength)
        ? Math.min(STRENGTH_LIMIT, Math.max(-STRENGTH_LIMIT, strength))
        : DEFAULT_PARAMS.strength,
    interpolation: readChoice(bag[qualified("interpolation")], INTERPOLATIONS, DEFAULT_PARAMS.interpolation),
    nodes,
  };
}

export const resetPatch = (): Record<string, BagValue> => bagPatch(DEFAULT_PARAMS);
