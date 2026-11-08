// darktable's color zones, the saturation curve the extension ports, run over
// fixed curves and Lab pixels and printed as JSON. darktable 5.6.1
// (release-5.6.1), © darktable developers, GPL-3.0-or-later. Single precision
// throughout, as darktable runs it. See README.md for what is verbatim.

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>

#include "splines.h"

// ── shims for the darktable vocabulary (common/math.h) ───────────────────────

typedef float dt_aligned_pixel_t[4];
#define M_SQRT2_F 1.41421356237309504880f
#define DT_2PI_F 6.28318530717958647693f
#define MIN(a, b) ((a) < (b) ? (a) : (b))
#define MAX(a, b) ((a) > (b) ? (a) : (b))
#define CLAMP(x, low, high) (((x) > (high)) ? (high) : (((x) < (low)) ? (low) : (x)))
static inline float sqrf(const float a) { return a * a; }
static inline float dt_fast_hypotf(const float x, const float y) { return sqrtf(x * x + y * y); }

// ── common/colorspaces_inline_conversions.h (verbatim) ───────────────────────

static inline void dt_Lab_2_LCH(const dt_aligned_pixel_t Lab, dt_aligned_pixel_t LCH)
{
  float var_H = atan2f(Lab[2], Lab[1]);

  if(var_H > 0.0f)
    var_H = var_H / DT_2PI_F;
  else
    var_H = 1.0f - fabsf(var_H) / DT_2PI_F;

  LCH[0] = Lab[0];
  LCH[1] = hypotf(Lab[1], Lab[2]);
  LCH[2] = var_H;
}

static inline void dt_LCH_2_Lab(const dt_aligned_pixel_t LCH, dt_aligned_pixel_t Lab)
{
  Lab[0] = LCH[0];
  Lab[1] = cosf(DT_2PI_F * LCH[2]) * LCH[1];
  Lab[2] = sinf(DT_2PI_F * LCH[2]) * LCH[1];
}

// ── gui/draw.h, the curve object (verbatim, OpenMP pragmas dropped) ──────────

typedef struct dt_draw_curve_t
{
  CurveData c;
  CurveSample csample;
} dt_draw_curve_t;

static inline dt_draw_curve_t *dt_draw_curve_new(const float min, const float max, const unsigned int type)
{
  dt_draw_curve_t *c = (dt_draw_curve_t *)malloc(sizeof(dt_draw_curve_t));
  c->csample.m_samplingRes = 0x10000;
  c->csample.m_outputRes = 0x10000;
  c->csample.m_Samples = (uint16_t *)malloc(sizeof(uint16_t) * 0x10000);

  c->c.m_spline_type = type;
  c->c.m_numAnchors = 0;
  c->c.m_min_x = 0.0;
  c->c.m_max_x = 1.0;
  c->c.m_min_y = 0.0;
  c->c.m_max_y = 1.0;
  return c;
}

static inline void dt_draw_curve_destroy(dt_draw_curve_t *c)
{
  free(c->csample.m_Samples);
  free(c);
}

static inline void dt_draw_curve_smaple_values(dt_draw_curve_t *c, const float min, const float max, const int res,
                                               float *x, float *y)
{
  if(x)
  {
    for(int k = 0; k < res; k++) x[k] = k * (1.0f / res);
  }
  if(y)
  {
    for(int k = 0; k < res; k++) y[k] = min + (max - min) * c->csample.m_Samples[k] * (1.0f / 0x10000);
  }
}

static inline void dt_draw_curve_calc_values_V2_nonperiodic(dt_draw_curve_t *c, const float min, const float max,
                                                            const int res, float *x, float *y)
{
  c->csample.m_samplingRes = res;
  c->csample.m_outputRes = 0x10000;
  CurveDataSampleV2(&c->c, &c->csample);
  dt_draw_curve_smaple_values(c, min, max, res, x, y);
}

static inline void dt_draw_curve_calc_values_V2_periodic(dt_draw_curve_t *c, const float min, const float max,
                                                         const int res, float *x, float *y)
{
  c->csample.m_samplingRes = res;
  c->csample.m_outputRes = 0x10000;
  CurveDataSampleV2Periodic(&c->c, &c->csample);
  dt_draw_curve_smaple_values(c, min, max, res, x, y);
}

