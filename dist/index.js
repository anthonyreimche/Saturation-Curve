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
}), v = (e, t) => e + (e - .5) * (t / 100), y = (e) => e < 0 ? 0 : e > 1 ? 1 : e, ee = 65536 / 65535;
function b(e) {
	return u(e.nodes.map((t) => ({
		x: t.x,
		y: v(t.y, e.strength)
	})), e.interpolation, e.selectBy === p.hue);
}
function te(e) {
	let t = d(b(e), e.selectBy === p.hue);
	return (e) => y(t(e));
}
var x = 2 * Math.PI;
function ne(e, [t, n, r]) {
	let i = Math.hypot(n, r);
	if (e.mode === m.strong) {
		let a = Math.atan2(r, n);
		return y(e.selectBy === p.lightness ? t * .01 : e.selectBy === p.chroma ? i / (128 * Math.SQRT2) : a > 0 ? a / x : 1 - Math.abs(a) / x);
	}
	return e.selectBy === p.lightness ? Math.min(1, t / 100) : e.selectBy === p.chroma ? Math.min(1, i / 128) : (Math.atan2(r, n) + x) % x / x;
}
function S(e) {
	return e < .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4;
}
function re(e) {
	let t = Math.abs(e);
	return Math.sign(e) * (t < .0031308 ? t * 12.92 : 1.055 * t ** (1 / 2.4) - .055);
}
var C = [
	.9642,
	1,
	.8249
], w = [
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
var ae = ie(w), T = 216 / 24389, E = 24389 / 27, D = Math.cbrt(T);
function O(e, t) {
	return [
		e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
		e[3] * t[0] + e[4] * t[1] + e[5] * t[2],
		e[6] * t[0] + e[7] * t[1] + e[8] * t[2]
	];
}
var k = (e) => e > .008856451679035631 ? Math.cbrt(e) : (E * e + 16) / 116, A = (e) => e > D ? e * e * e : (116 * e - 16) / E;
function j(e) {
	let t = O(w, e), n = k(t[0] / C[0]), r = k(t[1] / C[1]), i = k(t[2] / C[2]);
	return [
		116 * r - 16,
		500 * (n - r),
		200 * (r - i)
	];
}
function oe([e, t, n]) {
	let r = (e + 16) / 116, i = t / 500 + r, a = r - n / 200;
	return O(ae, [
		A(i) * C[0],
		A(r) * C[1],
		A(a) * C[2]
	]);
}
var M = .5, se = (e) => e < 0 ? 0 : e > 1 ? 1 : e;
function ce([e, t, n]) {
	let r = Math.atan2(n, t);
	return [
		e,
		Math.hypot(t, n),
		r > 0 ? r / (2 * Math.PI) : 1 - Math.abs(r) / (2 * Math.PI)
	];
}
var N = ce(j([
	S(0),
	S(.3),
	S(.7)
]));
function le(e, t, n) {
	let r = 128 * M * Math.SQRT2, i = 1 - (n - .5) / 35, a = (t + .5) / 63, o = t / 63, [s, c, l] = e === p.lightness ? [
		100 * a,
		r * .5,
		N[2]
	] : e === p.chroma ? [
		50,
		N[1] * 2 * M * a,
		N[2]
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
var P = /* @__PURE__ */ new Map();
function de(e) {
	let t = P.get(e);
	if (t) return t;
	let n = [];
	for (let t = 0; t < 36; t++) for (let r = 0; r < 64; r++) n.push(ue(le(e, r, t)));
	return P.set(e, n), n;
}
//#endregion
//#region src/params.ts
var F = "saturation-curve", I = `${F}.lab`, L = [
	"selectBy",
	"mode",
	"strength",
	"interpolation",
	"count",
	"nodes"
], R = (e) => `${I}.${e}`;
function z(e) {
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
var B = (e) => fe(b(e));
function V(e) {
	return {
		[R("selectBy")]: e.selectBy,
		[R("mode")]: e.mode,
		[R("strength")]: h(e.strength),
		[R("interpolation")]: e.interpolation,
		[R("count")]: Math.min(e.nodes.length, 20),
		[R("nodes")]: z(e.nodes)
	};
}
function H(e, t, n) {
	return Object.values(t).find((t) => t === e) ?? n;
}
function U(t) {
	let n = t[R("strength")], r = t[R("count")], i = t[R("nodes")], a = Array.isArray(i) && i.length === 40 && i.every((e) => typeof e == "number" && Number.isFinite(e)) ? i : z(_.nodes), o = typeof r == "number" && Number.isFinite(r) ? Math.min(20, Math.max(1, Math.round(r))) : _.nodes.length, s = [];
	for (let e = 0; e < o; e++) s.push({
		x: a[2 * e],
		y: a[2 * e + 1]
	});
	return {
		selectBy: H(t[R("selectBy")], p, _.selectBy),
		mode: H(t[R("mode")], m, _.mode),
		strength: typeof n == "number" && Number.isFinite(n) ? h(n) : _.strength,
		interpolation: H(t[R("interpolation")], e, _.interpolation),
		nodes: s
	};
}
var W = () => V(_), G, K;
function pe(e) {
	K = e, G = e.react;
}
//#endregion
//#region src/store.ts
var q = null;
function me() {
	q = K.stores.create((e) => ({
		picking: !1,
		picked: null,
		setPicking: (t) => e({ picking: t }),
		setPicked: (t) => e({ picked: t })
	}));
}
function J() {
	if (!q) throw Error("[saturation-curve] store() called before activate()");
	return q;
}
//#endregion
//#region src/picker.ts
function he(e, t) {
	return ne(e, j([
		S(t[0]),
		S(t[1]),
		S(t[2])
	]));
}
async function ge(e) {
	try {
		let t = await K.develop.sampleView(e, W());
		if (!t || !J().getState().picking) return;
		J().getState().setPicked(t), J().getState().setPicking(!1);
	} catch (e) {
		console.warn("[saturation-curve] pick failed:", e);
	}
}
var _e = { onPress: (e) => void ge(e) };
function ve() {
	return J().subscribe((e, t) => {
		e.picking !== t.picking && K.develop.setPickDrag(e.picking ? _e : null);
	});
}
//#endregion
//#region src/Graph.tsx
var ye = .95, be = .0025, xe = {
	add: "add node",
	move: "move node",
	remove: "remove node",
	flatten: "reset node"
};
function Se(e, t, n, r, i) {
	let a = de(n.selectBy), o = t.width / 64, s = t.height / 36;
	for (let n = 0; n < 36; n++) for (let r = 0; r < 64; r++) e.fillStyle = a[n * 64 + r], e.fillRect(t.left + r * o, t.top + n * s, o + .5, s + .5);
	i !== null && (e.save(), e.globalAlpha = ye, e.fillStyle = r.surface0, e.fillRect(t.x(i) - 2, t.top, 4, t.height), e.fillStyle = r.textPrimary, e.fillRect(t.x(i) - 1, t.top, 2, t.height), e.restore());
}
function Ce() {
	let { NodeCurveEditor: e } = K.components, t = K.develop.useParamScope(), n = U(t.getParams()), r = K.ui.useResolvedTokens(), i = J()((e) => t.maskId === null ? e.picked : null), a = i && he(n, i), o = () => U(t.getParams()), s = (e, n = {}) => t.setParams(V({
		...o(),
		...n,
		nodes: e
	})), c = (e) => t.commit(`Saturation Curve ${e}`);
	return /* @__PURE__ */ G.createElement(e, {
		label: "Saturation curve",
		nodes: n.nodes,
		evaluate: te({
			...n,
			strength: 0
		}),
		baseline: .5,
		periodic: n.selectBy === p.hue,
		minGap: be,
		minNodes: 1,
		maxNodes: 20,
		paintBackground: (e, t) => Se(e, t, n, r, a),
		onChange: (e) => s(e),
		onCommit: (e) => c(xe[e]),
		onReset: () => {
			s(g(o().selectBy), { interpolation: _.interpolation }), c("reset curve");
		}
	});
}
//#endregion
//#region src/Panel.tsx
var we = [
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
], Te = [{
	value: String(m.smooth),
	label: "Smooth"
}, {
	value: String(m.strong),
	label: "Strong"
}], Ee = [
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
function Y() {
	let { Slider: e } = K.components, { Field: t, PickerButton: n, Select: r, Stack: i } = K.ui, a = K.develop.useParamScope(), o = a.maskId !== null, s = J()((e) => e.picking), c = K.develop.usePickDragHeld();
	G.useEffect(() => {
		s && !c && J().getState().setPicking(!1);
	}, [s, c]), G.useEffect(() => o ? void 0 : () => J().getState().setPicking(!1), [o]);
	let l = U(a.getParams()), u = () => U(a.getParams()), d = (e) => a.setParams(V(e)), f = (e) => a.commit(`Saturation Curve ${e}`), p = (e, n, i, a) => /* @__PURE__ */ G.createElement(t, { label: e }, /* @__PURE__ */ G.createElement(r, {
		ariaLabel: e,
		value: String(n),
		options: i,
		onChange: (e) => a(Number(e))
	}));
	return /* @__PURE__ */ G.createElement(i, {
		gap: 6,
		style: o ? void 0 : { padding: 12 }
	}, o ? null : /* @__PURE__ */ G.createElement(n, {
		active: s,
		title: "Mark a colour from the image on the curve (Esc cancels)",
		onClick: () => J().getState().setPicking(!s)
	}), /* @__PURE__ */ G.createElement(Ce, null), p("Select by", l.selectBy, we, (e) => {
		if (e === l.selectBy) return;
		let t = e;
		d({
			..._,
			selectBy: t,
			nodes: g(t)
		}), f("select by");
	}), p("Process mode", l.mode, Te, (e) => {
		d({
			...u(),
			mode: e
		}), f("process mode");
	}), /* @__PURE__ */ G.createElement(e, {
		label: "Mix",
		value: h(l.strength),
		min: -200,
		max: 200,
		step: 1,
		defaultValue: 0,
		onChange: (e) => d({
			...u(),
			strength: e
		}),
		onCommit: () => f("mix")
	}), p("Interpolation method", l.interpolation, Ee, (e) => {
		d({
			...u(),
			interpolation: e
		}), f("interpolation");
	}));
}
//#endregion
//#region src/stage.ts
function X(e) {
	let t = e.toPrecision(10);
	return t.includes("e") ? e.toFixed(12) : t;
}
function De(e) {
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
	].map((t) => X(e[t])).join(", ")})`;
}
var Oe = "20", ke = X(T), Ae = X(D), je = X(E), Me = `vec3(${C.map(X).join(", ")})`, Ne = X(ee), Z = X(2 * Math.PI), Pe = X(1 / (128 * Math.SQRT2)), Fe = `
vec3 scDecode(vec3 y) {
  vec3 a = abs(y);
  return sign(y) * mix(a / 12.92, pow((a + 0.055) / 1.055, vec3(2.4)), step(0.04045, a));
}
vec3 scEncode(vec3 x) {
  vec3 a = abs(x);
  return sign(x) * mix(a * 12.92, 1.055 * pow(a, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a));
}
float scF(float t) {
  return t > ${ke} ? pow(t, 1.0 / 3.0) : (${je} * t + 16.0) / 116.0;
}
float scFInv(float f) {
  return f > ${Ae} ? f * f * f : (116.0 * f - 16.0) / ${je};
}
vec3 scLab(vec3 rgb) {
  const mat3 toXyz = ${De(w)};
  vec3 r = (toXyz * rgb) / ${Me};
  vec3 f = vec3(scF(r.x), scF(r.y), scF(r.z));
  return vec3(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}
vec3 scRgb(vec3 lab) {
  const mat3 toRgb = ${De(ae)};
  float fy = (lab.x + 16.0) / 116.0;
  float fx = lab.y / 500.0 + fy;
  float fz = fy - lab.z / 200.0;
  return toRgb * (vec3(scFInv(fx), scFInv(fy), scFInv(fz)) * ${Me});
}

// The selector process_v3 (smooth) or process_v1 (strong) reads the curve at.
float scSelect(vec3 lab, int axis, int how) {
  float chroma = length(lab.yz);
  float turn = chroma > 0.0 ? atan(lab.z, lab.y) : 0.0;
  if (how == ${m.strong}) {
    float s = axis == ${p.lightness} ? lab.x * 0.01
      : axis == ${p.chroma} ? chroma * ${Pe}
      : (turn > 0.0 ? turn / ${Z} : 1.0 - abs(turn) / ${Z});
    return clamp(s, 0.0, 1.0);
  }
  if (axis == ${p.lightness}) return min(1.0, lab.x / 100.0);
  if (axis == ${p.chroma}) return min(1.0, chroma / 128.0);
  return mod(turn + ${Z}, ${Z}) / ${Z};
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
`, Ie = `
{
  if (active != 0) {
    int scN = clamp(count, 1, ${Oe});
    vec3 scPix = scLab(scDecode(c));
    float scV = clamp(scSelect(scPix, selectBy, mode) * ${Ne}, 0.0, 1.0);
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
      for (int scK = 0; scK < ${Oe}; scK++) {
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
`, Le = {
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
}, Re = { nodes: "vec2" }, ze = {
	selectBy: "select by",
	mode: "process mode",
	strength: "mix",
	interpolation: "interpolation method",
	count: "nodes",
	nodes: "curve"
};
function Be() {
	let e = V(_);
	return [
		...L.map((t) => {
			let n = e[R(t)], r = Le[t], i = Re[t];
			return i ? {
				key: t,
				glslType: i,
				length: 20,
				default: n,
				label: ze[t]
			} : {
				key: t,
				glslType: t === "strength" ? "float" : "int",
				default: n,
				label: ze[t],
				...r ? { range: r } : {}
			};
		}),
		{
			key: "knots",
			glslType: "vec3",
			length: 20,
			default: B(_),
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
function Ve(e) {
	let { count: t, nodes: n } = e;
	if (typeof t != "number" || !Array.isArray(n)) return { active: 1 };
	let r = Number.isFinite(t) ? Math.min(20, Math.max(1, Math.ceil(t))) : 20;
	for (let e = 0; e < r; e++) if (Math.fround(n[2 * e + 1] ?? 0) !== .5) return { active: 1 };
	return { active: 0 };
}
function He(e) {
	return {
		knots: B(U(Object.fromEntries(L.map((t) => [R(t), e[t]])))),
		...Ve(e)
	};
}
function Ue() {
	return {
		id: I,
		name: "Saturation Curve",
		phase: "display-adjust",
		space: { encoding: "perceptual" },
		glsl: Ie,
		helpers: Fe,
		uniforms: Be(),
		deriveUniforms: He,
		dormantWhen: { active: 0 },
		presetScope: "global",
		mask: { maskable: !0 },
		after: ["colour-correction.lab"]
	};
}
//#endregion
//#region src/index.tsx
var We = `${F}.panel`, Q = null, $ = [];
function Ge() {
	let e = K.stores.useDevelopStore.getState();
	e.setDynParams(W()), e.commitEdit("Saturation Curve reset");
}
function Ke(e) {
	pe(e), me(), Q = e, e.registerProcessingStage(Ue()), e.registerPanel({
		id: We,
		title: "Saturation Curve",
		component: Y,
		defaultDock: {
			module: "develop",
			direction: "right",
			width: 268
		},
		modules: ["develop"],
		onReset: Ge,
		mask: {
			component: Y,
			owns: L.map(R)
		}
	}), $ = [ve(), e.stores.useDevelopStore.subscribe((e, t) => {
		e.photoId !== t.photoId && J().getState().setPicked(null);
	})];
}
function qe() {
	let e = Q;
	if (e) {
		Q = null;
		for (let e of $) e();
		$ = [];
		try {
			e.unregisterProcessingStage(I);
		} catch (e) {
			console.warn("[saturation-curve] deactivate failed:", e);
		}
	}
}
//#endregion
export { We as PANEL_ID, Ke as activate, qe as deactivate };

//# sourceMappingURL=index.js.map