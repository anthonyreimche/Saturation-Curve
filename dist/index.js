//#region src/spline.ts
var e = Object.freeze({
	cubic: 0,
	centripetal: 1,
	monotone: 2
}), t = 1.1920928955078125e-7, n = (e) => e < 0 ? 0 : e > 1 ? 1 : e;
function r(e, t, n) {
	let r = e.length, i = Array(r).fill(0);
	if (r === 1) return i;
	for (let n = 1; n < r - 1; n++) i[n] = (t[n + 1] - t[n - 1]) / (e[n + 1] - e[n - 1]);
	return n ? (i[0] = (t[1] - t[r - 1]) / (e[1] - e[r - 1] + 1), i[r - 1] = (t[0] - t[r - 2]) / (e[0] - e[r - 2] + 1)) : (i[0] = (t[1] - t[0]) / (e[1] - e[0]), i[r - 1] = (t[r - 1] - t[r - 2]) / (e[r - 1] - e[r - 2])), i;
}
function i(e, n) {
	let r = e.length, i = Array(r).fill(0);
	if (r === 1) return i;
	let a = [];
	for (let t = 0; t < r - 1; t++) a.push((n[t + 1] - n[t]) / (e[t + 1] - e[t]));
	i[0] = a[0];
	for (let e = 1; e < r - 1; e++) i[e] = a[e - 1] * a[e] <= 0 ? 0 : (a[e - 1] + a[e]) / 2;
	i[r - 1] = a[r - 2];
	for (let e = 0; e < r - 1; e++) if (Math.abs(a[e]) < t) i[e] = 0, i[e + 1] = 0;
	else {
		let t = i[e] / a[e], n = i[e + 1] / a[e], r = t * t + n * n;
		r > 9 && (i[e] = 3 * t * a[e] / Math.sqrt(r), i[e + 1] = 3 * n * a[e] / Math.sqrt(r));
	}
	return i;
}
function a(e, t) {
	let n = e.length, r = Array(n).fill(0);
	if (n === 1) return r;
	let i = [], a = [];
	for (let r = 0; r < n - 1; r++) i.push(e[r + 1] - e[r]), a.push((t[r + 1] - t[r]) / (e[r + 1] - e[r]));
	i.push(e[0] - e[n - 1] + 1), a.push((t[0] - t[n - 1]) / (e[0] - e[n - 1] + 1));
	let o = (e, t, n, r) => {
		if (e * t > 0) {
			let i = (n + 2 * r) / (3 * (n + r));
			return e * t / (i * t + (1 - i) * e);
		}
		return 0;
	};
	r[0] = o(a[n - 1], a[0], i[n - 1], i[0]);
	for (let e = 1; e < n; e++) r[e] = o(a[e - 1], a[e], i[e - 1], i[e]);
	return r;
}
function o(e, t, n) {
	let r = e.length, i = Array(r).fill(0);
	if (r === 1) return i;
	let a = [], o = [];
	for (let n = 0; n < r - 1; n++) a.push(e[n + 1] - e[n]), o.push(t[n + 1] - t[n]);
	n && (a.push(e[0] - e[r - 1] + 1), o.push(t[0] - t[r - 1]));
	let u = Array(r).fill(0), d = Array(r).fill(0), f = Array(r).fill(0), p = Array(r).fill(0);
	for (let e = 1; e < r - 1; e++) u[e] = a[e - 1] / 6, d[e] = (a[e - 1] + a[e]) / 3, f[e] = a[e] / 6, p[e] = o[e] / a[e] - o[e - 1] / a[e - 1];
	n ? (d[0] = (a[r - 1] + a[0]) / 3, d[r - 1] = (a[r - 2] + a[r - 1]) / 3, p[0] = o[0] / a[0] - o[r - 1] / a[r - 1], p[r - 1] = o[r - 1] / a[r - 1] - o[r - 2] / a[r - 2], r > 2 ? (f[0] = a[0] / 6, u[r - 1] = a[r - 2] / 6, c(u, d, f, a[r - 1] / 6, p)) : l(d, (a[0] + a[1]) / 6, p)) : (d[0] = 1, d[r - 1] = 1, s(u, d, f, p));
	let m = 0;
	for (let e = 0; e < r - 1; e++) m = o[e] / a[e] - a[e] / 6 * (p[e + 1] - p[e]), i[e] = -a[e] * p[e] / 2 + m;
	return i[r - 1] = n ? a[r - 2] * p[r - 1] / 2 + m : m, i;
}
function s(e, t, n, r) {
	let i = t.length;
	for (let r = 0; r + 1 < i; r++) e[r + 1] /= t[r], t[r + 1] -= e[r + 1] * n[r];
	for (let t = 1; t < i; t++) r[t] -= e[t] * r[t - 1];
	for (let e = i - 1; e >= 0; e--) e + 1 < i && (r[e] -= n[e] * r[e + 1]), r[e] /= t[e];
}
function c(e, t, n, r, i) {
	let a = t.length, o = Array(a).fill(0), s = Array(a).fill(0);
	o[0] = r, o[a - 2] = n[a - 2], s[0] = r, s[a - 2] = e[a - 1];
	let c = t[a - 1];
	for (let r = 0; r + 1 < a; r++) {
		let i = t[r];
		if (r + 1 < a - 1) {
			let s = e[r + 1] / i;
			e[r + 1] = s, t[r + 1] -= s * n[r], o[r + 1] -= s * o[r], r + 1 === a - 2 && (n[a - 2] = o[a - 2]);
		}
		let l = s[r] / i;
		s[r] = l, r + 1 < a - 1 && (s[r + 1] -= l * n[r]), c -= l * o[r];
	}
	for (let t = 1; t < a - 1; t++) i[t] -= e[t] * i[t - 1];
	for (let e = 0; e < a - 1; e++) i[a - 1] -= s[e] * i[e];
	i[a - 1] /= c;
	for (let e = a - 2; e >= 0; e--) e + 1 < a - 1 && (i[e] -= n[e] * i[e + 1]), i[e] -= o[e] * i[a - 1], i[e] /= t[e];
}
function l(e, t, n) {
	let r = t / e[0], i = e[1] - r * t;
	n[1] -= r * n[0], n[1] /= i, n[0] = (n[0] - t * n[1]) / e[0];
}
function u(t, n, s) {
	let c = t.map((e) => ({
		x: e.x,
		y: e.y
	}));
	s && (c = c.map((e) => ({
		x: (e.x % 1 + 1) % 1,
		y: e.y
	})), c.sort((e, t) => e.x - t.x));
	let l = c.map((e) => e.x), u = c.map((e) => e.y);
	return {
		x: l,
		y: u,
		dy: n === e.cubic ? o(l, u, s) : n === e.monotone ? s ? a(l, u) : i(l, u) : r(l, u, s)
	};
}
function d({ x: e, y: t, dy: r }, i) {
	let a = e.length;
	return a === 1 ? () => t[0] : (o) => {
		let s = o, c = 0, l = 0, u = 0;
		if (i) s %= 1, s < e[0] && (s += 1), c = f(e, s), c = c > 0 ? c - 1 : a - 1, l = c + 1 < a ? c + 1 : 0, u = l > c ? e[l] - e[c] : e[l] - (e[c] - 1);
		else {
			if (s = Math.min(Math.max(s, e[0]), e[a - 1]), s <= e[0]) return n(t[0]);
			if (s >= e[a - 1]) return n(t[a - 1]);
			c = Math.min(f(e, s) - 1, a - 2), l = c + 1, u = e[l] - e[c];
		}
		let d = (s - e[c]) / u, p = d * d, m = p * d, h = 2 * m - 3 * p + 1, g = m - 2 * p + d, _ = -2 * m + 3 * p, v = m - p;
		return n(h * t[c] + g * u * r[c] + _ * t[l] + v * u * r[l]);
	};
}
function f(e, t) {
	let n = 0;
	for (; n < e.length && e[n] <= t;) n++;
	return n;
}
//#endregion
//#region src/model.ts
var p = Object.freeze({
	lightness: 0,
	chroma: 1,
	hue: 2
}), m = Object.freeze({
	smooth: 0,
	strong: 1
}), h = (e) => Math.min(200, Math.max(-200, Math.round(e)));
function g(e) {
	return e === p.hue ? [{
		x: .25,
		y: .5
	}, {
		x: .75,
		y: .5
	}] : [{
		x: 0,
		y: .5
	}, {
		x: 1,
		y: .5
	}];
}
var _ = Object.freeze({
	selectBy: p.hue,
	mode: m.smooth,
	strength: 0,
	interpolation: e.centripetal,
	nodes: Object.freeze(g(p.hue).map((e) => Object.freeze(e)))
}), v = (e, t) => e + (e - .5) * (t / 100), ee = (e) => e < 0 ? 0 : e > 1 ? 1 : e, te = 65536 / 65535;
function y(e) {
	return u(e.nodes.map((t) => ({
		x: t.x,
		y: v(t.y, e.strength)
	})), e.interpolation, e.selectBy === p.hue);
}
function ne(e) {
	let t = d(y(e), e.selectBy === p.hue);
	return (e) => ee(t(e));
}
function b(e) {
	return e < .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4;
}
function re(e) {
	let t = Math.abs(e);
	return Math.sign(e) * (t < .0031308 ? t * 12.92 : 1.055 * t ** (1 / 2.4) - .055);
}
var x = [
	.9642,
	1,
	.8249
], S = [
	.4360747,
	.3850649,
	.1430804,
	.2225045,
	.7168786,
	.0606169,
	.0139322,
	.0971045,
	.7141733
];
function ie(e) {
	let [t, n, r, i, a, o, s, c, l] = e, u = a * l - o * c, d = -(i * l - o * s), f = i * c - a * s, p = t * u + n * d + r * f;
	return [
		u / p,
		-(n * l - r * c) / p,
		(n * o - r * a) / p,
		d / p,
		(t * l - r * s) / p,
		-(t * o - r * i) / p,
		f / p,
		-(t * c - n * s) / p,
		(t * a - n * i) / p
	];
}
var C = ie(S), w = 216 / 24389, T = 24389 / 27, E = Math.cbrt(w);
function D(e, t) {
	return [
		e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
		e[3] * t[0] + e[4] * t[1] + e[5] * t[2],
		e[6] * t[0] + e[7] * t[1] + e[8] * t[2]
	];
}
var O = (e) => e > .008856451679035631 ? Math.cbrt(e) : (T * e + 16) / 116, k = (e) => e > E ? e * e * e : (116 * e - 16) / T;
function ae(e) {
	let t = D(S, e), n = O(t[0] / x[0]), r = O(t[1] / x[1]), i = O(t[2] / x[2]);
	return [
		116 * r - 16,
		500 * (n - r),
		200 * (r - i)
	];
}
function oe([e, t, n]) {
	let r = (e + 16) / 116, i = t / 500 + r, a = r - n / 200;
	return D(C, [
		k(i) * x[0],
		k(r) * x[1],
		k(a) * x[2]
	]);
}
var A = .5, se = (e) => e < 0 ? 0 : e > 1 ? 1 : e;
function ce([e, t, n]) {
	let r = Math.atan2(n, t);
	return [
		e,
		Math.hypot(t, n),
		r > 0 ? r / (2 * Math.PI) : 1 - Math.abs(r) / (2 * Math.PI)
	];
}
var j = ce(ae([
	b(0),
	b(.3),
	b(.7)
]));
function le(e, t, n) {
	let r = 128 * A * Math.SQRT2, i = 1 - (n - .5) / 35, a = (t + .5) / 63, o = t / 63, [s, c, l] = e === p.lightness ? [
		100 * a,
		r * .5,
		j[2]
	] : e === p.chroma ? [
		50,
		j[1] * 2 * A * a,
		j[2]
	] : [
		50,
		r * .5,
		o
	];
	return [
		s,
		c * 2 * i,
		l
	];
}
function ue(e) {
	let [t, n, r] = e, i = t, a = Math.cos(2 * Math.PI * r) * n, o = Math.sin(2 * Math.PI * r) * n, s = 1 - (Math.min(100, t) - i) / 100 * (Math.min(80, Math.max(0, t - 20)) / 80), c = i === 0 ? 1 : t / i * s * s * s, l = oe([
		t,
		a * c,
		o * c
	]), u = (e) => Math.round(se(re(e)) * 255);
	return `rgb(${u(l[0])}, ${u(l[1])}, ${u(l[2])})`;
}
var M = /* @__PURE__ */ new Map();
function de(e) {
	let t = M.get(e);
	if (t) return t;
	let n = [];
	for (let t = 0; t < 36; t++) for (let r = 0; r < 64; r++) n.push(ue(le(e, r, t)));
	return M.set(e, n), n;
}
//#endregion
//#region src/params.ts
var N = "saturation-curve", P = `${N}.lab`, F = [
	"selectBy",
	"mode",
	"strength",
	"interpolation",
	"count",
	"nodes"
], I = (e) => `${P}.${e}`;
function L(e) {
	let t = Array(40).fill(0);
	return e.slice(0, 20).forEach((e, n) => {
		t[2 * n] = e.x, t[2 * n + 1] = e.y;
	}), t;
}
function fe({ x: e, y: t, dy: n }) {
	let r = Array(60).fill(0), i = Math.min(e.length, 20) - 1;
	for (let a = 0; a < 20; a++) {
		let o = Math.min(a, i);
		r[3 * a] = e[o], r[3 * a + 1] = t[o], r[3 * a + 2] = n[o];
	}
	return r;
}
var R = (e) => fe(y(e));
function z(e) {
	return {
		[I("selectBy")]: e.selectBy,
		[I("mode")]: e.mode,
		[I("strength")]: h(e.strength),
		[I("interpolation")]: e.interpolation,
		[I("count")]: Math.min(e.nodes.length, 20),
		[I("nodes")]: L(e.nodes)
	};
}
function B(e, t, n) {
	return Object.values(t).find((t) => t === e) ?? n;
}
function V(t) {
	let n = t[I("strength")], r = t[I("count")], i = t[I("nodes")], a = Array.isArray(i) && i.length === 40 && i.every((e) => typeof e == "number" && Number.isFinite(e)) ? i : L(_.nodes), o = typeof r == "number" && Number.isFinite(r) ? Math.min(20, Math.max(1, Math.round(r))) : _.nodes.length, s = [];
	for (let e = 0; e < o; e++) s.push({
		x: a[2 * e],
		y: a[2 * e + 1]
	});
	return {
		selectBy: B(t[I("selectBy")], p, _.selectBy),
		mode: B(t[I("mode")], m, _.mode),
		strength: typeof n == "number" && Number.isFinite(n) ? h(n) : _.strength,
		interpolation: B(t[I("interpolation")], e, _.interpolation),
		nodes: s
	};
}
var pe = () => z(_), H, U;
function me(e) {
	U = e, H = e.react;
}
//#endregion
//#region src/Graph.tsx
var he = .0025, ge = {
	add: "add node",
	move: "move node",
	remove: "remove node",
	flatten: "reset node"
};
function _e(e, t, n) {
	let r = de(n.selectBy), i = t.width / 64, a = t.height / 36;
	for (let n = 0; n < 36; n++) for (let o = 0; o < 64; o++) e.fillStyle = r[n * 64 + o], e.fillRect(t.left + o * i, t.top + n * a, i + .5, a + .5);
}
function ve() {
	let { NodeCurveEditor: e } = U.components, t = U.develop.useParamScope(), n = V(t.getParams()), r = () => V(t.getParams()), i = (e, n = {}) => t.setParams(z({
		...r(),
		...n,
		nodes: e
	})), a = (e) => t.commit(`Saturation Curve ${e}`);
	return /* @__PURE__ */ H.createElement(e, {
		label: "Saturation curve",
		nodes: n.nodes,
		evaluate: ne({
			...n,
			strength: 0
		}),
		baseline: .5,
		periodic: n.selectBy === p.hue,
		minGap: he,
		minNodes: 1,
		maxNodes: 20,
		paintBackground: (e, t) => _e(e, t, n),
		onChange: (e) => i(e),
		onCommit: (e) => a(ge[e]),
		onReset: () => {
			i(g(r().selectBy), { interpolation: _.interpolation }), a("reset curve");
		}
	});
}
//#endregion
//#region src/Panel.tsx
var ye = [
	{
		value: String(p.lightness),
		label: "Lightness"
	},
	{
		value: String(p.chroma),
		label: "Chroma"
	},
	{
		value: String(p.hue),
		label: "Hue"
	}
], be = [{
	value: String(m.smooth),
	label: "Smooth"
}, {
	value: String(m.strong),
	label: "Strong"
}], xe = [
	{
		value: String(e.cubic),
		label: "Cubic spline"
	},
	{
		value: String(e.centripetal),
		label: "Centripetal spline"
	},
	{
		value: String(e.monotone),
		label: "Monotonic spline"
	}
];
function W() {
	let { Slider: e } = U.components, { Field: t, Select: n, Stack: r } = U.ui, i = U.develop.useParamScope(), a = V(i.getParams()), o = () => V(i.getParams()), s = (e) => i.setParams(z(e)), c = (e) => i.commit(`Saturation Curve ${e}`), l = (e, r, i, a) => /* @__PURE__ */ H.createElement(t, { label: e }, /* @__PURE__ */ H.createElement(n, {
		ariaLabel: e,
		value: String(r),
		options: i,
		onChange: (e) => a(Number(e))
	}));
	return /* @__PURE__ */ H.createElement(r, {
		gap: 6,
		style: i.maskId === null ? { padding: 12 } : void 0
	}, /* @__PURE__ */ H.createElement(ve, null), l("Select by", a.selectBy, ye, (e) => {
		if (e === a.selectBy) return;
		let t = e;
		s({
			..._,
			selectBy: t,
			nodes: g(t)
		}), c("select by");
	}), l("Process mode", a.mode, be, (e) => {
		s({
			...o(),
			mode: e
		}), c("process mode");
	}), /* @__PURE__ */ H.createElement(e, {
		label: "Mix",
		value: h(a.strength),
		min: -200,
		max: 200,
		step: 1,
		defaultValue: 0,
		onChange: (e) => s({
			...o(),
			strength: e
		}),
		onCommit: () => c("mix")
	}), l("Interpolation method", a.interpolation, xe, (e) => {
		s({
			...o(),
			interpolation: e
		}), c("interpolation");
	}));
}
//#endregion
//#region src/stage.ts
function G(e) {
	let t = e.toPrecision(10);
	return t.includes("e") ? e.toFixed(12) : t;
}
function K(e) {
	return `mat3(${[
		0,
		3,
		6,
		1,
		4,
		7,
		2,
		5,
		8
	].map((t) => G(e[t])).join(", ")})`;
}
var q = "20", Se = G(w), Ce = G(E), J = G(T), Y = `vec3(${x.map(G).join(", ")})`, we = G(te), X = G(2 * Math.PI), Te = G(1 / (128 * Math.SQRT2)), Ee = `
vec3 scDecode(vec3 y) {
  vec3 a = abs(y);
  return sign(y) * mix(a / 12.92, pow((a + 0.055) / 1.055, vec3(2.4)), step(0.04045, a));
}
vec3 scEncode(vec3 x) {
  vec3 a = abs(x);
  return sign(x) * mix(a * 12.92, 1.055 * pow(a, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a));
}
float scF(float t) {
  return t > ${Se} ? pow(t, 1.0 / 3.0) : (${J} * t + 16.0) / 116.0;
}
float scFInv(float f) {
  return f > ${Ce} ? f * f * f : (116.0 * f - 16.0) / ${J};
}
vec3 scLab(vec3 rgb) {
  const mat3 toXyz = ${K(S)};
  vec3 r = (toXyz * rgb) / ${Y};
  vec3 f = vec3(scF(r.x), scF(r.y), scF(r.z));
  return vec3(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}
vec3 scRgb(vec3 lab) {
  const mat3 toRgb = ${K(C)};
  float fy = (lab.x + 16.0) / 116.0;
  float fx = lab.y / 500.0 + fy;
  float fz = fy - lab.z / 200.0;
  return toRgb * (vec3(scFInv(fx), scFInv(fy), scFInv(fz)) * ${Y});
}

// The selector process_v3 (smooth) or process_v1 (strong) reads the curve at.
float scSelect(vec3 lab, int axis, int how) {
  float chroma = length(lab.yz);
  float turn = chroma > 0.0 ? atan(lab.z, lab.y) : 0.0;
  if (how == ${m.strong}) {
    float s = axis == ${p.lightness} ? lab.x * 0.01
      : axis == ${p.chroma} ? chroma * ${Te}
      : (turn > 0.0 ? turn / ${X} : 1.0 - abs(turn) / ${X});
    return clamp(s, 0.0, 1.0);
  }
  if (axis == ${p.lightness}) return min(1.0, lab.x / 100.0);
  if (axis == ${p.chroma}) return min(1.0, chroma / 128.0);
  return mod(turn + ${X}, ${X}) / ${X};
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
`, De = `
{
  if (active != 0) {
    int scN = clamp(count, 1, ${q});
    vec3 scPix = scLab(scDecode(c));
    float scV = clamp(scSelect(scPix, selectBy, mode) * ${we}, 0.0, 1.0);
    bool scWrap = selectBy == ${p.hue};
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
      for (int scK = 0; scK < ${q}; scK++) {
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
`, Oe = {
	selectBy: {
		min: 0,
		max: 2,
		step: 1
	},
	mode: {
		min: 0,
		max: 1,
		step: 1
	},
	strength: {
		min: -200,
		max: 200,
		step: 1
	},
	interpolation: {
		min: 0,
		max: 2,
		step: 1
	},
	count: {
		min: 1,
		max: 20,
		step: 1
	}
}, ke = { nodes: "vec2" }, Z = {
	selectBy: "select by",
	mode: "process mode",
	strength: "mix",
	interpolation: "interpolation method",
	count: "nodes",
	nodes: "curve"
};
function Ae() {
	let e = z(_);
	return [
		...F.map((t) => {
			let n = e[I(t)], r = Oe[t], i = ke[t];
			return i ? {
				key: t,
				glslType: i,
				length: 20,
				default: n,
				label: Z[t]
			} : {
				key: t,
				glslType: t === "strength" ? "float" : "int",
				default: n,
				label: Z[t],
				...r ? { range: r } : {}
			};
		}),
		{
			key: "knots",
			glslType: "vec3",
			length: 20,
			default: R(_),
			derived: !0
		},
		{
			key: "active",
			glslType: "int",
			default: 1,
			derived: !0
		}
	];
}
function je(e) {
	let { count: t, nodes: n } = e;
	if (typeof t != "number" || !Array.isArray(n)) return { active: 1 };
	let r = Number.isFinite(t) ? Math.min(20, Math.max(1, Math.ceil(t))) : 20;
	for (let e = 0; e < r; e++) if (Math.fround(n[2 * e + 1] ?? 0) !== .5) return { active: 1 };
	return { active: 0 };
}
function Me(e) {
	return {
		knots: R(V(Object.fromEntries(F.map((t) => [I(t), e[t]])))),
		...je(e)
	};
}
function Ne() {
	return {
		id: P,
		name: "Saturation Curve",
		phase: "display-adjust",
		space: { encoding: "perceptual" },
		glsl: De,
		helpers: Ee,
		uniforms: Ae(),
		deriveUniforms: Me,
		dormantWhen: { active: 0 },
		presetScope: "global",
		mask: { maskable: !0 },
		after: ["colour-correction.lab"]
	};
}
//#endregion
//#region src/index.tsx
var Q = `${N}.panel`, $ = null;
function Pe() {
	let e = U.stores.useDevelopStore.getState();
	e.setDynParams(pe()), e.commitEdit("Saturation Curve reset");
}
function Fe(e) {
	me(e), $ = e, e.registerProcessingStage(Ne()), e.registerPanel({
		id: Q,
		title: "Saturation Curve",
		component: W,
		defaultDock: {
			module: "develop",
			direction: "right",
			width: 268
		},
		modules: ["develop"],
		onReset: Pe,
		mask: {
			component: W,
			owns: F.map(I)
		}
	});
}
function Ie() {
	let e = $;
	if (e) {
		$ = null;
		try {
			e.unregisterProcessingStage(P);
		} catch (e) {
			console.warn("[saturation-curve] deactivate failed:", e);
		}
	}
}
//#endregion
export { Q as PANEL_ID, Fe as activate, Ie as deactivate };

//# sourceMappingURL=index.js.map