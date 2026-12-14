/**
 * Раздел 1. Линейные уравнения и системы.
 *  – метод Гаусса с выбором главного элемента по столбцу и по строке;
 *  – LU-разложение через элементарные нижние треугольные матрицы (матрицы Фробениуса),
 *    решение СЛАУ и вычисление обратной матрицы;
 *  – итерационные методы Якоби и Зейделя с априорной оценкой числа итераций.
 */
import { CalcError } from './expr';

export type Vec = number[];
export type Mat = number[][];

export const clone = (A: Mat): Mat => A.map(r => r.slice());
export const eye = (n: number): Mat => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
export const mul = (A: Mat, B: Mat): Mat => A.map(r => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));
export const mulVec = (A: Mat, x: Vec): Vec => A.map(r => r.reduce((s, a, j) => s + a * x[j], 0));
export const norm = (x: Vec): number => Math.max(0, ...x.map(Math.abs));
export const normM = (A: Mat): number => Math.max(...A.map(r => r.reduce((s, a) => s + Math.abs(a), 0)));
export const residual = (A: Mat, x: Vec, b: Vec): Vec => mulVec(A, x).map((v, i) => v - b[i]);

const TINY = 1e-12;

export function validateSystem(A: Mat, b?: Vec): number {
  const n = A.length;
  if (!n) throw new CalcError('Пустая матрица');
  A.forEach((r, i) => {
    if (r.length !== n) throw new CalcError(`Строка ${i + 1} матрицы содержит ${r.length} элементов вместо ${n}`);
    r.forEach((v, j) => { if (!Number.isFinite(v)) throw new CalcError(`Элемент a[${i + 1},${j + 1}] не число`); });
  });
  if (b && b.length !== n) throw new CalcError(`Правая часть содержит ${b.length} элементов вместо ${n}`);
  return n;
}

// ------------------------------------------------------------------ Гаусс
export interface GaussStep { k: number; pivot: number; note: string; M: Mat; perm: number[] }
export interface GaussResult { x: Vec; det: number; steps: GaussStep[]; res: number }

/**
 * mode = 'column' — главный элемент ищется в текущем столбце (меняются строки);
 * mode = 'row'    — главный элемент ищется в текущей строке (меняются столбцы, т. е. номера неизвестных).
 */
export function gauss(A0: Mat, b0: Vec, mode: 'column' | 'row' = 'column'): GaussResult {
  const n = validateSystem(A0, b0);
  const M = A0.map((r, i) => [...r, b0[i]]);
  const scale = Math.max(1e-300, ...A0.flat().map(Math.abs)); // относительный порог вырожденности
  const perm = Array.from({ length: n }, (_, i) => i);
  let det = 1;
  const steps: GaussStep[] = [{ k: 0, pivot: NaN, note: 'исходная расширенная матрица', M: clone(M), perm: perm.slice() }];
  for (let k = 0; k < n; k++) {
    let note = '';
    if (mode === 'column') {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      if (p !== k) { [M[p], M[k]] = [M[k], M[p]]; det = -det; note = `строки ${k + 1} ↔ ${p + 1}`; }
    } else {
      let q = k;
      for (let j = k + 1; j < n; j++) if (Math.abs(M[k][j]) > Math.abs(M[k][q])) q = j;
      if (q !== k) {
        M.forEach(r => { [r[k], r[q]] = [r[q], r[k]]; });
        [perm[k], perm[q]] = [perm[q], perm[k]]; det = -det;
        note = `столбцы ${k + 1} ↔ ${q + 1}`;
      }
    }
    const piv = M[k][k];
    if (Math.abs(piv) < TINY * scale) throw new CalcError('Определитель равен нулю — система вырождена');
    det *= piv;
    for (let i = k + 1; i < n; i++) {
      const m = M[i][k] / piv;
      for (let j = k; j <= n; j++) M[i][j] -= m * M[k][j];
    }
    steps.push({ k: k + 1, pivot: piv, note, M: clone(M), perm: perm.slice() });
  }
  const y = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * y[j];
    y[i] = s / M[i][i];
  }
  const x = new Array(n).fill(0);
  perm.forEach((v, k) => { x[v] = y[k]; });
  return { x, det, steps, res: norm(residual(A0, x, b0)) };
}

// ------------------------------------------------------------------ элементарные нижние треугольные матрицы
export interface FrobStep { k: number; P: Mat | null; L: Mat; A: Mat }
export interface ElemResult {
  steps: FrobStep[]; U: Mat; Lfull: Mat; Pfull: Mat; G: Mat; inv: Mat; det: number;
  x?: Vec; y?: Vec; res?: number; check: number;
}

/**
 * Элементарная нижняя треугольная матрица Lₖ = E − mₖ·eₖᵀ, где (mₖ)ᵢ = aᵢₖ/aₖₖ при i > k.
 * Lₙ₋₁Pₙ₋₁ … L₁P₁ · A = U (верхняя треугольная). Обозначим G = Lₙ₋₁Pₙ₋₁…L₁P₁.
 * Тогда A·x = b ⇔ U·x = G·b, а A⁻¹ = U⁻¹·G. Кроме того, P·A = L·U, где L — произведение Lₖ⁻¹.
 */
