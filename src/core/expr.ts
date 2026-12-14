/**
 * Разбор математических выражений.
 * Алгоритм сортировочной станции (Э. Дейкстра): инфиксная запись → обратная польская запись (ОПЗ),
 * затем ОПЗ вычисляется на стеке. Производные в библиотеке вычисляются численно (см. deriv).
 */

export class CalcError extends Error {
  constructor(msg: string) { super(msg); this.name = 'CalcError'; }
}

type Tok =
  | { t: 'num'; v: number; p: number }
  | { t: 'id'; v: string; p: number }
  | { t: 'op'; v: string; p: number }
  | { t: 'lp'; p: number } | { t: 'rp'; p: number } | { t: 'comma'; p: number };

type Rpn =
  | { k: 'num'; v: number }
  | { k: 'var'; i: number }
  | { k: 'op'; op: string }
  | { k: 'fn'; name: string; argc: number };

const F1: Record<string, (x: number) => number> = {
  sin: Math.sin, cos: Math.cos, tg: Math.tan, tan: Math.tan,
  ctg: x => 1 / Math.tan(x), cot: x => 1 / Math.tan(x),
  arcsin: Math.asin, asin: Math.asin, arccos: Math.acos, acos: Math.acos,
  arctg: Math.atan, atan: Math.atan, arcctg: x => Math.PI / 2 - Math.atan(x),
  sh: Math.sinh, sinh: Math.sinh, ch: Math.cosh, cosh: Math.cosh, th: Math.tanh, tanh: Math.tanh,
  exp: Math.exp, ln: Math.log, lg: Math.log10, log2: Math.log2,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, sign: Math.sign
};
const F2: Record<string, (a: number, b: number) => number> = {
  pow: Math.pow, log: (a, b) => Math.log(b) / Math.log(a), min: Math.min, max: Math.max
};
const CONST: Record<string, number> = { pi: Math.PI, e: Math.E };
export const FUNCTION_NAMES = [...Object.keys(F1), ...Object.keys(F2)];

const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, 'neg': 3, '^': 4 };
const RIGHT = new Set(['^', 'neg']);

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const s = src.replace(/\*\*/g, '^').replace(/[×·]/g, '*').replace(/−/g, '-');
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    const num = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
    if (num) { out.push({ t: 'num', v: parseFloat(num[0]), p: i }); i += num[0].length; continue; }
    const id = /^[A-Za-zА-Яа-я_][A-Za-zА-Яа-я_0-9]*/.exec(s.slice(i));
    if (id) { out.push({ t: 'id', v: id[0], p: i }); i += id[0].length; continue; }
    if ('+-*/^'.includes(c)) out.push({ t: 'op', v: c, p: i });
    else if (c === '(' || c === '[') out.push({ t: 'lp', p: i });
    else if (c === ')' || c === ']') out.push({ t: 'rp', p: i });
    else if (c === ',' || c === ';') out.push({ t: 'comma', p: i });
    else throw new CalcError(`Недопустимый символ «${c}» (позиция ${i + 1})`);
    i++;
  }
  return out;
}

/** Перевод в ОПЗ */
export function toRpn(src: string, vars: string[]): Rpn[] {
  if (!src.trim()) throw new CalcError('Пустое выражение');
  const toks = lex(src);
  const out: Rpn[] = [];
  const stack: Array<{ k: 'op'; op: string } | { k: 'fn'; name: string; argc: number } | { k: 'lp'; fn: boolean }> = [];
  let prevValue = false; // предыдущий токен завершал операнд (для унарного минуса и неявного умножения)

  const pushOp = (op: string) => {
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.k !== 'op') break;
      const p1 = PREC[op], p2 = PREC[top.op];
      if (p2 > p1 || (p2 === p1 && !RIGHT.has(op))) out.push(stack.pop() as Rpn); else break;
    }
    stack.push({ k: 'op', op });
  };

  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    const startsOperand = tk.t === 'num' || tk.t === 'id' || tk.t === 'lp';
    if (startsOperand && prevValue) pushOp('*'); // 2x, 3sin(x), (x+1)(x-1)
    switch (tk.t) {
      case 'num': out.push({ k: 'num', v: tk.v }); prevValue = true; break;
      case 'id': {
        const name = tk.v;
        const next = toks[i + 1];
        if (next && next.t === 'lp' && (F1[name] || F2[name])) {
          stack.push({ k: 'fn', name, argc: 1 });
          stack.push({ k: 'lp', fn: true }); i++;
          prevValue = false;
        } else if (next && next.t === 'lp' && !vars.includes(name)) {
          throw new CalcError(`Неизвестная функция «${name}»`);
        } else if (vars.includes(name)) { out.push({ k: 'var', i: vars.indexOf(name) }); prevValue = true; }
        else if (name in CONST) { out.push({ k: 'num', v: CONST[name] }); prevValue = true; }
        else throw new CalcError(`Неизвестное имя «${name}» (переменные: ${vars.join(', ') || 'нет'})`);
        break;
      }
      case 'op': {
        if (!prevValue) {
          if (tk.v === '-') { stack.push({ k: 'op', op: 'neg' }); break; } // префиксный оператор ничего не выталкивает
          if (tk.v === '+') break;
          throw new CalcError(`Пропущен операнд перед «${tk.v}» (позиция ${tk.p + 1})`);
        }
        pushOp(tk.v); prevValue = false; break;
      }
      case 'lp': stack.push({ k: 'lp', fn: false }); prevValue = false; break;
      case 'comma': {
        while (stack.length && stack[stack.length - 1].k !== 'lp') out.push(stack.pop() as Rpn);
        const lp = stack[stack.length - 1];
        if (!lp || lp.k !== 'lp' || !lp.fn) throw new CalcError('Запятая вне аргументов функции');
        (stack[stack.length - 2] as { argc: number }).argc++;
        prevValue = false; break;
      }
      case 'rp': {
        if (!prevValue) throw new CalcError(`Пустые скобки или пропущен операнд (позиция ${tk.p + 1})`);
        while (stack.length && stack[stack.length - 1].k !== 'lp') out.push(stack.pop() as Rpn);
        const lp = stack.pop();
        if (!lp) throw new CalcError('Лишняя закрывающая скобка');
        if ((lp as { fn: boolean }).fn) out.push(stack.pop() as Rpn);
        prevValue = true; break;
      }
    }
  }
  if (!prevValue) throw new CalcError('Выражение обрывается на операции');
  while (stack.length) {
    const top = stack.pop()!;
    if (top.k === 'lp') throw new CalcError('Не закрыта скобка');
    out.push(top as Rpn);
  }
  // проверка арности функций
  for (const r of out) if (r.k === 'fn') {
    const need = F1[r.name] ? 1 : 2;
    if (r.argc !== need) throw new CalcError(`Функция ${r.name} принимает ${need} аргумент(а)`);
  }
  return out;
}

