// The curve graph, after color zones' drawing area on its saturation tab: the
// LCh cells behind the plot, a grid with the centre line (no change), the
// curve through its nodes as darktable draws it (before the mix), and the
// nodes, the hovered one larger.
//
// Gestures are darktable's: hover picks the node within reach; dragging it
// moves it; a drag that starts away from every node adds one where the
// pointer goes and drags that; Ctrl+click adds a node on the curve;
// right-click removes the hovered node and Ctrl+right-click flattens it;
// double-click resets the curve; the arrow keys nudge the hovered node.
// Drags write the bag live and commit on release, so each gesture is one
// undo step. Each change starts from the bag the scope holds now, as drags
// outrun renders.

import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { KEY_STEP, addNode, moveNode, nearestNode, removeNode, resetNodeY } from "./curve-edit";
import { CELLS_X, CELLS_Y, INSET, backgroundCells, plotGeometry, toPlot, type PlotGeometry } from "./graph-model";
import { DEFAULT_PARAMS, curveOf, defaultNodes, type CurveNode, type Params } from "./model";
import { bagPatch, readParams } from "./params";
import { React, api } from "./rt";

const FRAME_WIDTH = 252;
const CURVE_SAMPLES = 256;

interface Drag {
  /** The node being dragged, or -1 until a drag from empty space adds one. */
  node: number;
  /** Node minus pointer at the grab, so the node doesn't jump to the pointer. */
  dx: number;
  dy: number;
  moved: boolean;
  added: boolean;
}

