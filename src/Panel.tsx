// The Saturation Curve panel: the curve graph, then color zones' controls for
// it in darktable's order and wording: select by, process mode, mix and
// interpolation method. Choosing another axis starts the curve over, as
// darktable's select-by does (_reset_parameters). A drag writes the scope
// live and commits on release, so one gesture is one undo step.
//
// It edits whatever useParamScope hands it: the photo's bag in the dock, a
// mask's in the Masking panel's Adjust tab.

import { SaturationGraph } from "./Graph";
import {
  DEFAULT_PARAMS,
  INTERPOLATIONS,
  MODES,
  SELECT_BY,
  STRENGTH_LIMIT,
  defaultNodes,
  snapStrength,
  type Interpolation,
  type Mode,
  type Params,
  type SelectBy,
} from "./model";
import { bagPatch, readParams } from "./params";
import { React, api } from "./rt";
import { store } from "./store";

const SELECT_OPTIONS = [
  { value: String(SELECT_BY.lightness), label: "Lightness" },
  { value: String(SELECT_BY.chroma), label: "Chroma" },
  { value: String(SELECT_BY.hue), label: "Hue" },
];

const MODE_OPTIONS = [
  { value: String(MODES.smooth), label: "Smooth" },
  { value: String(MODES.strong), label: "Strong" },
];

const INTERPOLATION_OPTIONS = [
  { value: String(INTERPOLATIONS.cubic), label: "Cubic spline" },
  { value: String(INTERPOLATIONS.centripetal), label: "Centripetal spline" },
  { value: String(INTERPOLATIONS.monotone), label: "Monotonic spline" },
];

export function SaturationCurvePanel() {
  const { Slider } = api.components;
  const { Field, PickerButton, Select, Stack } = api.ui;
  const scope = api.develop.useParamScope();
  const t = api.i18n.useT();
  const inMask = scope.maskId !== null;
  const picking = store()((s) => s.picking);
  const holdsPickDrag = api.develop.usePickDragHeld();
  // Core lets go of the tool on Esc or when another extension takes it.
  React.useEffect(() => {
    if (picking && !holdsPickDrag) store().getState().setPicking(false);
  }, [picking, holdsPickDrag]);
  React.useEffect(() => (inMask ? undefined : () => store().getState().setPicking(false)), [inMask]);
  const p = readParams(scope.getParams());
  const live = (): Params => readParams(scope.getParams());
  const apply = (next: Params) => scope.setParams(bagPatch(next));
  const commit = (what: string, detail?: string) => scope.commit(`Saturation Curve ${what}`, detail ? { detail } : undefined);

  const choice = (label: string, value: number, options: { value: string; label: string }[], pick: (v: number) => void) => (
    <Field label={t(label)}>
      <Select
        ariaLabel={t(label)}
        value={String(value)}
        options={options.map((o) => ({ value: o.value, label: t(o.label) }))}
        onChange={(v) => pick(Number(v))}
      />
    </Field>
  );

  // A mask's copy sits in the mask card, which insets its body already.
  return (
    <Stack gap={6} style={inMask ? undefined : { padding: 12 }}>
      {inMask ? null : (
        <PickerButton
          active={picking}
          title={t("Mark a colour from the image on the curve (Esc cancels)")}
          onClick={() => store().getState().setPicking(!picking)}
        />
      )}
      <SaturationGraph />
      {choice("Select by", p.selectBy, SELECT_OPTIONS, (v) => {
        if (v === p.selectBy) return;
        const selectBy = v as SelectBy;
        apply({ ...DEFAULT_PARAMS, selectBy, nodes: defaultNodes(selectBy) });
        commit("select by", SELECT_OPTIONS.find((o) => o.value === String(selectBy))?.label);
      })}
      {choice("Process mode", p.mode, MODE_OPTIONS, (v) => {
        apply({ ...live(), mode: v as Mode });
        commit("process mode");
      })}
      <Slider
        label={t("Mix")}
        value={snapStrength(p.strength)}
        min={-STRENGTH_LIMIT}
        max={STRENGTH_LIMIT}
        step={1}
        defaultValue={0}
        onChange={(v) => apply({ ...live(), strength: v })}
        onCommit={() => commit("mix")}
      />
      {choice("Interpolation method", p.interpolation, INTERPOLATION_OPTIONS, (v) => {
        apply({ ...live(), interpolation: v as Interpolation });
        commit("interpolation");
      })}
    </Stack>
  );
}
