// The GPU side: darktable's color zones saturation curve as one inline
// fragment in the host's display-adjust phase, the point in Safelight's
// pipeline that matches darktable's Lab section (display-referred, after the
// tone transform), ordered after the Colour Correction port as darktable's
// pipe orders colorcorrection before colorzones. There is no prepass; the
// work is per pixel.
//
// The display colour `c` arrives sRGB-encoded and, through the declared
// space, unclipped on process version 2. The branch decodes it with the
// host's curve extended both ways, takes it to D50 Lab through darktable's
// matrix, reads the curve at the pixel's selector, scales a and b by twice
// the curve, and encodes it back the same way. Version 1 photos hand `c`
// clipped, which the same path reads as it is.
//
// The curve depends on the params alone, so its spline is solved on the CPU:
// deriveUniforms solves the knots with their tangents (`knots`, x, y and
// tangent each) from the params as the panel reads them, and per pixel the shader only finds the piece the selector falls in
// and evaluates it as spline.ts splineFrom does. Solving the tangents per
// pixel took local arrays written in nested loops, which Direct3D 11 (ANGLE)
// failed to link. While every node the shader reads sits on the centre line
// the derived `active` flag is 0: the branch is not taken, the stage is a
// bit-exact no-op, and core leaves it out of the program. Every constant is
// formatted from the model's numbers, so the shader and the CPU reference
// cannot drift.

import type { GlslType, ParamDisplay, ProcessingStageContribution, UniformDeclaration, UniformValue } from "./safelight";
import {
  D50_WHITE,
  DEFAULT_PARAMS,
  LAB_CBRT_EPSILON,
  LAB_EPSILON,
  LAB_KAPPA,
  MAX_NODES,
  MODES,
  SELECT_BY,
  SRGB_TO_XYZ_D50,
  STRENGTH_LIMIT,
  TABLE_STRETCH,
  XYZ_D50_TO_SRGB,
} from "./model";
import { PARAM_KEYS, STAGE_ID, bagPatch, qualified, readParams, solvedKnots, type ParamKey } from "./params";

/** A GLSL float literal at full single precision, always with a decimal point
 *  (GLSL ES never promotes an integer literal to float). */
export function glslLiteral(v: number): string {
  const s = v.toPrecision(10);
  return s.includes("e") ? v.toFixed(12) : s;
}

/** A row-major 3×3 as a GLSL mat3 constructor (column-major arguments). */
function glslMat3(rowMajor: readonly number[]): string {
  const cols = [0, 3, 6, 1, 4, 7, 2, 5, 8].map((i) => glslLiteral(rowMajor[i]));
  return `mat3(${cols.join(", ")})`;
}

const N = String(MAX_NODES);
const EPS = glslLiteral(LAB_EPSILON);
const CBRT_EPS = glslLiteral(LAB_CBRT_EPSILON);
const KAPPA = glslLiteral(LAB_KAPPA);
const WHITE = `vec3(${D50_WHITE.map(glslLiteral).join(", ")})`;
const STRETCH = glslLiteral(TABLE_STRETCH);
const TWO_PI = glslLiteral(2 * Math.PI);
const STRONG_C = glslLiteral(1 / (128 * Math.SQRT2));

