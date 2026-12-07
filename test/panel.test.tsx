// The panel over the photo's curve: darktable's color zones controls for the
// saturation curve, and core's node-curve editor over its nodes. The editor's
// gestures are core's; these hold what the panel hands it and how its edits
// reach the bag: live through a gesture, one named undo step at its end.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CELLS_X, CELLS_Y, backgroundCells } from "../src/graph-model";
import { activate } from "../src/index";
import { DEFAULT_PARAMS, INTERPOLATIONS, MAX_NODES, MODES, SELECT_BY, curveOf, defaultNodes, type Params } from "../src/model";
import { SaturationCurvePanel } from "../src/Panel";
import { bagPatch, qualified, readParams } from "../src/params";
import { React } from "../src/rt";
import type { NodeCurveEditorProps, NodeCurvePlot } from "../src/safelight";
import { fakeApi, type Rig } from "./support/fake-api";

function setup(params: Partial<Params> = {}) {
  const rig = fakeApi(bagPatch({ ...DEFAULT_PARAMS, ...params }));
  activate(rig.api);
  const view = render(<SaturationCurvePanel />);
  const curve = () => readParams(rig.params());
  return { rig, view, curve };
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
    expect(rig.details).toEqual(["Lightness"]);
  });

  it("leaves the curve and the history alone when the axis already chosen is picked again", () => {
    const nodes = [{ x: 0.25, y: 0.5 }, { x: 0.6, y: 0.1 }, { x: 0.75, y: 0.5 }];
    const { rig, curve } = setup({ selectBy: SELECT_BY.hue, strength: 50, nodes });
    const before = curve();
    act(() => rig.select("Select by").onChange(String(SELECT_BY.hue)));
    expect(curve()).toEqual(before);
    expect(rig.commits).toEqual([]);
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

describe("typed mix values", () => {
  const mix = (rig: Rig, root: ParentNode) => {
    const slider = rig.sliders(root).find((s) => s.label === "Mix");
    if (!slider) throw new Error("no Mix slider");
    return slider;
  };

  it("clamp to the track, so the bag and the render match what the field shows", () => {
    const { rig, view } = setup();
    act(() => mix(rig, view.container).onChange(999));
    expect(rig.params()[qualified("strength")]).toBe(200);
    expect(mix(rig, view.container).value).toBe(200);
    act(() => mix(rig, view.container).onChange(-999));
    expect(rig.params()[qualified("strength")]).toBe(-200);
  });

  it("round to the slider's whole-percent step", () => {
    const { rig, view } = setup();
    act(() => mix(rig, view.container).onChange(37.6));
    expect(rig.params()[qualified("strength")]).toBe(38);
    expect(mix(rig, view.container).value).toBe(38);
  });

  it("show a stored fraction on the step", () => {
    const { rig, view } = setup();
    act(() => rig.replace({ ...rig.params(), [qualified("strength")]: 37.6 }));
    expect(mix(rig, view.container).value).toBe(38);
  });
});

describe("inset", () => {
  it("matches core's 12px dock panels, and leaves a mask's card to inset it", () => {
    const dock = setup();
    expect((dock.view.container.firstElementChild as HTMLElement).style.padding).toBe("12px");
    cleanup();
    const rig = fakeApi(bagPatch(DEFAULT_PARAMS));
    activate(rig.api);
    rig.setMask("m1");
    const view = render(<SaturationCurvePanel />);
    expect((view.container.firstElementChild as HTMLElement).style.padding).toBe("");
  });
});

describe("graph", () => {
  const lightness = { selectBy: SELECT_BY.lightness, nodes: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.7 }, { x: 1, y: 0.5 }] };

  function editor(rig: Rig): NodeCurveEditorProps {
    const props = rig.curveEditor();
    if (!props) throw new Error("no curve editor drawn");
    return props;
  }

  it("draws core's node-curve editor over the photo's nodes", () => {
    const { rig } = setup(lightness);
    expect(screen.getByLabelText("Saturation curve")).toBeTruthy();
    expect(editor(rig)).toMatchObject({
      label: "Saturation curve",
      nodes: lightness.nodes,
      baseline: 0.5,
      periodic: false,
      minGap: 0.0025,
      minNodes: 1,
      maxNodes: MAX_NODES,
    });
  });

  it("wraps the ends by hue only", () => {
    const { rig } = setup({ selectBy: SELECT_BY.hue, nodes: defaultNodes(SELECT_BY.hue) });
    expect(editor(rig).periodic).toBe(true);
  });

  it("draws the curve before the mix", () => {
    const { rig } = setup({ ...lightness, strength: 150 });
    const before = curveOf({ ...DEFAULT_PARAMS, ...lightness, strength: 0 });
    for (const x of [0, 0.25, 0.5, 0.8]) expect(editor(rig).evaluate?.(x)).toBeCloseTo(before(x), 9);
  });

  it("writes the nodes live through a gesture and commits each edit once, by name", () => {
    const { rig, curve } = setup(lightness);
    const moved = [{ x: 0, y: 0.5 }, { x: 0.4, y: 0.9 }, { x: 1, y: 0.5 }];
    act(() => editor(rig).onChange(moved));
    expect(curve().nodes).toEqual(moved);
    expect(rig.params()).toEqual(bagPatch({ ...DEFAULT_PARAMS, ...lightness, nodes: moved }));
    expect(rig.commits).toEqual([]);
    act(() => {
      editor(rig).onCommit("move");
      editor(rig).onCommit("add");
      editor(rig).onCommit("remove");
      editor(rig).onCommit("flatten");
    });
    expect(rig.commits).toEqual([
      "Saturation Curve move node",
      "Saturation Curve add node",
      "Saturation Curve remove node",
      "Saturation Curve reset node",
    ]);
    expect(rig.details).toEqual(["3 nodes", "3 nodes", "3 nodes", "3 nodes"]);
  });

  it("resets the curve and its interpolation, keeping the mix", () => {
    const { rig, curve } = setup({ ...lightness, interpolation: INTERPOLATIONS.cubic, strength: 30 });
    act(() => editor(rig).onReset?.());
    expect(curve().nodes).toEqual(defaultNodes(SELECT_BY.lightness));
    expect(curve().interpolation).toBe(INTERPOLATIONS.centripetal);
    expect(curve().strength).toBe(30);
    expect(rig.commits).toEqual(["Saturation Curve reset curve"]);
    expect(rig.details).toEqual([`${defaultNodes(SELECT_BY.lightness).length} nodes`]);
  });

  it("paints the colour cells across the plot behind the curve", () => {
    const { rig } = setup(lightness);
    const fills: { style: string; x: number; y: number; w: number; h: number }[] = [];
    const ctx = {
      fillStyle: "",
      fillRect(x: number, y: number, w: number, h: number) {
        fills.push({ style: String(this.fillStyle), x, y, w, h });
      },
    };
    const plot: NodeCurvePlot = { left: 8, top: 8, width: 128, height: 72, x: (v) => 8 + v * 128, y: (v) => 8 + (1 - v) * 72, decorativeColour: true };
    editor(rig).paintBackground?.(ctx as Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect"> as CanvasRenderingContext2D, plot);
    expect(fills).toHaveLength(CELLS_X * CELLS_Y);
    expect(fills.map((f) => f.style)).toEqual([...backgroundCells(SELECT_BY.lightness)]);
    expect(fills[0]).toMatchObject({ x: 8, y: 8, w: 2 + 0.5, h: 2 + 0.5 });
    expect(fills[fills.length - 1]).toMatchObject({ x: 8 + 126, y: 8 + 70 });
  });

  it("leaves the colour cells out while Colour in controls is off", () => {
    const { rig } = setup(lightness);
    const fills: string[] = [];
    const ctx = {
      fillStyle: "",
      fillRect() {
        fills.push(String(this.fillStyle));
      },
    };
    const plot: NodeCurvePlot = { left: 8, top: 8, width: 128, height: 72, x: (v) => 8 + v * 128, y: (v) => 8 + (1 - v) * 72, decorativeColour: false };
    editor(rig).paintBackground?.(ctx as Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect"> as CanvasRenderingContext2D, plot);
    expect(fills).toEqual([]);
  });

  it("follows the bag when something else changes it", () => {
    const { rig } = setup(lightness);
    const flat = [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }];
    act(() => rig.replace(bagPatch({ ...DEFAULT_PARAMS, ...lightness, nodes: flat })));
    expect(editor(rig).nodes).toEqual(flat);
    expect(rig.commits).toEqual([]);
  });
});
