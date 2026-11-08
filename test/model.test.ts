// The curve and the per-pixel maths against darktable's own color zones
// (test/reference: darktable 5.6.1's splines.cpp and colorzones.c compiled
// as they are). darktable samples the curve into a 65536-entry table of
// 16-bit values and interpolates it; the port evaluates the spline where the
// table is read and rounds it as the table does, so the two agree to one
// table step (1/65536) and a pixel's chroma to about twice that, relative.
// Outside [0, 1] darktable's lookup extrapolates its end entries with weights
// in the hundreds, which costs float up to about 1e-4 of the value: selectors
// there, and the pixels whose selector lands there (below L 0 in smooth mode
// by lightness), get that much room.

import { describe, expect, it } from "vitest";
import {
  DEFAULT_PARAMS,
  INTERPOLATIONS,
  MODES,
  SELECT_BY,
  curveAt,
  defaultNodes,
  isIdle,
  labFromLinearSrgb,
  linearSrgbFromLab,
  processLab,
  processPixel,
  type Params,
  type Vec3,
} from "../src/model";
import vectors from "./reference/vectors.json";

interface DtCase {
  name: string;
  selectBy: number;
  mode: number;
  strength: number;
  interpolation: number;
  nodes: [number, number][];
  curve: number[];
  out: number[];
}

const TABLE_STEP = 1 / 65536;
const EXTRAPOLATION_NOISE = 2e-4;

function paramsOf(c: DtCase): Params {
  return {
    selectBy: c.selectBy as Params["selectBy"],
    mode: c.mode as Params["mode"],
    strength: c.strength,
    interpolation: c.interpolation as Params["interpolation"],
    nodes: c.nodes.map(([x, y]) => ({ x, y })),
  };
}

const cases = vectors.cases as DtCase[];
const lab = vectors.lab as number[];

describe("curveAt against darktable's table lookup", () => {
  for (const c of cases) {
    it(c.name, () => {
      const p = paramsOf(c);
      let inside = 0;
      let outside = 0;
      vectors.selects.forEach((s, i) => {
        const d = Math.abs(curveAt(p, s) - c.curve[i]);
        if (s >= 0 && s <= 1) inside = Math.max(inside, d);
        else outside = Math.max(outside, d);
      });
      expect(inside).toBeLessThanOrEqual(TABLE_STEP * 1.01);
      expect(outside).toBeLessThan(EXTRAPOLATION_NOISE);
    });
  }
});

describe("processLab against darktable's process_v3 (smooth) and process_v1 (strong)", () => {
  for (const c of cases) {
    it(c.name, () => {
      const p = paramsOf(c);
      for (let i = 0; i < lab.length; i += 3) {
        const input: Vec3 = [lab[i], lab[i + 1], lab[i + 2]];
        const chroma = Math.hypot(input[1], input[2]);
        const [L, a, b] = processLab(p, input);
        expect(Math.abs(L - c.out[i])).toBeLessThanOrEqual(1e-5 * Math.abs(input[0]) + 1e-6);
        const relative = c.selectBy === 0 && c.mode === 0 && input[0] < 0 ? EXTRAPOLATION_NOISE : 2.7 * TABLE_STEP;
        const tolerance = relative * chroma + 1e-6;
        expect(Math.abs(a - c.out[i + 1])).toBeLessThanOrEqual(tolerance);
        expect(Math.abs(b - c.out[i + 2])).toBeLessThanOrEqual(tolerance);
      }
    });
  }
});

describe("hue's periodic wrap", () => {
  it("treats a node at x = 1 as the same hue as x = 0", () => {
    const at1: Params = { ...DEFAULT_PARAMS, nodes: [{ x: 0.1, y: 0.7 }, { x: 0.5, y: 0.4 }, { x: 1, y: 0.6 }] };
    const at0: Params = { ...DEFAULT_PARAMS, nodes: [{ x: 0, y: 0.6 }, { x: 0.1, y: 0.7 }, { x: 0.5, y: 0.4 }] };
    for (const x of [0, 0.05, 0.3, 0.7, 0.95, 0.999]) expect(curveAt(at1, x)).toBeCloseTo(curveAt(at0, x), 6);
  });
});

describe("defaults", () => {
  it("are darktable's: select by hue, smooth, mix 0, centripetal, two flat nodes", () => {
    expect(DEFAULT_PARAMS).toEqual({
      selectBy: SELECT_BY.hue,
      mode: MODES.smooth,
      strength: 0,
      interpolation: INTERPOLATIONS.centripetal,
      nodes: [
        { x: 0.25, y: 0.5 },
        { x: 0.75, y: 0.5 },
      ],
    });
  });

  it("put the two nodes on the ends for lightness and chroma, a period apart for hue", () => {
    expect(defaultNodes(SELECT_BY.lightness)).toEqual([
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ]);
    expect(defaultNodes(SELECT_BY.chroma)).toEqual([
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ]);
    expect(defaultNodes(SELECT_BY.hue)).toEqual([
      { x: 0.25, y: 0.5 },
      { x: 0.75, y: 0.5 },
    ]);
  });
});

describe("isIdle", () => {
  it("is true while every node sits on the centre line, whatever the mix", () => {
    expect(isIdle(DEFAULT_PARAMS)).toBe(true);
    expect(isIdle({ ...DEFAULT_PARAMS, strength: 150, mode: MODES.strong })).toBe(true);
  });

  it("is false once a node leaves it", () => {
    expect(isIdle({ ...DEFAULT_PARAMS, nodes: [{ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.51 }] })).toBe(false);
  });

  it("leaves pixels alone at the defaults", () => {
    const px: Vec3 = [0.3, 0.12, 0.05];
    expect(processPixel(DEFAULT_PARAMS, px)).toEqual(px);
  });
});

describe("Lab", () => {
  it("round-trips linear Rec.709 through D50 Lab", () => {
    const rgb: Vec3 = [0.42, 0.13, 0.77];
    const back = linearSrgbFromLab(labFromLinearSrgb(rgb));
    back.forEach((v, i) => expect(v).toBeCloseTo(rgb[i], 10));
  });
});

describe("processPixel", () => {
  it("desaturates a display pixel to its own grey when the curve is at 0", () => {
    const p: Params = { ...DEFAULT_PARAMS, selectBy: SELECT_BY.lightness, nodes: [{ x: 0, y: 0 }, { x: 1, y: 0 }] };
    const out = processPixel(p, [0.8, 0.3, 0.2]);
    expect(Math.abs(out[0] - out[1])).toBeLessThan(1e-4);
    expect(Math.abs(out[1] - out[2])).toBeLessThan(1e-4);
  });

  it("keeps values past white unclipped", () => {
    const p: Params = { ...DEFAULT_PARAMS, selectBy: SELECT_BY.lightness, nodes: [{ x: 0, y: 0.6 }, { x: 1, y: 0.6 }] };
    const out = processPixel(p, [1.4, 1.2, 1.1]);
    expect(Math.max(...out)).toBeGreaterThan(1.2);
  });
});
