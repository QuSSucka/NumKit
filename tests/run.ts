// Прогон NumKit на контрольных примерах → JSON (для сверки с numpy/scipy в verify.py)
import * as K from '../src/core';
const o: any = {};
const A = [[4.2, -1.3, 0.8, 1.1], [0.7, 5.6, -2.1, 0.4], [-1.5, 0.9, 6.3, -1.8], [1.2, -0.6, 1.4, 4.9]];
const xt = [1.5, -2, 0.5, 3];
const b = A.map(r => r.reduce((s, a, j) => s + a * xt[j], 0));
o.lin = { A, b, col: K.gauss(A, b, 'column').x, row: K.gauss(A, b, 'row').x, det: K.gauss(A, b).det };
const B = [[1, 2, -1, 3], [2, 5, 1, -2], [-1, 1, 7, 4], [3, -2, 4, 2]];
const e = K.elementary(B, [5, 3, 9, 1]);
o.elem = { A: B, b: [5, 3, 9, 1], x: e.x, inv: e.inv, det: e.det };
const C = [[12, -2, 3, 1, 0], [1, 15, -4, 2, -3], [2, -1, 10, 3, 1], [-3, 2, 1, 18, -5], [1, 0, -2, 4, 9]];
const d = [17, 21, -9, 40, 12];
const j = K.iterate(C, d, 'jacobi', 1e-10), s = K.iterate(C, d, 'seidel', 1e-10);
o.iter = { A: C, b: d, jac: j.x, jn: j.rows.length - 1, sei: s.x, sn: s.rows.length - 1 };
const f = K.fn1('x^3 - 6x + 2');
const sep = K.separate(f, -4, 4, 16);
o.nl = { br: sep.brackets.map(q => [q.a, q.b]), newton: [] as number[], simple: [] as number[] };
for (const q of sep.brackets) { const bi = K.bisection(f, q.a, q.b, 0.05); o.nl.newton.push(K.newton(f, bi.a, bi.b, 1e-12).root); o.nl.simple.push(K.simpleIteration(f, bi.a, bi.b, 1e-12).root); }
const F = [K.fnN('sin(y + 0.5) - x - 1', ['x', 'y']), K.fnN('cos(x - 2) + y', ['x', 'y'])];
o.sys = K.newtonSystem(F, [-0.2, -0.8], 1e-12).x;
const X = [1, 1.4, 2.1, 2.5, 3.3, 4, 4.6], Y = X.map(t => Math.log(t) * Math.cos(t / 2) + 1);
const pr = [1.2, 1.9, 2.8, 3.7, 4.3];
const np = K.newtonPoly(X, Y), pl = K.piecewiseLinear(X, Y), sp = K.cubicSpline(X, Y), sc = K.cubicSpline(X, Y, 'clamped', 0.5, -1);
o.ap = { X, Y, pr, newton: pr.map(np.value), coef: np.coef, lin: pr.map(pl.value), spl: pr.map(sp.value), splc: pr.map(sc.value) };
const LX = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5], LY = [2.31, 2.96, 3.82, 4.75, 6.12, 7.61, 9.65, 12.1, 15.3, 19.4];
o.lsq = { x: LX, y: LY, c2: K.leastSquares(LX, LY, 2).c, c3: K.leastSquares(LX, LY, 3).c, exp: [K.expFit(LX, LY).a, K.expFit(LX, LY).b] };
const g = K.fn1('sqrt(1 + x^3)');
o.int = {} as any;
for (const r of ['left', 'right', 'middle', 'trapezoid', 'simpson'] as K.Rule[]) { const q = K.integrate(g, 0, 2, 12, r); o.int[r] = { Ih: q.Ih, Ih2: q.Ih2, R: q.R, exact: q.exact }; }
const h = K.fn1('ln(x)*cos(x)');
const nd = [1.8, 1.9, 2, 2.1, 2.2];
const vals = nd.map(h);
o.dif = { d1: K.differentiate(nd, 2, 1, vals), d2: K.differentiate(nd, 2, 2, vals), d3: K.differentiate([2, 2.15, 2.4, 2.5], 2, 1, [2, 2.15, 2.4, 2.5].map(h)), ref1: K.reference(h, 2, 1), ref2: K.reference(h, 2, 2) };
console.log(JSON.stringify(o));
