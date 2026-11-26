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
});
function h(e) {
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
var g = Object.freeze({
	selectBy: p.hue,
	mode: m.smooth,
	strength: 0,
	interpolation: e.centripetal,
	nodes: Object.freeze(h(p.hue).map((e) => Object.freeze(e)))
}), _ = (e, t) => e + (e - .5) * (t / 100), v = (e) => e < 0 ? 0 : e > 1 ? 1 : e, y = 65536 / 65535;
function b(e) {
	return u(e.nodes.map((t) => ({
		x: t.x,
		y: _(t.y, e.strength)
	})), e.interpolation, e.selectBy === p.hue);
}
function x(e) {
	let t = d(b(e), e.selectBy === p.hue);
	return (e) => v(t(e));
}
function S(e) {
	return e < .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4;
}
function C(e) {
	let t = Math.abs(e);
	return Math.sign(e) * (t < .0031308 ? t * 12.92 : 1.055 * t ** (1 / 2.4) - .055);
}
var w = [
	.9642,
	1,
	.8249
], T = [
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
function ee(e) {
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
var te = ee(T), E = 216 / 24389, D = 24389 / 27, O = Math.cbrt(E);
function k(e, t) {
	return [
		e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
		e[3] * t[0] + e[4] * t[1] + e[5] * t[2],
		e[6] * t[0] + e[7] * t[1] + e[8] * t[2]
	];
}
var A = (e) => e > .008856451679035631 ? Math.cbrt(e) : (D * e + 16) / 116, j = (e) => e > O ? e * e * e : (116 * e - 16) / D;
function ne(e) {
	let t = k(T, e), n = A(t[0] / w[0]), r = A(t[1] / w[1]), i = A(t[2] / w[2]);
	return [
		116 * r - 16,
		500 * (n - r),
		200 * (r - i)
	];
}
function re([e, t, n]) {
	let r = (e + 16) / 116, i = t / 500 + r, a = r - n / 200;
	return k(te, [
		j(i) * w[0],
		j(r) * w[1],
		j(a) * w[2]
	]);
}
//#endregion
//#region src/curve-edit.ts
var M = .0025, ie = .04, N = .001, ae = (e) => e < 0 ? 0 : e > 1 ? 1 : e;
function oe(e, t, n) {
	if (e.length >= 20) return null;
	let r = e.findIndex((e) => e.x > t);
	if (r === -1 && (r = e.length), r > 0 && t - e[r - 1].x <= .0025 || r < e.length && e[r].x - t <= .0025) return null;
	let i = e.map((e) => ({ ...e }));
	return i.splice(r, 0, {
		x: t,
		y: n
	}), {
		nodes: i,
		index: r
	};
}
function se(e, t, n) {
	let r = t > 0 ? e[t - 1].x : null, i = t < e.length - 1 ? e[t + 1].x : null;
	return (r === null || n - r > .0025) && (i === null || i - n > .0025);
}
function P(e, t, n, r, i) {
	let a = ae(n), o = ae(r);
	if (!se(e, t, a)) return e;
	let s = e.length - 1;
	i === p.hue && s > 0 && (t === 0 && a + 1 - e[s].x < .0025 ? a = e[s].x + M - 1 : t === s && e[0].x + 1 - a < .0025 && (a = e[0].x + 1 - M));
	let c = e.map((e) => ({ ...e }));
	return c[t] = {
		x: a,
		y: o
	}, c;
}
function ce(e, t) {
	return e.length <= 1 ? [{
		x: .5,
		y: .5
	}] : e.filter((e, n) => n !== t).map((e) => ({ ...e }));
}
function le(e, t) {
	return e.map((e, n) => n === t ? {
		x: e.x,
		y: .5
	} : { ...e });
}
function F(e, t, n) {
	let r = ie * ie, i = -1;
	return e.forEach((e, a) => {
		let o = (t - e.x) * (t - e.x) + (n - e.y) * (n - e.y);
		o < r && (r = o, i = a);
	}), i;
}
var ue = .6, I = .5;
function de(e) {
	let t = Math.max(1, e - 10), n = Math.round(t * ue);
	return {
		width: e,
		height: n + 10,
		plotW: t,
		plotH: n
	};
}
var L = (e) => e < 0 ? 0 : e > 1 ? 1 : e;
function fe(e, t, n, r) {
	let i = Math.max(1, e - 10), a = Math.max(1, t - 10);
	return {
		x: L((n - 5) / i),
		y: 1 - L((r - 5) / a)
	};
}
function pe([e, t, n]) {
	let r = Math.atan2(n, t);
	return [
		e,
		Math.hypot(t, n),
		r > 0 ? r / (2 * Math.PI) : 1 - Math.abs(r) / (2 * Math.PI)
	];
}
var R = pe(ne([
	S(0),
	S(.3),
	S(.7)
]));
function me(e, t, n) {
	let r = 128 * I * Math.SQRT2, i = 1 - (n - .5) / 35, a = (t + .5) / 63, o = t / 63, [s, c, l] = e === p.lightness ? [
		100 * a,
		r * .5,
		R[2]
	] : e === p.chroma ? [
		50,
		R[1] * 2 * I * a,
		R[2]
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
function he(e) {
	let [t, n, r] = e, i = t, a = Math.cos(2 * Math.PI * r) * n, o = Math.sin(2 * Math.PI * r) * n, s = 1 - (Math.min(100, t) - i) / 100 * (Math.min(80, Math.max(0, t - 20)) / 80), c = i === 0 ? 1 : t / i * s * s * s, l = re([
		t,
		a * c,
		o * c
	]), u = (e) => Math.round(L(C(e)) * 255);
	return `rgb(${u(l[0])}, ${u(l[1])}, ${u(l[2])})`;
}
var z = /* @__PURE__ */ new Map();
function ge(e) {
	let t = z.get(e);
	if (t) return t;
	let n = [];
	for (let t = 0; t < 36; t++) for (let r = 0; r < 64; r++) n.push(he(me(e, r, t)));
	return z.set(e, n), n;
}
//#endregion
//#region src/params.ts
var B = "saturation-curve", V = `${B}.lab`, H = [
	"selectBy",
	"mode",
	"strength",
	"interpolation",
	"count",
	"nodes",
	"knots"
], U = (e) => `${V}.${e}`;
function W(e) {
	let t = Array(40).fill(0);
	return e.slice(0, 20).forEach((e, n) => {
		t[2 * n] = e.x, t[2 * n + 1] = e.y;
	}), t;
}
function _e({ x: e, y: t, dy: n }) {
	let r = Array(60).fill(0), i = Math.min(e.length, 20) - 1;
	for (let a = 0; a < 20; a++) {
		let o = Math.min(a, i);
		r[3 * a] = e[o], r[3 * a + 1] = t[o], r[3 * a + 2] = n[o];
	}
	return r;
}
function G(e) {
	return {
		[U("selectBy")]: e.selectBy,
		[U("mode")]: e.mode,
		[U("strength")]: e.strength,
		[U("interpolation")]: e.interpolation,
		[U("count")]: Math.min(e.nodes.length, 20),
		[U("nodes")]: W(e.nodes),
		[U("knots")]: _e(b(e))
	};
}
function K(e, t, n) {
	return Object.values(t).find((t) => t === e) ?? n;
}
function q(t) {
	let n = t[U("strength")], r = t[U("count")], i = t[U("nodes")], a = Array.isArray(i) && i.length === 40 && i.every((e) => typeof e == "number" && Number.isFinite(e)) ? i : W(g.nodes), o = typeof r == "number" && Number.isFinite(r) ? Math.min(20, Math.max(1, Math.round(r))) : g.nodes.length, s = [];
	for (let e = 0; e < o; e++) s.push({
		x: a[2 * e],
		y: a[2 * e + 1]
	});
	return {
		selectBy: K(t[U("selectBy")], p, g.selectBy),
		mode: K(t[U("mode")], m, g.mode),
		strength: typeof n == "number" && Number.isFinite(n) ? Math.min(200, Math.max(-200, n)) : g.strength,
		interpolation: K(t[U("interpolation")], e, g.interpolation),
		nodes: s
	};
}
var ve = () => G(g), J, Y;
function ye(e) {
	Y = e, J = e.react;
}
//#endregion
//#region src/Graph.tsx
var be = 252, xe = 256;
function Se(e, t, n, r) {
	let { plotW: i, plotH: a } = t, o = (e) => 5 + e * i, s = (e) => 5 + (1 - e) * a;
	e.clearRect(0, 0, t.width, t.height);
	let c = ge(n.selectBy), l = i / 64, u = a / 36;
	for (let t = 0; t < 36; t++) for (let n = 0; n < 64; n++) e.fillStyle = c[t * 64 + n], e.fillRect(5 + n * l, 5 + t * u, l + .5, u + .5);
	e.lineWidth = .5, e.strokeStyle = "rgba(0, 0, 0, 0.3)", e.beginPath();
	for (let t = 1; t < 8; t++) e.moveTo(o(t / 8), 5), e.lineTo(o(t / 8), 5 + a);
	for (let t of [.25, .75]) e.moveTo(5, s(t)), e.lineTo(5 + i, s(t));
	e.stroke(), e.lineWidth = 1, e.strokeStyle = "rgba(0, 0, 0, 0.55)", e.beginPath(), e.moveTo(5, s(.5)), e.lineTo(5 + i, s(.5)), e.stroke();
	let d = x({
		...n,
		strength: 0
	});
	e.save(), e.beginPath(), e.rect(5, 5, i, a), e.clip();
	let f = new Path2D();
	for (let e = 0; e < xe; e++) {
		let t = e / 255;
		e === 0 ? f.moveTo(o(t), s(d(t))) : f.lineTo(o(t), s(d(t)));
	}
	e.lineWidth = 3, e.strokeStyle = "rgba(0, 0, 0, 0.5)", e.stroke(f), e.lineWidth = 1.5, e.strokeStyle = "rgba(240, 240, 240, 0.95)", e.stroke(f), n.nodes.forEach((t, n) => {
		e.beginPath(), e.arc(o(t.x), s(t.y), n === r ? 5 : 3.5, 0, 2 * Math.PI), e.fillStyle = n === r ? "rgba(240, 240, 240, 1)" : "rgba(30, 30, 30, 0.9)", e.fill(), e.lineWidth = 1.5, e.strokeStyle = n === r ? "rgba(30, 30, 30, 0.9)" : "rgba(240, 240, 240, 0.95)", e.stroke();
	}), e.restore();
}
function Ce() {
	let { useEffect: e, useRef: t, useState: n } = J, r = Y.develop.useParamScope(), i = q(r.getParams()), [a, o] = n(be), [s, c] = n(-1), l = t(-1), u = (e) => {
		l.current = e, c(e);
	}, d = t(null), f = t(null), p = t(null), m = de(a);
	e(() => {
		let e = d.current;
		if (!e || typeof ResizeObserver > "u") return;
		let t = new ResizeObserver((e) => {
			let t = Math.round(e[0].contentRect.width);
			t > 40 && o(t);
		});
		return t.observe(e), () => t.disconnect();
	}, []), e(() => {
		let e = f.current;
		if (!e) return;
		let t = window.devicePixelRatio || 1;
		e.width = Math.round(m.width * t), e.height = Math.round(m.height * t);
		let n = e.getContext("2d");
		n && (n.setTransform(t, 0, 0, t, 0, 0), Se(n, m, i, s));
	});
	let _ = () => q(r.getParams()), v = (e, t = {}) => r.setParams(G({
		..._(),
		...t,
		nodes: e
	})), y = (e) => r.commit(`Saturation Curve ${e}`), b = (e) => {
		let t = e.currentTarget.getBoundingClientRect();
		return fe(t.width, t.height, e.clientX - t.left, e.clientY - t.top);
	}, S = (e) => {
		if (e.button !== 0) return;
		let { x: t, y: n } = b(e), r = _();
		if (e.ctrlKey || e.metaKey) {
			let e = x({
				...r,
				strength: 0
			})(t), n = oe(r.nodes, t, e);
			n && (v(n.nodes), u(n.index), y("add node"));
			return;
		}
		let i = F(r.nodes, t, n);
		p.current = i >= 0 ? {
			node: i,
			dx: r.nodes[i].x - t,
			dy: r.nodes[i].y - n,
			moved: !1,
			added: !1
		} : {
			node: -1,
			dx: 0,
			dy: 0,
			moved: !1,
			added: !1
		}, u(i), e.currentTarget.setPointerCapture?.(e.pointerId);
	}, C = (e) => {
		let { x: t, y: n } = b(e), r = _(), i = p.current;
		if (!i) {
			u(F(r.nodes, t, n));
			return;
		}
		if (i.node < 0) {
			let e = oe(r.nodes, t, n);
			if (!e) return;
			v(e.nodes), i.node = e.index, i.added = !0, u(e.index);
			return;
		}
		let a = P(r.nodes, i.node, t + i.dx, n + i.dy, r.selectBy);
		a !== r.nodes && (v(a), i.moved = !0);
	}, w = (e) => {
		let t = p.current;
		p.current = null, e.currentTarget.releasePointerCapture?.(e.pointerId), t?.added ? y("add node") : t?.moved && y("move node");
	};
	return /* @__PURE__ */ J.createElement("div", {
		ref: d,
		style: { width: "100%" }
	}, /* @__PURE__ */ J.createElement("canvas", {
		ref: f,
		"aria-label": "Saturation curve",
		tabIndex: 0,
		style: {
			display: "block",
			width: "100%",
			height: m.height,
			cursor: "crosshair",
			touchAction: "none"
		},
		onPointerDown: S,
		onPointerMove: C,
		onPointerUp: w,
		onPointerCancel: w,
		onPointerLeave: () => {
			p.current || u(-1);
		},
		onDoubleClick: () => {
			p.current = null;
			let e = _();
			v(h(e.selectBy), { interpolation: g.interpolation }), u(-1), y("reset curve");
		},
		onContextMenu: (e) => {
			e.preventDefault();
			let { x: t, y: n } = b(e), r = _(), i = F(r.nodes, t, n);
			i < 0 || (e.ctrlKey || e.metaKey ? (v(le(r.nodes, i)), y("reset node")) : (v(ce(r.nodes, i)), u(-1), y("remove node")));
		},
		onKeyDown: (e) => {
			let t = {
				ArrowUp: [0, N],
				ArrowDown: [0, -N],
				ArrowRight: [N, 0],
				ArrowLeft: [-N, 0]
			}[e.key], n = _(), r = l.current;
			if (!t || r < 0 || r >= n.nodes.length) return;
			e.preventDefault();
			let i = n.nodes[r], a = P(n.nodes, r, i.x + t[0], i.y + t[1], n.selectBy);
			a !== n.nodes && (v(a), y("move node"));
		}
	}));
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
function De() {
	let { Slider: e } = Y.components, { Field: t, Select: n, Stack: r } = Y.ui, i = Y.develop.useParamScope(), a = q(i.getParams()), o = () => q(i.getParams()), s = (e) => i.setParams(G(e)), c = (e) => i.commit(`Saturation Curve ${e}`), l = (e, r, i, a) => /* @__PURE__ */ J.createElement(t, { label: e }, /* @__PURE__ */ J.createElement(n, {
		ariaLabel: e,
		value: String(r),
		options: i,
		onChange: (e) => a(Number(e))
	}));
	return /* @__PURE__ */ J.createElement(r, {
		gap: 6,
		style: { padding: 8 }
	}, /* @__PURE__ */ J.createElement(Ce, null), l("Select by", a.selectBy, we, (e) => {
		let t = e;
		s({
			...g,
			selectBy: t,
			nodes: h(t)
		}), c("select by");
	}), l("Process mode", a.mode, Te, (e) => {
		s({
			...o(),
			mode: e
		}), c("process mode");
	}), /* @__PURE__ */ J.createElement(e, {
		label: "Mix",
		value: a.strength,
		min: -200,
		max: 200,
		step: 1,
		defaultValue: 0,
		onChange: (e) => s({
			...o(),
			strength: e
		}),
		onCommit: () => c("mix")
	}), l("Interpolation method", a.interpolation, Ee, (e) => {
		s({
			...o(),
			interpolation: e
		}), c("interpolation");
	}));
}
//#endregion
//#region src/stage.ts
function X(e) {
	let t = e.toPrecision(10);
	return t.includes("e") ? e.toFixed(12) : t;
}
function Oe(e) {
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
var Z = "20", ke = X(E), Ae = X(O), je = X(D), Me = `vec3(${w.map(X).join(", ")})`, Ne = X(y), Q = X(2 * Math.PI), Pe = X(1 / (128 * Math.SQRT2)), Fe = `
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
  const mat3 toXyz = ${Oe(T)};
  vec3 r = (toXyz * rgb) / ${Me};
  vec3 f = vec3(scF(r.x), scF(r.y), scF(r.z));
  return vec3(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}
vec3 scRgb(vec3 lab) {
  const mat3 toRgb = ${Oe(te)};
  float fy = (lab.x + 16.0) / 116.0;
  float fx = lab.y / 500.0 + fy;
  float fz = fy - lab.z / 200.0;
  return toRgb * (vec3(scFInv(fx), scFInv(fy), scFInv(fz)) * ${Me});
}

bool scIdle(vec2 pts[${Z}], int n) {
  for (int i = 0; i < ${Z}; i++) {
    if (i >= n) break;
    if (pts[i].y != 0.5) return false;
  }
  return true;
}

// The selector process_v3 (smooth) or process_v1 (strong) reads the curve at.
float scSelect(vec3 lab, int axis, int how) {
  float chroma = length(lab.yz);
  float turn = chroma > 0.0 ? atan(lab.z, lab.y) : 0.0;
  if (how == ${m.strong}) {
    float s = axis == ${p.lightness} ? lab.x * 0.01
      : axis == ${p.chroma} ? chroma * ${Pe}
      : (turn > 0.0 ? turn / ${Q} : 1.0 - abs(turn) / ${Q});
    return clamp(s, 0.0, 1.0);
  }
  if (axis == ${p.lightness}) return min(1.0, lab.x / 100.0);
  if (axis == ${p.chroma}) return min(1.0, chroma / 128.0);
  return mod(turn + ${Q}, ${Q}) / ${Q};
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
  int scN = clamp(count, 1, ${Z});
  if (!scIdle(nodes, scN)) {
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
      for (int scK = 0; scK < ${Z}; scK++) {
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
}, Re = {
	nodes: "vec2",
	knots: "vec3"
}, ze = {
	selectBy: "select by",
	mode: "process mode",
	strength: "mix",
	interpolation: "interpolation method",
	count: "nodes",
	nodes: "curve",
	knots: "solved curve"
};
function Be() {
	let e = G(g);
	return H.map((t) => {
		let n = e[U(t)], r = Le[t], i = Re[t];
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
	});
}
function Ve() {
	return {
		id: V,
		name: "Saturation Curve",
		phase: "display-adjust",
		space: { encoding: "perceptual" },
		glsl: Ie,
		helpers: Fe,
		uniforms: Be(),
		presetScope: "global",
		mask: { maskable: !0 },
		after: ["colour-correction.lab"]
	};
}
//#endregion
//#region src/index.tsx
var He = `${B}.panel`, $ = null;
function Ue() {
	let e = Y.stores.useDevelopStore.getState();
	e.setDynParams(ve()), e.commitEdit("Saturation Curve reset");
}
function We(e) {
	ye(e), $ = e, e.registerProcessingStage(Ve()), e.registerPanel({
		id: He,
		title: "Saturation Curve",
		component: De,
		defaultDock: {
			module: "develop",
			direction: "right",
			width: 268
		},
		modules: ["develop"],
		onReset: Ue,
		mask: {
			component: De,
			owns: H.map(U)
		}
	});
}
function Ge() {
	let e = $;
	if (e) {
		$ = null;
		try {
			e.unregisterProcessingStage(V);
		} catch (e) {
			console.warn("[saturation-curve] deactivate failed:", e);
		}
	}
}
//#endregion
export { He as PANEL_ID, We as activate, Ge as deactivate };

//# sourceMappingURL=index.js.map