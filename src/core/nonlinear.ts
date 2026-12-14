/**
 * Раздел 2. Нелинейные уравнения и системы.
 *  – отделение корней (табулирование) и их локализация методом половинного деления;
 *  – уточнение корня методом Ньютона (касательных) и методом простой итерации;
 *  – метод Ньютона для систем нелинейных уравнений (матрица Якоби — численно).
 */
import { CalcError, deriv, deriv2, jacobian } from './expr';
import { gauss, norm } from './linear';

type F = (x: number) => number;

export interface Bracket { a: number; b: number; fa: number; fb: number }

/** Табулирование f на [a, b] с N частями и поиск смены знака */
export function separate(f: F, a: number, b: number, N: number) {
  if (!(b > a)) throw new CalcError('Левая граница должна быть меньше правой');
  if (!Number.isInteger(N) || N < 1 || N > 200000) throw new CalcError('Число частей отделения — целое от 1 до 200000');
  const h = (b - a) / N;
  const grid: Array<[number, number]> = [];
  for (let i = 0; i <= N; i++) { const x = a + i * h; grid.push([x, f(x)]); }
  const brackets: Bracket[] = [];
  for (let i = 0; i < N; i++) {
    const [x1, y1] = grid[i], [x2, y2] = grid[i + 1];
    if (!Number.isFinite(y1) || !Number.isFinite(y2)) continue;
    if (y1 === 0) brackets.push({ a: x1, b: x1, fa: 0, fb: 0 });
    else if (y1 * y2 < 0) {
      // защита от ложного корня в точке разрыва (например, tg x): |f| не должна «взрываться» внутри
      const ym = f((x1 + x2) / 2);
      if (Number.isFinite(ym) && Math.abs(ym) <= 10 * Math.max(Math.abs(y1), Math.abs(y2))) brackets.push({ a: x1, b: x2, fa: y1, fb: y2 });
    }
  }
  if (grid[N][1] === 0) brackets.push({ a: b, b, fa: 0, fb: 0 });
  return { h, grid, brackets };
}

export interface BisRow { k: number; a: number; b: number; c: number; fc: number; len: number }
/** Половинное деление до длины отрезка ≤ len */
export function bisection(f: F, a: number, b: number, len: number) {
  let fa = f(a);
  const fb = f(b);
  if (fa * fb > 0) throw new CalcError('На концах отрезка функция одного знака — корень не отделён');
  const rows: BisRow[] = [];
  let k = 0;
  while (b - a > len && k < 500) {
    const c = (a + b) / 2, fc = f(c);
    k++;
    if (fc === 0) { a = b = c; rows.push({ k, a, b, c, fc, len: 0 }); break; }
    if (fa * fc < 0) b = c; else { a = c; fa = fc; }
    rows.push({ k, a, b, c, fc, len: b - a });
  }
  return { a, b, mid: (a + b) / 2, rows };
}

export interface NewtonRow { k: number; x: number; fx: number; dfx: number; dx: number }
/** Метод Ньютона xₖ₊₁ = xₖ − f(xₖ)/f′(xₖ); x₀ выбирается по условию f(x₀)·f″(x₀) > 0 */
export function newton(f: F, a: number, b: number, eps: number, maxIt = 100) {
  let x0: number, why: string;
  if (f(a) * deriv2(f, a) > 0) { x0 = a; why = 'f(a)·f″(a) > 0'; }
  else if (f(b) * deriv2(f, b) > 0) { x0 = b; why = 'f(b)·f″(b) > 0'; }
  else { x0 = (a + b) / 2; why = 'середина отрезка'; }
  let x = x0;
  const rows: NewtonRow[] = [];
  for (let k = 1; k <= maxIt; k++) {
    const fx = f(x), dfx = deriv(f, x);
    if (Math.abs(dfx) < 1e-14) throw new CalcError(`Производная обращается в ноль при x = ${x}`);
    const nx = x - fx / dfx;
    if (!Number.isFinite(nx)) throw new CalcError('Метод Ньютона расходится');
    rows.push({ k, x: nx, fx, dfx, dx: Math.abs(nx - x) });
    const done = Math.abs(nx - x) < eps;
    x = nx;
    if (done) return { root: x, rows, x0, why, ok: true };
  }
  return { root: x, rows, x0, why, ok: false };
}