export function evalRpn(rpn: Rpn[], vals: number[]): number {
  const st: number[] = [];
  for (const r of rpn) {
    switch (r.k) {
      case 'num': st.push(r.v); break;
      case 'var': st.push(vals[r.i]); break;
      case 'op': {
        if (r.op === 'neg') { st.push(-st.pop()!); break; }
        const b = st.pop()!, a = st.pop()!;
        st.push(r.op === '+' ? a + b : r.op === '-' ? a - b : r.op === '*' ? a * b : r.op === '/' ? a / b : Math.pow(a, b));
        break;
      }
      case 'fn':
        if (F1[r.name]) st.push(F1[r.name](st.pop()!));
        else { const b = st.pop()!, a = st.pop()!; st.push(F2[r.name](a, b)); }
    }
  }
  return st[0];
}

export type Fn1 = ((x: number) => number) & { src: string };
export type FnN = ((v: number[]) => number) & { src: string; vars: string[] };

/** Функция одной переменной x */
export function fn1(src: string, v = 'x'): Fn1 {
  const rpn = toRpn(src, [v]);
  const f = ((x: number) => evalRpn(rpn, [x])) as Fn1;
  f.src = src.trim();
  return f;
}
/** Функция нескольких переменных */
export function fnN(src: string, vars: string[]): FnN {
  const rpn = toRpn(src, vars);
  const f = ((v: number[]) => evalRpn(rpn, v)) as FnN;
  f.src = src.trim(); f.vars = vars;
  return f;
}
/** Число из строки: допускаются запятая и выражения (pi/4, 2^-3) */
export function parseNumber(s: string): number {
  const t = s.trim().replace(/(\d),(\d)/g, '$1.$2');
  if (!t) throw new CalcError('пусто');
  const v = evalRpn(toRpn(t, []), []);
  if (!Number.isFinite(v)) throw new CalcError('не является конечным числом');
  return v;
}
/** Список чисел через пробел / ; / перевод строки */
export function parseList(s: string): number[] {
  const t = s.trim();
  if (!t) return [];
  const parts = /[;\s]/.test(t) ? t.split(/[;\s]+/) : t.split(',');
  return parts.filter(Boolean).map((p, i) => {
    try { return parseNumber(p); } catch { throw new CalcError(`элемент №${i + 1} «${p}» не число`); }
  });
}

// ------------------------------------------------------------------ численные производные
/** f′(x) — центральная разность с экстраполяцией Ричардсона, O(h⁴) */
export function deriv(f: (x: number) => number, x: number): number {
  const h = 1e-3 * Math.max(1, Math.abs(x));
  const D = (hh: number) => (f(x + hh) - f(x - hh)) / (2 * hh);
  return (4 * D(h / 2) - D(h)) / 3;
}
/** f″(x) — центральная разность второго порядка */
export function deriv2(f: (x: number) => number, x: number): number {
  const h = 1e-3 * Math.max(1, Math.abs(x));
  const D = (hh: number) => (f(x + hh) - 2 * f(x) + f(x - hh)) / (hh * hh);
  return (4 * D(h / 2) - D(h)) / 3;
}
/** Матрица Якоби системы численно */
export function jacobian(F: Array<(v: number[]) => number>, x: number[]): number[][] {
  return F.map(fi => x.map((xj, j) => {
    const h = 1e-6 * Math.max(1, Math.abs(xj));
    const xp = x.slice(), xm = x.slice();
    xp[j] += h; xm[j] -= h;
    return (fi(xp) - fi(xm)) / (2 * h);
  }));
}
