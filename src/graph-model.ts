// The graph's pure geometry and background, after color zones' drawing area
// (colorzones.c _area_draw_callback and _draw_background, at zoom 1): a 5 px
// inset around the plot, and behind the curve a 64 × 36 grid of LCh cells
// that shows what the saturation curve does along the chosen axis. Without a
// picked colour darktable bases the cells on display sRGB (0, 0.3, 0.7), with
// its default background saturation factor of 0.5.

import {
  SELECT_BY,
  encodePerceptual,
  labFromLinearSrgb,
  linearSrgbFromLab,
  srgbToLinear,
  type SelectBy,
  type Vec3,
} from "./model";

/** DT_IOP_COLORZONES_INSET. */
export const INSET = 5;
/** The plot's height over its width. */
export const PLOT_ASPECT = 0.6;
/** DT_COLORZONES_CELLSI × DT_COLORZONES_CELLSJ. */
export const CELLS_X = 64;
export const CELLS_Y = 36;
/** plugins/darkroom/colorzones/bg_sat_factor's default. */
export const BG_SAT_FACTOR = 0.5;

export interface PlotGeometry {
  width: number;
  height: number;
  plotW: number;
  plotH: number;
}

export function plotGeometry(width: number): PlotGeometry {
  const plotW = Math.max(1, width - 2 * INSET);
  const plotH = Math.round(plotW * PLOT_ASPECT);
  return { width, height: plotH + 2 * INSET, plotW, plotH };
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** A pointer offset inside a box of `boxW` × `boxH` px, in curve units,
 *  clamped to the plot as darktable's motion handler clamps the mouse. */
export function toPlot(boxW: number, boxH: number, px: number, py: number): { x: number; y: number } {
  const w = Math.max(1, boxW - 2 * INSET);
  const h = Math.max(1, boxH - 2 * INSET);
  return { x: clamp01((px - INSET) / w), y: 1 - clamp01((py - INSET) / h) };
}

type Lch = Vec3;

function lchFromLab([L, a, b]: Vec3): Lch {
  const t = Math.atan2(b, a);
  return [L, Math.hypot(a, b), t > 0 ? t / (2 * Math.PI) : 1 - Math.abs(t) / (2 * Math.PI)];
}

/** _select_base_display_color without a picked colour. */
export const BASE_LCH: Lch = lchFromLab(labFromLinearSrgb([srgbToLinear(0), srgbToLinear(0.3), srgbToLinear(0.7)]));

/** The LCh of cell (i, j), j counted from the top, on the saturation tab. */
export function cellLch(selectBy: SelectBy, i: number, j: number): Lch {
  const normalizeC = 128 * BG_SAT_FACTOR * Math.SQRT2;
  const jj = 1 - (j - 0.5) / (CELLS_Y - 1);
  const ii = (i + 0.5) / (CELLS_X - 1);
  const iih = i / (CELLS_X - 1);
  const [L, C, h] =
    selectBy === SELECT_BY.lightness
      ? [100 * ii, normalizeC * 0.5, BASE_LCH[2]]
      : selectBy === SELECT_BY.chroma
        ? [50, BASE_LCH[1] * 2 * BG_SAT_FACTOR * ii, BASE_LCH[2]]
        : [50, normalizeC * 0.5, iih];
  return [L, C * 2 * jj, h];
}

/** COLORZONES_DRAW_BACKGROUD_BOX: Lab, the exposure module's gamut squeeze
 *  past L 100, then display sRGB. */
export function cellCss(lch: Lch): string {
  const [L, C, h] = lch;
  const L0 = L;
  const a = Math.cos(2 * Math.PI * h) * C;
  const b = Math.sin(2 * Math.PI * h) * C;
  const lcap = Math.min(100, L);
  const clip = 1 - ((lcap - L0) / 100) * (Math.min(80, Math.max(0, L - 20)) / 80);
  const squeeze = L0 === 0 ? 1 : (L / L0) * clip * clip * clip;
  const rgb = linearSrgbFromLab([L, a * squeeze, b * squeeze]);
  const byte = (v: number) => Math.round(clamp01(encodePerceptual(v)) * 255);
  return `rgb(${byte(rgb[0])}, ${byte(rgb[1])}, ${byte(rgb[2])})`;
}

const cache = new Map<SelectBy, string[]>();

/** The cells' colours, row by row from the top, memoised per axis. */
export function backgroundCells(selectBy: SelectBy): readonly string[] {
  const hit = cache.get(selectBy);
  if (hit) return hit;
  const cells: string[] = [];
  for (let j = 0; j < CELLS_Y; j++) for (let i = 0; i < CELLS_X; i++) cells.push(cellCss(cellLch(selectBy, i, j)));
  cache.set(selectBy, cells);
  return cells;
}
