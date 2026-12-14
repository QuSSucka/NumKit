/**
 * Раздел 3. Аппроксимация функций.
 *  – интерполяционный многочлен Ньютона для неравноотстоящих узлов;
 *  – кусочно-линейная интерполяция;
 *  – кубический сплайн (естественный или с заданными наклонами на концах);
 *  – метод наименьших квадратов (многочлен степени m и показательная зависимость y = a·e^(bx)).
 */
import { CalcError } from './expr';
import { gauss } from './linear';

export interface Table { x: number[]; y: number[] }

export function checkTable(x: number[], y: number[], sort = true): Table {
  if (x.length !== y.length) throw new CalcError(`Число значений x (${x.length}) и y (${y.length}) различается`);
  if (x.length < 2) throw new CalcError('Нужно хотя бы две точки');
  if (new Set(x).size !== x.length) throw new CalcError('Значения x не должны повторяться');
  if (!sort) return { x, y };
  const idx = x.map((_, i) => i).sort((i, j) => x[i] - x[j]);
  return { x: idx.map(i => x[i]), y: idx.map(i => y[i]) };
}

/** Многочлен по коэффициентам по возрастанию степени → строка */
export function polyStr(c: number[], prec = 6): string {
  const parts: string[] = [];
  for (let k = c.length - 1; k >= 0; k--) {
    const v = c[k];
    if (Math.abs(v) < 1e-13) continue;
    const s = parts.length ? (v < 0 ? ' − ' : ' + ') : (v < 0 ? '−' : '');
    const a = +Math.abs(v).toPrecision(prec);
    const mon = k === 0 ? '' : k === 1 ? 'x' : `x^${k}`;
    parts.push(s + (a === 1 && k ? '' : String(a)) + (a !== 1 && k ? '·' : '') + mon);
  }
  return parts.join('') || '0';
}
export const polyVal = (c: number[], x: number) => c.reduceRight((s, a) => s * x + a, 0);

// ------------------------------------------------------------------ Ньютон
export function newtonPoly(x: number[], y: number[]) {
  checkTable(x, y, false);
  const n = x.length;
  const dd: number[][] = [y.slice()];   // dd[k][i] = f[xᵢ … xᵢ₊ₖ]
  for (let k = 1; k < n; k++)
    dd.push(Array.from({ length: n - k }, (_, i) => (dd[k - 1][i + 1] - dd[k - 1][i]) / (x[i + k] - x[i])));
  const a = dd.map(r => r[0]);
  const value = (t: number) => { let s = a[n - 1]; for (let k = n - 2; k >= 0; k--) s = a[k] + (t - x[k]) * s; return s; };
  // раскрытие скобок: P = Σ aₖ·ωₖ(x), ωₖ = Π(x − xᵢ), i < k
  let coef = new Array(n).fill(0), w = [1];
  for (let k = 0; k < n; k++) {
    w.forEach((v, i) => { coef[i] += a[k] * v; });
    const nw = new Array(w.length + 1).fill(0);
    w.forEach((v, i) => { nw[i] -= x[k] * v; nw[i + 1] += v; });
    w = nw;
  }
  coef = coef.slice(0, n);
  const term = (k: number) => Array.from({ length: k }, (_, i) => x[i] === 0 ? 'x' : `(x ${x[i] < 0 ? '+' : '−'} ${+Math.abs(x[i]).toPrecision(6)})`).join('');
  const form = a.map((v, k) => (k ? (v < 0 ? ' − ' : ' + ') + `${+Math.abs(v).toPrecision(6)}` + (k ? '·' + term(k) : '') : `${+v.toPrecision(6)}`)).join('');
  return { dd, a, value, coef, form, power: polyStr(coef) };
}

// ------------------------------------------------------------------ кусочно-линейная
export function piecewiseLinear(x0: number[], y0: number[]) {
  const { x, y } = checkTable(x0, y0);
  const k = x.slice(1).map((xi, i) => (y[i + 1] - y[i]) / (xi - x[i]));
  const b = k.map((ki, i) => y[i] - ki * x[i]);          // на [xᵢ, xᵢ₊₁]: y = kᵢx + bᵢ
  const seg = (t: number) => { let i = 0; while (i < k.length - 1 && t > x[i + 1]) i++; return i; };
  return { x, y, k, b, value: (t: number) => { const i = seg(t); return k[i] * t + b[i]; } };
}

