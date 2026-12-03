// The param-bag contract: darktable's saturation-curve params under the
// stage's qualified keys, the nodes as a fixed vec2[20] uniform with a count.
// A value of the wrong type or out of range reads as its default, key by key,
// as the GPU binds it. The spline solved from them, a vec3[20], is never
// stored: the stage derives it from the params as read here.

import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, INTERPOLATIONS, MAX_NODES, MODES, SELECT_BY, strengthen, type Params } from "../src/model";
import { PARAM_KEYS, STAGE_ID, bagPatch, qualified, readParams, resetPatch, solvedKnots } from "../src/params";
import { splineKnots } from "../src/spline";

const edited: Params = {
  selectBy: SELECT_BY.lightness,
  mode: MODES.strong,
  strength: -40,
  interpolation: INTERPOLATIONS.monotone,
  nodes: [
    { x: 0, y: 0.3 },
    { x: 0.4, y: 0.8 },
    { x: 1, y: 0.5 },
  ],
};

describe("bagPatch", () => {
  // Core's Slider passes a typed value through as it is; the bag holds what the
  // mix's step-1, ±200 track can show.
  it("clamps the mix to ±200 and rounds it to a whole percent", () => {
    for (const [typed, stored] of [[999, 200], [-999, -200], [37.6, 38], [-12.4, -12]] as const) {
      expect(bagPatch({ ...edited, strength: typed })[qualified("strength")]).toBe(stored);
    }
  });

  // Stored knots went stale beside a mix the field could not show (1.0.2 kept
  // -999 with its knots); the stage derives them instead.
  it("stores no knots", () => {
    expect(PARAM_KEYS).not.toContain("knots");
    expect(Object.keys(bagPatch(edited))).not.toContain(`${STAGE_ID}.knots`);
  });

  it("writes every key under the stage id", () => {
    const patch = bagPatch(DEFAULT_PARAMS);
    expect(Object.keys(patch).sort()).toEqual(PARAM_KEYS.map(qualified).sort());
    expect(PARAM_KEYS.map(qualified).every((k) => k.startsWith(`${STAGE_ID}.`))).toBe(true);
  });

  it("flattens the nodes into twenty pairs, unused ones zero, with the count", () => {
    const patch = bagPatch(edited);
    const nodes = patch[qualified("nodes")] as number[];
    expect(nodes).toHaveLength(2 * MAX_NODES);
    expect(nodes.slice(0, 6)).toEqual([0, 0.3, 0.4, 0.8, 1, 0.5]);
    expect(nodes.slice(6).every((v) => v === 0)).toBe(true);
    expect(patch[qualified("count")]).toBe(3);
  });

});

describe("solvedKnots", () => {
  // The shader only evaluates the curve: the knots it reads must be the ones
  // the CPU curve is built from, the mix applied and, by hue, wrapped and sorted.
  it("solves the knots, x, y and tangent each, for every interpolation, open and periodic", () => {
    const sets: Record<string, Params["nodes"]> = {
      open: edited.nodes,
      periodic: [
        { x: 0.1, y: 0.7 },
        { x: 0.5, y: 0.4 },
        { x: 1, y: 0.6 },
      ],
    };
    for (const [shape, nodes] of Object.entries(sets)) {
      const periodic = shape === "periodic";
      for (const interpolation of Object.values(INTERPOLATIONS)) {
        const p: Params = { ...edited, selectBy: periodic ? SELECT_BY.hue : SELECT_BY.lightness, interpolation, nodes };
        const solved = splineKnots(
          nodes.map((n) => ({ x: n.x, y: strengthen(n.y, p.strength) })),
          interpolation,
          periodic,
        );
        const last = solved.x.length - 1;
        const expected = Array.from({ length: MAX_NODES }, (_, k) => {
          const i = Math.min(k, last);
          return [solved.x[i], solved.y[i], solved.dy[i]];
        }).flat();
        expect(solvedKnots(p), `${shape}, interpolation ${interpolation}`).toEqual(expected);
      }
    }
  });

  it("wraps hue's knots into [0, 1) and sorts them", () => {
    const p: Params = { ...DEFAULT_PARAMS, nodes: [{ x: 0.25, y: 0.7 }, { x: 0.5, y: 0.4 }, { x: 1, y: 0.6 }] };
    const knots = solvedKnots(p);
    expect([knots[0], knots[1], knots[3], knots[6]]).toEqual([0, 0.6, 0.25, 0.5]);
  });

  // The uniform's default, drawn when the derive fails, is read with the edit's
  // own node count: past the second knot it must still find the flat curve's
  // last knot, not zeros that would read as knots at 0.
  it("solves flat knots at the defaults, the last repeated through every unused entry", () => {
    const knots = solvedKnots(DEFAULT_PARAMS);
    expect(knots.slice(0, 6)).toEqual([0.25, 0.5, 0, 0.75, 0.5, 0]);
    for (let k = 2; k < MAX_NODES; k++) expect(knots.slice(3 * k, 3 * k + 3)).toEqual([0.75, 0.5, 0]);
  });
});