export interface IterRow1 { k: number; x: number; dx: number }
/**
 * Метод простой итерации x = φ(x).
 * Если φ не задана, строится φ(x) = x − f(x)·2/(m + M), где m, M — min и max f′ на отрезке
 * (оптимальный параметр, q = (M − m)/(M + m)).
 */
export function simpleIteration(f: F, a: number, b: number, eps: number, phiUser?: F, maxIt = 5000) {
  const N = 100, xs = Array.from({ length: N + 1 }, (_, i) => a + (b - a) * i / N);
  let phi: F, descr: string;
  if (phiUser) { phi = phiUser; descr = 'φ(x) задана пользователем'; }
  else {
    const d = xs.map(x => deriv(f, x));
    if (d.some(v => v > 0) && d.some(v => v < 0)) throw new CalcError('f′(x) меняет знак на отрезке — уменьшите отрезок');
    const ad = d.map(Math.abs), m = Math.min(...ad), M = Math.max(...ad);
    const lam = 2 / (m + M) * Math.sign(d[0]);
    phi = x => x - lam * f(x);
    descr = `φ(x) = x − λ·f(x), λ = 2/(m + M) = ${lam.toPrecision(6)} (m = ${m.toPrecision(5)}, M = ${M.toPrecision(5)})`;
  }
  const q = Math.max(...xs.map(x => Math.abs(deriv(phi, x))));
  if (q >= 1) throw new CalcError(`|φ′(x)| ≥ 1 на отрезке (q = ${q.toPrecision(4)}) — метод простой итерации не сходится`);
  const tol = q > 0 ? eps * (1 - q) / q : eps;
  let x = (a + b) / 2;
  const rows: IterRow1[] = [];
  for (let k = 1; k <= maxIt; k++) {
    const nx = phi(x);
    if (!Number.isFinite(nx)) throw new CalcError('Итерации вышли из области определения');
    rows.push({ k, x: nx, dx: Math.abs(nx - x) });
    const done = Math.abs(nx - x) <= tol;
    x = nx;
    if (done) return { root: x, rows, q, descr, ok: true };
  }
  return { root: x, rows, q, descr, ok: false };
}

export interface NSysRow { k: number; x: number[]; F: number[]; dx: number }
/** Метод Ньютона для системы F(x) = 0: J(xᵏ)Δx = −F(xᵏ), xᵏ⁺¹ = xᵏ + Δx */
export function newtonSystem(F: Array<(v: number[]) => number>, x0: number[], eps: number, maxIt = 100) {
  if (F.length !== x0.length) throw new CalcError('Число уравнений должно совпадать с числом неизвестных');
  let x = x0.slice();
  const rows: NSysRow[] = [{ k: 0, x: x.slice(), F: F.map(f => f(x)), dx: NaN }];
  let J0: number[][] = [];
  for (let k = 1; k <= maxIt; k++) {
    const Fx = F.map(f => f(x));
    if (Fx.some(v => !Number.isFinite(v))) throw new CalcError(`Функции не определены в точке (${x.map(v => v.toPrecision(5)).join('; ')})`);
    const J = jacobian(F, x);
    if (k === 1) J0 = J;
    let dx: number[];
    try { dx = gauss(J, Fx.map(v => -v)).x; }
    catch { throw new CalcError(`Матрица Якоби вырождена в точке (${x.map(v => v.toPrecision(5)).join('; ')}) — смените начальное приближение`); }
    x = x.map((v, i) => v + dx[i]);
    const d = norm(dx);
    rows.push({ k, x: x.slice(), F: F.map(f => f(x)), dx: d });
    if (!Number.isFinite(d) || d > 1e60) throw new CalcError('Метод Ньютона расходится — смените начальное приближение');
    if (d < eps) return { x, rows, J0, ok: true };
  }
  return { x, rows, J0, ok: false };
}
