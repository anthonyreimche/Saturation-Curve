# Saturation Curve for Safelight

A [Safelight](https://github.com/anthonyreimche/SafeLight) extension that ports
the saturation curve of [**darktable**](https://www.darktable.org/)'s *color
zones* module: raise or lower saturation along a curve drawn over the pixel's
lightness, chroma or hue. Desaturate the shadows and keep the midtones rich,
tame only the most vivid colours, or push one band of hues: one curve, with
darktable's spline maths, process modes and node gestures.

## What it does

Every pixel is read in D50 Lab. Its **selector** (lightness, chroma or hue,
your choice) picks a point on the curve, and the pixel's chroma is multiplied
by twice the curve's height there:

```
a' = a · 2 · curve(selector)      b' = b · 2 · curve(selector)
```

So the centre line leaves a colour as it is, the bottom removes it (grey), and
the top doubles it. Lightness and hue are never touched.

### The panel

- **The graph.** The selector runs left to right, saturation bottom to top.
  The background shows darktable's colour cells: what the curve does to a
  sample colour at each point. Gestures follow darktable's:
  - hover a node to pick it, and drag it to move it;
  - drag where there is no node to add one there and drag it;
  - **Ctrl+click** adds a node on the curve;
  - **right-click** removes the picked node, **Ctrl+right-click** puts it back
    on the centre line;
  - **double-click** resets the curve;
  - the **arrow keys** nudge the picked node by 0.001.
  Nodes keep at least 0.0025 apart, and there are at most twenty.
- **Select by**: *Lightness*, *Chroma* or *Hue*. Hue wraps around, so the
  curve's two ends meet. Changing it starts the curve over, as in darktable.
- **Process mode**: *Smooth* (the default) or *Strong*, darktable's two
  pixel routines. They select chroma differently: Smooth reads the curve at
  C / 128, Strong at C / (128 · √2), clamped.
- **Mix** (−200 to 200 %): stretches every node away from the centre line by
  this much, so 100 % doubles the curve's effect and −100 % flattens it.
- **Interpolation method**: *Cubic spline*, *Centripetal spline* (the
  default) or *Monotonic spline*.

**In masks:** add Saturation Curve to a mask from the Masking panel's Adjust
tab to apply a curve inside that mask only.

**Defaults:** darktable's: select by hue, smooth, mix 0, centripetal, two
nodes on the centre line. An untouched curve renders the photo bit for bit
unchanged, and the dock header's *Reset to defaults* gives that back.

## The math

Faithful to darktable 5.6.1's `src/iop/colorzones.c` (params version 5,
version 2 splines) and `src/common/splines.cpp`:

- commit_params' `strength()` on every node, `y + (y − 0.5) · mix / 100`;
- the three spline rules (smooth cubic with natural or periodic ends,
  Catmull–Rom tangents, Fritsch–Carlson monotone, and the weighted harmonic
  variant darktable uses around hue's period), clamped to [0, 1];
- the curve as darktable's table reads it: at `selector · 65536/65535`, held
  at the ends, rounded to the table's 16 bits;
- `process_v3` (smooth) and `process_v1` (strong) for the chroma;
- darktable's Bradford-adapted sRGB → XYZ D50 matrix, its D50 white and the
  CIE Lab constants.

darktable's lightness and hue curves are left at their defaults, which do
nothing. Its *edit by area* brush, colour picker, mask display and graph zoom
aren't ported.

### How it maps onto Safelight

darktable runs color zones in the Lab section of its pipeline, on the
display-referred image. Safelight's equivalent is its display-adjust phase:
the stage runs on the display-encoded colour after the tone pipeline, after
the Colour Correction port when that is installed (darktable's order). Per
pixel it decodes with the host's transfer function, converts to D50 Lab,
applies the curve, and encodes back, unclipped. The spline is solved once
whenever the curve changes and stored in the photo's edit beside the nodes;
the shader only evaluates it per pixel. Presets, copy and paste and undo carry
both like any slider.

One difference from darktable: when the mix pushes an end node above 1 or
below 0 and that node isn't on the graph's edge (lightness and chroma only),
darktable stores the value beyond the node in a 16-bit integer that wraps
around, so 1.2 reads back as 0.2 and −0.2 as 0.8. This port clamps to 1 and 0
instead.

### Tests

```bash
npm install
npm run check    # typecheck, build, then test
```

The unit tests pin the curve and the pixel path against darktable's own code:
`test/reference/dt_ref.cpp` compiles darktable's `splines.cpp`, its curve
sampler and color zones' `commit_params`, `lookup`, `process_v3` and
`process_v1` as they are, over 25 curves and 965 Lab pixels
(`node test/reference/build.cjs` regenerates `vectors.json`; it needs g++).
The curve agrees to one step of darktable's 16-bit table. The panel's
controls and graph gestures are tested too.

The shader was checked on Safelight's real renderer against `darktable-cli`
5.6.1 renders of a synthetic chart (19 cases: every select-by axis, every
interpolation, both process modes, the mix, a node at hue 1, inner end nodes,
a single node, full desaturation and double saturation): largest difference
4.2·10⁻⁴ in linear values, the rig's half-float floor; ΔE2000 at most 0.025.

## Licence

GPL-3.0-or-later, as the darktable code it ports.
