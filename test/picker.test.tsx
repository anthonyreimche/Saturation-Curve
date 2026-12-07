// The Picker: it holds core's pick-drag tool, reads the pressed pixel through
// core's sampleView with this stage left out, and marks where that colour
// sits on the curve's current select-by axis, as Colour Zones marks its
// picked colour. The marker is a reading of the photo, so a mask's copy of
// the panel has neither the button nor the marker.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate } from "../src/index";
import { DEFAULT_PARAMS, MODES, SELECT_BY, type Params } from "../src/model";
import { SaturationCurvePanel } from "../src/Panel";
import { bagPatch, resetPatch } from "../src/params";
import { React } from "../src/rt";
import type { NodeCurvePlot } from "../src/safelight";
import { fakeApi, type Rig } from "./support/fake-api";

type Rgb = readonly [number, number, number];

// Display sRGB colours, and where each lands on every axis (D50 Lab, worked
// out apart from the extension): lightness L/100, chroma C/128 (smooth) or
// C/(128·√2) (strong), hue as a turn counted from the +a axis.
const GREY: Rgb = [0.5, 0.5, 0.5];
const RED: Rgb = [0.8, 0.2, 0.2];
const BLUE: Rgb = [0.2, 0.2, 0.8];
const PINK: Rgb = [0.9, 0.1, 0.6];

const PLOT: NodeCurvePlot = { left: 8, top: 8, width: 128, height: 72, x: (v) => 8 + v * 128, y: (v) => 8 + (1 - v) * 72, decorativeColour: true };
const PRESS = { x: 40, y: 30 };

function setup(params: Partial<Params> = {}, maskId: string | null = null) {
  const rig = fakeApi(bagPatch({ ...DEFAULT_PARAMS, ...params }));
  activate(rig.api);
  rig.setMask(maskId);
  render(<SaturationCurvePanel />);
  return rig;
}

const button = () => screen.getByRole("button", { name: "Picker" });

async function press(rig: Rig, rgb: Rgb | null) {
  rig.answerSample(rgb);
  await act(async () => void rig.pickDrag()?.onPress?.(PRESS));
}

/** The x of each marker line the graph draws, in plot fractions, and the ink. */
function markers(rig: Rig): { at: number; ink: string }[] {
  const editor = rig.curveEditor();
  if (!editor?.paintBackground) throw new Error("no curve editor drawn");
  const lines: { at: number; ink: string }[] = [];
  const ctx = {
    fillStyle: "",
    globalAlpha: 1,
    save: () => undefined,
    restore: () => undefined,
    fillRect(x: number, _y: number, w: number, h: number) {
      if (w === 2 && h === PLOT.height) lines.push({ at: (x + 1 - PLOT.left) / PLOT.width, ink: this.fillStyle });
    },
  };
  editor.paintBackground(ctx as unknown as CanvasRenderingContext2D, PLOT);
  return lines;
}

afterEach(cleanup);