static inline void dt_draw_curve_calc_values_V2(dt_draw_curve_t *c, const float min, const float max,
                                                const int res, float *x, float *y, const bool periodic)
{
  if(periodic)
    dt_draw_curve_calc_values_V2_periodic(c, min, max, res, x, y);
  else
    dt_draw_curve_calc_values_V2_nonperiodic(c, min, max, res, x, y);
}

static inline void dt_draw_curve_add_point(dt_draw_curve_t *c, const float x, const float y)
{
  c->c.m_anchors[c->c.m_numAnchors].x = x;
  c->c.m_anchors[c->c.m_numAnchors].y = y;
  c->c.m_numAnchors++;
}

// ── iop/colorzones.c (verbatim but for the pipe plumbing) ────────────────────

#define DT_IOP_COLORZONES_LUT_RES 0x10000
#define DT_IOP_COLORZONES_MAXNODES 20

typedef enum dt_iop_colorzones_modes_t
{
  DT_IOP_COLORZONES_MODE_SMOOTH = 0,
  DT_IOP_COLORZONES_MODE_STRONG = 1
} dt_iop_colorzones_modes_t;

typedef enum dt_iop_colorzones_channel_t
{
  DT_IOP_COLORZONES_L = 0,
  DT_IOP_COLORZONES_C = 1,
  DT_IOP_COLORZONES_h = 2,
  DT_IOP_COLORZONES_MAX_CHANNELS = 3
} dt_iop_colorzones_channel_t;

typedef struct dt_iop_colorzones_node_t
{
  float x;
  float y;
} dt_iop_colorzones_node_t;

typedef struct dt_iop_colorzones_params_t
{
  dt_iop_colorzones_channel_t channel;
  dt_iop_colorzones_node_t curve[DT_IOP_COLORZONES_MAX_CHANNELS][DT_IOP_COLORZONES_MAXNODES];
  int curve_num_nodes[DT_IOP_COLORZONES_MAX_CHANNELS];
  int curve_type[DT_IOP_COLORZONES_MAX_CHANNELS];
  float strength;
  dt_iop_colorzones_modes_t mode;
  int splines_version;
} dt_iop_colorzones_params_t;

typedef struct dt_iop_colorzones_data_t
{
  dt_draw_curve_t *curve[DT_IOP_COLORZONES_MAX_CHANNELS];
  int curve_nodes[DT_IOP_COLORZONES_MAX_CHANNELS];
  int curve_type[DT_IOP_COLORZONES_MAX_CHANNELS];
  dt_iop_colorzones_channel_t channel;
  float lut[3][DT_IOP_COLORZONES_LUT_RES];
  int mode;
} dt_iop_colorzones_data_t;

static float lookup(const float *lut, const float i)
{
  const int bin0 = MIN(0xffff, MAX(0, (int)(DT_IOP_COLORZONES_LUT_RES * i)));
  const int bin1 = MIN(0xffff, MAX(0, (int)(DT_IOP_COLORZONES_LUT_RES * i) + 1));
  const float f = DT_IOP_COLORZONES_LUT_RES * i - bin0;
  return lut[bin1] * f + lut[bin0] * (1.f - f);
}

static inline float strength(const float value, const float strength)
{
  return value + (value - 0.5f) * (strength / 100.0f);
}

static void _reset_nodes(dt_iop_colorzones_params_t *p, const int ch, const bool touch_edges)
{
  for(int k = 0; k < p->curve_num_nodes[ch]; k++)
  {
    if(touch_edges)
      p->curve[ch][k].x = (float)k / (float)(p->curve_num_nodes[ch] - 1);
    else
      p->curve[ch][k].x = ((float)k + 0.5f) / (float)p->curve_num_nodes[ch];
    p->curve[ch][k].y = 0.5f;
  }
}

static void _reset_parameters(dt_iop_colorzones_params_t *p, const int channel, const int splines_version)
{
  for(int ch = 0; ch < DT_IOP_COLORZONES_MAX_CHANNELS; ch++)
  {
    p->curve_num_nodes[ch] = 2;
    p->curve_type[ch] = CATMULL_ROM;
    _reset_nodes(p, ch, channel != DT_IOP_COLORZONES_h);
  }
  p->strength = 0.0f;
  p->channel = (dt_iop_colorzones_channel_t)channel;
  p->mode = DT_IOP_COLORZONES_MODE_SMOOTH;
  p->splines_version = splines_version;
}

