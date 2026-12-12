// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it,
// so a test shows what to add here when the extension starts using more.
//
// The photo's edit is a param bag in a zustand store, so a panel re-renders
// when it changes. Reads fall back to the defaults of the registered stages'
// uniforms, as Safelight's do. Core's Slider and NodeCurveEditor are stubs
// that keep the props they were last drawn with, so a test can drive a drag
// and its release. The UI kit
// pieces the panel uses are plain DOM (a <label>, a <select>), so Testing
// Library can drive them; each Select also keeps its props, since a native
// <select> fires no change when the chosen option is picked again and the
// kit's dropdown does. The develop store has only what the header's reset
// calls. `getParams` reads the bag as it is now, as the host's does, which a
// drag faster than React's renders relies on.

import * as React from "react";
import { create } from "zustand";
import type {
  CanvasPoint,
  CurvePoint,
  NodeCurveEditorProps,
  PanelContribution,
  ParamScope,
  PickDragTool,
  PickerButtonProps,
  ProcessingStageContribution,
  SafelightAPI,
  FieldProps,
  SelectProps,
  SliderProps,
  StackProps,
} from "../../src/safelight";
import { EXT_ID as EXTENSION_ID } from "../../src/params";

/** The members of SafelightAPI this fake implements, typed against the real thing. */
type FakeMembers = Pick<
  SafelightAPI,
  "version" | "extensionId" | "react" | "registerPanel" | "registerProcessingStage" | "unregisterProcessingStage" | "i18n"
> & {
  components: Pick<SafelightAPI["components"], "Slider" | "NodeCurveEditor">;
  develop: Pick<SafelightAPI["develop"], "useParamScope" | "setPickDrag" | "usePickDragHeld" | "sampleView">;
  ui: Pick<SafelightAPI["ui"], "Field" | "PickerButton" | "Select" | "Stack" | "tokens" | "useResolvedTokens">;
  stores: Pick<SafelightAPI["stores"], "create" | "useDevelopStore">;
};

export interface Rig {
  api: SafelightAPI;
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  /** The photo's param bag, by qualified key, without defaults. */
  params(): Readonly<Record<string, unknown>>;
  /** The labels of the undo steps the extension made, in order. */
  commits: string[];
  /** The detail each undo step was committed with, by commit. */
  details: (string | undefined)[];
  /** The latest props of each slider drawn in `root`, in document order. */
  sliders(root: ParentNode): SliderProps[];
  /** The latest props of the Select labelled `label`. */
  select(label: string): SelectProps;
  /** The latest props of the node-curve editor drawn last, or null. */
  curveEditor(): NodeCurveEditorProps | null;
  /** The stage ids unregistered, in order. */
  unregistered: string[];
  /** Replaces the photo's bag from outside the panel, as an undo would. */
  replace(params: Record<string, unknown>): void;
  /** What the extension holds as core's pick-drag tool now, or null. */
  pickDrag(): PickDragTool | null;
  /** Core lets the pick-drag tool go, as on Esc or when another picker takes it. */
  releasePickDrag(): void;
  /** What sampleView answers next (sRGB 0-1), or null for a press it can't read. */
  answerSample(rgb: readonly [number, number, number] | null): void;
  /** Each sampleView call: the press and the bag merged over the photo's. */
  samples: { point: CanvasPoint; bag: Record<string, unknown> | undefined }[];
  /** Opens another photo. */
  openPhoto(id: string): void;
  /** Makes useParamScope answer as a mask's Adjust copy (an id) or the dock's (null). */
  setMask(maskId: string | null): void;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export function fakeApi(
  initial: Record<string, unknown> = {},
  { language = "en", messages = {} as Record<string, string> } = {},
): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const defaults = new Map<string, unknown>();
  const photo = create<{ params: Record<string, unknown> }>()(() => ({ params: { ...initial } }));
  const sliderProps = new Map<number, SliderProps>();
  const selectProps = new Map<string, SelectProps>();
  const unregistered: string[] = [];
  let nextSlider = 0;
  let curveEditorProps: NodeCurveEditorProps | null = null;
  let maskId: string | null = null;
  const pick = create<{ tool: PickDragTool | null }>()(() => ({ tool: null }));
  const develop = create<{ photoId: string }>()(() => ({ photoId: "a" }));
  const samples: Rig["samples"] = [];
  let sampleAnswer: readonly [number, number, number] | null = null;