function draw(ctx: CanvasRenderingContext2D, g: PlotGeometry, p: Params, hover: number): void {
  const { plotW, plotH } = g;
  const cx = (x: number) => INSET + x * plotW;
  const cy = (y: number) => INSET + (1 - y) * plotH;
  ctx.clearRect(0, 0, g.width, g.height);

  const cells = backgroundCells(p.selectBy);
  const cw = plotW / CELLS_X;
  const ch = plotH / CELLS_Y;
  for (let j = 0; j < CELLS_Y; j++) {
    for (let i = 0; i < CELLS_X; i++) {
      ctx.fillStyle = cells[j * CELLS_X + i];
      ctx.fillRect(INSET + i * cw, INSET + j * ch, cw + 0.5, ch + 0.5);
    }
  }

  ctx.lineWidth = 0.5;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  for (let k = 1; k < 8; k++) {
    ctx.moveTo(cx(k / 8), INSET);
    ctx.lineTo(cx(k / 8), INSET + plotH);
  }
  for (const y of [0.25, 0.75]) {
    ctx.moveTo(INSET, cy(y));
    ctx.lineTo(INSET + plotW, cy(y));
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
  ctx.beginPath();
  ctx.moveTo(INSET, cy(0.5));
  ctx.lineTo(INSET + plotW, cy(0.5));
  ctx.stroke();

  const curve = curveOf({ ...p, strength: 0 });
  ctx.save();
  ctx.beginPath();
  ctx.rect(INSET, INSET, plotW, plotH);
  ctx.clip();
  const path = new Path2D();
  for (let k = 0; k < CURVE_SAMPLES; k++) {
    const x = k / (CURVE_SAMPLES - 1);
    if (k === 0) path.moveTo(cx(x), cy(curve(x)));
    else path.lineTo(cx(x), cy(curve(x)));
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
  ctx.stroke(path);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(240, 240, 240, 0.95)";
  ctx.stroke(path);
  p.nodes.forEach((n, k) => {
    ctx.beginPath();
    ctx.arc(cx(n.x), cy(n.y), k === hover ? 5 : 3.5, 0, 2 * Math.PI);
    ctx.fillStyle = k === hover ? "rgba(240, 240, 240, 1)" : "rgba(30, 30, 30, 0.9)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = k === hover ? "rgba(30, 30, 30, 0.9)" : "rgba(240, 240, 240, 0.95)";
    ctx.stroke();
  });
  ctx.restore();
}

export function SaturationGraph() {
  const { useEffect, useRef, useState } = React;
  const scope = api.develop.useParamScope();
  const p = readParams(scope.getParams());
  const [width, setWidth] = useState(FRAME_WIDTH);
  const [hover, setHoverState] = useState(-1);
  // Key and pointer events can arrive before React renders the last hover.
  const hoverRef = useRef(-1);
  const setHover = (k: number) => {
    hoverRef.current = k;
    setHoverState(k);
  };
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const g = plotGeometry(width);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0].contentRect.width);
      if (w > 40) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(g.width * dpr);
    canvas.height = Math.round(g.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, g, p, hover);
  });

  const live = () => readParams(scope.getParams());
  const write = (nodes: readonly CurveNode[], patch: Partial<Params> = {}) =>
    scope.setParams(bagPatch({ ...live(), ...patch, nodes }));
  const commit = (what: string) => scope.commit(`Saturation Curve ${what}`);

  const pointAt = (e: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    return toPlot(r.width, r.height, e.clientX - r.left, e.clientY - r.top);
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const { x, y } = pointAt(e);
    const cur = live();
    if (e.ctrlKey || e.metaKey) {
      const onCurve = curveOf({ ...cur, strength: 0 })(x);
      const added = addNode(cur.nodes, x, onCurve);
      if (added) {
        write(added.nodes);
        setHover(added.index);
        commit("add node");
      }
      return;
    }
    const k = nearestNode(cur.nodes, x, y);
    dragRef.current =
      k >= 0
        ? { node: k, dx: cur.nodes[k].x - x, dy: cur.nodes[k].y - y, moved: false, added: false }
        : { node: -1, dx: 0, dy: 0, moved: false, added: false };
    setHover(k);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = pointAt(e);
    const cur = live();
    const drag = dragRef.current;
    if (!drag) {
      setHover(nearestNode(cur.nodes, x, y));
      return;
    }
    if (drag.node < 0) {
      const added = addNode(cur.nodes, x, y);
      if (!added) return;
      write(added.nodes);
      drag.node = added.index;
      drag.added = true;
      setHover(added.index);
      return;
    }
    const next = moveNode(cur.nodes, drag.node, x + drag.dx, y + drag.dy, cur.selectBy);
    if (next === cur.nodes) return;
    write(next);
    drag.moved = true;
  };

  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (drag?.added) commit("add node");
    else if (drag?.moved) commit("move node");
  };

  const onDoubleClick = () => {
    dragRef.current = null;
    const cur = live();
    write(defaultNodes(cur.selectBy), { interpolation: DEFAULT_PARAMS.interpolation });
    setHover(-1);
    commit("reset curve");
  };

  const onContextMenu = (e: MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { x, y } = pointAt(e);
    const cur = live();
    const k = nearestNode(cur.nodes, x, y);
    if (k < 0) return;
    if (e.ctrlKey || e.metaKey) {
      write(resetNodeY(cur.nodes, k));
      commit("reset node");
    } else {
      write(removeNode(cur.nodes, k));
      setHover(-1);
      commit("remove node");
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const step = { ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP], ArrowRight: [KEY_STEP, 0], ArrowLeft: [-KEY_STEP, 0] }[e.key];
    const cur = live();
    const k = hoverRef.current;
    if (!step || k < 0 || k >= cur.nodes.length) return;
    e.preventDefault();
    const n = cur.nodes[k];
    const next = moveNode(cur.nodes, k, n.x + step[0], n.y + step[1], cur.selectBy);
    if (next === cur.nodes) return;
    write(next);
    commit("move node");
  };

  return (
    <div ref={wrapRef} style={{ width: "100%" }}>
      <canvas
        ref={canvasRef}
        aria-label="Saturation curve"
        tabIndex={0}
        style={{ display: "block", width: "100%", height: g.height, cursor: "crosshair", touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          if (!dragRef.current) setHover(-1);
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
