// The graph's background: the LCh cells behind the saturation curve.

import { describe, expect, it } from "vitest";
import { BASE_LCH, CELLS_X, CELLS_Y, backgroundCells, cellLch } from "../src/graph-model";
import { SELECT_BY } from "../src/model";

const rgbOf = (css: string): number[] => (css.match(/\d+/g) ?? []).map(Number);
const spread = (css: string): number => Math.max(...rgbOf(css)) - Math.min(...rgbOf(css));
const sum = (css: string): number => rgbOf(css).reduce((a, b) => a + b, 0);

describe("background", () => {
  it("is darktable's 64 × 36 grid", () => {
    expect(backgroundCells(SELECT_BY.hue)).toHaveLength(CELLS_X * CELLS_Y);
    expect(backgroundCells(SELECT_BY.hue)).toBe(backgroundCells(SELECT_BY.hue));
  });

  it("doubles the chroma at the top and removes it at the bottom", () => {
    // darktable's rows sit half a row off its grid lines: the top row is
    // jj = 1 + 0.5/35, the middle one 0.5.
    expect(cellLch(SELECT_BY.hue, 10, 0)[1] / cellLch(SELECT_BY.hue, 10, CELLS_Y / 2)[1]).toBeCloseTo(2 * (1 + 0.5 / 35), 9);
    expect(cellLch(SELECT_BY.hue, 10, CELLS_Y - 1)[1]).toBeLessThan(2);
    const cells = backgroundCells(SELECT_BY.hue);
    const bottom = cells[(CELLS_Y - 1) * CELLS_X + 20];
    const top = cells[20];
    expect(spread(bottom)).toBeLessThan(8);
    expect(spread(top)).toBeGreaterThan(spread(bottom) + 60);
  });

  it("runs dark to light by lightness, grey to colourful by chroma, round the hues by hue", () => {
    const mid = CELLS_Y / 2;
    const L = backgroundCells(SELECT_BY.lightness);
    expect(sum(L[mid * CELLS_X + 2])).toBeLessThan(sum(L[mid * CELLS_X + CELLS_X - 3]));
    const C = backgroundCells(SELECT_BY.chroma);
    expect(spread(C[mid * CELLS_X + 1])).toBeLessThan(spread(C[mid * CELLS_X + CELLS_X - 2]));
    expect(cellLch(SELECT_BY.hue, 0, mid)[2]).toBe(0);
    expect(cellLch(SELECT_BY.hue, CELLS_X - 1, mid)[2]).toBe(1);
  });

  it("bases lightness and chroma on darktable's default colour, sRGB (0, 0.3, 0.7)", () => {
    expect(cellLch(SELECT_BY.lightness, 5, 5)[2]).toBe(BASE_LCH[2]);
    expect(BASE_LCH[2]).toBeGreaterThan(0.7);
    expect(BASE_LCH[2]).toBeLessThan(0.8);
  });
});
