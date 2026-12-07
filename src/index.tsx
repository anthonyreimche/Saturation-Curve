// Saturation Curve, a Safelight extension (GPL-3.0-or-later).
//
// The saturation curve of darktable's color zones: raise or lower saturation
// along a curve over lightness, chroma or hue. Registers the display-adjust
// stage (stage.ts) and the Develop panel (Panel.tsx), which also edits a
// mask's curve in the Masking panel.

import { SaturationCurvePanel } from "./Panel";
import { EXT_ID, PARAM_KEYS, STAGE_ID, qualified, resetPatch } from "./params";
import { holdPickDrag } from "./picker";
import { api, initRuntime } from "./rt";
import type { DevelopState, SafelightAPI } from "./safelight";
import { saturationStage } from "./stage";
import { initStore, store } from "./store";

export const PANEL_ID = `${EXT_ID}.panel`;

// Null until activate() runs.
let activeHost: SafelightAPI | null = null;
let releases: (() => void)[] = [];

function reset(): void {
  const dev = api.stores.useDevelopStore.getState();
  dev.setDynParams(resetPatch());
  void dev.commitEdit("Saturation Curve reset", { detail: "All settings" });
}

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  initStore();
  activeHost = host;
  // While every node sits on the centre line the stage's branch is never
  // taken, so an untouched photo renders bit for bit unchanged.
  host.registerProcessingStage(saturationStage());
  host.registerPanel({
    id: PANEL_ID,
    title: "Saturation Curve",
    component: SaturationCurvePanel,
    defaultDock: { module: "develop", direction: "right", width: 268 },
    modules: ["develop"],
    onReset: reset,
    mask: { component: SaturationCurvePanel, owns: PARAM_KEYS.map(qualified) },
  });
  releases = [
    holdPickDrag(),
    // A reading describes the photo it was taken on.
    host.stores.useDevelopStore.subscribe((state: DevelopState, prev: DevelopState) => {
      if (state.photoId !== prev.photoId) store().getState().setPicked(null);
    }),
  ];
}

export function deactivate(): void {
  const host = activeHost;
  if (!host) return;
  activeHost = null;
  for (const release of releases) release();
  releases = [];
  // A throw here would skip the host's sweep of this extension's
  // registrations, so a failure is logged instead.
  try {
    host.unregisterProcessingStage(STAGE_ID);
  } catch (err) {
    console.warn("[saturation-curve] deactivate failed:", err);
  }
}
