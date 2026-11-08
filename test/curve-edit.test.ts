// Node editing as darktable's color zones does it (colorzones.c _add_node,
// _sanity_check, _move_point_internal, _delete_node, the hover radius), on
// the version 2 splines every new edit uses.

import { describe, expect, it } from "vitest";
import {
  HOVER_RADIUS,
  MIN_X_DISTANCE,
  addNode,
  moveNode,
  nearestNode,
  removeNode,
  resetNodeY,
} from "../src/curve-edit";
import { MAX_NODES, SELECT_BY, type CurveNode } from "../src/model";

const three: CurveNode[] = [
  { x: 0, y: 0.5 },
  { x: 0.5, y: 0.7 },
  { x: 1, y: 0.5 },
];

describe("addNode", () => {
  it("inserts in x order and reports where", () => {
    expect(addNode(three, 0.25, 0.6)).toEqual({
      nodes: [three[0], { x: 0.25, y: 0.6 }, three[1], three[2]],
      index: 1,
    });
    expect(addNode([{ x: 0.3, y: 0.5 }], 0.1, 0.4)?.index).toBe(0);
    expect(addNode([{ x: 0.3, y: 0.5 }], 0.9, 0.4)?.index).toBe(1);
  });

  it("refuses a node within the minimum distance of a neighbour", () => {
    expect(addNode(three, 0.5 + MIN_X_DISTANCE, 0.6)).toBeNull();
    expect(addNode(three, 0.5 - MIN_X_DISTANCE / 2, 0.6)).toBeNull();
    expect(addNode(three, 0.5 + 2 * MIN_X_DISTANCE, 0.6)).not.toBeNull();
  });

  it("refuses a node past the twenty darktable holds", () => {
    const full = Array.from({ length: MAX_NODES }, (_, k) => ({ x: k / (MAX_NODES - 1), y: 0.5 }));
    expect(addNode(full, 0.51, 0.5)).toBeNull();
  });

  it("leaves the nodes it was given untouched", () => {
    const before = JSON.stringify(three);
    addNode(three, 0.25, 0.6);
    expect(JSON.stringify(three)).toBe(before);
  });
});

describe("moveNode", () => {
  it("moves a node and clamps it to the graph", () => {
    expect(moveNode(three, 1, 0.4, 1.3, SELECT_BY.lightness)[1]).toEqual({ x: 0.4, y: 1 });
    expect(moveNode(three, 0, -0.2, -0.1, SELECT_BY.lightness)[0]).toEqual({ x: 0, y: 0 });
  });

  it("lets the end nodes move along x, as version 2 splines do", () => {
    expect(moveNode(three, 0, 0.1, 0.5, SELECT_BY.lightness)[0]).toEqual({ x: 0.1, y: 0.5 });
  });

  it("refuses a move onto or past a neighbour, keeping the node where it was", () => {
    expect(moveNode(three, 1, 1, 0.9, SELECT_BY.lightness)).toBe(three);
    expect(moveNode(three, 1, MIN_X_DISTANCE, 0.9, SELECT_BY.lightness)).toBe(three);
    expect(moveNode(three, 1, 0.5 + 0.1, 0.9, SELECT_BY.lightness)[1]).toEqual({ x: 0.6, y: 0.9 });
  });

  it("keeps hue's end nodes the minimum distance apart across the wrap", () => {
    const hue: CurveNode[] = [
      { x: 0.1, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.5 },
    ];
    expect(moveNode(hue, 2, 1, 0.5, SELECT_BY.hue)[2].x).toBe(1);
    expect(moveNode(hue, 0, 0, 0.5, SELECT_BY.hue)[0].x).toBe(0);
    const last: CurveNode[] = [
      { x: 0.001, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.5 },
    ];
    expect(moveNode(last, 2, 1, 0.5, SELECT_BY.hue)[2].x).toBeCloseTo(1.001 - MIN_X_DISTANCE, 6);
  });
});

describe("removeNode", () => {
  it("removes the node", () => {
    expect(removeNode(three, 1)).toEqual([three[0], three[2]]);
  });

  it("keeps a last node, centred and flat", () => {
    expect(removeNode([{ x: 0.3, y: 0.9 }], 0)).toEqual([{ x: 0.5, y: 0.5 }]);
  });
});

describe("resetNodeY", () => {
  it("puts the node back on the centre line", () => {
    expect(resetNodeY(three, 1)[1]).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("nearestNode", () => {
  it("picks the closest node within darktable's radius, in graph units", () => {
    expect(nearestNode(three, 0.52, 0.71)).toBe(1);
    expect(nearestNode(three, 0.5 + HOVER_RADIUS, 0.7)).toBe(-1);
    expect(nearestNode(three, 0.02, 0.5)).toBe(0);
  });
});
