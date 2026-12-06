// The Picker. While it is on it holds the canvas's pick-drag tool, so core
// routes one plain left click to it, takes turns with every other picker and
// on-image tool, and lets go on Esc. Core's sampleView reads the click's 5×5
// patch from a capture of the view with this stage's curve left out, which is
// what the stage receives, and the graph marks where it sits on the axis.

import { labFromLinearSrgb, selector, srgbToLinear, type Params } from "./model";
import { resetPatch } from "./params";
import { api } from "./rt";
import type { CanvasPoint, PickDragTool } from "./safelight";
import { store, type Rgb } from "./store";

/** Where a picked colour sits on the curve's axis, 0 to 1: the point the stage
 *  reads the curve at for that colour under these params. */
export function pickedX(p: Params, rgb: Rgb): number {
  return selector(p, labFromLinearSrgb([srgbToLinear(rgb[0]), srgbToLinear(rgb[1]), srgbToLinear(rgb[2])]));
}

async function pickAt(point: CanvasPoint): Promise<void> {
  try {
    const rgb = await api.develop.sampleView(point, resetPatch());
    if (!rgb || !store().getState().picking) return;
    store().getState().setPicked(rgb);
    store().getState().setPicking(false);
  } catch (err) {
    console.warn("[saturation-curve] pick failed:", err);
  }
}

const PICK_TOOL: PickDragTool = { onPress: (point) => void pickAt(point) };

/** Hold the canvas's pick-drag tool while the Picker is on, and let go when it
 *  ends. Returns the unsubscribe. */
export function holdPickDrag(): () => void {
  return store().subscribe((state, prev) => {
    if (state.picking !== prev.picking) api.develop.setPickDrag(state.picking ? PICK_TOOL : null);
  });
}