// commit_params(), the splines version 2 branch, on a fresh pipe piece.
static void commit_params(const dt_iop_colorzones_params_t *p, dt_iop_colorzones_data_t *d)
{
  d->channel = (dt_iop_colorzones_channel_t)p->channel;
  d->mode = p->mode;
  for(int ch = 0; ch < DT_IOP_COLORZONES_MAX_CHANNELS; ch++)
  {
    d->curve[ch] = dt_draw_curve_new(0.f, 1.f, p->curve_type[ch]);
    d->curve_nodes[ch] = p->curve_num_nodes[ch];
    d->curve_type[ch] = p->curve_type[ch];
    for(int k = 0; k < p->curve_num_nodes[ch]; k++)
      dt_draw_curve_add_point(d->curve[ch], p->curve[ch][k].x, strength(p->curve[ch][k].y, p->strength));
    dt_draw_curve_calc_values_V2(d->curve[ch], 0.f, 1.f, DT_IOP_COLORZONES_LUT_RES, NULL, d->lut[ch],
                                 p->channel == DT_IOP_COLORZONES_h);
    dt_draw_curve_destroy(d->curve[ch]);
  }
}

static void process_v1(const dt_iop_colorzones_data_t *d, const float *in, float *out)
{
  const float normalize_C = 1.f / (128.0f * M_SQRT2_F);
  dt_aligned_pixel_t LCh;
  dt_Lab_2_LCH(in, LCh);
  float select = 0.0f;
  switch(d->channel)
  {
    case DT_IOP_COLORZONES_L:
      select = LCh[0] * 0.01f;
      break;
    case DT_IOP_COLORZONES_C:
      select = LCh[1] * normalize_C;
      break;
    case DT_IOP_COLORZONES_h:
    default:
      select = LCh[2];
      break;
  }
  select = CLAMP(select, 0.f, 1.f);

  LCh[0] *= powf(2.0f, 4.0f * (lookup(d->lut[0], select) - .5f));
  LCh[1] *= 2.f * lookup(d->lut[1], select);
  LCh[2] += lookup(d->lut[2], select) - .5f;

  dt_LCH_2_Lab(LCh, out);
}

static void process_v3(const dt_iop_colorzones_data_t *d, const float *in, float *out)
{
  const float a = in[1], b = in[2];
  const float h = fmodf(atan2f(b, a) + DT_2PI_F, DT_2PI_F) / DT_2PI_F;
  const float C = dt_fast_hypotf(b, a);
  float select = 0.0f;
  float blend = 0.0f;
  switch(d->channel)
  {
    case DT_IOP_COLORZONES_L:
      select = fminf(1.0f, in[0] / 100.0f);
      break;
    case DT_IOP_COLORZONES_C:
      select = fminf(1.0f, C / 128.0f);
      break;
    default:
    case DT_IOP_COLORZONES_h:
      select = h;
      blend = sqrf(1.0f - C / 128.0f);
      break;
  }
  const float Lm = (blend * .5f + (1.0f - blend) * lookup(d->lut[0], select)) - .5f;
  const float hm = (blend * .5f + (1.0f - blend) * lookup(d->lut[2], select)) - .5f;
  blend *= blend;
  const float Cm = 2.0f * lookup(d->lut[1], select);
  const float L = in[0] * powf(2.0f, 4.0f * Lm);
  out[0] = L;
  out[1] = cosf(DT_2PI_F * (h + hm)) * Cm * C;
  out[2] = sinf(DT_2PI_F * (h + hm)) * Cm * C;
}

// ── the cases ────────────────────────────────────────────────────────────────

struct Case
{
  const char *name;
  int channel;
  int mode;
  float strength;
  int type;
  std::vector<dt_iop_colorzones_node_t> nodes;
};

