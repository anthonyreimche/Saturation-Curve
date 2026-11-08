// A stage runs on every photo, so at its defaults it must leave the image as
// it was. Unit tests can't run GLSL (the reference rig renders it against
// darktable); these hold the parts that make the idle stage a no-op, its
// place in the pipeline, the uniforms the bag binds, and a shader shape
// Direct3D 11 links.

import { describe, expect, it } from "vitest";
import { MAX_NODES, SRGB_TO_XYZ_D50 } from "../src/model";
import { PARAM_KEYS, STAGE_ID, bagPatch } from "../src/params";
import { DEFAULT_PARAMS } from "../src/model";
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

  it("declares one uniform per param, defaulting to the defaults' bag values", () => {
    expect(stage.uniforms.map((u) => u.key)).toEqual([...PARAM_KEYS]);
    const patch = bagPatch(DEFAULT_PARAMS);
    for (const u of stage.uniforms) expect(u.default).toEqual(patch[`${STAGE_ID}.${u.key}`]);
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

  it("only writes the pixel inside the branch the idle test guards", () => {
    const body = stage.glsl;
    const branch = body.indexOf("if (!scIdle(");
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
