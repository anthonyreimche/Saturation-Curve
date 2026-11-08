// Node editing as darktable's color zones does it on version 2 splines
// (colorzones.c): _add_node, _sanity_check and _move_point_internal,
// _delete_node, and the hover radius of the motion handler. Each returns new
// nodes and leaves its input alone; a refused move returns its input as it is.

import { MAX_NODES, SELECT_BY, type CurveNode, type SelectBy } from "./model";

/** DT_IOP_COLORZONES_MIN_X_DISTANCE. */
export const MIN_X_DISTANCE = 0.0025;
/** The motion handler's "minimum area around the node to select it", in
 *  graph units (the plot is 1 × 1). */
export const HOVER_RADIUS = 0.04;
/** DT_IOP_COLORZONES_DEFAULT_STEP: an arrow key's nudge. */
export const KEY_STEP = 0.001;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** _add_node: inserts in x order, or refuses (null) a node within the
 *  minimum distance of a neighbour or past the twentieth. */
export function addNode(nodes: readonly CurveNode[], x: number, y: number): { nodes: CurveNode[]; index: number } | null {
  if (nodes.length >= MAX_NODES) return null;
  let index = nodes.findIndex((n) => n.x > x);
  if (index === -1) index = nodes.length;
  if ((index > 0 && x - nodes[index - 1].x <= MIN_X_DISTANCE) || (index < nodes.length && nodes[index].x - x <= MIN_X_DISTANCE)) {
    return null;
  }
  const next = nodes.map((n) => ({ ...n }));
  next.splice(index, 0, { x, y });
  return { nodes: next, index };
}

/** _sanity_check: at least the minimum distance from both neighbours. */
function fits(nodes: readonly CurveNode[], index: number, x: number): boolean {
  const before = index > 0 ? nodes[index - 1].x : null;
  const after = index < nodes.length - 1 ? nodes[index + 1].x : null;
  return (before === null || x - before > MIN_X_DISTANCE) && (after === null || after - x > MIN_X_DISTANCE);
}

/** _move_point_internal: the node goes to (x, y) clamped to the graph, unless
 *  that brings it too close to a neighbour, when nothing moves. Selecting by
 *  hue, the end nodes also keep the minimum distance across the wrap. */
export function moveNode(nodes: readonly CurveNode[], index: number, x: number, y: number, selectBy: SelectBy): readonly CurveNode[] {
  let nx = clamp01(x);
  const ny = clamp01(y);
  if (!fits(nodes, index, nx)) return nodes;
  const last = nodes.length - 1;
  if (selectBy === SELECT_BY.hue && last > 0) {
    if (index === 0 && nx + 1 - nodes[last].x < MIN_X_DISTANCE) nx = nodes[last].x + MIN_X_DISTANCE - 1;
    else if (index === last && nodes[0].x + 1 - nx < MIN_X_DISTANCE) nx = nodes[0].x + 1 - MIN_X_DISTANCE;
  }
  const next = nodes.map((n) => ({ ...n }));
  next[index] = { x: nx, y: ny };
  return next;
}

/** _delete_node: removes the node; the last one left is centred and flat
 *  instead. */
export function removeNode(nodes: readonly CurveNode[], index: number): CurveNode[] {
  if (nodes.length <= 1) return [{ x: 0.5, y: 0.5 }];
  return nodes.filter((_, k) => k !== index).map((n) => ({ ...n }));
}

/** _delete_node with Ctrl: the node back on the centre line. */
export function resetNodeY(nodes: readonly CurveNode[], index: number): CurveNode[] {
  return nodes.map((n, k) => (k === index ? { x: n.x, y: 0.5 } : { ...n }));
}

/** The node nearest (x, y) within HOVER_RADIUS, or -1. */
export function nearestNode(nodes: readonly CurveNode[], x: number, y: number): number {
  let best = HOVER_RADIUS * HOVER_RADIUS;
  let nearest = -1;
  nodes.forEach((n, k) => {
    const d = (x - n.x) * (x - n.x) + (y - n.y) * (y - n.y);
    if (d < best) {
      best = d;
      nearest = k;
    }
  });
  return nearest;
}