// Helpers take everything as arguments, so a mask's copy of the stage shares
// them. The host rewrites the uniform keys (selectBy, mode, strength,
// interpolation, count, nodes, knots, active) at identifier boundaries here
// and in the inline block, so no local or parameter uses one of those names.
const HELPERS = `
vec3 scDecode(vec3 y) {
  vec3 a = abs(y);
  return sign(y) * mix(a / 12.92, pow((a + 0.055) / 1.055, vec3(2.4)), step(0.04045, a));
}
vec3 scEncode(vec3 x) {
  vec3 a = abs(x);
  return sign(x) * mix(a * 12.92, 1.055 * pow(a, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a));
}
float scF(float t) {
  return t > ${EPS} ? pow(t, 1.0 / 3.0) : (${KAPPA} * t + 16.0) / 116.0;
}
float scFInv(float f) {
  return f > ${CBRT_EPS} ? f * f * f : (116.0 * f - 16.0) / ${KAPPA};
}
vec3 scLab(vec3 rgb) {
  const mat3 toXyz = ${glslMat3(SRGB_TO_XYZ_D50)};
  vec3 r = (toXyz * rgb) / ${WHITE};
  vec3 f = vec3(scF(r.x), scF(r.y), scF(r.z));
  return vec3(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}
vec3 scRgb(vec3 lab) {
  const mat3 toRgb = ${glslMat3(XYZ_D50_TO_SRGB)};
  float fy = (lab.x + 16.0) / 116.0;
  float fx = lab.y / 500.0 + fy;
  float fz = fy - lab.z / 200.0;
  return toRgb * (vec3(scFInv(fx), scFInv(fy), scFInv(fz)) * ${WHITE});
}

// The selector process_v3 (smooth) or process_v1 (strong) reads the curve at.
float scSelect(vec3 lab, int axis, int how) {
  float chroma = length(lab.yz);
  float turn = chroma > 0.0 ? atan(lab.z, lab.y) : 0.0;
  if (how == ${MODES.strong}) {
    float s = axis == ${SELECT_BY.lightness} ? lab.x * 0.01
      : axis == ${SELECT_BY.chroma} ? chroma * ${STRONG_C}
      : (turn > 0.0 ? turn / ${TWO_PI} : 1.0 - abs(turn) / ${TWO_PI});
    return clamp(s, 0.0, 1.0);
  }
  if (axis == ${SELECT_BY.lightness}) return min(1.0, lab.x / 100.0);
  if (axis == ${SELECT_BY.chroma}) return min(1.0, chroma / 128.0);
  return mod(turn + ${TWO_PI}, ${TWO_PI}) / ${TWO_PI};
}

// spline_base::operator()'s cubic Hermite piece from knot a to knot b (x, y,
// tangent), h apart.
float scPiece(vec3 a, vec3 b, float h, float v) {
  float t = (v - a.x) / h;
  float t2 = t * t;
  float t3 = t2 * t;
  return (2.0 * t3 - 3.0 * t2 + 1.0) * a.y + (t3 - 2.0 * t2 + t) * h * a.z
    + (-2.0 * t3 + 3.0 * t2) * b.y + (t3 - t2) * h * b.z;
}

// The curve clamped to [0, 1] and rounded as darktable's table holds it
// (model.ts quantize).
float scTable(float y) {
  return floor(clamp(y, 0.0, 1.0) * 65535.0 + 0.5) / 65536.0;
}
`;

// The knot search reads the knots uniform in place rather than through a
// helper: it indexes the knots at run-time indices, and a helper's array
// parameter would be a local copy indexed that way.
const INLINE = `
{
  if (active != 0) {
    int scN = clamp(count, 1, ${N});
    vec3 scPix = scLab(scDecode(c));
    float scV = clamp(scSelect(scPix, selectBy, mode) * ${STRETCH}, 0.0, 1.0);
    bool scWrap = selectBy == ${SELECT_BY.hue};
    vec3 scFirst = knots[0];
    vec3 scLast = knots[scN - 1];
    float scY;
    if (scN == 1 || (!scWrap && scV <= scFirst.x)) {
      scY = scFirst.y;
    } else if (!scWrap && scV >= scLast.x) {
      scY = scLast.y;
    } else {
      if (scWrap) {
        scV = mod(scV, 1.0);
        if (scV < scFirst.x) scV += 1.0;
      }
      int scAbove = scN;
      for (int scK = 0; scK < ${N}; scK++) {
        if (scK >= scN) break;
        if (knots[scK].x > scV) { scAbove = scK; break; }
      }
      int scI0 = scWrap ? (scAbove > 0 ? scAbove - 1 : scN - 1) : min(scAbove - 1, scN - 2);
      int scI1 = scI0 + 1 < scN ? scI0 + 1 : 0;
      vec3 scA = knots[scI0];
      vec3 scB = knots[scI1];
      scY = scPiece(scA, scB, scI1 > scI0 ? scB.x - scA.x : scB.x - (scA.x - 1.0), scV);
    }
    scPix.yz *= 2.0 * scTable(scY);
    c = scEncode(scRgb(scPix));
  }
}
`;

