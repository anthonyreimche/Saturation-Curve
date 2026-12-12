// The curve graph: core's node-curve editor over the photo's nodes, with the
// LCh cells behind the plot and the curve drawn as the stage reads it, before
// the mix. Its gestures are core's. Edits write the bag live and commit once
// a gesture ends, so each is one undo step; each change starts from the bag
// the scope holds now, as drags outrun renders.

import { CELLS_X, CELLS_Y, backgroundCells } from "./graph-model";
import { DEFAULT_PARAMS, MAX_NODES, SELECT_BY, curveOf, defaultNodes, type CurveNode, type Params } from "./model";
import { bagPatch, readParams } from "./params";
import { pickedX } from "./picker";
import { React, api } from "./rt";
import type { NodeCurveEdit, NodeCurvePlot, ResolvedTokens } from "./safelight";
import { store } from "./store";

/** Colour Zones' picked-colour line. */
const PICKED_LINE_ALPHA = 0.95;

/** DT_IOP_COLORZONES_MIN_X_DISTANCE. */
const MIN_X_DISTANCE = 0.0025;

const EDIT_LABELS: Record<NodeCurveEdit, string> = {
  add: "add node",
  move: "move node",
  remove: "remove node",
  flatten: "reset node",
};

const nodeCount = (n: number): string => `${n} node${n === 1 ? "" : "s"}`;

function paintCells(ctx: CanvasRenderingContext2D, plot: NodeCurvePlot, p: Params, ink: ResolvedTokens, pickedAt: number | null): void {
  if (plot.decorativeColour) {
    const cells = backgroundCells(p.selectBy);
    const cw = plot.width / CELLS_X;
    const ch = plot.height / CELLS_Y;
    for (let j = 0; j < CELLS_Y; j++) {
      for (let i = 0; i < CELLS_X; i++) {
        ctx.fillStyle = cells[j * CELLS_X + i];
        ctx.fillRect(plot.left + i * cw, plot.top + j * ch, cw + 0.5, ch + 0.5);
      }
    }
  }
  if (pickedAt === null) return;
  ctx.save();
  ctx.globalAlpha = PICKED_LINE_ALPHA;
  ctx.fillStyle = ink.surface0;
  ctx.fillRect(plot.x(pickedAt) - 2, plot.top, 4, plot.height);
  ctx.fillStyle = ink.textPrimary;
  ctx.fillRect(plot.x(pickedAt) - 1, plot.top, 2, plot.height);
  ctx.restore();
}

export function SaturationGraph() {
  const { NodeCurveEditor } = api.components;
  const scope = api.develop.useParamScope();
  const p = readParams(scope.getParams());
  const ink = api.ui.useResolvedTokens();
  const t = api.i18n.useT();
  const picked = store()((s) => (scope.maskId === null ? s.picked : null));
  const pickedAt = picked && pickedX(p, picked);

  const live = () => readParams(scope.getParams());
  const write = (nodes: readonly CurveNode[], patch: Partial<Params> = {}) =>
    scope.setParams(bagPatch({ ...live(), ...patch, nodes }));
  const commit = (what: string) => scope.commit(`Saturation Curve ${what}`, { detail: nodeCount(live().nodes.length) });

  return (
    <NodeCurveEditor
      label={t("Saturation curve")}
      nodes={p.nodes}
      evaluate={curveOf({ ...p, strength: 0 })}
      baseline={0.5}
      periodic={p.selectBy === SELECT_BY.hue}
      minGap={MIN_X_DISTANCE}
      minNodes={1}
      maxNodes={MAX_NODES}
      paintBackground={(ctx, plot) => paintCells(ctx, plot, p, ink, pickedAt)}
      onChange={(nodes) => write(nodes)}
      onCommit={(edit) => commit(EDIT_LABELS[edit])}
      onReset={() => {
        write(defaultNodes(live().selectBy), { interpolation: DEFAULT_PARAMS.interpolation });
        commit("reset curve");
      }}
    />
  );
}