static const std::vector<Case> CASES = {
  { "lightness, centripetal", 0, 0, 0.f, CATMULL_ROM, { { 0.f, 0.5f }, { 0.3f, 0.8f }, { 0.7f, 0.3f }, { 1.f, 0.5f } } },
  { "lightness, cubic", 0, 0, 0.f, CUBIC_SPLINE, { { 0.f, 0.5f }, { 0.3f, 0.8f }, { 0.7f, 0.3f }, { 1.f, 0.5f } } },
  { "lightness, monotone", 0, 0, 0.f, MONOTONE_HERMITE, { { 0.f, 0.5f }, { 0.3f, 0.8f }, { 0.7f, 0.3f }, { 1.f, 0.5f } } },
  { "chroma, centripetal", 1, 0, 0.f, CATMULL_ROM, { { 0.f, 0.7f }, { 0.4f, 0.6f }, { 1.f, 0.2f } } },
  { "chroma, monotone, flat run", 1, 0, 0.f, MONOTONE_HERMITE,
    { { 0.f, 0.9f }, { 0.2f, 0.6f }, { 0.35f, 0.6f }, { 0.6f, 0.55f }, { 1.f, 0.1f } } },
  { "hue bands, centripetal", 2, 0, 0.f, CATMULL_ROM,
    { { 0.0625f, 0.5f }, { 0.1875f, 0.8f }, { 0.3125f, 0.45f }, { 0.4375f, 0.6f }, { 0.5625f, 0.2f },
      { 0.6875f, 0.5f }, { 0.8125f, 0.7f }, { 0.9375f, 0.35f } } },
  { "hue bands, cubic", 2, 0, 0.f, CUBIC_SPLINE,
    { { 0.0625f, 0.5f }, { 0.1875f, 0.8f }, { 0.3125f, 0.45f }, { 0.4375f, 0.6f }, { 0.5625f, 0.2f },
      { 0.6875f, 0.5f }, { 0.8125f, 0.7f }, { 0.9375f, 0.35f } } },
  { "hue bands, monotone", 2, 0, 0.f, MONOTONE_HERMITE,
    { { 0.0625f, 0.5f }, { 0.1875f, 0.8f }, { 0.3125f, 0.45f }, { 0.4375f, 0.6f }, { 0.5625f, 0.2f },
      { 0.6875f, 0.5f }, { 0.8125f, 0.7f }, { 0.9375f, 0.35f } } },
  { "hue, two nodes", 2, 0, 0.f, CATMULL_ROM, { { 0.25f, 0.9f }, { 0.75f, 0.2f } } },
  { "hue, two nodes, cubic", 2, 0, 0.f, CUBIC_SPLINE, { { 0.25f, 0.9f }, { 0.75f, 0.2f } } },
  { "hue, node at 0 and near 1", 2, 0, 0.f, CATMULL_ROM, { { 0.f, 0.8f }, { 0.4f, 0.4f }, { 0.98f, 0.6f } } },
  { "lightness, mix +80", 0, 0, 80.f, CATMULL_ROM, { { 0.f, 0.5f }, { 0.3f, 0.8f }, { 0.7f, 0.3f }, { 1.f, 0.5f } } },
  { "chroma, mix -150", 1, 0, -150.f, CATMULL_ROM, { { 0.f, 0.7f }, { 0.4f, 0.6f }, { 1.f, 0.2f } } },
  { "lightness, mix +200 clips", 0, 0, 200.f, CUBIC_SPLINE, { { 0.f, 0.2f }, { 0.5f, 0.9f }, { 1.f, 0.6f } } },
  { "strong, lightness", 0, 1, 0.f, CATMULL_ROM, { { 0.f, 0.5f }, { 0.3f, 0.8f }, { 0.7f, 0.3f }, { 1.f, 0.5f } } },
  { "strong, chroma", 1, 1, 0.f, CATMULL_ROM, { { 0.f, 0.7f }, { 0.4f, 0.6f }, { 1.f, 0.2f } } },
  { "strong, hue", 2, 1, 0.f, CATMULL_ROM, { { 0.25f, 0.9f }, { 0.75f, 0.2f } } },
  { "lightness, inner end nodes", 0, 0, 0.f, CATMULL_ROM, { { 0.2f, 0.8f }, { 0.6f, 0.4f }, { 0.85f, 0.6f } } },
  { "lightness, inner end nodes, cubic", 0, 0, 0.f, CUBIC_SPLINE, { { 0.2f, 0.8f }, { 0.6f, 0.4f }, { 0.85f, 0.6f } } },
  { "lightness, one node", 0, 0, 0.f, CATMULL_ROM, { { 0.5f, 0.7f } } },
  { "hue, one node", 2, 0, 0.f, MONOTONE_HERMITE, { { 0.3f, 0.35f } } },
  { "lightness, all grey", 0, 0, 0.f, CATMULL_ROM, { { 0.f, 0.f }, { 1.f, 0.f } } },
  { "hue, double saturation", 2, 0, 0.f, CATMULL_ROM, { { 0.25f, 1.f }, { 0.75f, 1.f } } },
  { "lightness, twenty nodes, cubic", 0, 0, 0.f, CUBIC_SPLINE, {} },
  { "hue, twenty nodes, monotone", 2, 0, 0.f, MONOTONE_HERMITE, {} },
};