const RANGES: Partial<Record<ParamKey, { min: number; max: number; step?: number }>> = {
  selectBy: { min: 0, max: 2, step: 1 },
  mode: { min: 0, max: 1, step: 1 },
  strength: { min: -STRENGTH_LIMIT, max: STRENGTH_LIMIT, step: 1 },
  interpolation: { min: 0, max: 2, step: 1 },
  count: { min: 1, max: MAX_NODES, step: 1 },
};

/** The array uniforms, MAX_NODES long, and their element types. */
const ARRAYS: Partial<Record<ParamKey, GlslType>> = { nodes: "vec2" };

const DISPLAY: Partial<Record<ParamKey, ParamDisplay>> = {
  selectBy: { options: ["Lightness", "Chroma", "Hue"] },
  mode: { options: ["Smooth", "Strong"] },
  interpolation: { options: ["Cubic spline", "Centripetal spline", "Monotonic spline"] },
};

const LABELS: Record<ParamKey, string> = {
  selectBy: "select by",
  mode: "process mode",
  strength: "mix",
  interpolation: "interpolation method",
  count: "nodes",
  nodes: "curve",
};

function uniforms(): UniformDeclaration[] {
  const defaults = bagPatch(DEFAULT_PARAMS);
  const params = PARAM_KEYS.map((key): UniformDeclaration => {
    const value = defaults[qualified(key)];
    const range = RANGES[key];
    const element = ARRAYS[key];
    return element
      ? { key, glslType: element, length: MAX_NODES, default: value, label: LABELS[key] }
      : { key, glslType: key === "strength" ? "float" : "int", default: value, label: LABELS[key], ...(range ? { range } : {}), ...(DISPLAY[key] ? { display: DISPLAY[key] } : {}) };
  });
  return [
    ...params,
    { key: "knots", glslType: "vec3", length: MAX_NODES, default: solvedKnots(DEFAULT_PARAMS), derived: true },
    // Defaults to 1 so a failed derive draws the curve rather than dropping it.
    { key: "active", glslType: "int", default: 1, derived: true },
  ];
}

/** 1 while a node the shader reads leaves the centre line, 0 at rest. The
 *  count is clamped as the shader clamps it (rounded up, so a fractional count
 *  never hides a node) and each y compared in single precision, as bound. */
export function deriveActive(values: Readonly<Record<string, UniformValue>>): Record<string, UniformValue> {
  const { count, nodes } = values;
  if (typeof count !== "number" || !Array.isArray(nodes)) return { active: 1 };
  const n = Number.isFinite(count) ? Math.min(MAX_NODES, Math.max(1, Math.ceil(count))) : MAX_NODES;
  for (let k = 0; k < n; k++) if (Math.fround(nodes[2 * k + 1] ?? 0) !== 0.5) return { active: 1 };
  return { active: 0 };
}

/** The knots solved from the params as readParams reads them, so an out-of-range
 *  value stored by an older version renders as the panel shows it, and the
 *  active flag. `values` are keyed by uniform key; readParams takes the bag's. */
function deriveUniforms(values: Readonly<Record<string, UniformValue>>): Record<string, UniformValue> {
  const bag = Object.fromEntries(PARAM_KEYS.map((key) => [qualified(key), values[key]]));
  return { knots: solvedKnots(readParams(bag)), ...deriveActive(values) };
}

export function saturationStage(): ProcessingStageContribution {
  return {
    id: STAGE_ID,
    name: "Saturation Curve",
    phase: "display-adjust",
    space: { encoding: "perceptual" },
    glsl: INLINE,
    helpers: HELPERS,
    uniforms: uniforms(),
    deriveUniforms,
    dormantWhen: { active: 0 },
    presetScope: "global",
    // A mask's copy runs at the defaults until one of its nodes moves, so the
    // gate keeps an untouched mask bit-exact too.
    mask: { maskable: true },
    after: ["colour-correction.lab"],
  };
}