describe("the Picker button", () => {
  it("sits in the dock's panel, named Picker, with a tooltip saying what the pick does", () => {
    setup();
    expect(button().title).toBe("Mark a colour from the image on the curve (Esc cancels)");
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("is left out of a mask's copy", () => {
    setup({}, "mask-1");
    expect(screen.queryByRole("button", { name: "Picker" })).toBeNull();
  });

  it("holds core's pick-drag tool while on, and lets it go when turned off", () => {
    const rig = setup();
    fireEvent.click(button());
    expect(rig.pickDrag()).not.toBeNull();
    expect(button().getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button());
    expect(rig.pickDrag()).toBeNull();
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("turns off when core lets the tool go (Esc, another picker)", () => {
    const rig = setup();
    fireEvent.click(button());
    act(() => rig.releasePickDrag());
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("lets the tool go when the panel closes", () => {
    const rig = setup();
    fireEvent.click(button());
    cleanup();
    expect(rig.pickDrag()).toBeNull();
  });
});

describe("a press", () => {
  it("reads the pixel through core with this stage's own curve left out, and ends the pick", async () => {
    const rig = setup({ nodes: [{ x: 0.25, y: 0.9 }, { x: 0.75, y: 0.1 }] });
    fireEvent.click(button());
    await press(rig, GREY);
    expect(rig.samples).toEqual([{ point: PRESS, bag: resetPatch() }]);
    expect(rig.pickDrag()).toBeNull();
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("marks nothing, and keeps picking, for a pixel core can't read", async () => {
    const rig = setup();
    fireEvent.click(button());
    await press(rig, null);
    expect(markers(rig)).toEqual([]);
    expect(rig.pickDrag()).not.toBeNull();
  });

  it("drops a pixel that was read after the pick ended", async () => {
    const rig = setup();
    fireEvent.click(button());
    const tool = rig.pickDrag();
    fireEvent.click(button());
    rig.answerSample(GREY);
    await act(async () => void tool?.onPress?.(PRESS));
    expect(markers(rig)).toEqual([]);
  });
});

describe("the marker", () => {
  it("is not drawn before a pick", () => {
    expect(markers(setup())).toEqual([]);
  });

  it.each([
    ["lightness", SELECT_BY.lightness, GREY, 0.53389],
    ["lightness", SELECT_BY.lightness, RED, 0.46987],
    ["chroma", SELECT_BY.chroma, RED, 0.55715],
    ["chroma", SELECT_BY.chroma, BLUE, 0.70385],
    ["hue", SELECT_BY.hue, RED, 0.09119],
    ["hue", SELECT_BY.hue, BLUE, 0.82583],
  ])("lands a pick on %s axis (select by %i) at its value there", async (_name, selectBy, rgb, expected) => {
    const rig = setup({ selectBy });
    fireEvent.click(button());
    await press(rig, rgb);
    const [line] = markers(rig);
    expect(line.at).toBeCloseTo(expected, 4);
    expect(line.ink).toBe("rgb(240, 240, 240)");
  });

  it("outlines the line in the theme's darkest surface, a wider stroke under it", async () => {
    const rig = setup();
    fireEvent.click(button());
    await press(rig, GREY);
    const editor = rig.curveEditor();
    if (!editor?.paintBackground) throw new Error("no curve editor drawn");
    const drawn: { w: number; ink: string }[] = [];
    const ctx = {
      fillStyle: "",
      globalAlpha: 1,
      save: () => undefined,
      restore: () => undefined,
      fillRect(_x: number, _y: number, w: number, h: number) {
        if (h === PLOT.height) drawn.push({ w, ink: this.fillStyle });
      },
    };
    editor.paintBackground(ctx as unknown as CanvasRenderingContext2D, PLOT);
    expect(drawn).toEqual([
      { w: 4, ink: "rgb(20, 20, 20)" },
      { w: 2, ink: "rgb(240, 240, 240)" },
    ]);
  });

  it("reads chroma over 128·√2 in Strong mode, as the stage does", async () => {
    const rig = setup({ selectBy: SELECT_BY.chroma, mode: MODES.strong });
    fireEvent.click(button());
    await press(rig, RED);
    expect(markers(rig)[0].at).toBeCloseTo(0.39397, 4);
  });

  it("wraps a hue just under the +a axis to the top of the axis, not below zero", async () => {
    const rig = setup({ selectBy: SELECT_BY.hue });
    fireEvent.click(button());
    await press(rig, PINK);
    expect(markers(rig)[0].at).toBeCloseTo(0.96928, 4);
  });

  it("moves to the new axis when Select by changes, the picked colour kept", async () => {
    const rig = setup({ selectBy: SELECT_BY.hue });
    fireEvent.click(button());
    await press(rig, RED);
    act(() => rig.replace(bagPatch({ ...DEFAULT_PARAMS, selectBy: SELECT_BY.lightness, nodes: [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }] })));
    expect(markers(rig)[0].at).toBeCloseTo(0.46987, 4);
  });

  it("is cleared when another photo opens", async () => {
    const rig = setup();
    fireEvent.click(button());
    await press(rig, RED);
    expect(markers(rig)).toHaveLength(1);
    act(() => rig.openPhoto("b"));
    expect(markers(rig)).toEqual([]);
  });

  it("is not drawn in a mask's copy of the graph", async () => {
    const rig = setup();
    fireEvent.click(button());
    await press(rig, RED);
    cleanup();
    rig.setMask("mask-1");
    render(<SaturationCurvePanel />);
    expect(markers(rig)).toEqual([]);
  });
});
