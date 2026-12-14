/** Интерфейс NumKit: навигация, чтение и проверка полей, протоколы решений, графики */
import * as K from '../core';
import { SvgChart, COLORS } from './chart';

// ================================================================== утилиты
const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const digits = () => +($('prec') as unknown as HTMLSelectElement).value;
const fmt = (x: number | undefined | null): string => {
  if (x === undefined || x === null || Number.isNaN(x)) return '—';
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a < 1e-4 || a >= 1e7) return pow10(x.toExponential(Math.min(digits() - 1, 3)));
  return String(+x.toPrecision(digits()));
};
const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
/** 1.23e-5 → 1.23·10⁻⁵ */
function pow10(s: string) {
  const [m, e] = s.split('e');
  const ee = String(+e);
  return ee === '0' ? m : `${m}·10${ee.split('').map(c => SUP[c]).join('')}`;
}
const sci = (x: number) => (Number.isFinite(x) ? (x === 0 ? '0' : pow10(x.toExponential(2))) : '—');
const low = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
const ix = (i: number) => String(i).split('').map(d => low[+d]).join('');
const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

class InputErr extends Error {}
function fail(id: string, msg: string): never {
  const el = $(id); el.classList.add('invalid'); el.focus();
  throw new InputErr(msg);
}
function caption(id: string) {
  const s = $(id).closest('label')?.querySelector('span');
  return s ? s.textContent!.trim() : id;
}
function num(id: string, o: { int?: boolean; min?: number; gt?: number; optional?: boolean } = {}): number {
  const el = $(id); el.classList.remove('invalid');
  if (!el.value.trim()) { if (o.optional) return NaN; fail(id, `Заполните поле «${caption(id)}»`); }
  let v: number;
  try { v = K.parseNumber(el.value); } catch (e) { fail(id, `«${caption(id)}»: значение «${el.value}» ${(e as Error).message}`); }
  if (o.int && !Number.isInteger(v)) fail(id, `«${caption(id)}» должно быть целым`);
  if (o.min !== undefined && v < o.min) fail(id, `«${caption(id)}» должно быть не меньше ${o.min}`);
  if (o.gt !== undefined && !(v > o.gt)) fail(id, `«${caption(id)}» должно быть больше ${o.gt}`);
  return v;
}
function nums(id: string, min = 1): number[] {
  const el = $(id); el.classList.remove('invalid');
  let v: number[];
  try { v = K.parseList(el.value); } catch (e) { fail(id, `«${caption(id)}»: ${(e as Error).message}`); }
  if (v.length < min) fail(id, `«${caption(id)}»: нужно не меньше ${min} чисел`);
  return v;
}
function f1(id: string, optional = false): K.Fn1 | null {
  const el = $(id); el.classList.remove('invalid');
  if (!el.value.trim()) { if (optional) return null; fail(id, `Введите функцию в поле «${caption(id)}»`); }
  try { return K.fn1(el.value); } catch (e) { fail(id, `Ошибка в формуле «${el.value}»: ${(e as Error).message}`); }
}
function guard(prefix: string, fn: () => void) {
  return () => {
    const m = $(prefix + '-msg');
    m.className = 'msg'; m.textContent = '';
    try { fn(); }
    catch (e) {
      m.textContent = (e instanceof InputErr || e instanceof K.CalcError ? '' : 'Внутренняя ошибка: ') + (e as Error).message;
      m.classList.add('show');
      if (!(e instanceof InputErr || e instanceof K.CalcError)) console.error(e);
    }
  };
}
function info(prefix: string, text: string) { const m = $(prefix + '-msg'); m.textContent = text; m.className = 'msg show info'; }

// --- HTML-блоки протокола
const table = (head: string[], rows: (string | number)[][], mark?: (i: number) => boolean) =>
  `<div class="tw"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map((r, i) => `<tr${mark && mark(i) ? ' class="mark"' : ''}>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const kv = (pairs: [string, string][]) => `<div class="kv">${pairs.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('')}</div>`;
const mat = (M: number[][], cap: string, o: { sep?: number; pv?: [number, number] } = {}) =>
  `<figure><figcaption>${cap}</figcaption><table class="mat">${M.map((r, i) => `<tr>${r.map((v, j) =>
    `<td class="${j === o.sep ? 'sep' : ''}${o.pv && o.pv[0] === i && o.pv[1] === j ? ' pv' : ''}">${fmt(v)}</td>`).join('')}</tr>`).join('')}</table></figure>`;
