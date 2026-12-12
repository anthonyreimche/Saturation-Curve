// Saturation Curve in the interface's language (Safelight 3.2.11, #326). Its
// text is keyed by the English: the panel reads it through api.i18n, and what
// it registers (the panel's title) Safelight translates under the same key.
// Every locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate } from "../src/index";
import { DEFAULT_PARAMS } from "../src/model";
import { SaturationCurvePanel } from "../src/Panel";
import { bagPatch } from "../src/params";
import { React } from "../src/rt";
import manifest from "../safelight.json";
import { fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(cleanup);

/** Every key Saturation Curve shows: what it registers, and what its panel
 *  asks for in the dock and in a mask. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name]);
  const rig = fakeApi(bagPatch(DEFAULT_PARAMS));
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  for (const maskId of [null, "m1"]) {
    rig.setMask(maskId);
    render(<SaturationCurvePanel />);
    cleanup();
  }
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Saturation Curve in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its controls in the language in use, and keeps Undo's step names in English", () => {
    const fr = locale("fr");
    const rig = fakeApi(bagPatch(DEFAULT_PARAMS), { language: "fr", messages: fr });
    activate(rig.api);
    render(<SaturationCurvePanel />);
    const options = [...(screen.getByLabelText(fr["Select by"]) as HTMLSelectElement).options].map((o) => o.textContent);
    expect(options).toEqual([fr.Lightness, fr.Chroma, fr.Hue]);
    expect(screen.getByRole("button", { name: "Picker" }).title).toBe(fr["Mark a colour from the image on the curve (Esc cancels)"]);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(fr["Saturation curve"]);
    const mix = rig.sliders(document.body).find((s) => s.label === fr.Mix);
    expect(mix).toBeDefined();
    mix?.onCommit?.();
    expect(rig.commits).toEqual(["Saturation Curve mix"]);
  });
});