// ------------------------------------------------------------------ кубический сплайн
/**
 * Sᵢ(x) = aᵢ + bᵢ(x − xᵢ) + cᵢ(x − xᵢ)² + dᵢ(x − xᵢ)³ на [xᵢ, xᵢ₊₁].
 * Неизвестные cᵢ = S″(xᵢ)/2 находятся из трёхдиагональной системы методом прогонки.
 */
export function cubicSpline(x0: number[], y0: number[], bc: 'natural' | 'clamped' = 'natural', s0 = 0, sn = 0) {
  const { x, y } = checkTable(x0, y0);
  const n = x.length - 1;
  const h = x.slice(1).map((v, i) => v - x[i]);
  // коэффициенты трёхдиагональной системы  αᵢcᵢ₋₁ + βᵢcᵢ + γᵢcᵢ₊₁ = δᵢ
  const al = new Array(n + 1).fill(0), be = new Array(n + 1).fill(0), ga = new Array(n + 1).fill(0), de = new Array(n + 1).fill(0);
  if (bc === 'natural') { be[0] = 1; be[n] = 1; }
  else {
    be[0] = 2 * h[0]; ga[0] = h[0]; de[0] = 3 * ((y[1] - y[0]) / h[0] - s0);
    al[n] = h[n - 1]; be[n] = 2 * h[n - 1]; de[n] = 3 * (sn - (y[n] - y[n - 1]) / h[n - 1]);
  }
  for (let i = 1; i < n; i++) {
    al[i] = h[i - 1]; be[i] = 2 * (h[i - 1] + h[i]); ga[i] = h[i];
    de[i] = 3 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1]);
  }
  // прогонка
  const P = new Array(n + 1).fill(0), Q = new Array(n + 1).fill(0);
  for (let i = 0; i <= n; i++) {
    const z = be[i] + (i ? al[i] * P[i - 1] : 0);
    P[i] = -ga[i] / z;
    Q[i] = (de[i] - (i ? al[i] * Q[i - 1] : 0)) / z;
  }
  const c = new Array(n + 1).fill(0);
  c[n] = Q[n];
  for (let i = n - 1; i >= 0; i--) c[i] = P[i] * c[i + 1] + Q[i];
  const seg = Array.from({ length: n }, (_, i) => ({
    x0: x[i], x1: x[i + 1], a: y[i],
    b: (y[i + 1] - y[i]) / h[i] - h[i] * (2 * c[i] + c[i + 1]) / 3,
    c: c[i], d: (c[i + 1] - c[i]) / (3 * h[i])
  }));
  const find = (t: number) => { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (x[m] <= t) lo = m; else hi = m - 1; } return lo; };
  const value = (t: number) => { const s = seg[find(t)], u = t - s.x0; return s.a + u * (s.b + u * (s.c + u * s.d)); };
  return { x, y, h, seg, value, P, Q };
}

// ------------------------------------------------------------------ МНК
export function leastSquares(x: number[], y: number[], m: number) {
  if (x.length !== y.length) throw new CalcError('Число значений x и y различается');
  if (!Number.isInteger(m) || m < 0) throw new CalcError('Степень многочлена — целое неотрицательное число');
  if (m >= new Set(x).size) throw new CalcError(`Для степени ${m} нужно не менее ${m + 1} различных значений x`);
  const n = x.length;
  const G = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: m + 1 }, (_, k) => x.reduce((s, t) => s + t ** (j + k), 0)));
  const r = Array.from({ length: m + 1 }, (_, j) => x.reduce((s, t, i) => s + y[i] * t ** j, 0));
  const c = gauss(G, r).x;
  const f = (t: number) => polyVal(c, t);
  const e = x.map((t, i) => y[i] - f(t));
  const S = e.reduce((s, v) => s + v * v, 0);
  return { c, G, r, value: f, e, S, delta: Math.sqrt(S / (n - m - 1 || 1)), str: polyStr(c) };
}

/** Показательная зависимость y = a·e^(bx): линеаризация ln y = ln a + b·x */
export function expFit(x: number[], y: number[]) {
  if (y.some(v => v <= 0)) throw new CalcError('Для показательной зависимости все y должны быть > 0');
  const lin = leastSquares(x, y.map(Math.log), 1);
  const a = Math.exp(lin.c[0]), b = lin.c[1];
  const f = (t: number) => a * Math.exp(b * t);
  const S = x.reduce((s, t, i) => s + (y[i] - f(t)) ** 2, 0);
  return { a, b, value: f, S };
}
