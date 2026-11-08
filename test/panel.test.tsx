// The panel over the photo's curve: darktable's color zones controls for the
// saturation curve, and its graph gestures (drag a node, drag in empty space
// to add one there, Ctrl+click to add one on the curve, right-click to remove,
// Ctrl+right-click to flatten, double-click to reset, arrow keys to nudge).
// Every gesture is one undo step; drags write the bag live and commit on
// release.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { INSET } from "../src/graph-model";
import { activate } from "../src/index";
import { DEFAULT_PARAMS, INTERPOLATIONS, MODES, SELECT_BY, defaultNodes, type Params } from "../src/model";
import { SaturationCurvePanel } from "../src/Panel";
import { bagPatch, readParams } from "../src/params";
import { React } from "../src/rt";
import { fakeApi } from "./support/fake-api";

// The canvas's laid-out box: the plot is this minus the inset on each side.
const BOX = { width: 2 * INSET + 200, height: 2 * INSET + 100 };

function setup(params: Partial<Params> = {}) {
  const rig = fakeApi(bagPatch({ ...DEFAULT_PARAMS, ...params }));
  activate(rig.api);
  const view = render(<SaturationCurvePanel />);
  const canvas = screen.getByLabelText("Saturation curve") as HTMLCanvasElement;
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: BOX.width, bottom: BOX.height, x: 0, y: 0, ...BOX, toJSON: () => ({}) }) as DOMRect;
  const at = (x: number, y: number) => ({ clientX: INSET + x * 200, clientY: INSET + (1 - y) * 100, pointerId: 1 });
  const curve = () => readParams(rig.params());
  return { rig, view, canvas, at, curve };
}

afterEach(cleanup);

describe("controls", () => {
  it("offers darktable's choices", () => {
    setup();
    const options = (label: string) =>
      [...(screen.getByLabelText(label) as HTMLSelectElement).options].map((o) => o.textContent);
    expect(options("Select by")).toEqual(["Lightness", "Chroma", "Hue"]);
    expect(options("Process mode")).toEqual(["Smooth", "Strong"]);
    expect(options("Interpolation method")).toEqual(["Cubic spline", "Centripetal spline", "Monotonic spline"]);
  });

  it("starts the curve over for a new axis, as darktable does", () => {
    const { rig, curve } = setup({
      strength: 40,
      mode: MODES.strong,
      interpolation: INTERPOLATIONS.cubic,
      nodes: [{ x: 0.2, y: 0.9 }, { x: 0.6, y: 0.1 }, { x: 0.8, y: 0.5 }],
    });
    act(() => {
      fireEvent.change(screen.getByLabelText("Select by"), { target: { value: String(SELECT_BY.lightness) } });
    });
    expect(curve()).toEqual({ ...DEFAULT_PARAMS, selectBy: SELECT_BY.lightness, nodes: defaultNodes(SELECT_BY.lightness) });
    expect(rig.commits).toEqual(["Saturation Curve select by"]);
  });

  it("sets the process mode and the interpolation as one step each", () => {
    const { rig, curve } = setup();
    act(() => {
      fireEvent.change(screen.getByLabelText("Process mode"), { target: { value: String(MODES.strong) } });
    });
    act(() => {
      fireEvent.change(screen.getByLabelText("Interpolation method"), { target: { value: String(INTERPOLATIONS.monotone) } });
    });
    expect(curve().mode).toBe(MODES.strong);
    expect(curve().interpolation).toBe(INTERPOLATIONS.monotone);
    expect(rig.commits).toEqual(["Saturation Curve process mode", "Saturation Curve interpolation"]);
  });

  it("drags the mix live and commits it on release", () => {
    const { rig, view, curve } = setup();
    const mix = () => rig.sliders(view.container).find((s) => s.label === "Mix");
    expect(mix()).toMatchObject({ value: 0, min: -200, max: 200, defaultValue: 0 });
    act(() => mix()?.onChange(55));
    expect(curve().strength).toBe(55);
    expect(rig.commits).toEqual([]);
    act(() => mix()?.onCommit?.());
    expect(rig.commits).toEqual(["Saturation Curve mix"]);
  });
});

