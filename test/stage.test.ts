// A stage runs on every photo, so at its defaults it must leave the image as
// it was. Unit tests can't run GLSL (the reference rig renders it against
// darktable); these hold the parts that make the idle stage a no-op, its
// place in the pipeline, the uniforms the bag binds, and a shader shape
// Direct3D 11 links.

import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, MAX_NODES, SRGB_TO_XYZ_D50, type CurveNode } from "../src/model";
import { PARAM_KEYS, STAGE_ID, bagPatch, flattenNodes, qualified, readParams, solvedKnots } from "../src/params";
import type { UniformValue } from "../src/safelight";
import { glslLiteral, saturationStage } from "../src/stage";

const stage = saturationStage();

/** The body of every for loop in `src`, from its opening brace to the match. */
function loopBodies(src: string): string[] {
  return [...src.matchAll(/\bfor\s*\(/g)].map((m) => {
    const open = src.indexOf("{", m.index);
    let depth = 0;
    let end = open;
    for (; end < src.length; end++) {
      if (src[end] === "{") depth++;
      else if (src[end] === "}" && --depth === 0) break;
    }
    return src.slice(open + 1, end);
  });
}

describe("saturationStage", () => {
  it("sits in darktable's Lab section: display-adjust, after Colour Correction", () => {
    expect(stage.id).toBe(STAGE_ID);
    expect(stage.phase).toBe("display-adjust");
    expect(stage.after).toEqual(["colour-correction.lab"]);
  });

  it("asks for the display values unclipped, as darktable's Lab modules see them", () => {
    expect(stage.space).toEqual({ encoding: "perceptual" });
  });

  it("declares one uniform per param, defaulting to the defaults' bag values, and the derived knots and active flag", () => {
    expect(stage.uniforms.map((u) => u.key)).toEqual([...PARAM_KEYS, "knots", "active"]);
    const patch = bagPatch(DEFAULT_PARAMS);
    for (const u of stage.uniforms.filter((u) => !u.derived)) expect(u.default).toEqual(patch[`${STAGE_ID}.${u.key}`]);
  });

  it("types the uniforms as the shader reads them", () => {
    const types = Object.fromEntries(stage.uniforms.map((u) => [u.key, [u.glslType, u.length]]));
    expect(types).toEqual({
      selectBy: ["int", undefined],
      mode: ["int", undefined],
      strength: ["float", undefined],
      interpolation: ["int", undefined],
      count: ["int", undefined],
      nodes: ["vec2", MAX_NODES],
      knots: ["vec3", MAX_NODES],
      active: ["int", undefined],
    });
  });

  it("names each choice as its select does", () => {
    const options = (key: string) => stage.uniforms.find((u) => u.key === key)?.display?.options;
    expect(options("selectBy")).toEqual(["Lightness", "Chroma", "Hue"]);
    expect(options("mode")).toEqual(["Smooth", "Strong"]);
    expect(options("interpolation")).toEqual(["Cubic spline", "Centripetal spline", "Monotonic spline"]);
  });

  // While every node the shader reads sits on the centre line the stage is a
  // bit-exact no-op, so core leaves it out of the program.
  describe("rests while every node sits on the centre line", () => {
    const active = stage.uniforms.find((u) => u.key === "active");
    const derive = (count: number, nodes: readonly CurveNode[]): UniformValue | undefined => {
      const values: Record<string, UniformValue> = { ...bagValues(), count, nodes: flattenNodes(nodes) };
      return stage.deriveUniforms?.(values).active;
    };
    function bagValues(): Record<string, UniformValue> {
      const patch = bagPatch(DEFAULT_PARAMS);
      return Object.fromEntries(PARAM_KEYS.map((key) => [key, patch[`${STAGE_ID}.${key}`]]));
    }

    it("derives the active flag, never storing it, and is dormant while it is 0", () => {
      expect(active).toMatchObject({ derived: true, default: 1 });
      expect(stage.dormantWhen).toEqual({ active: 0 });
    });

    it("is 0 for the defaults and for any curve flat on the centre line", () => {
      expect(stage.deriveUniforms?.(bagValues()).active).toBe(0);
      expect(derive(3, [{ x: 0.1, y: 0.5 }, { x: 0.4, y: 0.5 }, { x: 0.9, y: 0.5 }])).toBe(0);
      expect(derive(1, [{ x: 0.5, y: 0.5 }])).toBe(0);
    });

    it("is 1 once a node the shader reads leaves the line", () => {
      expect(derive(2, [{ x: 0, y: 0.5 }, { x: 1, y: 0.51 }])).toBe(1);
      expect(derive(2, [{ x: 0, y: 0 }, { x: 1, y: 0.5 }])).toBe(1);
    });

    it("judges the nodes as the GPU holds them: the count clamped, single precision", () => {
      const bent: CurveNode[] = [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.9 }];
      expect(derive(2, bent)).toBe(0);
      expect(derive(99, bent)).toBe(1);
      expect(derive(0, [{ x: 0, y: 0.5 }, { x: 1, y: 0.2 }])).toBe(0);
      expect(derive(1, [{ x: 0, y: 0.5 + 1e-12 }])).toBe(0);
    });

    it("gates the pixel on the flag alone", () => {
      expect(stage.glsl).toMatch(/if \(active != 0\)/);
      expect(`${stage.helpers}\n${stage.glsl}`).not.toMatch(/\bscIdle\b/);
    });
  });

  // Direct3D 11 (ANGLE) failed to link the per-pixel tangent solvers: local
  // arrays written at run-time indices inside nested loops. The spline is
  // solved on the CPU into the knots uniform; the shader only evaluates it.
  describe("evaluates the solved knots without solving them", () => {
    const glsl = `${stage.helpers}\n${stage.glsl}`;

    it("reads the knots uniform", () => {
      expect(stage.glsl).toMatch(/\bknots\[/);
    });

    it("declares no local arrays", () => {
      expect(glsl).not.toMatch(/\b(?:float|int|bool|[iu]?vec[234]|mat[234])\s*(?:\[[^\]]*\]\s*\w+|\w+\s*\[[^\]]*\])\s*[;=]/);
    });

    it("nests no loops", () => {
      for (const body of loopBodies(glsl)) expect(body).not.toMatch(/\b(?:for|while)\s*\(/);
    });

    it("has none of the tangent solvers", () => {
      for (const name of ["scKnots", "scCentripetal", "scMonotone", "scMonotonePeriodic", "scHarmonic", "scCubic"]) {
        expect(glsl).not.toMatch(new RegExp(`\\b${name}\\b`));
      }
    });
  });

  // 1.0.2 stored knots beside a mix the field clamps for display, so an old
  // edit at -999 showed -200 but rendered -999, and typing -200 changed
  // nothing. The knots are derived from the params as the panel reads them.
  describe("derives the knots from the params, never storing them", () => {
    const knots = stage.uniforms.find((u) => u.key === "knots");
    /** The values core hands deriveUniforms: each stored uniform's bag value. */
    const valuesOf = (bag: Record<string, unknown>): Record<string, UniformValue> =>
      Object.fromEntries(PARAM_KEYS.map((key) => [key, bag[qualified(key)] as UniformValue]));

    it("declares them derived, defaulting to the defaults' knots", () => {
      expect(knots).toMatchObject({ derived: true, glslType: "vec3", length: MAX_NODES, default: solvedKnots(DEFAULT_PARAMS) });
    });

    it("renders an old edit's out-of-range mix as the field shows it", () => {
      const nodes = [{ x: 0, y: 0.9 }, { x: 1, y: 0.5 }];
      const stale = solvedKnots({ ...DEFAULT_PARAMS, nodes, strength: 200 });
      const old = {
        ...bagPatch({ ...DEFAULT_PARAMS, nodes }),
        [qualified("strength")]: -999,
        [`${STAGE_ID}.knots`]: stale,
      };
      const shown = readParams(old);
      expect(shown.strength).toBe(-200);
      const derived = stage.deriveUniforms?.(valuesOf(old)).knots;
      expect(derived).toEqual(solvedKnots(shown));
      expect(derived).not.toEqual(stale);
    });

    it("solves the knots a mask's values hold", () => {
      const p = { ...DEFAULT_PARAMS, strength: 40, nodes: [{ x: 0.2, y: 0.3 }, { x: 0.8, y: 0.7 }] };
      expect(stage.deriveUniforms?.(valuesOf(bagPatch(p))).knots).toEqual(solvedKnots(p));
    });
  });

  it("only writes the pixel inside the branch the active flag guards", () => {
    const body = stage.glsl;
    const branch = body.indexOf("if (active != 0)");
    expect(branch).toBeGreaterThan(0);
    expect(body.match(/\bc\s*=/g)).toHaveLength(1);
    expect(body.indexOf("c =")).toBeGreaterThan(branch);
  });

  it("uses the model's Lab matrix", () => {
    expect(stage.helpers).toContain(glslLiteral(SRGB_TO_XYZ_D50[0]));
  });

  it("is maskable and a global look in presets", () => {
    expect(stage.mask).toEqual({ maskable: true });
    expect(stage.presetScope).toBe("global");
  });

  it("writes float literals GLSL accepts", () => {
    expect(glslLiteral(1)).toBe("1.000000000");
    expect(glslLiteral(-2)).toBe("-2.000000000");
    expect(glslLiteral(0.25)).toBe("0.2500000000");
    expect(glslLiteral(1.52587890625e-5)).toBe("0.00001525878906");
  });
});
