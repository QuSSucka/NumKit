/**
 * Раздел 5. Численное дифференцирование — метод неопределённых коэффициентов.
 * Формула f⁽ᵏ⁾(x*) ≈ Σ Aᵢ f(xᵢ) должна быть точной для 1, (x − x*), …, (x − x*)^(m−1):
 *     Σ Aᵢ (xᵢ − x*)ʲ = j!·[j = k],   j = 0 … m − 1.
 */
import { CalcError } from './expr';
import { gauss } from './linear';

const fact = (n: number) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };

export function coefficients(nodes: number[], xs: number, k: number) {
  const m = nodes.length;
  if (!Number.isInteger(k) || k < 1) throw new CalcError('Порядок производной — целое число ≥ 1');
  if (m <= k) throw new CalcError(`Для ${k}-й производной требуется не менее ${k + 1} узлов`);
  if (new Set(nodes).size !== m) throw new CalcError('Узлы не должны совпадать');
  const t = nodes.map(v => v - xs);
  const V = Array.from({ length: m }, (_, j) => t.map(ti => ti ** j));
  const rhs = Array.from({ length: m }, (_, j) => (j === k ? fact(k) : 0));
  // для устойчивости решаем систему в масштабированных переменных uᵢ = tᵢ/s, затем Aᵢ = Ãᵢ/sᵏ
  const sc = Math.max(...t.map(Math.abs));
  const Vs = Array.from({ length: m }, (_, j) => t.map(ti => (ti / sc) ** j));
  const A = gauss(Vs, rhs).x.map(a => a / sc ** k);
  const big = Math.max(...A.map(Math.abs));
  A.forEach((v, i) => { if (Math.abs(v) < 1e-11 * big) A[i] = 0; });
  // порядок точности: первый j ≥ m с ненулевым моментом μⱼ = Σ Aᵢ tᵢʲ
  let p = m, mu = 0;
  for (let j = m; j <= m + 3; j++) {
    mu = A.reduce((s, a, i) => s + a * t[i] ** j, 0);
    const sc = A.reduce((s, a, i) => s + Math.abs(a * t[i] ** j), 0);
    if (Math.abs(mu) > 1e-9 * sc) { p = j; break; }
  }
  return { A, V, rhs, t, order: p - k, remainder: mu / fact(p), p };
}

/** Эталон для сравнения: та же схема на 9 симметричных узлах с шагом 0.01 (порядок 8 − k) */
export function reference(f: (x: number) => number, xs: number, k: number) {
  const nodes = Array.from({ length: 9 }, (_, i) => xs + (i - 4) * 0.01 * Math.max(1, Math.abs(xs)) * (k > 2 ? 2 : 1));
  const { A } = coefficients(nodes, xs, k);
  return A.reduce((s, a, i) => s + a * f(nodes[i]), 0);
}

export function differentiate(nodes: number[], xs: number, k: number, values: number[]) {
  if (values.length !== nodes.length) throw new CalcError(`Значений функции ${values.length}, а узлов ${nodes.length}`);
  const c = coefficients(nodes, xs, k);
  return { ...c, value: c.A.reduce((s, a, i) => s + a * values[i], 0) };
}