  function useParamScope(): ParamScope {
    const params = photo((s) => s.params);
    return {
      maskId,
      getParam: (key) => (key in params ? params[key] : defaults.get(key)),
      getParams: () => photo.getState().params,
      setParams: (patch) =>
        photo.setState((s) => {
          const next = { ...s.params, ...patch };
          for (const [key, value] of Object.entries(patch)) if (value === undefined) delete next[key];
          return { params: next };
        }),
      commit: (label, options) => void (commits.push(label), details.push(options?.detail)),
    };
  }

  function Slider(props: SliderProps) {
    const id = React.useRef(nextSlider++).current;
    sliderProps.set(id, props);
    return React.createElement("div", { "data-slider": id }, `${props.label} ${props.value}`);
  }

  function Select(props: SelectProps) {
    if (props.ariaLabel !== undefined) selectProps.set(props.ariaLabel, props);
    return e(
      "select",
      { "aria-label": props.ariaLabel, value: props.value, onChange: (ev: React.ChangeEvent<HTMLSelectElement>) => props.onChange(ev.target.value) },
      props.placeholder !== undefined ? e("option", { value: "" }, props.placeholder) : null,
      ...(props.options ?? []).map((o) => e("option", { key: o.value, value: o.value }, o.label)),
    );
  }

  function PickerButton({ active, size: _size, busy: _busy, ...rest }: PickerButtonProps) {
    return e("button", { type: "button", "aria-pressed": active, ...rest }, "Picker");
  }

  function NodeCurveEditor(props: NodeCurveEditorProps<CurvePoint>) {
    curveEditorProps = props;
    return React.createElement("div", { role: "img", "aria-label": props.label });
  }

  // The two actions the header's reset uses, and the open photo's id.
  const developStore = Object.assign((select: (s: { photoId: string }) => unknown) => develop(select), {
    subscribe: develop.subscribe,
    getState: () => ({
      setDynParams: (patch: Record<string, unknown>) => photo.setState((s) => ({ params: { ...s.params, ...patch } })),
      commitEdit: async (label: string) => void commits.push(label),
    }),
  });

  const members: FakeMembers = {
    version: 1,
    extensionId: EXTENSION_ID,
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerProcessingStage: (c) => {
      stages.push(c);
      for (const u of c.uniforms) defaults.set(`${c.id}.${u.key}`, u.default);
    },
    unregisterProcessingStage: (id) => void unregistered.push(id),
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    components: { Slider, NodeCurveEditor },
    develop: {
      useParamScope,
      setPickDrag: (tool) => pick.setState({ tool }),
      usePickDragHeld: () => pick((s) => s.tool !== null),
      sampleView: async (point, bag) => {
        samples.push({ point, bag });
        return sampleAnswer;
      },
    },
    ui: { ...ui, PickerButton, Select } as unknown as FakeMembers["ui"],
    stores: { create, useDevelopStore: developStore as unknown as SafelightAPI["stores"]["useDevelopStore"] },
  };

  return {
    api: strict(members, "api") as unknown as SafelightAPI,
    panels,
    stages,
    params: () => photo.getState().params,
    commits,
    details,
    unregistered,
    replace: (params) => photo.setState({ params: { ...params } }),
    setMask: (id) => void (maskId = id),
    pickDrag: () => pick.getState().tool,
    releasePickDrag: () => pick.setState({ tool: null }),
    answerSample: (rgb) => void (sampleAnswer = rgb),
    samples,
    asked,
    openPhoto: (id) => develop.setState({ photoId: id }),
    select: (label) => {
      const props = selectProps.get(label);
      if (!props) throw new Error(`no Select labelled ${label}`);
      return props;
    },
    curveEditor: () => curveEditorProps,
    sliders: (root) =>
      [...root.querySelectorAll("[data-slider]")].map((el) => {
        const props = sliderProps.get(Number(el.getAttribute("data-slider")));
        if (!props) throw new Error("a slider without props");
        return props;
      }),
  };
}

const e = React.createElement;

const ui = {
  Field: (props: FieldProps) => e("label", null, props.label, props.children),
  Stack: (props: StackProps) => e("div", { style: props.style }, props.children),
  tokens: { textSecondary: "var(--color-text-secondary)" },
  useResolvedTokens: () => ({ textPrimary: "rgb(240, 240, 240)", surface0: "rgb(20, 20, 20)" }),
};

/** Wraps a plain object so reading a member it lacks throws, naming the member. */
function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