static std::vector<dt_iop_colorzones_node_t> twenty(const bool periodic)
{
  std::vector<dt_iop_colorzones_node_t> n;
  for(int k = 0; k < 20; k++)
  {
    const float x = periodic ? (k + 0.5f) / 20.f : k / 19.f;
    n.push_back({ x, 0.5f + 0.35f * sinf(5.3f * x + 0.4f * k) });
  }
  return n;
}

static void lab_inputs(std::vector<float> &lab)
{
  const float Ls[] = { -3.f, 0.f, 2.f, 12.f, 30.f, 50.f, 68.f, 85.f, 100.f, 118.f };
  const float Cs[] = { 0.f, 0.5f, 6.f, 24.f, 55.f, 90.f, 128.f, 165.f };
  for(const float L : Ls)
    for(const float C : Cs)
      for(int k = 0; k < 12; k++)
      {
        const float hue = (k * 30.f + 7.f * (k % 3)) * 0.0174532925f;
        lab.push_back(L);
        lab.push_back(C * cosf(hue));
        lab.push_back(C * sinf(hue));
      }
  // exact axes: b = 0 on both sides and a = 0
  const float axes[][3] = { { 50.f, 40.f, 0.f }, { 50.f, -40.f, 0.f }, { 50.f, 0.f, 40.f }, { 50.f, 0.f, -40.f },
                            { 50.f, 40.f, -0.f } };
  for(const auto &p : axes) lab.insert(lab.end(), p, p + 3);
}

static void print_floats(const float *v, const size_t n)
{
  printf("[");
  for(size_t i = 0; i < n; i++) printf("%s%.9g", i ? "," : "", v[i]);
  printf("]");
}

int main()
{
  std::vector<float> lab;
  lab_inputs(lab);
  const size_t pixels = lab.size() / 3;

  // lookup() positions: below 0 and above 1 included, and the exact ends
  std::vector<float> selects;
  for(int k = -4; k <= 516; k++) selects.push_back(k / 512.f);
  selects.push_back(1e-6f);
  selects.push_back(0.99999f);

  printf("{\"lab\":");
  print_floats(lab.data(), lab.size());
  printf(",\"selects\":");
  print_floats(selects.data(), selects.size());
  printf(",\"cases\":[");
  for(size_t c = 0; c < CASES.size(); c++)
  {
    const Case &k = CASES[c];
    const std::vector<dt_iop_colorzones_node_t> nodes = k.nodes.empty() ? twenty(k.channel == 2) : k.nodes;

    dt_iop_colorzones_params_t p;
    memset(&p, 0, sizeof(p));
    _reset_parameters(&p, k.channel, 1);
    p.mode = (dt_iop_colorzones_modes_t)k.mode;
    p.strength = k.strength;
    p.curve_type[DT_IOP_COLORZONES_C] = k.type;
    p.curve_num_nodes[DT_IOP_COLORZONES_C] = (int)nodes.size();
    for(size_t i = 0; i < nodes.size(); i++) p.curve[DT_IOP_COLORZONES_C][i] = nodes[i];

    dt_iop_colorzones_data_t *d = (dt_iop_colorzones_data_t *)calloc(1, sizeof(dt_iop_colorzones_data_t));
    commit_params(&p, d);

    std::vector<float> curve;
    for(const float s : selects) curve.push_back(lookup(d->lut[1], s));

    std::vector<float> out(lab.size());
    for(size_t i = 0; i < pixels; i++)
    {
      if(p.mode == DT_IOP_COLORZONES_MODE_SMOOTH)
        process_v3(d, &lab[3 * i], &out[3 * i]);
      else
        process_v1(d, &lab[3 * i], &out[3 * i]);
    }

    printf("%s{\"name\":\"%s\",\"selectBy\":%d,\"mode\":%d,\"strength\":%.9g,\"interpolation\":%d,\"nodes\":[",
           c ? "," : "", k.name, k.channel, k.mode, k.strength, k.type);
    for(size_t i = 0; i < nodes.size(); i++) printf("%s[%.9g,%.9g]", i ? "," : "", nodes[i].x, nodes[i].y);
    printf("],\"curve\":");
    print_floats(curve.data(), curve.size());
    printf(",\"out\":");
    print_floats(out.data(), out.size());
    printf("}");
    free(d);
  }
  printf("]}\n");
  return 0;
}