describe("graph", () => {
  const lightness = { selectBy: SELECT_BY.lightness, nodes: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.7 }, { x: 1, y: 0.5 }] };

  it("drags a node and commits once on release", () => {
    const { rig, canvas, at, curve } = setup(lightness);
    act(() => {
      fireEvent.pointerMove(canvas, at(0.5, 0.7));
      fireEvent.pointerDown(canvas, { ...at(0.5, 0.7), button: 0 });
      fireEvent.pointerMove(canvas, { ...at(0.45, 0.8), buttons: 1 });
      fireEvent.pointerMove(canvas, { ...at(0.4, 0.9), buttons: 1 });
    });
    expect(curve().nodes[1].x).toBeCloseTo(0.4, 6);
    expect(curve().nodes[1].y).toBeCloseTo(0.9, 6);
    expect(rig.commits).toEqual([]);
    act(() => {
      fireEvent.pointerUp(canvas, at(0.4, 0.9));
    });
    expect(rig.commits).toEqual(["Saturation Curve move node"]);
  });

  it("adds a node where a drag starts in empty space, and drags it", () => {
    const { rig, canvas, at, curve } = setup(lightness);
    act(() => {
      fireEvent.pointerMove(canvas, at(0.25, 0.2));
      fireEvent.pointerDown(canvas, { ...at(0.25, 0.2), button: 0 });
      fireEvent.pointerMove(canvas, { ...at(0.26, 0.25), buttons: 1 });
      fireEvent.pointerUp(canvas, at(0.26, 0.25));
    });
    const nodes = curve().nodes;
    expect(nodes).toHaveLength(4);
    expect(nodes[1].x).toBeCloseTo(0.26, 6);
    expect(nodes[1].y).toBeCloseTo(0.25, 6);
    expect(rig.commits).toEqual(["Saturation Curve add node"]);
  });

  it("adds a node on the curve with Ctrl+click", () => {
    const { rig, canvas, at, curve } = setup(lightness);
    act(() => {
      fireEvent.pointerDown(canvas, { ...at(0.25, 0.1), button: 0, ctrlKey: true });
      fireEvent.pointerUp(canvas, at(0.25, 0.1));
    });
    const nodes = curve().nodes;
    expect(nodes).toHaveLength(4);
    expect(nodes[1].x).toBeCloseTo(0.25, 6);
    expect(nodes[1].y).toBeGreaterThan(0.5);
    expect(rig.commits).toEqual(["Saturation Curve add node"]);
  });

  it("removes the hovered node on right-click, and flattens it on Ctrl+right-click", () => {
    const { rig, canvas, at, curve } = setup(lightness);
    act(() => {
      fireEvent.pointerMove(canvas, at(0.5, 0.7));
      fireEvent.contextMenu(canvas, { ...at(0.5, 0.7), ctrlKey: true });
    });
    expect(curve().nodes).toEqual([{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }]);
    act(() => {
      fireEvent.pointerMove(canvas, at(0.5, 0.5));
      fireEvent.contextMenu(canvas, at(0.5, 0.5));
    });
    expect(curve().nodes).toEqual([{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }]);
    expect(rig.commits).toEqual(["Saturation Curve reset node", "Saturation Curve remove node"]);
  });

  it("resets the curve and its interpolation on double-click", () => {
    const { rig, canvas, at, curve } = setup({ ...lightness, interpolation: INTERPOLATIONS.cubic, strength: 30 });
    act(() => {
      fireEvent.doubleClick(canvas, at(0.3, 0.3));
    });
    expect(curve().nodes).toEqual(defaultNodes(SELECT_BY.lightness));
    expect(curve().interpolation).toBe(INTERPOLATIONS.centripetal);
    expect(curve().strength).toBe(30);
    expect(rig.commits).toEqual(["Saturation Curve reset curve"]);
  });

  it("nudges the hovered node with the arrow keys", () => {
    const { rig, canvas, at, curve } = setup(lightness);
    act(() => {
      fireEvent.pointerMove(canvas, at(0.5, 0.7));
      fireEvent.keyDown(canvas, { key: "ArrowUp" });
      fireEvent.keyDown(canvas, { key: "ArrowLeft" });
    });
    expect(curve().nodes[1].x).toBeCloseTo(0.499, 6);
    expect(curve().nodes[1].y).toBeCloseTo(0.701, 6);
    expect(rig.commits).toEqual(["Saturation Curve move node", "Saturation Curve move node"]);
  });

  it("follows the bag when something else changes it", () => {
    const { rig, canvas, at, curve } = setup(lightness);
    act(() => rig.replace(bagPatch({ ...DEFAULT_PARAMS, ...lightness, nodes: [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }] })));
    act(() => {
      fireEvent.pointerMove(canvas, at(0.5, 0.7));
      fireEvent.contextMenu(canvas, at(0.5, 0.7));
    });
    expect(curve().nodes).toHaveLength(2);
    expect(rig.commits).toEqual([]);
  });
});