export function elementary(A0: Mat, b?: Vec): ElemResult {
  const n = validateSystem(A0, b);
  let A = clone(A0), G = eye(n), Pfull = eye(n);
  const Lfull = eye(n);
  const steps: FrobStep[] = [];
  let det = 1;
  for (let k = 0; k < n - 1; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    if (Math.abs(A[p][k]) < TINY) throw new CalcError('Матрица вырождена — обратной не существует');
    let P: Mat | null = null;
    if (p !== k) {
      P = eye(n); [P[k], P[p]] = [P[p], P[k]];
      A = mul(P, A); G = mul(P, G); Pfull = mul(P, Pfull); det = -det;
      for (let j = 0; j < k; j++) [Lfull[k][j], Lfull[p][j]] = [Lfull[p][j], Lfull[k][j]];
    }
    const L = eye(n);
    for (let i = k + 1; i < n; i++) { L[i][k] = -A[i][k] / A[k][k]; Lfull[i][k] = A[i][k] / A[k][k]; }
    A = mul(L, A);
    for (let i = k + 1; i < n; i++) A[i][k] = 0;
    G = mul(L, G);
    steps.push({ k: k + 1, P, L, A: clone(A) });
  }
  const U = A;
  for (let i = 0; i < n; i++) {
    if (Math.abs(U[i][i]) < TINY) throw new CalcError('Матрица вырождена — обратной не существует');
    det *= U[i][i];
  }
  const back = (c: Vec): Vec => {
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = c[i];
      for (let j = i + 1; j < n; j++) s -= U[i][j] * x[j];
      x[i] = s / U[i][i];
    }
    return x;
  };
  // A⁻¹ = U⁻¹·G — решаем U·X = G по столбцам
  const inv: Mat = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let j = 0; j < n; j++) back(G.map(r => r[j])).forEach((v, i) => { inv[i][j] = v; });
  const E = mul(A0, inv);
  const check = Math.max(...E.map((r, i) => Math.max(...r.map((v, j) => Math.abs(v - +(i === j))))));
  const out: ElemResult = { steps, U, Lfull, Pfull, G, inv, det, check };
  if (b) { out.y = mulVec(G, b); out.x = back(out.y); out.res = norm(residual(A0, out.x, b)); }
  return out;
}

// ------------------------------------------------------------------ итерационные методы
export interface IterRow { k: number; x: Vec; d: number }
export interface IterResult {
  x: Vec; rows: IterRow[]; ok: boolean; diverged: boolean;
  q: number; dominant: boolean; aprioriK: number | null; res: number; method: string;
}

/**
 * Приведение к виду x = Bx + c, B = −D⁻¹(L+U), c = D⁻¹b.
 * Остановка: ‖xᵏ⁺¹ − xᵏ‖ ≤ ε(1 − q)/q при q = ‖B‖ < 1, иначе ‖xᵏ⁺¹ − xᵏ‖ ≤ ε.
 */
export function iterate(A: Mat, b: Vec, method: 'jacobi' | 'seidel', eps = 1e-6, maxIt = 1000, x0?: Vec): IterResult {
  const n = validateSystem(A, b);
  if (!(eps > 0)) throw new CalcError('Точность должна быть положительной');
  A.forEach((r, i) => { if (Math.abs(r[i]) < TINY) throw new CalcError(`Диагональный элемент a[${i + 1},${i + 1}] равен нулю`); });
  const B = A.map((r, i) => r.map((v, j) => (i === j ? 0 : -v / r[i])));
  const c = b.map((v, i) => v / A[i][i]);
  const q = normM(B);
  const dominant = A.every((r, i) => Math.abs(r[i]) > r.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0));
  const tol = q < 1 ? eps * (1 - q) / q : eps;
  let x = x0 ? x0.slice() : new Array(n).fill(0);
  const rows: IterRow[] = [{ k: 0, x: x.slice(), d: NaN }];
  let ok = false, diverged = false;
  for (let k = 1; k <= maxIt; k++) {
    const nx = method === 'jacobi' ? new Array(n).fill(0) : x.slice();
    for (let i = 0; i < n; i++) {
      let s = c[i];
      for (let j = 0; j < n; j++) if (j !== i) s += B[i][j] * (method === 'seidel' ? nx[j] : x[j]);
      nx[i] = s;
    }
    const d = norm(nx.map((v, i) => v - x[i]));
    x = nx;
    rows.push({ k, x: x.slice(), d });
    if (!Number.isFinite(d) || d > 1e60) { diverged = true; break; }
    if (d <= tol) { ok = true; break; }
  }
  // априорная оценка: k ≥ ln(ε(1−q)/‖x¹−x⁰‖)/ln q
  let aprioriK: number | null = null;
  if (q < 1 && q > 0 && rows.length > 1 && rows[1].d > 0) aprioriK = Math.ceil(Math.log(eps * (1 - q) / rows[1].d) / Math.log(q));
  return { x, rows, ok, diverged, q, dominant, aprioriK, res: norm(residual(A, x, b)), method };
}