describe("readParams", () => {
  it("round-trips bagPatch", () => {
    expect(readParams(bagPatch(edited))).toEqual(edited);
    expect(readParams(bagPatch(DEFAULT_PARAMS))).toEqual(DEFAULT_PARAMS);
  });

  it("reads an empty bag as the defaults", () => {
    expect(readParams({})).toEqual(DEFAULT_PARAMS);
  });

  it("reads values of the wrong type or out of range as their defaults", () => {
    const bag = {
      ...bagPatch(edited),
      [qualified("selectBy")]: 3,
      [qualified("mode")]: "strong",
      [qualified("strength")]: Number.NaN,
      [qualified("interpolation")]: 1.5,
    };
    const p = readParams(bag);
    expect(p.selectBy).toBe(DEFAULT_PARAMS.selectBy);
    expect(p.mode).toBe(DEFAULT_PARAMS.mode);
    expect(p.strength).toBe(DEFAULT_PARAMS.strength);
    expect(p.interpolation).toBe(DEFAULT_PARAMS.interpolation);
    expect(p.nodes).toEqual(edited.nodes);
  });

  it("clamps the count to 1..20, taking the nodes the GPU would", () => {
    const nodes = bagPatch(edited)[qualified("nodes")];
    expect(readParams({ [qualified("nodes")]: nodes, [qualified("count")]: 0 }).nodes).toEqual([edited.nodes[0]]);
    expect(readParams({ [qualified("nodes")]: nodes, [qualified("count")]: 2 }).nodes).toEqual(edited.nodes.slice(0, 2));
    expect(readParams({ [qualified("nodes")]: nodes, [qualified("count")]: 99 }).nodes).toHaveLength(MAX_NODES);
  });

  it("falls back to the default nodes when the stored ones are malformed", () => {
    const bag = { [qualified("nodes")]: [0, 1, 2], [qualified("count")]: 2 };
    expect(readParams(bag).nodes).toEqual(DEFAULT_PARAMS.nodes);
  });

  it("clamps the mix to darktable's ±200 %", () => {
    expect(readParams({ [qualified("strength")]: 900 }).strength).toBe(200);
    expect(readParams({ [qualified("strength")]: -900 }).strength).toBe(-200);
  });

  // The field shows the mix snapped to its step; the curve drawn and rendered
  // must be the same one.
  it("reads the mix as the field shows it, a whole percent", () => {
    expect(readParams({ [qualified("strength")]: 37.6 }).strength).toBe(38);
    expect(readParams({ [qualified("strength")]: -12.4 }).strength).toBe(-12);
  });
});

describe("resetPatch", () => {
  it("is the defaults' patch", () => {
    expect(resetPatch()).toEqual(bagPatch(DEFAULT_PARAMS));
  });
});
