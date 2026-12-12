# Saturation Curve for Safelight

A [Safelight](https://github.com/anthonyreimche/SafeLight) extension that
raises or lowers saturation along a curve drawn over the pixel's lightness,
chroma or hue. Desaturate the shadows and keep the midtones rich, tame only
the most vivid colours, or push one band of hues: one curve, with its own
spline maths, process modes and node gestures.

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
  The background shows colour cells: what the curve does to a sample colour
  at each point. It is Safelight's node-curve editor, with the gestures every
  node curve shares (also in the graph's tooltip):
  - drag a node to move it;
  - drag where there is no node to add one there and drag it;
  - **Ctrl+click** adds a node on the curve;
  - **right-click** removes a node, **Ctrl+right-click** puts it back on the
    centre line;
  - **double-click** resets the curve to its default nodes and puts
    Interpolation method back to *Centripetal spline*; Process mode and Mix
    are kept;
  - with Keyboard canvas editing on, the **arrow keys** nudge the selected
    node, and Page Up and Page Down, Enter and Delete select, add and remove.
  Nodes keep at least 0.0025 apart, and there are one to twenty.
- **Picker**: click a spot in the photo to mark its colour on the graph, as a
  line at its value on the *Select by* axis: lightness, chroma or hue (the
  line sits where the curve is read for that colour, so Process mode moves a
  chroma pick). The reading is read from the photo before this curve, so
  dragging a node doesn't move it, and it stays through a change of *Select
  by*. Esc cancels, and opening another photo clears it. The dock's panel has
  it; a mask's copy doesn't.
- **Select by**: *Lightness*, *Chroma* or *Hue*. Hue wraps around, so the
  curve's two ends meet. Changing it starts the curve over, and every control
  goes back to its default: Process mode to *Smooth*, Mix to 0 and
  Interpolation method to *Centripetal spline*.
- **Process mode**: *Smooth* (the default) or *Strong*, two pixel routines.
  They select chroma differently: Smooth reads the curve at C / 128, Strong at
  C / (128 · √2), clamped.
- **Mix** (−200 to 200 %): stretches every node away from the centre line by
  this much, so 100 % doubles the curve's effect and −100 % flattens it.
- **Interpolation method**: *Cubic spline*, *Centripetal spline* (the
  default) or *Monotonic spline*.

**In masks:** add Saturation Curve to a mask from the Masking panel's Adjust
tab to apply a curve inside that mask only.

**Defaults:** select by hue, smooth, mix 0, centripetal, two nodes on the
centre line. While every node sits on the centre line the stage is left out
of the render, so the photo comes out bit for bit unchanged, and the dock
header's *Reset to defaults* gives that back.

Needs Safelight 3.2.11 or later.

## Languages

From 1.2.0, on Safelight 3.2.11 or newer, the panel follows Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## The math

- every node is stretched by the mix, `y + (y − 0.5) · mix / 100`;
- three spline rules (smooth cubic with natural or periodic ends, Catmull–Rom
  tangents, Fritsch–Carlson monotone, and a weighted harmonic variant around
  hue's period), clamped to [0, 1];
- the curve is read at `selector · 65536/65535`, held at the ends, and rounded
  to 16 bits, as a 65536-entry table would hold it;
- separate chroma routines for *Smooth* and *Strong*;
- a Bradford-adapted sRGB → XYZ D50 matrix, the D50 white and the CIE Lab
  constants.

### How it maps onto Safelight

The stage runs in Safelight's display-adjust phase, on the display-encoded
colour after the tone pipeline, and after the Colour Correction extension when
that is installed. Per pixel it decodes with the host's transfer function,
converts to D50 Lab, applies the curve, and encodes back, unclipped. The
photo's edit stores only the nodes and the controls; the spline's knots are
solved from them for each frame and handed to the shader, which only
evaluates the spline per pixel. Presets, copy and paste and undo carry the
nodes like any slider.

When the mix pushes an end node above 1 or below 0 and that node isn't on the
graph's edge (lightness and chroma only), the value is clamped to 1 and 0.

### Tests

```bash
npm install
npm run check    # typecheck, build, then test
```

The unit tests pin the curve and the pixel path against reference vectors
(see Credits), and the panel's controls and how the graph's edits reach the
photo are tested too.

## Credits

A port of the saturation curve of [**darktable**](https://www.darktable.org/)'s
*color zones* module, with darktable's spline maths and process modes.

It is faithful to darktable 5.6.1's `src/iop/colorzones.c` (params version 5,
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

The defaults, the choices on each control, the reset of the curve and
every control when *Select by* changes, and the double-click reset of the
nodes and the interpolation are darktable's. darktable's lightness
and hue curves are left at their defaults, which do nothing. Its *edit by
area* brush, area colour picker, mask display and graph zoom aren't ported.

darktable runs color zones in the Lab section of its pipeline, on the
display-referred image; Safelight's display-adjust phase is the equivalent,
and the stage follows the Colour Correction port as darktable orders them.

One difference from darktable: when the mix pushes an end node above 1 or
below 0 and that node isn't on the graph's edge, darktable stores the value
beyond the node in a 16-bit integer that wraps around, so 1.2 reads back as
0.2 and −0.2 as 0.8. This port clamps to 1 and 0 instead.

The unit tests pin the curve and the pixel path against darktable's own code:
`test/reference/dt_ref.cpp` compiles darktable's `splines.cpp`, its curve
sampler and color zones' `commit_params`, `lookup`, `process_v3` and
`process_v1` as they are, over 25 curves and 965 Lab pixels
(`node test/reference/build.cjs` regenerates `vectors.json`; it needs g++).
The curve agrees to one step of darktable's 16-bit table.

The shader was checked on Safelight's real renderer against `darktable-cli`
5.6.1 renders of a synthetic chart (19 cases: every select-by axis, every
interpolation, both process modes, the mix, a node at hue 1, inner end nodes,
a single node, full desaturation and double saturation): largest difference
4.2·10⁻⁴ in linear values, the rig's half-float floor; ΔE2000 at most 0.025.

The licence matches the darktable code it ports.

## Licence

GPL-3.0-or-later.
