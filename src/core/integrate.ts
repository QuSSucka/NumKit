/**
 * Раздел 4. Численное интегрирование.
 * Составные формулы прямоугольников (левых, правых, средних), трапеций и Симпсона.
 * Погрешность оценивается по правилу Рунге на каждом частичном отрезке:
 *    Rᵢ = (Iᵢ(h/2) − Iᵢ(h)) / (2^p − 1).
 * Контрольное значение — составная квадратура Гаусса–Лежандра по 5 узлам.
 */
import { CalcError } from './expr';

type F = (x: number) => number;
export type Rule = 'left' | 'right' | 'middle' | 'trapezoid' | 'simpson';

export const RULES: Record<Rule, { title: string; p: number; span: number; q: (f: F, a: number, b: number) => number }> = {
  left:      { title: 'Левых прямоугольников',  p: 1, span: 1, q: (f, a, b) => (b - a) * f(a) },
  right:     { title: 'Правых прямоугольников', p: 1, span: 1, q: (f, a, b) => (b - a) * f(b) },
  middle:    { title: 'Средних прямоугольников', p: 2, span: 1, q: (f, a, b) => (b - a) * f((a + b) / 2) },
  trapezoid: { title: 'Трапеций',               p: 2, span: 1, q: (f, a, b) => (b - a) * (f(a) + f(b)) / 2 },
  // элементарная формула Симпсона на сдвоенном шаге [x₂ᵢ, x₂ᵢ₊₂]
  simpson:   { title: 'Симпсона',               p: 4, span: 2, q: (f, a, b) => (b - a) / 6 * (f(a) + 4 * f((a + b) / 2) + f(b)) }
};

/** Составная формула: n — число шагов h = (b − a)/n */
export function composite(f: F, a: number, b: number, n: number, rule: Rule): number {
  const R = RULES[rule], h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i += R.span) s += R.q(f, a + i * h, a + (i + R.span) * h);
  return s;
}

const GL_X = [0, -0.5384693101056831, 0.5384693101056831, -0.9061798459386640, 0.9061798459386640];
const GL_W = [0.5688888888888889, 0.4786286704993665, 0.4786286704993665, 0.2369268850561891, 0.2369268850561891];
/** Контрольное значение: Гаусс–Лежандр, 5 узлов, m подотрезков */
export function gaussLegendre(f: F, a: number, b: number, m = 400): number {
  const h = (b - a) / m;
  let s = 0;
  for (let i = 0; i < m; i++) {
    const c = a + (i + 0.5) * h;
    for (let k = 0; k < 5; k++) s += GL_W[k] * f(c + GL_X[k] * h / 2);
  }
  return s * h / 2;
}

export interface Part { i: number; a: number; b: number; Ih: number; Ih2: number; R: number; err: number }

export function integrate(f: F, a: number, b: number, n: number, rule: Rule) {
  if (a === b) throw new CalcError('Пределы интегрирования совпадают');
  if (!Number.isInteger(n) || n < 1) throw new CalcError('Число шагов n — целое ≥ 1');
  const R = RULES[rule];
  if (n % R.span) throw new CalcError('Для формулы Симпсона число шагов n должно быть чётным');
  const h = (b - a) / n;
  for (let i = 0; i <= 2 * n; i++) if (!Number.isFinite(f(a + i * h / 2)))
    throw new CalcError(`f(x) не определена при x = ${+(a + i * h / 2).toPrecision(6)} (интеграл несобственный?)`);
  const k = 2 ** R.p - 1;
  const parts: Part[] = [];
  for (let i = 0, j = 1; i < n; i += R.span, j++) {
    const x0 = a + i * h, x1 = a + (i + R.span) * h, xm = (x0 + x1) / 2;
    const Ih = R.q(f, x0, x1);
    const Ih2 = R.q(f, x0, xm) + R.q(f, xm, x1);
    parts.push({ i: j, a: x0, b: x1, Ih, Ih2, R: (Ih2 - Ih) / k, err: gaussLegendre(f, x0, x1, 4) - Ih2 });
  }
  const Ih = parts.reduce((s, p) => s + p.Ih, 0), Ih2 = parts.reduce((s, p) => s + p.Ih2, 0);
  const exact = gaussLegendre(f, a, b);
  return { rule, title: R.title, p: R.p, h, n, Ih, Ih2, R: (Ih2 - Ih) / k, Irich: Ih2 + (Ih2 - Ih) / k, exact, err: exact - Ih2, parts };
}

/** Двойной пересчёт: удвоение n до |R| < ε */
export function untilEps(f: F, a: number, b: number, eps: number, rule: Rule) {
  const R = RULES[rule];
  let n = R.span * 2, I1 = composite(f, a, b, n, rule);
  const log: Array<{ n: number; I: number; R: number }> = [{ n, I: I1, R: NaN }];
  while (n < 2 ** 22) {
    n *= 2;
    const I2 = composite(f, a, b, n, rule), r = (I2 - I1) / (2 ** R.p - 1);
    log.push({ n, I: I2, R: r });
    if (Math.abs(r) < eps) return { n, I: I2 + r, log, ok: true };
    I1 = I2;
  }
  return { n, I: I1, log, ok: false };
}