const tag = (ok: boolean, yes: string, no: string, warn = false) => `<span class="tag ${ok ? 'ok' : warn ? 'warn' : 'bad'}">${ok ? yes : no}</span>`;
const fold = (title: string, body: string, open = false) => `<details${open ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
function frac(x: number): string {
  if (Math.abs(x) < 1e-12) return '0';
  for (let q = 1; q <= 5000; q++) { const p = Math.round(x * q); if (Math.abs(p / q - x) < 1e-9 * Math.max(1, Math.abs(x))) return q === 1 ? String(p) : `${p}/${q}`; }
  return fmt(x);
}

// ================================================================== навигация, тема, экспорт
function show(hash: string) {
  const id = (hash || '#lin').slice(1);
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === id));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
}
window.addEventListener('hashchange', () => show(location.hash));
show(location.hash);
const setTheme = (t: string) => { document.documentElement.dataset.theme = t; $('theme').textContent = t === 'dark' ? '◑ Светлая тема' : '◐ Тёмная тема'; try { localStorage.setItem('numkit-theme', t); } catch { /* нет хранилища */ } };
try { setTheme(localStorage.getItem('numkit-theme') || 'light'); } catch { setTheme('light'); }
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
document.querySelectorAll('.page').forEach(p => {
  const res = p.querySelector('.res') as HTMLElement;
  (p.querySelector('.copy') as HTMLElement).onclick = () => { navigator.clipboard?.writeText(res.innerText); };
  (p.querySelector('.save') as HTMLElement).onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([(p.querySelector('h1')!.textContent || '') + '\n\n' + res.innerText], { type: 'text/plain;charset=utf-8' }));
    a.download = `numkit-${p.id}.txt`; a.click();
  };
});
document.addEventListener('input', e => (e.target as HTMLElement).classList?.remove('invalid'));
$('prec').addEventListener('change', () => (document.querySelector('.page.on .go') as HTMLElement)?.click());

const charts = {
  lin: new SvgChart($('lin-chart')), nl: new SvgChart($('nl-chart')), ap: new SvgChart($('ap-chart')),
  int: new SvgChart($('in-chart')), d1: new SvgChart($('df-chart')), d2: new SvgChart($('df-chart2'))
};

// ================================================================== 01 СЛАУ
function readSystem(): { A: number[][]; b: number[] } {
  const lines = $('lin-M').value.split('\n').map(s => s.trim()).filter(Boolean);
  if (!lines.length) fail('lin-M', 'Введите расширенную матрицу системы');
  const rows = lines.map((l, i) => {
    try { return K.parseList(l.replace('|', ' ')); } catch (e) { fail('lin-M', `Строка ${i + 1}: ${(e as Error).message}`); }
  });
  const n = rows.length;
  rows.forEach((r, i) => { if (r.length !== n + 1) fail('lin-M', `Строка ${i + 1}: ожидается ${n + 1} чисел (${n} коэффициентов и свободный член), а введено ${r.length}`); });
  return { A: rows.map(r => r.slice(0, n)), b: rows.map(r => r[n]) };
}
const linMethod = () => ($('lin-method') as unknown as HTMLSelectElement).value;
const syncLin = () => document.querySelectorAll<HTMLElement>('.iter-only').forEach(e => { e.style.display = ['ja', 'se', 'cmp'].includes(linMethod()) ? '' : 'none'; });
$('lin-method').addEventListener('change', () => { syncLin(); $('lin-go').click(); });
syncLin();

$('lin-go').onclick = guard('lin', () => {
  const { A, b } = readSystem();
  const n = A.length, m = linMethod();
  const xs = (x: number[]) => kv(x.map((v, i) => [`x${ix(i + 1)}`, fmt(v)]));
  let h = '';
  const ch = charts.lin;
  if (m === 'gc' || m === 'gr') {
    const r = K.gauss(A, b, m === 'gc' ? 'column' : 'row');
    h += `<h3>Решение</h3>${xs(r.x)}` + kv([['det A', fmt(r.det)], ['‖Ax − b‖∞', sci(r.res) + ' ' + tag(r.res < 1e-9, 'верно', 'проверьте')]]);
    h += fold(`Прямой ход: выбор главного элемента по ${m === 'gc' ? 'столбцу' : 'строке'}`, '<div class="mats">' + r.steps.map(s =>
      mat(s.M, s.k ? `Шаг ${s.k}: ведущий ${fmt(s.pivot)}${s.note ? ', ' + s.note : ''}${m === 'gr' ? '<br>порядок: ' + s.perm.map(p => 'x' + ix(p + 1)).join(' ') : ''}` : 'Исходная [A | b]',
        { sep: n, pv: s.k ? [s.k - 1, s.k - 1] : undefined })).join('') + '</div>', true);
    ch.reset('Компоненты решения', 'i', 'xᵢ').add({ kind: 'line', pts: r.x.map((v, i) => [i + 1, v]), color: COLORS[0], dash: '3 3', width: 1 })
      .add({ kind: 'dots', pts: r.x.map((v, i) => [i + 1, v]), color: COLORS[0], label: 'xᵢ', r: 5 }).fit(0.5, n + 0.5).render();
  } else if (m === 'el') {
    const r = K.elementary(A, b);
    h += `<h3>Решение</h3>${xs(r.x!)}` + kv([['det A', fmt(r.det)], ['‖Ax − b‖∞', sci(r.res!)], ['max|A·A⁻¹ − E|', sci(r.check) + ' ' + tag(r.check < 1e-9, 'обратная верна', 'ошибка')]]);
    h += '<h3>Обратная матрица A⁻¹ = U⁻¹·G</h3><div class="mats">' + mat(r.inv, '') + '</div>';
    h += fold('Элементарные нижние треугольные матрицы Lₖ (и перестановки Pₖ)', '<div class="mats">' + r.steps.map(s =>
      (s.P ? mat(s.P, `P${ix(s.k)}`) : '') + mat(s.L, `L${ix(s.k)}`) + mat(s.A, `L${ix(s.k)}${s.P ? 'P' + ix(s.k) : ''}·…·A`)).join('') + '</div>', true);
    h += fold('Разложение P·A = L·U и матрица G = Lₙ₋₁Pₙ₋₁…L₁P₁', '<div class="mats">' + mat(r.Pfull, 'P') + mat(r.Lfull, 'L') + mat(r.U, 'U') + mat(r.G, 'G') + mat(r.y!.map(v => [v]), 'y = G·b') + '</div>');
    ch.reset('Компоненты решения', 'i', 'xᵢ').add({ kind: 'dots', pts: r.x!.map((v, i) => [i + 1, v]), color: COLORS[2], label: 'xᵢ', r: 5 }).fit(0.5, n + 0.5).render();
  } else {
    const eps = num('lin-eps', { gt: 0 }), max = num('lin-max', { int: true, min: 1 });
    let x0: number[] | undefined;
    if ($('lin-x0').value.trim()) { x0 = nums('lin-x0'); if (x0.length !== n) fail('lin-x0', `Начальное приближение должно содержать ${n} чисел`); }
    const J = K.iterate(A, b, 'jacobi', eps, max, x0), S = K.iterate(A, b, 'seidel', eps, max, x0);
    const main = m === 'se' ? S : J;
    const list = m === 'cmp' ? [J, S] : [main];
    h += kv([['Диагональное преобладание', tag(main.dominant, 'есть', 'нет', true)], ['q = ‖B‖∞', fmt(main.q) + ' ' + tag(main.q < 1, 'q < 1 — сходится', 'q ≥ 1 — сходимость не гарантирована', true)],
      ['Априорная оценка (Якоби)', J.aprioriK !== null ? `k ≥ ${J.aprioriK}` : '—']]);
    for (const r of list) {
      const name = r.method === 'jacobi' ? 'Якоби' : 'Зейделя';
      h += `<h3>Метод ${name}</h3>`;
      h += r.ok ? xs(r.x) + kv([['Итераций', String(r.rows.length - 1)], ['‖Ax − b‖∞', sci(r.res)]])
        : `<div class="formula">${r.diverged ? 'Процесс расходится.' : `Точность не достигнута за ${max} итераций.`} Переставьте уравнения так, чтобы модуль диагонального элемента превосходил сумму модулей остальных в строке.</div>`;
      const rows = r.rows.length > 120 ? [...r.rows.slice(0, 60), ...r.rows.slice(-60)] : r.rows;
      h += fold(`Итерации метода ${name}`, table(['k', ...A.map((_, i) => `x${ix(i + 1)}`), '‖xᵏ − xᵏ⁻¹‖'], rows.map(q => [q.k, ...q.x.map(fmt), q.k ? sci(q.d) : '—'])), m !== 'cmp');
    }
    ch.reset('Сходимость: lg ‖xᵏ − xᵏ⁻¹‖', 'k', 'lg Δ');
    [[J, COLORS[1], 'Якоби'], [S, COLORS[0], 'Зейдель']].forEach(([r, c, l]) => {
      const pts = (r as K.IterResult).rows.filter(q => q.d > 0).map(q => [q.k, Math.log10(q.d)] as [number, number]);
      ch.add({ kind: 'line', pts, color: c as string, label: l as string }).add({ kind: 'dots', pts, color: c as string, r: 2.5 });
    });
    ch.add({ kind: 'line', pts: [[0, Math.log10(eps)], [Math.max(J.rows.length, S.rows.length), Math.log10(eps)]], color: COLORS[3], dash: '6 4', label: 'lg ε', width: 1.4 });
    ch.fit().render();
  }
  $('lin-res').innerHTML = h;
});

// ================================================================== 02 Нелинейные
let nlMode = 'eq';
document.querySelectorAll<HTMLButtonElement>('#nl .switch button').forEach(bt => bt.onclick = () => {
  nlMode = bt.dataset.mode!;
  document.querySelectorAll('#nl .switch button').forEach(x => x.classList.toggle('on', x === bt));
  $('nl-eq').hidden = nlMode !== 'eq'; $('nl-sys').hidden = nlMode !== 'sys';
});
$('nl-go').onclick = guard('nl', () => (nlMode === 'eq' ? solveEq() : solveSys()));

function solveEq() {
  const f = f1('nl-f')!;
  const a = num('nl-a'), b = num('nl-b');
  if (!(a < b)) fail('nl-b', 'Правая граница b должна быть больше a');
  const N = num('nl-N', { int: true, min: 1 }), len = num('nl-len', { gt: 0 }), eps = num('nl-eps', { gt: 0 });
  const phi = f1('nl-phi', true) ?? undefined;
  const sep = K.separate(f, a, b, N);
  const ch = charts.nl.reset(`f(x) = ${f.src}`, 'x', 'f(x)');
  let h = fold(`Табулирование: h = ${fmt(sep.h)}`, table(['x', 'f(x)'], sep.grid.map(([x, y]) => [fmt(x), fmt(y)]),
    i => sep.brackets.some(q => q.a === sep.grid[i][0])));
  if (!sep.brackets.length) {
    $('nl-res').innerHTML = `<div class="formula">Смена знака не найдена: на [${fmt(a)}; ${fmt(b)}] корней нет либо N слишком мало.</div>` + h;
    ch.add({ kind: 'fn', f, color: COLORS[0], label: 'f(x)' }).fit(a, b).render();
    return;
  }
  const sum: (string | number)[][] = [], roots: number[] = [];
  let det = '';
  sep.brackets.forEach((q, i) => {
    det += `<h3>Корень ${i + 1}: отрезок [${fmt(q.a)}; ${fmt(q.b)}]</h3>`;
    if (q.a === q.b) { roots.push(q.a); sum.push([i + 1, `[${fmt(q.a)}; ${fmt(q.b)}]`, '—', fmt(q.a), '—', fmt(q.a), '—']); return; }
    const bis = K.bisection(f, q.a, q.b, len);
    det += fold(`Половинное деление: ${bis.rows.length} шагов → [${fmt(bis.a)}; ${fmt(bis.b)}]`,
      table(['k', 'c = (a+b)/2', 'f(c)', 'новый a', 'новый b', 'b − a'], bis.rows.map(r => [r.k, fmt(r.c), fmt(r.fc), fmt(r.a), fmt(r.b), fmt(r.len)])));
    const nw = K.newton(f, bis.a, bis.b, eps);
    det += fold(`Метод Ньютона: x₀ = ${fmt(nw.x0)} (${nw.why}), итераций ${nw.rows.length}`,
      table(['k', 'f(xₖ₋₁)', 'f′(xₖ₋₁)', 'xₖ', '|xₖ − xₖ₋₁|'], nw.rows.map(r => [r.k, fmt(r.fx), fmt(r.dfx), fmt(r.x), sci(r.dx)])), i === 0);
    let si: ReturnType<typeof K.simpleIteration> | null = null;
    try {
      si = K.simpleIteration(f, bis.a, bis.b, eps, phi);
      det += fold(`Простая итерация: q = ${fmt(si.q)}, итераций ${si.rows.length}`,
        `<div class="formula">${esc(si.descr)}</div>` + table(['k', 'xₖ = φ(xₖ₋₁)', '|xₖ − xₖ₋₁|'], si.rows.map(r => [r.k, fmt(r.x), sci(r.dx)])), i === 0);
    } catch (e) { det += `<div class="formula">Простая итерация: ${esc((e as Error).message)}</div>`; }
    roots.push(nw.root);
    sum.push([i + 1, `[${fmt(q.a)}; ${fmt(q.b)}]`, `[${fmt(bis.a)}; ${fmt(bis.b)}]`, fmt(nw.root), nw.rows.length, si ? fmt(si.root) : '—', si ? si.rows.length : '—']);
    ch.add({ kind: 'vline', x: q.a, color: COLORS[3] }).add({ kind: 'vline', x: q.b, color: COLORS[3] });
  });
  h = `<h3>Найдено корней: ${roots.length}</h3>` + table(['№', 'Отделён', 'После деления', 'Ньютон', 'ит.', 'Простая итерация', 'ит.'], sum) + h + det;
  $('nl-res').innerHTML = h;
  ch.add({ kind: 'fn', f, color: COLORS[0], label: 'f(x)' }).add({ kind: 'dots', pts: roots.map(r => [r, 0]), color: COLORS[1], label: 'корни', r: 5 })
    .add({ kind: 'line', pts: [], color: COLORS[3], dash: '4 3', label: 'отрезки отделения' }).fit(a, b).render();
}

function solveSys() {
  const eqs = $('nl-F').value.split('\n').map(s => s.trim()).filter(Boolean);
  const vars = $('nl-vars').value.trim().split(/[\s,;]+/).filter(Boolean);
  if (!vars.length) fail('nl-vars', 'Перечислите неизвестные через пробел');
  if (eqs.length !== vars.length) fail('nl-F', `Уравнений ${eqs.length}, неизвестных ${vars.length} — их должно быть поровну`);
  const F = eqs.map((s, i) => { try { return K.fnN(s, vars); } catch (e) { fail('nl-F', `Уравнение ${i + 1}: ${(e as Error).message}`); } });
  const x0 = nums('nl-x0', vars.length);
  if (x0.length !== vars.length) fail('nl-x0', `Нужно ${vars.length} числа начального приближения`);
  const eps = num('nl-seps', { gt: 0 });
  const r = K.newtonSystem(F, x0, eps);
  let h = `<h3>Решение ${r.ok ? '' : tag(false, '', 'точность не достигнута')}</h3>` + kv(vars.map((v, i) => [v, fmt(r.x[i])]));
  h += kv([['Итераций', String(r.rows.length - 1)], ['‖F(x*)‖∞', sci(K.norm(F.map(f => f(r.x))))]]);
  h += fold('Матрица Якоби в начальной точке (частные производные — численно)', '<div class="mats">' + mat(r.J0, `J(x⁽⁰⁾)`) + '</div>');
  h += fold('Итерации: J(xᵏ)·Δx = −F(xᵏ), xᵏ⁺¹ = xᵏ + Δx', table(['k', ...vars, ...eqs.map((_, i) => `f${ix(i + 1)}`), '‖Δx‖'],
    r.rows.map(q => [q.k, ...q.x.map(fmt), ...q.F.map(sci), q.k ? sci(q.dx) : '—'])), true);
  $('nl-res').innerHTML = h;
  const ch = charts.nl;
  if (vars.length === 2) {
    ch.reset('Линии fᵢ(x, y) = 0 и итерации Ньютона', vars[0], vars[1]);
    F.forEach((f, i) => ch.add({ kind: 'implicit', F: (x, y) => f([x, y]), color: COLORS[i], label: eqs[i] }));
    const path = r.rows.map(q => q.x as [number, number]);
    ch.add({ kind: 'line', pts: path, color: COLORS[3], dash: '5 3', width: 1.5, label: 'итерации' }).add({ kind: 'dots', pts: path, color: COLORS[3], r: 3 })
      .add({ kind: 'dots', pts: [r.x as [number, number]], color: COLORS[1], r: 6, label: 'решение' });
    const span = Math.max(1.5, ...path.map(p => Math.abs(p[0] - r.x[0]) * 1.4), ...path.map(p => Math.abs(p[1] - r.x[1]) * 1.4 * 1.6));
    ch.view(r.x[0] - span, r.x[0] + span, r.x[1] - span / 1.6, r.x[1] + span / 1.6).render();
  } else {
    const pts = r.rows.filter(q => q.dx > 0).map(q => [q.k, Math.log10(q.dx)] as [number, number]);
    ch.reset('Сходимость метода Ньютона', 'k', 'lg ‖Δx‖').add({ kind: 'line', pts, color: COLORS[0], label: 'lg ‖Δx‖' }).add({ kind: 'dots', pts, color: COLORS[0] }).fit().render();
  }
}

// ================================================================== 03 Аппроксимация
function readTable(): { x: number[]; y: number[] } {
  const lines = $('ap-T').value.split('\n').map(s => s.trim()).filter(Boolean);
  const x: number[] = [], y: number[] = [];
  lines.forEach((l, i) => {
    let p: number[];
    try { p = K.parseList(l); } catch (e) { fail('ap-T', `Строка ${i + 1}: ${(e as Error).message}`); }
    if (p.length !== 2) fail('ap-T', `Строка ${i + 1}: нужно два числа «x y», а введено ${p.length}`);
    x.push(p[0]); y.push(p[1]);
  });
  if (x.length < 2) fail('ap-T', 'Нужно не меньше двух строк таблицы');
  if (new Set(x).size !== x.length) fail('ap-T', 'Значения x в таблице повторяются');
  return { x, y };
}
$('ap-bc').addEventListener('change', () => { (document.querySelector('#ap .bc') as HTMLElement).style.visibility = ($('ap-bc') as unknown as HTMLSelectElement).value === 'clamped' ? '' : 'hidden'; });
(document.querySelector('#ap .bc') as HTMLElement).style.visibility = 'hidden';
$('ap-genbtn').onclick = guard('ap', () => {
  const f = f1('ap-gen')!;
  const xs = $('ap-T').value.split('\n').map(s => s.trim()).filter(Boolean).map((l, i) => { try { return K.parseList(l)[0]; } catch { fail('ap-T', `Строка ${i + 1}: не число`); } });
  if (!xs.length) fail('ap-T', 'Сначала введите значения x (по одному в строке)');
  $('ap-T').value = xs.map(x => `${x}  ${+f(x).toPrecision(10)}`).join('\n');
});
$('ap-go').onclick = guard('ap', () => {
  const { x, y } = readTable();
  const xs = num('ap-x', { optional: true });
  const tf = f1('ap-true', true);
  const use = { n: $('ap-n').checked, l: $('ap-l').checked, s: $('ap-s').checked, q: $('ap-q').checked, e: $('ap-e').checked };
  if (!Object.values(use).some(Boolean)) throw new InputErr('Выберите хотя бы один метод');
  const lo = Math.min(...x), hi = Math.max(...x), pad = (hi - lo) * 0.05;
  const ch = charts.ap.reset('Аппроксимация таблицы', 'x', 'y');
  if (tf) ch.add({ kind: 'fn', f: tf, color: '#94a3b8', dash: '6 4', width: 1.4, label: 'исходная функция' });
  const at: (string | number)[][] = [];
  const point = (name: string, f: (t: number) => number) => { if (!Number.isNaN(xs)) at.push([name, fmt(f(xs)), tf ? sci(Math.abs(tf(xs) - f(xs))) : '—']); };
  let h = '';
  if (use.n) {
    const r = K.newtonPoly(x, y);
    ch.add({ kind: 'fn', f: r.value, color: COLORS[1], label: `Ньютон, степень ${x.length - 1}` }); point('Многочлен Ньютона', r.value);
    h += `<h3>Интерполяционный многочлен Ньютона</h3><div class="formula">N(x) = ${esc(r.form)}</div><div class="formula">N(x) = ${esc(r.power)}</div>` +
      fold('Разделённые разности', table(['i', 'xᵢ', 'yᵢ', ...r.dd.slice(1).map((_, k) => `порядок ${k + 1}`)], x.map((t, i) => [i, fmt(t), ...r.dd.map(c => (c[i] !== undefined ? fmt(c[i]) : ''))])));
  }
  if (use.l) {
    const r = K.piecewiseLinear(x, y);
    ch.add({ kind: 'fn', f: r.value, color: COLORS[3], label: 'кусочно-линейная', from: lo, to: hi }); point('Кусочно-линейная', r.value);
    h += '<h3>Кусочно-линейная интерполяция: y = kᵢx + bᵢ</h3>' + fold('Коэффициенты на отрезках', table(['отрезок', 'kᵢ', 'bᵢ'], r.k.map((k, i) => [`[${fmt(r.x[i])}; ${fmt(r.x[i + 1])}]`, fmt(k), fmt(r.b[i])])));
  }
  if (use.s) {
    const bc = ($('ap-bc') as unknown as HTMLSelectElement).value as 'natural' | 'clamped';
    let s0 = 0, sn = 0;
    if (bc === 'clamped') { const d = nums('ap-d', 2); if (d.length !== 2) fail('ap-d', 'Введите два числа: S′(x₀); S′(xₙ)'); [s0, sn] = d; }
    const r = K.cubicSpline(x, y, bc, s0, sn);
    ch.add({ kind: 'fn', f: r.value, color: COLORS[2], label: 'кубический сплайн', from: lo, to: hi }); point('Кубический сплайн', r.value);
    h += `<h3>Кубический сплайн (${bc === 'natural' ? 'S″(x₀) = S″(xₙ) = 0' : `S′(x₀) = ${fmt(s0)}, S′(xₙ) = ${fmt(sn)}`})</h3><div class="formula">Sᵢ(x) = aᵢ + bᵢ(x − xᵢ) + cᵢ(x − xᵢ)² + dᵢ(x − xᵢ)³; cᵢ найдены прогонкой</div>` +
      fold('Коэффициенты сплайна', table(['i', 'отрезок', 'aᵢ', 'bᵢ', 'cᵢ', 'dᵢ'], r.seg.map((s, i) => [i, `[${fmt(s.x0)}; ${fmt(s.x1)}]`, fmt(s.a), fmt(s.b), fmt(s.c), fmt(s.d)])), true) +
      fold('Прогоночные коэффициенты', table(['i', 'Pᵢ', 'Qᵢ'], r.P.map((p, i) => [i, fmt(p), fmt(r.Q[i])])));
  }
  if (use.q) {
    const m = num('ap-m', { int: true, min: 0 });
    if (m >= x.length) fail('ap-m', `Степень должна быть меньше числа точек (${x.length})`);
    const r = K.leastSquares(x, y, m);
    ch.add({ kind: 'fn', f: r.value, color: COLORS[4], label: `МНК, степень ${m}` }); point(`МНК (степень ${m})`, r.value);
    h += `<h3>Метод наименьших квадратов: многочлен степени ${m}</h3><div class="formula">P(x) = ${esc(r.str)}</div>` +
      kv([['Σ(yᵢ − P(xᵢ))²', sci(r.S)], ['δ = √(S/(n − m − 1))', fmt(r.delta)]]) +
      fold('Нормальная система и отклонения', '<div class="mats">' + mat(r.G.map((row, i) => [...row, r.r[i]]), 'Нормальная система', { sep: m + 1 }) + '</div>' +
        table(['xᵢ', 'yᵢ', 'P(xᵢ)', 'εᵢ'], x.map((t, i) => [fmt(t), fmt(y[i]), fmt(r.value(t)), sci(r.e[i])])));
  }
  if (use.e) {
    const r = K.expFit(x, y);
    ch.add({ kind: 'fn', f: r.value, color: COLORS[5], label: 'y = a·e^(bx)' }); point('Показательная', r.value);
    h += `<h3>МНК: показательная зависимость (через ln y = ln a + b·x)</h3><div class="formula">y = ${fmt(r.a)}·e^(${fmt(r.b)}·x)</div>` + kv([['Σ(yᵢ − yᵢ*)²', sci(r.S)]]);
  }
  if (at.length) h = `<h3>Значения в точке x* = ${fmt(xs)}${tf ? ` (исходная функция: ${fmt(tf(xs))})` : ''}</h3>` + table(['метод', 'значение', 'отклонение'], at) + h;
  $('ap-res').innerHTML = h;
  ch.add({ kind: 'dots', pts: x.map((t, i) => [t, y[i]]), color: '#0f172a', label: 'узлы', r: 4 });
  if (!Number.isNaN(xs)) ch.add({ kind: 'vline', x: xs, color: '#94a3b8' });
  ch.fit(Math.min(lo, xs || lo) - pad, Math.max(hi, xs || hi) + pad);
  const ymin = Math.min(...y), ymax = Math.max(...y), dy = (ymax - ymin) || 1;
  ch.view(Math.min(lo, xs || lo) - pad, Math.max(hi, xs || hi) + pad, ymin - 0.6 * dy, ymax + 0.6 * dy).render();
});

// ================================================================== 04 Интегрирование
$('in-rule').addEventListener('change', () => $('in-go').click());
$('in-go').onclick = guard('in', () => {
  const f = f1('in-f')!;
  const a = num('in-a'), b = num('in-b');
  if (a === b) fail('in-b', 'Пределы интегрирования совпадают');
  const n = num('in-n', { int: true, min: 1 });
  const rules = Array.from(document.querySelectorAll<HTMLInputElement>('#int [data-r]:checked')).map(c => c.dataset.r as K.Rule);
  if (!rules.length) throw new InputErr('Отметьте хотя бы одну формулу');
  if (rules.includes('simpson') && n % 2) fail('in-n', 'Для формулы Симпсона число шагов n должно быть чётным');
  const sel = ($('in-rule') as unknown as HTMLSelectElement).value as K.Rule;
  if (sel === 'simpson' && n % 2) fail('in-n', 'Для формулы Симпсона число шагов n должно быть чётным');
  const eps = num('in-eps', { optional: true, gt: 0 });
  const res = rules.map(r => K.integrate(f, a, b, n, r));
  const d = K.integrate(f, a, b, n, sel);
  let h = kv([['Интеграл', `∫ ${esc(f.src)} dx на [${fmt(a)}; ${fmt(b)}]`], ['Шаг', `h = ${fmt(d.h)}, n = ${n}`], ['Контрольное значение', `${fmt(d.exact)} (Гаусс–Лежандр, 5 узлов × 400)`]]);
  h += table(['Формула', 'p', 'I(h)', 'I(h/2)', 'R по Рунге', 'Факт. ошибка I(h/2)', 'I(h/2) + R'],
    res.map(r => [r.title, r.p, fmt(r.Ih), fmt(r.Ih2), sci(r.R), sci(r.err), fmt(r.Irich)]));
  h += `<h3>Погрешность на частичных отрезках — формула ${sel === 'simpson' ? 'Симпсона' : K.RULES[sel].title.toLowerCase()}</h3><div class="formula">Rᵢ = (Iᵢ(h/2) − Iᵢ(h)) / (2^${d.p} − 1)</div>` +
    table(['i', '[xᵢ; xᵢ₊₁]', 'Iᵢ(h)', 'Iᵢ(h/2)', 'Rᵢ', 'факт.'], [...d.parts.map(p => [p.i, `[${fmt(p.a)}; ${fmt(p.b)}]`, fmt(p.Ih), fmt(p.Ih2), sci(p.R), sci(p.err)]),
      ['Σ', '', fmt(d.Ih), fmt(d.Ih2), sci(d.R), sci(d.err)]], i => i === d.parts.length);
  if (!Number.isNaN(eps)) {
    const u = K.untilEps(f, a, b, eps, sel);
    h += fold(`Двойной пересчёт до |R| < ${eps}`, table(['n', 'Iₙ', 'R'], u.log.map(l => [l.n, fmt(l.I), sci(l.R)]), i => i === u.log.length - 1) +
      `<div class="formula">${u.ok ? `Точность достигнута при n = ${u.n}: I ≈ ${fmt(u.I)}` : 'Точность не достигнута'}</div>`, true);
  }
  $('in-res').innerHTML = h;
  // график с разбиением
  const ch = charts.int.reset(`f(x) = ${f.src} — ${K.RULES[sel].title.toLowerCase()}`, 'x', 'f(x)');
  if (n <= 300) {
    const polys: [number, number][][] = [];
    const H = (b - a) / n, span = K.RULES[sel].span;
    for (let i = 0; i < n; i += span) {
      const x0 = a + i * H, x1 = a + (i + span) * H;
      if (sel === 'left' || sel === 'right' || sel === 'middle') { const yv = f(sel === 'left' ? x0 : sel === 'right' ? x1 : (x0 + x1) / 2); polys.push([[x0, 0], [x0, yv], [x1, yv], [x1, 0]]); }
      else if (sel === 'trapezoid') polys.push([[x0, 0], [x0, f(x0)], [x1, f(x1)], [x1, 0]]);
      else {
        const xm = (x0 + x1) / 2, y0 = f(x0), ym = f(xm), y1 = f(x1);
        const P = (t: number) => y0 * (t - xm) * (t - x1) / ((x0 - xm) * (x0 - x1)) + ym * (t - x0) * (t - x1) / ((xm - x0) * (xm - x1)) + y1 * (t - x0) * (t - xm) / ((x1 - x0) * (x1 - xm));
        polys.push([[x0, 0], ...Array.from({ length: 17 }, (_, k) => { const t = x0 + (x1 - x0) * k / 16; return [t, P(t)] as [number, number]; }), [x1, 0]]);
      }
    }
    ch.add({ kind: 'poly', polys, color: COLORS[0], label: K.RULES[sel].title });
  }
  const lo = Math.min(a, b), hi = Math.max(a, b), pd = (hi - lo) * 0.08;
  ch.add({ kind: 'fn', f, color: COLORS[1], label: 'f(x)' }).fit(lo - pd, hi + pd).render();
});

// ================================================================== 05 Дифференцирование
let dfSrc = 'fn';
document.querySelectorAll<HTMLButtonElement>('#dif .switch button').forEach(bt => bt.onclick = () => {
  dfSrc = bt.dataset.src!;
  document.querySelectorAll('#dif .switch button').forEach(x => x.classList.toggle('on', x === bt));
  syncDf();
});
function syncDf() {
  const kind = ($('df-kind') as unknown as HTMLSelectElement).value;
  document.querySelectorAll<HTMLElement>('#dif .tpl').forEach(e => { e.style.visibility = kind === 'u' ? 'hidden' : ''; });
  (document.querySelector('#dif .lst') as HTMLElement).hidden = kind !== 'u';
  (document.querySelector('#dif .tab') as HTMLElement).hidden = dfSrc !== 'tab';
  $('df-fw').hidden = dfSrc !== 'fn';
  (document.querySelector('#dif .fnonly') as HTMLElement).hidden = dfSrc !== 'fn';
  $('df-chart2').style.display = dfSrc === 'fn' ? '' : 'none';
}
$('df-kind').addEventListener('change', syncDf);
syncDf();

$('df-go').onclick = guard('df', () => {
  const xs = num('df-x'), k = num('df-k', { int: true, min: 1 });
  const kind = ($('df-kind') as unknown as HTMLSelectElement).value;
  let nodes: number[], h = NaN, offs: number[] = [];
  if (kind === 'u') nodes = nums('df-nodes', 2);
  else {
    const m = num('df-m', { int: true, min: 2 }); h = num('df-h', { gt: 0 });
    offs = Array.from({ length: m }, (_, i) => (kind === 'c' ? i - (m - 1) / 2 : kind === 'r' ? i : i - m + 1));
    nodes = offs.map(o => xs + o * h);
  }
  if (nodes.length <= k) throw new InputErr(`Для производной порядка ${k} нужно хотя бы ${k + 1} узлов (сейчас ${nodes.length})`);
  let values: number[], f: K.Fn1 | null = null;
  if (dfSrc === 'fn') { f = f1('df-f')!; values = nodes.map(f); if (values.some(v => !Number.isFinite(v))) throw new InputErr('Функция не определена в одном из узлов'); }
  else { values = nums('df-vals'); if (values.length !== nodes.length) fail('df-vals', `Нужно ${nodes.length} значений — для узлов ${nodes.map(fmt).join('; ')}`); }
  const r = K.differentiate(nodes, xs, k, values);
  const exactF = dfSrc === 'fn' ? f1('df-exact', true) : null;
  const exact = f ? (exactF ? exactF(xs) : K.reference(f, xs, k)) : NaN;
  const dn = k === 1 ? 'f′' : k === 2 ? 'f″' : `f⁽${k}⁾`;
  let formula: string;
  if (!Number.isNaN(h)) {
    formula = `${dn}(x*) ≈ (` + r.A.map((a, i) => [a * h ** k, offs[i]]).filter(([a]) => Math.abs(a) > 1e-12).map(([a, o], j) =>
      `${j ? (a < 0 ? ' − ' : ' + ') : a < 0 ? '−' : ''}${frac(Math.abs(a))}·f(x*${o ? (o > 0 ? ' + ' : ' − ') + (Math.abs(o) === 1 ? '' : frac(Math.abs(o))) + 'h' : ''})`).join('') + `) / h${k > 1 ? '^' + k : ''}`;
  } else formula = `${dn}(x*) ≈ ` + r.A.map((a, i) => `${i ? (a < 0 ? ' − ' : ' + ') : a < 0 ? '−' : ''}${fmt(Math.abs(a))}·f(${fmt(nodes[i])})`).join('');
  let out = kv([[`${dn}(${fmt(xs)})`, fmt(r.value)], ...(f ? [[exactF ? 'точное значение' : 'эталон (9 узлов)', fmt(exact)], ['погрешность', sci(exact - r.value)]] as [string, string][] : []),
    ['порядок точности', `O(h${r.order > 1 ? '^' + r.order : ''})`], ['главный член остатка', `${fmt(r.remainder)}·f⁽${r.p}⁾(ξ)`]]);
  out += `<div class="formula">${esc(formula)}</div>`;
  out += fold('Система для коэффициентов: Σ Aᵢ(xᵢ − x*)ʲ = j!·[j = k]', '<div class="mats">' + mat(r.V.map((row, j) => [...row, r.rhs[j]]), 'Матрица системы | правая часть', { sep: nodes.length }) + '</div>', true);
  out += table(['i', 'xᵢ', 'xᵢ − x*', 'f(xᵢ)', 'Aᵢ', ...(Number.isNaN(h) ? [] : [`Aᵢ·h${k > 1 ? '^' + k : ''}`])],
    nodes.map((t, i) => [i, fmt(t), fmt(t - xs), fmt(values[i]), fmt(r.A[i]), ...(Number.isNaN(h) ? [] : [frac(r.A[i] * h ** k)])]));
  // зависимость погрешности от шага
  if (f) {
    const pts: [number, number][] = [], rows: (string | number)[][] = [];
    const base = Math.max(...nodes.map(t => Math.abs(t - xs)));
    let prev = NaN;
    for (let j = 0; j < 9; j++) {
      const sc = 2 ** -j, nn = nodes.map(t => xs + (t - xs) * sc);
      const v = K.differentiate(nn, xs, k, nn.map(f)).value, e = Math.abs(exact - v);
      rows.push([fmt(base * sc), fmt(v), sci(e), j && e > 0 ? fmt(Math.log2(prev / e)) : '—']); prev = e;
      if (e > 0) pts.push([Math.log10(base * sc), Math.log10(e)]);
    }
    out += fold(`Уменьшение шага вдвое: наблюдаемый порядок → ${r.order}`, table(['max|xᵢ − x*|', 'значение', 'погрешность', 'log₂(eₕ/eₕ/₂)'], rows));
    const c2 = charts.d2.reset('Погрешность от шага (логарифмические оси)', 'lg h', 'lg |e|');
    if (pts.length > 1) c2.add({ kind: 'line', pts, color: COLORS[0], label: 'фактическая' }).add({ kind: 'dots', pts, color: COLORS[0], r: 3 })
      .add({ kind: 'line', pts: pts.map(([x]) => [x, pts[0][1] + r.order * (x - pts[0][0])]), color: COLORS[3], dash: '5 4', label: `наклон ${r.order}` });
    c2.fit().render();
  }
  $('df-res').innerHTML = out;
  const c1 = charts.d1.reset(f ? `f(x) = ${f.src}` : 'Таблица значений', 'x', 'f(x)');
  const lo = Math.min(...nodes, xs), hi = Math.max(...nodes, xs), pd = Math.max(hi - lo, 0.2) * 0.7;
  if (f) c1.add({ kind: 'fn', f, color: COLORS[0], label: 'f(x)' });
  else c1.add({ kind: 'line', pts: nodes.map((t, i) => [t, values[i]] as [number, number]).sort((p, q) => p[0] - q[0]), color: COLORS[0], width: 1, label: 'таблица' });
  c1.add({ kind: 'dots', pts: nodes.map((t, i) => [t, values[i]]), color: '#0f172a', label: 'узлы' });
  const y0 = f ? f(xs) : values[nodes.findIndex(t => Math.abs(t - xs) < 1e-12)];
  if (k === 1 && y0 !== undefined) c1.add({ kind: 'fn', f: t => y0 + r.value * (t - xs), color: COLORS[1], dash: '6 4', label: 'касательная с найденной f′', width: 1.5 });
  c1.add({ kind: 'vline', x: xs, color: '#94a3b8' }).fit(lo - pd, hi + pd).render();
});

// ================================================================== примеры
const EX: Record<string, () => void> = {
  lin1: () => { set('lin-method', 'gc'); set('lin-M', '4.2 -1.3 0.8 1.1 | 12.6\n0.7 5.6 -2.1 0.4 | -10\n-1.5 0.9 6.3 -1.8 | -6.3\n1.2 -0.6 1.4 4.9 | 18.4'); },
  lin2: () => { set('lin-method', 'el'); set('lin-M', '1 2 -1 3 | 5\n2 5 1 -2 | 3\n-1 1 7 4 | 9\n3 -2 4 2 | 1'); },
  lin3: () => { set('lin-method', 'cmp'); set('lin-M', '12 -2 3 1 0 | 17\n1 15 -4 2 -3 | 21\n2 -1 10 3 1 | -9\n-3 2 1 18 -5 | 40\n1 0 -2 4 9 | 12'); set('lin-eps', '1e-6'); set('lin-x0', ''); },
  lin4: () => { set('lin-method', 'se'); set('lin-M', '1 3 -2 | 5\n4 1 1 | 7\n2 -1 5 | 3'); set('lin-x0', ''); },
  nl1: () => { mode('eq'); set('nl-f', 'x^3 - 6x + 2'); set('nl-a', '-4'); set('nl-b', '4'); set('nl-N', '16'); set('nl-len', '0.1'); set('nl-eps', '1e-6'); set('nl-phi', ''); },
  nl2: () => { mode('eq'); set('nl-f', 'exp(-x) - sin(x)'); set('nl-a', '0'); set('nl-b', '10'); set('nl-N', '20'); set('nl-len', '0.1'); set('nl-eps', '1e-7'); set('nl-phi', ''); },
  nl3: () => { mode('eq'); set('nl-f', 'x - cos(x)'); set('nl-a', '0'); set('nl-b', '1.5'); set('nl-N', '3'); set('nl-len', '0.2'); set('nl-eps', '1e-8'); set('nl-phi', 'cos(x)'); },
  ns1: () => { mode('sys'); set('nl-F', 'sin(y + 0.5) - x - 1\ncos(x - 2) + y'); set('nl-vars', 'x y'); set('nl-x0', '-0.2 -0.8'); set('nl-seps', '1e-6'); },
  ns2: () => { mode('sys'); set('nl-F', 'x^2 + y^2 - 9\nx*y - 2'); set('nl-vars', 'x y'); set('nl-x0', '2.5 1'); set('nl-seps', '1e-6'); },
  ns3: () => { mode('sys'); set('nl-F', 'x^2 + y^2 + z^2 - 14\nx*y*z - 6\nx + y - z'); set('nl-vars', 'x y z'); set('nl-x0', '1.2 1.7 2.6'); set('nl-seps', '1e-8'); },
  ap1: () => { set('ap-T', '1\n1.4\n2.1\n2.5\n3.3\n4\n4.6'); set('ap-gen', 'ln(x)*cos(x/2) + 1'); $('ap-genbtn').click(); set('ap-true', 'ln(x)*cos(x/2) + 1'); set('ap-x', '2.8'); set('ap-m', '2'); chk({ 'ap-n': 1, 'ap-l': 1, 'ap-s': 1, 'ap-q': 1, 'ap-e': 0 }); },
  ap2: () => { set('ap-T', [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].join('\n')); set('ap-gen', '1/(1+x^2)'); $('ap-genbtn').click(); set('ap-true', '1/(1+x^2)'); set('ap-x', '4.5'); chk({ 'ap-n': 1, 'ap-l': 1, 'ap-s': 1, 'ap-q': 0, 'ap-e': 0 }); },
  ap3: () => { set('ap-T', '0.5 2.31\n1 2.96\n1.5 3.82\n2 4.75\n2.5 6.12\n3 7.61\n3.5 9.65\n4 12.1\n4.5 15.3\n5 19.4'); set('ap-true', ''); set('ap-x', '5.5'); set('ap-m', '2'); chk({ 'ap-n': 0, 'ap-l': 0, 'ap-s': 0, 'ap-q': 1, 'ap-e': 1 }); },
  in1: () => { set('in-f', 'sqrt(1 + x^3)'); set('in-a', '0'); set('in-b', '2'); set('in-n', '12'); set('in-rule', 'trapezoid'); set('in-eps', '1e-5'); },
  in2: () => { set('in-f', 'x*exp(x)'); set('in-a', '0'); set('in-b', '1'); set('in-n', '8'); set('in-rule', 'simpson'); set('in-eps', '1e-8'); },
  in3: () => { set('in-f', '1/x'); set('in-a', '1'); set('in-b', '2'); set('in-n', '10'); set('in-rule', 'middle'); set('in-eps', '1e-6'); },
  d1: () => { src('fn'); set('df-f', 'ln(x)*cos(x)'); set('df-x', '2'); set('df-k', '1'); set('df-kind', 'c'); set('df-m', '5'); set('df-h', '0.1'); set('df-exact', 'cos(x)/x - ln(x)*sin(x)'); },
  d2: () => { src('fn'); set('df-f', 'ln(x)*cos(x)'); set('df-x', '2'); set('df-k', '2'); set('df-kind', 'c'); set('df-m', '5'); set('df-h', '0.1'); set('df-exact', ''); },
  d3: () => { src('fn'); set('df-f', 'ln(x)*cos(x)'); set('df-x', '2'); set('df-k', '1'); set('df-kind', 'u'); set('df-nodes', '2 2.15 2.4 2.5'); set('df-exact', ''); },
  d4: () => { src('tab'); set('df-x', '0.4'); set('df-k', '1'); set('df-kind', 'r'); set('df-m', '4'); set('df-h', '0.2'); set('df-vals', '1.4918 1.8221 2.2255 2.7183'); }
};
function set(id: string, v: string) { const el = $(id); el.value = v; el.classList.remove('invalid'); el.dispatchEvent(new Event('change')); }
function chk(o: Record<string, number>) { for (const id in o) $(id).checked = !!o[id]; }
function mode(m: string) { (document.querySelector(`#nl .switch [data-mode=${m}]`) as HTMLElement).click(); }
function src(s: string) { (document.querySelector(`#dif .switch [data-src=${s}]`) as HTMLElement).click(); }
document.querySelectorAll<HTMLButtonElement>('[data-ex]').forEach(bt => bt.onclick = () => {
  EX[bt.dataset.ex!]();
  (bt.closest('.page')!.querySelector('.go') as HTMLElement).click();
});
// стартовое состояние
for (const e of ['lin1', 'nl1', 'ap1', 'in1', 'd1']) { EX[e](); }
['lin-go', 'nl-go', 'ap-go', 'in-go', 'df-go'].forEach(id => $(id).click());
