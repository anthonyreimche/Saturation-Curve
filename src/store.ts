// Session state shared by the panel and the graph: whether the Picker is on,
// and the colour it last read. Built on the host's zustand `create` so the
// components subscribe like core's.

import { api } from "./rt";
import type { AppStore } from "./safelight";

/** A display-encoded sRGB colour, 0 to 1. */
export type Rgb = readonly [number, number, number];

export interface UiState {
  picking: boolean;
  /** The colour the Picker read, which the graph marks on the curve's axis. */
  picked: Rgb | null;
  setPicking(picking: boolean): void;
  setPicked(picked: Rgb | null): void;
}

let current: AppStore<UiState> | null = null;

export function initStore(): void {
  current = api.stores.create<UiState>((set) => ({
    picking: false,
    picked: null,
    setPicking: (picking) => set({ picking }),
    setPicked: (picked) => set({ picked }),
  }));
}

export function store(): AppStore<UiState> {
  if (!current) throw new Error("[saturation-curve] store() called before activate()");
  return current;
}
