"use strict";
(() => {
  // src/core/expr.ts
  var CalcError = class extends Error {
    constructor(msg) {
      super(msg);
      this.name = "CalcError";
    }
  };
  var F1 = {
    sin: Math.sin,
    cos: Math.cos,
    tg: Math.tan,
    tan: Math.tan,
    ctg: (x) => 1 / Math.tan(x),
    cot: (x) => 1 / Math.tan(x),
    arcsin: Math.asin,
    asin: Math.asin,
    arccos: Math.acos,
    acos: Math.acos,
    arctg: Math.atan,
    atan: Math.atan,
    arcctg: (x) => Math.PI / 2 - Math.atan(x),
    sh: Math.sinh,
    sinh: Math.sinh,
    ch: Math.cosh,
    cosh: Math.cosh,
    th: Math.tanh,
    tanh: Math.tanh,
    exp: Math.exp,
    ln: Math.log,
    lg: Math.log10,
    log2: Math.log2,
    sqrt: Math.sqrt,
    cbrt: Math.cbrt,
    abs: Math.abs,
    sign: Math.sign
  };
  var F2 = {
    pow: Math.pow,
    log: (a, b) => Math.log(b) / Math.log(a),
    min: Math.min,
    max: Math.max
  };
  var CONST = { pi: Math.PI, e: Math.E };
  var FUNCTION_NAMES = [...Object.keys(F1), ...Object.keys(F2)];
  var PREC = { "+": 1, "-": 1, "*": 2, "/": 2, "neg": 3, "^": 4 };
  var RIGHT = /* @__PURE__ */ new Set(["^", "neg"]);
  function lex(src2) {
    const out = [];
    let i = 0;
    const s = src2.replace(/\*\*/g, "^").replace(/[×·]/g, "*").replace(/−/g, "-");
    while (i < s.length) {
      const c = s[i];
      if (c === " " || c === "	") {
        i++;
        continue;
      }
      const num2 = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
      if (num2) {
        out.push({ t: "num", v: parseFloat(num2[0]), p: i });
        i += num2[0].length;
        continue;
      }
      const id = /^[A-Za-zА-Яа-я_][A-Za-zА-Яа-я_0-9]*/.exec(s.slice(i));
      if (id) {
        out.push({ t: "id", v: id[0], p: i });
        i += id[0].length;
        continue;
      }
      if ("+-*/^".includes(c)) out.push({ t: "op", v: c, p: i });
      else if (c === "(" || c === "[") out.push({ t: "lp", p: i });
      else if (c === ")" || c === "]") out.push({ t: "rp", p: i });
      else if (c === "," || c === ";") out.push({ t: "comma", p: i });
      else throw new CalcError(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0441\u0438\u043C\u0432\u043E\u043B \xAB${c}\xBB (\u043F\u043E\u0437\u0438\u0446\u0438\u044F ${i + 1})`);
      i++;
    }
    return out;
  }
  function toRpn(src2, vars) {
    if (!src2.trim()) throw new CalcError("\u041F\u0443\u0441\u0442\u043E\u0435 \u0432\u044B\u0440\u0430\u0436\u0435\u043D\u0438\u0435");
    const toks = lex(src2);
    const out = [];
    const stack = [];
    let prevValue = false;
    const pushOp = (op) => {
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.k !== "op") break;
        const p1 = PREC[op], p2 = PREC[top.op];
        if (p2 > p1 || p2 === p1 && !RIGHT.has(op)) out.push(stack.pop());
        else break;
      }
      stack.push({ k: "op", op });
    };
    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i];
      const startsOperand = tk.t === "num" || tk.t === "id" || tk.t === "lp";
      if (startsOperand && prevValue) pushOp("*");
      switch (tk.t) {
        case "num":
          out.push({ k: "num", v: tk.v });
          prevValue = true;
          break;
        case "id": {
          const name = tk.v;
          const next = toks[i + 1];
          if (next && next.t === "lp" && (F1[name] || F2[name])) {
            stack.push({ k: "fn", name, argc: 1 });
            stack.push({ k: "lp", fn: true });
            i++;
            prevValue = false;
          } else if (next && next.t === "lp" && !vars.includes(name)) {
            throw new CalcError(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u0444\u0443\u043D\u043A\u0446\u0438\u044F \xAB${name}\xBB`);
          } else if (vars.includes(name)) {
            out.push({ k: "var", i: vars.indexOf(name) });
            prevValue = true;
          } else if (name in CONST) {
            out.push({ k: "num", v: CONST[name] });
            prevValue = true;
          } else throw new CalcError(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E\u0435 \u0438\u043C\u044F \xAB${name}\xBB (\u043F\u0435\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0435: ${vars.join(", ") || "\u043D\u0435\u0442"})`);
          break;
        }
        case "op": {
          if (!prevValue) {
            if (tk.v === "-") {
              stack.push({ k: "op", op: "neg" });
              break;
            }
            if (tk.v === "+") break;
            throw new CalcError(`\u041F\u0440\u043E\u043F\u0443\u0449\u0435\u043D \u043E\u043F\u0435\u0440\u0430\u043D\u0434 \u043F\u0435\u0440\u0435\u0434 \xAB${tk.v}\xBB (\u043F\u043E\u0437\u0438\u0446\u0438\u044F ${tk.p + 1})`);
          }
          pushOp(tk.v);
          prevValue = false;
          break;
        }
        case "lp":
          stack.push({ k: "lp", fn: false });
          prevValue = false;
          break;
        case "comma": {
          while (stack.length && stack[stack.length - 1].k !== "lp") out.push(stack.pop());
          const lp = stack[stack.length - 1];
          if (!lp || lp.k !== "lp" || !lp.fn) throw new CalcError("\u0417\u0430\u043F\u044F\u0442\u0430\u044F \u0432\u043D\u0435 \u0430\u0440\u0433\u0443\u043C\u0435\u043D\u0442\u043E\u0432 \u0444\u0443\u043D\u043A\u0446\u0438\u0438");
          stack[stack.length - 2].argc++;
          prevValue = false;
          break;
        }
        case "rp": {
          if (!prevValue) throw new CalcError(`\u041F\u0443\u0441\u0442\u044B\u0435 \u0441\u043A\u043E\u0431\u043A\u0438 \u0438\u043B\u0438 \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D \u043E\u043F\u0435\u0440\u0430\u043D\u0434 (\u043F\u043E\u0437\u0438\u0446\u0438\u044F ${tk.p + 1})`);
          while (stack.length && stack[stack.length - 1].k !== "lp") out.push(stack.pop());
          const lp = stack.pop();
          if (!lp) throw new CalcError("\u041B\u0438\u0448\u043D\u044F\u044F \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u044E\u0449\u0430\u044F \u0441\u043A\u043E\u0431\u043A\u0430");
          if (lp.fn) out.push(stack.pop());
          prevValue = true;
          break;
        }
      }
    }
    if (!prevValue) throw new CalcError("\u0412\u044B\u0440\u0430\u0436\u0435\u043D\u0438\u0435 \u043E\u0431\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043D\u0430 \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0438");
    while (stack.length) {
      const top = stack.pop();
      if (top.k === "lp") throw new CalcError("\u041D\u0435 \u0437\u0430\u043A\u0440\u044B\u0442\u0430 \u0441\u043A\u043E\u0431\u043A\u0430");
      out.push(top);
    }
    for (const r of out) if (r.k === "fn") {
      const need = F1[r.name] ? 1 : 2;
      if (r.argc !== need) throw new CalcError(`\u0424\u0443\u043D\u043A\u0446\u0438\u044F ${r.name} \u043F\u0440\u0438\u043D\u0438\u043C\u0430\u0435\u0442 ${need} \u0430\u0440\u0433\u0443\u043C\u0435\u043D\u0442(\u0430)`);
    }
    return out;
  }
  function evalRpn(rpn, vals) {
    const st = [];
    for (const r of rpn) {
      switch (r.k) {
        case "num":
          st.push(r.v);
          break;
        case "var":
          st.push(vals[r.i]);
          break;
        case "op": {
          if (r.op === "neg") {
            st.push(-st.pop());
            break;
          }
          const b = st.pop(), a = st.pop();
          st.push(r.op === "+" ? a + b : r.op === "-" ? a - b : r.op === "*" ? a * b : r.op === "/" ? a / b : Math.pow(a, b));
          break;
        }
        case "fn":
          if (F1[r.name]) st.push(F1[r.name](st.pop()));
          else {
            const b = st.pop(), a = st.pop();
            st.push(F2[r.name](a, b));
          }
      }
    }
    return st[0];
  }
  function fn1(src2, v = "x") {
    const rpn = toRpn(src2, [v]);
    const f = ((x) => evalRpn(rpn, [x]));
    f.src = src2.trim();
    return f;
  }
  function fnN(src2, vars) {
    const rpn = toRpn(src2, vars);
    const f = ((v) => evalRpn(rpn, v));
    f.src = src2.trim();
    f.vars = vars;
    return f;
  }
  function parseNumber(s) {
    const t = s.trim().replace(/(\d),(\d)/g, "$1.$2");
    if (!t) throw new CalcError("\u043F\u0443\u0441\u0442\u043E");
    const v = evalRpn(toRpn(t, []), []);
    if (!Number.isFinite(v)) throw new CalcError("\u043D\u0435 \u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043A\u043E\u043D\u0435\u0447\u043D\u044B\u043C \u0447\u0438\u0441\u043B\u043E\u043C");
    return v;
  }
  function parseList(s) {
    const t = s.trim();
    if (!t) return [];
    const parts = /[;\s]/.test(t) ? t.split(/[;\s]+/) : t.split(",");
    return parts.filter(Boolean).map((p, i) => {
      try {
        return parseNumber(p);
      } catch {
        throw new CalcError(`\u044D\u043B\u0435\u043C\u0435\u043D\u0442 \u2116${i + 1} \xAB${p}\xBB \u043D\u0435 \u0447\u0438\u0441\u043B\u043E`);
      }
    });
  }
  function deriv(f, x) {
    const h = 1e-3 * Math.max(1, Math.abs(x));
    const D = (hh) => (f(x + hh) - f(x - hh)) / (2 * hh);
    return (4 * D(h / 2) - D(h)) / 3;
  }
  function deriv2(f, x) {
    const h = 1e-3 * Math.max(1, Math.abs(x));
    const D = (hh) => (f(x + hh) - 2 * f(x) + f(x - hh)) / (hh * hh);
    return (4 * D(h / 2) - D(h)) / 3;
  }
  function jacobian(F, x) {
    return F.map((fi) => x.map((xj, j) => {
      const h = 1e-6 * Math.max(1, Math.abs(xj));
      const xp = x.slice(), xm = x.slice();
      xp[j] += h;
      xm[j] -= h;
      return (fi(xp) - fi(xm)) / (2 * h);
    }));
  }

  // src/core/linear.ts
  var clone = (A) => A.map((r) => r.slice());
  var eye = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_2, j) => +(i === j)));
  var mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));
  var mulVec = (A, x) => A.map((r) => r.reduce((s, a, j) => s + a * x[j], 0));
  var norm = (x) => Math.max(0, ...x.map(Math.abs));
  var normM = (A) => Math.max(...A.map((r) => r.reduce((s, a) => s + Math.abs(a), 0)));
  var residual = (A, x, b) => mulVec(A, x).map((v, i) => v - b[i]);
  var TINY = 1e-12;
  function validateSystem(A, b) {
    const n = A.length;
    if (!n) throw new CalcError("\u041F\u0443\u0441\u0442\u0430\u044F \u043C\u0430\u0442\u0440\u0438\u0446\u0430");
    A.forEach((r, i) => {
      if (r.length !== n) throw new CalcError(`\u0421\u0442\u0440\u043E\u043A\u0430 ${i + 1} \u043C\u0430\u0442\u0440\u0438\u0446\u044B \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u0442 ${r.length} \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432 \u0432\u043C\u0435\u0441\u0442\u043E ${n}`);
      r.forEach((v, j) => {
        if (!Number.isFinite(v)) throw new CalcError(`\u042D\u043B\u0435\u043C\u0435\u043D\u0442 a[${i + 1},${j + 1}] \u043D\u0435 \u0447\u0438\u0441\u043B\u043E`);
      });
    });
    if (b && b.length !== n) throw new CalcError(`\u041F\u0440\u0430\u0432\u0430\u044F \u0447\u0430\u0441\u0442\u044C \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u0442 ${b.length} \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432 \u0432\u043C\u0435\u0441\u0442\u043E ${n}`);
    return n;
  }
  function gauss(A0, b0, mode2 = "column") {
    const n = validateSystem(A0, b0);
    const M = A0.map((r, i) => [...r, b0[i]]);
    const scale = Math.max(1e-300, ...A0.flat().map(Math.abs));
    const perm = Array.from({ length: n }, (_, i) => i);
    let det = 1;
    const steps = [{ k: 0, pivot: NaN, note: "\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u043D\u0430\u044F \u043C\u0430\u0442\u0440\u0438\u0446\u0430", M: clone(M), perm: perm.slice() }];
    for (let k = 0; k < n; k++) {
      let note = "";
      if (mode2 === "column") {
        let p = k;
        for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
        if (p !== k) {
          [M[p], M[k]] = [M[k], M[p]];
          det = -det;
          note = `\u0441\u0442\u0440\u043E\u043A\u0438 ${k + 1} \u2194 ${p + 1}`;
        }
      } else {
        let q = k;
        for (let j = k + 1; j < n; j++) if (Math.abs(M[k][j]) > Math.abs(M[k][q])) q = j;
        if (q !== k) {
          M.forEach((r) => {
            [r[k], r[q]] = [r[q], r[k]];
          });
          [perm[k], perm[q]] = [perm[q], perm[k]];
          det = -det;
          note = `\u0441\u0442\u043E\u043B\u0431\u0446\u044B ${k + 1} \u2194 ${q + 1}`;
        }
      }
      const piv = M[k][k];
      if (Math.abs(piv) < TINY * scale) throw new CalcError("\u041E\u043F\u0440\u0435\u0434\u0435\u043B\u0438\u0442\u0435\u043B\u044C \u0440\u0430\u0432\u0435\u043D \u043D\u0443\u043B\u044E \u2014 \u0441\u0438\u0441\u0442\u0435\u043C\u0430 \u0432\u044B\u0440\u043E\u0436\u0434\u0435\u043D\u0430");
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
    perm.forEach((v, k) => {
      x[v] = y[k];
    });
    return { x, det, steps, res: norm(residual(A0, x, b0)) };
  }
  function elementary(A0, b) {
    const n = validateSystem(A0, b);
    let A = clone(A0), G = eye(n), Pfull = eye(n);
    const Lfull = eye(n);
    const steps = [];
    let det = 1;
    for (let k = 0; k < n - 1; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
      if (Math.abs(A[p][k]) < TINY) throw new CalcError("\u041C\u0430\u0442\u0440\u0438\u0446\u0430 \u0432\u044B\u0440\u043E\u0436\u0434\u0435\u043D\u0430 \u2014 \u043E\u0431\u0440\u0430\u0442\u043D\u043E\u0439 \u043D\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442");
      let P = null;
      if (p !== k) {
        P = eye(n);
        [P[k], P[p]] = [P[p], P[k]];
        A = mul(P, A);
        G = mul(P, G);
        Pfull = mul(P, Pfull);
        det = -det;
        for (let j = 0; j < k; j++) [Lfull[k][j], Lfull[p][j]] = [Lfull[p][j], Lfull[k][j]];
      }
      const L = eye(n);
      for (let i = k + 1; i < n; i++) {
        L[i][k] = -A[i][k] / A[k][k];
        Lfull[i][k] = A[i][k] / A[k][k];
      }
      A = mul(L, A);
      for (let i = k + 1; i < n; i++) A[i][k] = 0;
      G = mul(L, G);
      steps.push({ k: k + 1, P, L, A: clone(A) });
    }
    const U = A;
    for (let i = 0; i < n; i++) {
      if (Math.abs(U[i][i]) < TINY) throw new CalcError("\u041C\u0430\u0442\u0440\u0438\u0446\u0430 \u0432\u044B\u0440\u043E\u0436\u0434\u0435\u043D\u0430 \u2014 \u043E\u0431\u0440\u0430\u0442\u043D\u043E\u0439 \u043D\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442");
      det *= U[i][i];
    }
    const back = (c) => {
      const x = new Array(n).fill(0);
      for (let i = n - 1; i >= 0; i--) {
        let s = c[i];
        for (let j = i + 1; j < n; j++) s -= U[i][j] * x[j];
        x[i] = s / U[i][i];
      }
      return x;
    };
    const inv = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let j = 0; j < n; j++) back(G.map((r) => r[j])).forEach((v, i) => {
      inv[i][j] = v;
    });
    const E = mul(A0, inv);
    const check = Math.max(...E.map((r, i) => Math.max(...r.map((v, j) => Math.abs(v - +(i === j))))));
    const out = { steps, U, Lfull, Pfull, G, inv, det, check };
    if (b) {
      out.y = mulVec(G, b);
      out.x = back(out.y);
      out.res = norm(residual(A0, out.x, b));
    }
    return out;
  }
  function iterate(A, b, method, eps = 1e-6, maxIt = 1e3, x0) {
    const n = validateSystem(A, b);
    if (!(eps > 0)) throw new CalcError("\u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u043F\u043E\u043B\u043E\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0439");
    A.forEach((r, i) => {
      if (Math.abs(r[i]) < TINY) throw new CalcError(`\u0414\u0438\u0430\u0433\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u044D\u043B\u0435\u043C\u0435\u043D\u0442 a[${i + 1},${i + 1}] \u0440\u0430\u0432\u0435\u043D \u043D\u0443\u043B\u044E`);
    });
    const B = A.map((r, i) => r.map((v, j) => i === j ? 0 : -v / r[i]));
    const c = b.map((v, i) => v / A[i][i]);
    const q = normM(B);
    const dominant = A.every((r, i) => Math.abs(r[i]) > r.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0));
    const tol = q < 1 ? eps * (1 - q) / q : eps;
    let x = x0 ? x0.slice() : new Array(n).fill(0);
    const rows = [{ k: 0, x: x.slice(), d: NaN }];
    let ok = false, diverged = false;
    for (let k = 1; k <= maxIt; k++) {
      const nx = method === "jacobi" ? new Array(n).fill(0) : x.slice();
      for (let i = 0; i < n; i++) {
        let s = c[i];
        for (let j = 0; j < n; j++) if (j !== i) s += B[i][j] * (method === "seidel" ? nx[j] : x[j]);
        nx[i] = s;
      }
      const d = norm(nx.map((v, i) => v - x[i]));
      x = nx;
      rows.push({ k, x: x.slice(), d });
      if (!Number.isFinite(d) || d > 1e60) {
        diverged = true;
        break;
      }
      if (d <= tol) {
        ok = true;
        break;
      }
    }
    let aprioriK = null;
    if (q < 1 && q > 0 && rows.length > 1 && rows[1].d > 0) aprioriK = Math.ceil(Math.log(eps * (1 - q) / rows[1].d) / Math.log(q));
    return { x, rows, ok, diverged, q, dominant, aprioriK, res: norm(residual(A, x, b)), method };
  }

  // src/core/nonlinear.ts
  function separate(f, a, b, N) {
    if (!(b > a)) throw new CalcError("\u041B\u0435\u0432\u0430\u044F \u0433\u0440\u0430\u043D\u0438\u0446\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u043C\u0435\u043D\u044C\u0448\u0435 \u043F\u0440\u0430\u0432\u043E\u0439");
    if (!Number.isInteger(N) || N < 1 || N > 2e5) throw new CalcError("\u0427\u0438\u0441\u043B\u043E \u0447\u0430\u0441\u0442\u0435\u0439 \u043E\u0442\u0434\u0435\u043B\u0435\u043D\u0438\u044F \u2014 \u0446\u0435\u043B\u043E\u0435 \u043E\u0442 1 \u0434\u043E 200000");
    const h = (b - a) / N;
    const grid = [];
    for (let i = 0; i <= N; i++) {
      const x = a + i * h;
      grid.push([x, f(x)]);
    }
    const brackets = [];
    for (let i = 0; i < N; i++) {
      const [x1, y1] = grid[i], [x2, y2] = grid[i + 1];
      if (!Number.isFinite(y1) || !Number.isFinite(y2)) continue;
      if (y1 === 0) brackets.push({ a: x1, b: x1, fa: 0, fb: 0 });
      else if (y1 * y2 < 0) {
        const ym = f((x1 + x2) / 2);
        if (Number.isFinite(ym) && Math.abs(ym) <= 10 * Math.max(Math.abs(y1), Math.abs(y2))) brackets.push({ a: x1, b: x2, fa: y1, fb: y2 });
      }
    }
    if (grid[N][1] === 0) brackets.push({ a: b, b, fa: 0, fb: 0 });
    return { h, grid, brackets };
  }
  function bisection(f, a, b, len) {
    let fa = f(a);
    const fb = f(b);
    if (fa * fb > 0) throw new CalcError("\u041D\u0430 \u043A\u043E\u043D\u0446\u0430\u0445 \u043E\u0442\u0440\u0435\u0437\u043A\u0430 \u0444\u0443\u043D\u043A\u0446\u0438\u044F \u043E\u0434\u043D\u043E\u0433\u043E \u0437\u043D\u0430\u043A\u0430 \u2014 \u043A\u043E\u0440\u0435\u043D\u044C \u043D\u0435 \u043E\u0442\u0434\u0435\u043B\u0451\u043D");
    const rows = [];
    let k = 0;
    while (b - a > len && k < 500) {
      const c = (a + b) / 2, fc = f(c);
      k++;
      if (fc === 0) {
        a = b = c;
        rows.push({ k, a, b, c, fc, len: 0 });
        break;
      }
      if (fa * fc < 0) b = c;
      else {
        a = c;
        fa = fc;
      }
      rows.push({ k, a, b, c, fc, len: b - a });
    }
    return { a, b, mid: (a + b) / 2, rows };
  }
  function newton(f, a, b, eps, maxIt = 100) {
    let x0, why;
    if (f(a) * deriv2(f, a) > 0) {
      x0 = a;
      why = "f(a)\xB7f\u2033(a) > 0";
    } else if (f(b) * deriv2(f, b) > 0) {
      x0 = b;
      why = "f(b)\xB7f\u2033(b) > 0";
    } else {
      x0 = (a + b) / 2;
      why = "\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0430 \u043E\u0442\u0440\u0435\u0437\u043A\u0430";
    }
    let x = x0;
    const rows = [];
    for (let k = 1; k <= maxIt; k++) {
      const fx = f(x), dfx = deriv(f, x);
      if (Math.abs(dfx) < 1e-14) throw new CalcError(`\u041F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u043D\u0430\u044F \u043E\u0431\u0440\u0430\u0449\u0430\u0435\u0442\u0441\u044F \u0432 \u043D\u043E\u043B\u044C \u043F\u0440\u0438 x = ${x}`);
      const nx = x - fx / dfx;
      if (!Number.isFinite(nx)) throw new CalcError("\u041C\u0435\u0442\u043E\u0434 \u041D\u044C\u044E\u0442\u043E\u043D\u0430 \u0440\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F");
      rows.push({ k, x: nx, fx, dfx, dx: Math.abs(nx - x) });
      const done = Math.abs(nx - x) < eps;
      x = nx;
      if (done) return { root: x, rows, x0, why, ok: true };
    }
    return { root: x, rows, x0, why, ok: false };
  }
  function simpleIteration(f, a, b, eps, phiUser, maxIt = 5e3) {
    const N = 100, xs = Array.from({ length: N + 1 }, (_, i) => a + (b - a) * i / N);
    let phi, descr;
    if (phiUser) {
      phi = phiUser;
      descr = "\u03C6(x) \u0437\u0430\u0434\u0430\u043D\u0430 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0435\u043C";
    } else {
      const d = xs.map((x2) => deriv(f, x2));
      if (d.some((v) => v > 0) && d.some((v) => v < 0)) throw new CalcError("f\u2032(x) \u043C\u0435\u043D\u044F\u0435\u0442 \u0437\u043D\u0430\u043A \u043D\u0430 \u043E\u0442\u0440\u0435\u0437\u043A\u0435 \u2014 \u0443\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u0435 \u043E\u0442\u0440\u0435\u0437\u043E\u043A");
      const ad = d.map(Math.abs), m = Math.min(...ad), M = Math.max(...ad);
      const lam = 2 / (m + M) * Math.sign(d[0]);
      phi = (x2) => x2 - lam * f(x2);
      descr = `\u03C6(x) = x \u2212 \u03BB\xB7f(x), \u03BB = 2/(m + M) = ${lam.toPrecision(6)} (m = ${m.toPrecision(5)}, M = ${M.toPrecision(5)})`;
    }
    const q = Math.max(...xs.map((x2) => Math.abs(deriv(phi, x2))));
    if (q >= 1) throw new CalcError(`|\u03C6\u2032(x)| \u2265 1 \u043D\u0430 \u043E\u0442\u0440\u0435\u0437\u043A\u0435 (q = ${q.toPrecision(4)}) \u2014 \u043C\u0435\u0442\u043E\u0434 \u043F\u0440\u043E\u0441\u0442\u043E\u0439 \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0438 \u043D\u0435 \u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F`);
    const tol = q > 0 ? eps * (1 - q) / q : eps;
    let x = (a + b) / 2;
    const rows = [];
    for (let k = 1; k <= maxIt; k++) {
      const nx = phi(x);
      if (!Number.isFinite(nx)) throw new CalcError("\u0418\u0442\u0435\u0440\u0430\u0446\u0438\u0438 \u0432\u044B\u0448\u043B\u0438 \u0438\u0437 \u043E\u0431\u043B\u0430\u0441\u0442\u0438 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u044F");
      rows.push({ k, x: nx, dx: Math.abs(nx - x) });
      const done = Math.abs(nx - x) <= tol;
      x = nx;
      if (done) return { root: x, rows, q, descr, ok: true };
    }
    return { root: x, rows, q, descr, ok: false };
  }
  function newtonSystem(F, x0, eps, maxIt = 100) {
    if (F.length !== x0.length) throw new CalcError("\u0427\u0438\u0441\u043B\u043E \u0443\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0439 \u0434\u043E\u043B\u0436\u043D\u043E \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0442\u044C \u0441 \u0447\u0438\u0441\u043B\u043E\u043C \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0445");
    let x = x0.slice();
    const rows = [{ k: 0, x: x.slice(), F: F.map((f) => f(x)), dx: NaN }];
    let J0 = [];
    for (let k = 1; k <= maxIt; k++) {
      const Fx = F.map((f) => f(x));
      if (Fx.some((v) => !Number.isFinite(v))) throw new CalcError(`\u0424\u0443\u043D\u043A\u0446\u0438\u0438 \u043D\u0435 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u044B \u0432 \u0442\u043E\u0447\u043A\u0435 (${x.map((v) => v.toPrecision(5)).join("; ")})`);
      const J = jacobian(F, x);
      if (k === 1) J0 = J;
      let dx;
      try {
        dx = gauss(J, Fx.map((v) => -v)).x;
      } catch {
        throw new CalcError(`\u041C\u0430\u0442\u0440\u0438\u0446\u0430 \u042F\u043A\u043E\u0431\u0438 \u0432\u044B\u0440\u043E\u0436\u0434\u0435\u043D\u0430 \u0432 \u0442\u043E\u0447\u043A\u0435 (${x.map((v) => v.toPrecision(5)).join("; ")}) \u2014 \u0441\u043C\u0435\u043D\u0438\u0442\u0435 \u043D\u0430\u0447\u0430\u043B\u044C\u043D\u043E\u0435 \u043F\u0440\u0438\u0431\u043B\u0438\u0436\u0435\u043D\u0438\u0435`);
      }
      x = x.map((v, i) => v + dx[i]);
      const d = norm(dx);
      rows.push({ k, x: x.slice(), F: F.map((f) => f(x)), dx: d });
      if (!Number.isFinite(d) || d > 1e60) throw new CalcError("\u041C\u0435\u0442\u043E\u0434 \u041D\u044C\u044E\u0442\u043E\u043D\u0430 \u0440\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u2014 \u0441\u043C\u0435\u043D\u0438\u0442\u0435 \u043D\u0430\u0447\u0430\u043B\u044C\u043D\u043E\u0435 \u043F\u0440\u0438\u0431\u043B\u0438\u0436\u0435\u043D\u0438\u0435");
      if (d < eps) return { x, rows, J0, ok: true };
    }
    return { x, rows, J0, ok: false };
  }

  // src/core/approx.ts
  function checkTable(x, y, sort = true) {
    if (x.length !== y.length) throw new CalcError(`\u0427\u0438\u0441\u043B\u043E \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0439 x (${x.length}) \u0438 y (${y.length}) \u0440\u0430\u0437\u043B\u0438\u0447\u0430\u0435\u0442\u0441\u044F`);
    if (x.length < 2) throw new CalcError("\u041D\u0443\u0436\u043D\u043E \u0445\u043E\u0442\u044F \u0431\u044B \u0434\u0432\u0435 \u0442\u043E\u0447\u043A\u0438");
    if (new Set(x).size !== x.length) throw new CalcError("\u0417\u043D\u0430\u0447\u0435\u043D\u0438\u044F x \u043D\u0435 \u0434\u043E\u043B\u0436\u043D\u044B \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C\u0441\u044F");
    if (!sort) return { x, y };
    const idx = x.map((_, i) => i).sort((i, j) => x[i] - x[j]);
    return { x: idx.map((i) => x[i]), y: idx.map((i) => y[i]) };
  }
  function polyStr(c, prec = 6) {
    const parts = [];
    for (let k = c.length - 1; k >= 0; k--) {
      const v = c[k];
      if (Math.abs(v) < 1e-13) continue;
      const s = parts.length ? v < 0 ? " \u2212 " : " + " : v < 0 ? "\u2212" : "";
      const a = +Math.abs(v).toPrecision(prec);
      const mon = k === 0 ? "" : k === 1 ? "x" : `x^${k}`;
      parts.push(s + (a === 1 && k ? "" : String(a)) + (a !== 1 && k ? "\xB7" : "") + mon);
    }
    return parts.join("") || "0";
  }
  var polyVal = (c, x) => c.reduceRight((s, a) => s * x + a, 0);
  function newtonPoly(x, y) {
    checkTable(x, y, false);
    const n = x.length;
    const dd = [y.slice()];
    for (let k = 1; k < n; k++)
      dd.push(Array.from({ length: n - k }, (_, i) => (dd[k - 1][i + 1] - dd[k - 1][i]) / (x[i + k] - x[i])));
    const a = dd.map((r) => r[0]);
    const value = (t) => {
      let s = a[n - 1];
      for (let k = n - 2; k >= 0; k--) s = a[k] + (t - x[k]) * s;
      return s;
    };
    let coef = new Array(n).fill(0), w = [1];
    for (let k = 0; k < n; k++) {
      w.forEach((v, i) => {
        coef[i] += a[k] * v;
      });
      const nw = new Array(w.length + 1).fill(0);
      w.forEach((v, i) => {
        nw[i] -= x[k] * v;
        nw[i + 1] += v;
      });
      w = nw;
    }
    coef = coef.slice(0, n);
    const term = (k) => Array.from({ length: k }, (_, i) => x[i] === 0 ? "x" : `(x ${x[i] < 0 ? "+" : "\u2212"} ${+Math.abs(x[i]).toPrecision(6)})`).join("");
    const form = a.map((v, k) => k ? (v < 0 ? " \u2212 " : " + ") + `${+Math.abs(v).toPrecision(6)}` + (k ? "\xB7" + term(k) : "") : `${+v.toPrecision(6)}`).join("");
    return { dd, a, value, coef, form, power: polyStr(coef) };
  }
  function piecewiseLinear(x0, y0) {
    const { x, y } = checkTable(x0, y0);
    const k = x.slice(1).map((xi, i) => (y[i + 1] - y[i]) / (xi - x[i]));
    const b = k.map((ki, i) => y[i] - ki * x[i]);
    const seg = (t) => {
      let i = 0;
      while (i < k.length - 1 && t > x[i + 1]) i++;
      return i;
    };
    return { x, y, k, b, value: (t) => {
      const i = seg(t);
      return k[i] * t + b[i];
    } };
  }
  function cubicSpline(x0, y0, bc = "natural", s0 = 0, sn = 0) {
    const { x, y } = checkTable(x0, y0);
    const n = x.length - 1;
    const h = x.slice(1).map((v, i) => v - x[i]);
    const al = new Array(n + 1).fill(0), be = new Array(n + 1).fill(0), ga = new Array(n + 1).fill(0), de = new Array(n + 1).fill(0);
    if (bc === "natural") {
      be[0] = 1;
      be[n] = 1;
    } else {
      be[0] = 2 * h[0];
      ga[0] = h[0];
      de[0] = 3 * ((y[1] - y[0]) / h[0] - s0);
      al[n] = h[n - 1];
      be[n] = 2 * h[n - 1];
      de[n] = 3 * (sn - (y[n] - y[n - 1]) / h[n - 1]);
    }
    for (let i = 1; i < n; i++) {
      al[i] = h[i - 1];
      be[i] = 2 * (h[i - 1] + h[i]);
      ga[i] = h[i];
      de[i] = 3 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1]);
    }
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
      x0: x[i],
      x1: x[i + 1],
      a: y[i],
      b: (y[i + 1] - y[i]) / h[i] - h[i] * (2 * c[i] + c[i + 1]) / 3,
      c: c[i],
      d: (c[i + 1] - c[i]) / (3 * h[i])
    }));
    const find = (t) => {
      let lo = 0, hi = n - 1;
      while (lo < hi) {
        const m = lo + hi + 1 >> 1;
        if (x[m] <= t) lo = m;
        else hi = m - 1;
      }
      return lo;
    };
    const value = (t) => {
      const s = seg[find(t)], u = t - s.x0;
      return s.a + u * (s.b + u * (s.c + u * s.d));
    };
    return { x, y, h, seg, value, P, Q };
  }
  function leastSquares(x, y, m) {
    if (x.length !== y.length) throw new CalcError("\u0427\u0438\u0441\u043B\u043E \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0439 x \u0438 y \u0440\u0430\u0437\u043B\u0438\u0447\u0430\u0435\u0442\u0441\u044F");
    if (!Number.isInteger(m) || m < 0) throw new CalcError("\u0421\u0442\u0435\u043F\u0435\u043D\u044C \u043C\u043D\u043E\u0433\u043E\u0447\u043B\u0435\u043D\u0430 \u2014 \u0446\u0435\u043B\u043E\u0435 \u043D\u0435\u043E\u0442\u0440\u0438\u0446\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u0447\u0438\u0441\u043B\u043E");
    if (m >= new Set(x).size) throw new CalcError(`\u0414\u043B\u044F \u0441\u0442\u0435\u043F\u0435\u043D\u0438 ${m} \u043D\u0443\u0436\u043D\u043E \u043D\u0435 \u043C\u0435\u043D\u0435\u0435 ${m + 1} \u0440\u0430\u0437\u043B\u0438\u0447\u043D\u044B\u0445 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0439 x`);
    const n = x.length;
    const G = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: m + 1 }, (_2, k) => x.reduce((s, t) => s + t ** (j + k), 0)));
    const r = Array.from({ length: m + 1 }, (_, j) => x.reduce((s, t, i) => s + y[i] * t ** j, 0));
    const c = gauss(G, r).x;
    const f = (t) => polyVal(c, t);
    const e = x.map((t, i) => y[i] - f(t));
    const S = e.reduce((s, v) => s + v * v, 0);
    return { c, G, r, value: f, e, S, delta: Math.sqrt(S / (n - m - 1 || 1)), str: polyStr(c) };
  }
  function expFit(x, y) {
    if (y.some((v) => v <= 0)) throw new CalcError("\u0414\u043B\u044F \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0439 \u0437\u0430\u0432\u0438\u0441\u0438\u043C\u043E\u0441\u0442\u0438 \u0432\u0441\u0435 y \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C > 0");
    const lin = leastSquares(x, y.map(Math.log), 1);
    const a = Math.exp(lin.c[0]), b = lin.c[1];
    const f = (t) => a * Math.exp(b * t);
    const S = x.reduce((s, t, i) => s + (y[i] - f(t)) ** 2, 0);
    return { a, b, value: f, S };
  }

  // src/core/integrate.ts
  var RULES = {
    left: { title: "\u041B\u0435\u0432\u044B\u0445 \u043F\u0440\u044F\u043C\u043E\u0443\u0433\u043E\u043B\u044C\u043D\u0438\u043A\u043E\u0432", p: 1, span: 1, q: (f, a, b) => (b - a) * f(a) },
    right: { title: "\u041F\u0440\u0430\u0432\u044B\u0445 \u043F\u0440\u044F\u043C\u043E\u0443\u0433\u043E\u043B\u044C\u043D\u0438\u043A\u043E\u0432", p: 1, span: 1, q: (f, a, b) => (b - a) * f(b) },
    middle: { title: "\u0421\u0440\u0435\u0434\u043D\u0438\u0445 \u043F\u0440\u044F\u043C\u043E\u0443\u0433\u043E\u043B\u044C\u043D\u0438\u043A\u043E\u0432", p: 2, span: 1, q: (f, a, b) => (b - a) * f((a + b) / 2) },
    trapezoid: { title: "\u0422\u0440\u0430\u043F\u0435\u0446\u0438\u0439", p: 2, span: 1, q: (f, a, b) => (b - a) * (f(a) + f(b)) / 2 },
    // элементарная формула Симпсона на сдвоенном шаге [x₂ᵢ, x₂ᵢ₊₂]
    simpson: { title: "\u0421\u0438\u043C\u043F\u0441\u043E\u043D\u0430", p: 4, span: 2, q: (f, a, b) => (b - a) / 6 * (f(a) + 4 * f((a + b) / 2) + f(b)) }
  };
  function composite(f, a, b, n, rule) {
    const R = RULES[rule], h = (b - a) / n;
    let s = 0;
    for (let i = 0; i < n; i += R.span) s += R.q(f, a + i * h, a + (i + R.span) * h);
    return s;
  }
  var GL_X = [0, -0.5384693101056831, 0.5384693101056831, -0.906179845938664, 0.906179845938664];
  var GL_W = [0.5688888888888889, 0.4786286704993665, 0.4786286704993665, 0.2369268850561891, 0.2369268850561891];
  function gaussLegendre(f, a, b, m = 400) {
    const h = (b - a) / m;
    let s = 0;
    for (let i = 0; i < m; i++) {
      const c = a + (i + 0.5) * h;
      for (let k = 0; k < 5; k++) s += GL_W[k] * f(c + GL_X[k] * h / 2);
    }
    return s * h / 2;
  }
  function integrate(f, a, b, n, rule) {
    if (a === b) throw new CalcError("\u041F\u0440\u0435\u0434\u0435\u043B\u044B \u0438\u043D\u0442\u0435\u0433\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u044E\u0442");
    if (!Number.isInteger(n) || n < 1) throw new CalcError("\u0427\u0438\u0441\u043B\u043E \u0448\u0430\u0433\u043E\u0432 n \u2014 \u0446\u0435\u043B\u043E\u0435 \u2265 1");
    const R = RULES[rule];
    if (n % R.span) throw new CalcError("\u0414\u043B\u044F \u0444\u043E\u0440\u043C\u0443\u043B\u044B \u0421\u0438\u043C\u043F\u0441\u043E\u043D\u0430 \u0447\u0438\u0441\u043B\u043E \u0448\u0430\u0433\u043E\u0432 n \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0447\u0451\u0442\u043D\u044B\u043C");
    const h = (b - a) / n;
    for (let i = 0; i <= 2 * n; i++) if (!Number.isFinite(f(a + i * h / 2)))
      throw new CalcError(`f(x) \u043D\u0435 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0430 \u043F\u0440\u0438 x = ${+(a + i * h / 2).toPrecision(6)} (\u0438\u043D\u0442\u0435\u0433\u0440\u0430\u043B \u043D\u0435\u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0439?)`);
    const k = 2 ** R.p - 1;
    const parts = [];
    for (let i = 0, j = 1; i < n; i += R.span, j++) {
      const x0 = a + i * h, x1 = a + (i + R.span) * h, xm = (x0 + x1) / 2;
      const Ih3 = R.q(f, x0, x1);
      const Ih22 = R.q(f, x0, xm) + R.q(f, xm, x1);
      parts.push({ i: j, a: x0, b: x1, Ih: Ih3, Ih2: Ih22, R: (Ih22 - Ih3) / k, err: gaussLegendre(f, x0, x1, 4) - Ih22 });
    }
    const Ih = parts.reduce((s, p) => s + p.Ih, 0), Ih2 = parts.reduce((s, p) => s + p.Ih2, 0);
    const exact = gaussLegendre(f, a, b);
    return { rule, title: R.title, p: R.p, h, n, Ih, Ih2, R: (Ih2 - Ih) / k, Irich: Ih2 + (Ih2 - Ih) / k, exact, err: exact - Ih2, parts };
  }
  function untilEps(f, a, b, eps, rule) {
    const R = RULES[rule];
    let n = R.span * 2, I1 = composite(f, a, b, n, rule);
    const log = [{ n, I: I1, R: NaN }];
    while (n < 2 ** 22) {
      n *= 2;
      const I2 = composite(f, a, b, n, rule), r = (I2 - I1) / (2 ** R.p - 1);
      log.push({ n, I: I2, R: r });
      if (Math.abs(r) < eps) return { n, I: I2 + r, log, ok: true };
      I1 = I2;
    }
    return { n, I: I1, log, ok: false };
  }

  // src/core/differentiate.ts
  var fact = (n) => {
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  };
  function coefficients(nodes, xs, k) {
    const m = nodes.length;
    if (!Number.isInteger(k) || k < 1) throw new CalcError("\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u043D\u043E\u0439 \u2014 \u0446\u0435\u043B\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u2265 1");
    if (m <= k) throw new CalcError(`\u0414\u043B\u044F ${k}-\u0439 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u043D\u043E\u0439 \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043D\u0435 \u043C\u0435\u043D\u0435\u0435 ${k + 1} \u0443\u0437\u043B\u043E\u0432`);
    if (new Set(nodes).size !== m) throw new CalcError("\u0423\u0437\u043B\u044B \u043D\u0435 \u0434\u043E\u043B\u0436\u043D\u044B \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0442\u044C");
    const t = nodes.map((v) => v - xs);
    const V = Array.from({ length: m }, (_, j) => t.map((ti) => ti ** j));
    const rhs = Array.from({ length: m }, (_, j) => j === k ? fact(k) : 0);
    const sc = Math.max(...t.map(Math.abs));
    const Vs = Array.from({ length: m }, (_, j) => t.map((ti) => (ti / sc) ** j));
    const A = gauss(Vs, rhs).x.map((a) => a / sc ** k);
    const big = Math.max(...A.map(Math.abs));
    A.forEach((v, i) => {
      if (Math.abs(v) < 1e-11 * big) A[i] = 0;
    });
    let p = m, mu = 0;
    for (let j = m; j <= m + 3; j++) {
      mu = A.reduce((s, a, i) => s + a * t[i] ** j, 0);
      const sc2 = A.reduce((s, a, i) => s + Math.abs(a * t[i] ** j), 0);
      if (Math.abs(mu) > 1e-9 * sc2) {
        p = j;
        break;
      }
    }
    return { A, V, rhs, t, order: p - k, remainder: mu / fact(p), p };
  }
  function reference(f, xs, k) {
    const nodes = Array.from({ length: 9 }, (_, i) => xs + (i - 4) * 0.01 * Math.max(1, Math.abs(xs)) * (k > 2 ? 2 : 1));
    const { A } = coefficients(nodes, xs, k);
    return A.reduce((s, a, i) => s + a * f(nodes[i]), 0);
  }
  function differentiate(nodes, xs, k, values) {
    if (values.length !== nodes.length) throw new CalcError(`\u0417\u043D\u0430\u0447\u0435\u043D\u0438\u0439 \u0444\u0443\u043D\u043A\u0446\u0438\u0438 ${values.length}, \u0430 \u0443\u0437\u043B\u043E\u0432 ${nodes.length}`);
    const c = coefficients(nodes, xs, k);
    return { ...c, value: c.A.reduce((s, a, i) => s + a * values[i], 0) };
  }

  // src/ui/chart.ts
  var COLORS = ["#0f766e", "#e11d48", "#7c3aed", "#d97706", "#2563eb", "#059669", "#db2777", "#475569"];
  var NS = "http://www.w3.org/2000/svg";
  function step(range, n) {
    const r = range / n, p = 10 ** Math.floor(Math.log10(r)), m = r / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }
  var lab = (v, s) => {
    if (Math.abs(v) < s / 1e6) return "0";
    if (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) return v.toExponential(1);
    return String(+v.toFixed(Math.max(0, -Math.floor(Math.log10(s)) + 1)));
  };
  var SvgChart = class {
    constructor(host) {
      this.host = host;
      this.series = [];
      this.v = { x0: -1, x1: 1, y0: -1, y1: 1 };
      this.home = { ...this.v };
      this.W = 600;
      this.H = 360;
      this.m = { l: 54, r: 14, t: 34, b: 34 };
      this.title = "";
      this.xName = "x";
      this.yName = "y";
      host.classList.add("chart");
      host.innerHTML = `<div class="chart-tools"><button title="\u0423\u0432\u0435\u043B\u0438\u0447\u0438\u0442\u044C">+</button><button title="\u0423\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u044C">\u2212</button><button title="\u0418\u0441\u0445\u043E\u0434\u043D\u044B\u0439 \u043C\u0430\u0441\u0448\u0442\u0430\u0431">\u27F2</button><span class="readout"></span></div>`;
      this.svg = document.createElementNS(NS, "svg");
      host.appendChild(this.svg);
      this.readout = host.querySelector(".readout");
      const [bi, bo, br] = Array.from(host.querySelectorAll("button"));
      bi.onclick = () => this.zoom(0.7);
      bo.onclick = () => this.zoom(1 / 0.7);
      br.onclick = () => {
        this.v = { ...this.home };
        this.render();
      };
      let drag = null;
      this.svg.addEventListener("pointerdown", (e) => {
        drag = { x: e.clientX, y: e.clientY, v: { ...this.v } };
        this.svg.setPointerCapture(e.pointerId);
      });
      this.svg.addEventListener("pointerup", () => {
        drag = null;
      });
      this.svg.addEventListener("pointermove", (e) => {
        const r = this.svg.getBoundingClientRect();
        const sx = (e.clientX - r.left) * this.W / r.width, sy = (e.clientY - r.top) * this.H / r.height;
        const wx = this.v.x0 + (sx - this.m.l) / this.pw() * (this.v.x1 - this.v.x0);
        const wy = this.v.y1 - (sy - this.m.t) / this.ph() * (this.v.y1 - this.v.y0);
        this.readout.textContent = `x = ${wx.toPrecision(5)}   y = ${wy.toPrecision(5)}`;
        if (drag) {
          const dx = (e.clientX - drag.x) / r.width * this.W / this.pw() * (drag.v.x1 - drag.v.x0);
          const dy = (e.clientY - drag.y) / r.height * this.H / this.ph() * (drag.v.y1 - drag.v.y0);
          this.v = { x0: drag.v.x0 - dx, x1: drag.v.x1 - dx, y0: drag.v.y0 + dy, y1: drag.v.y1 + dy };
          this.render();
        }
      });
      this.svg.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15);
      }, { passive: false });
      this.render();
    }
    pw() {
      return this.W - this.m.l - this.m.r;
    }
    ph() {
      return this.H - this.m.t - this.m.b;
    }
    zoom(k) {
      const cx = (this.v.x0 + this.v.x1) / 2, cy = (this.v.y0 + this.v.y1) / 2;
      this.v = { x0: cx + (this.v.x0 - cx) * k, x1: cx + (this.v.x1 - cx) * k, y0: cy + (this.v.y0 - cy) * k, y1: cy + (this.v.y1 - cy) * k };
      this.render();
    }
    reset(title = "", xName = "x", yName = "y") {
      this.series = [];
      this.title = title;
      this.xName = xName;
      this.yName = yName;
      return this;
    }
    add(s) {
      this.series.push(s);
      return this;
    }
    view(x0, x1, y0, y1) {
      this.v = { x0, x1, y0, y1 };
      this.home = { ...this.v };
      return this;
    }
    /** Автомасштаб: по x — заданный отрезок или данные, по y — значения с отсечением выбросов */
    fit(x0, x1, pad = 0.06) {
      const xs = [], ys = [];
      for (const s of this.series) {
        if (s.kind === "line" || s.kind === "dots") s.pts.forEach(([x, y]) => {
          xs.push(x);
          ys.push(y);
        });
        if (s.kind === "poly") s.polys.flat().forEach(([x, y]) => {
          xs.push(x);
          ys.push(y);
        });
      }
      if (x0 === void 0 || x1 === void 0) {
        x0 = Math.min(...xs);
        x1 = Math.max(...xs);
        if (!isFinite(x0)) {
          x0 = -1;
          x1 = 1;
        }
        const d2 = x1 - x0 || 1;
        x0 -= d2 * pad;
        x1 += d2 * pad;
      }
      for (const s of this.series) if (s.kind === "fn") {
        const a = Math.max(x0, s.from ?? -Infinity), b = Math.min(x1, s.to ?? Infinity);
        for (let i = 0; i <= 200; i++) {
          const y = s.f(a + (b - a) * i / 200);
          if (isFinite(y)) ys.push(y);
        }
      }
      ys.sort((p, q) => p - q);
      let y0 = ys[0] ?? -1, y1 = ys[ys.length - 1] ?? 1;
      if (ys.length > 40) {
        const lo = ys[Math.floor(ys.length * 0.03)], hi = ys[Math.ceil(ys.length * 0.97) - 1];
        if (y1 - y0 > 15 * (hi - lo + 1e-12)) {
          y0 = lo;
          y1 = hi;
        }
      }
      const d = y1 - y0 || Math.max(1, Math.abs(y1));
      return this.view(x0, x1, y0 - d * 0.1, y1 + d * 0.1);
    }
    X(x) {
      return this.m.l + (x - this.v.x0) / (this.v.x1 - this.v.x0) * this.pw();
    }
    Y(y) {
      return this.m.t + (this.v.y1 - y) / (this.v.y1 - this.v.y0) * this.ph();
    }
    el(tag2, attrs, parent = this.svg) {
      const e = document.createElementNS(NS, tag2);
      for (const k in attrs) e.setAttribute(k, String(attrs[k]));
      parent.appendChild(e);
      return e;
    }
    render() {
      const svg = this.svg;
      svg.innerHTML = "";
      svg.setAttribute("viewBox", `0 0 ${this.W} ${this.H}`);
      const { l, t } = this.m, pw = this.pw(), ph = this.ph(), v = this.v;
      this.el("rect", { x: 0, y: 0, width: this.W, height: this.H, class: "bg" });
      const sx = step(v.x1 - v.x0, 8), sy = step(v.y1 - v.y0, 6);
      const grid = this.el("g", { class: "grid" });
      for (let x = Math.ceil(v.x0 / sx) * sx; x <= v.x1 + 1e-12; x += sx) {
        this.el("line", { x1: this.X(x), x2: this.X(x), y1: t, y2: t + ph }, grid);
        const tx = this.el("text", { x: this.X(x), y: t + ph + 15, "text-anchor": "middle", class: "tick" });
        tx.textContent = lab(x, sx);
      }
      for (let y = Math.ceil(v.y0 / sy) * sy; y <= v.y1 + 1e-12; y += sy) {
        this.el("line", { x1: l, x2: l + pw, y1: this.Y(y), y2: this.Y(y) }, grid);
        const ty = this.el("text", { x: l - 6, y: this.Y(y) + 4, "text-anchor": "end", class: "tick" });
        ty.textContent = lab(y, sy);
      }
      if (v.y0 < 0 && v.y1 > 0) this.el("line", { x1: l, x2: l + pw, y1: this.Y(0), y2: this.Y(0), class: "axis" });
      if (v.x0 < 0 && v.x1 > 0) this.el("line", { x1: this.X(0), x2: this.X(0), y1: t, y2: t + ph, class: "axis" });
      const clipId = "c" + Math.random().toString(36).slice(2);
      const cp = this.el("clipPath", { id: clipId });
      this.el("rect", { x: l, y: t, width: pw, height: ph }, cp);
      const g = this.el("g", { "clip-path": `url(#${clipId})` });
      for (const s of this.series) {
        if (s.kind === "poly") for (const p of s.polys)
          this.el("polygon", { points: p.map(([x, y]) => `${this.X(x)},${this.Y(y)}`).join(" "), fill: s.color, "fill-opacity": 0.18, stroke: s.color, "stroke-opacity": 0.6, "stroke-width": 0.8 }, g);
        else if (s.kind === "vline")
          this.el("line", { x1: this.X(s.x), x2: this.X(s.x), y1: t, y2: t + ph, stroke: s.color, "stroke-dasharray": "4 3", "stroke-width": 1 }, g);
        else if (s.kind === "fn") {
          const a = Math.max(v.x0, s.from ?? -Infinity), b = Math.min(v.x1, s.to ?? Infinity);
          if (b <= a) continue;
          let d = "", pen = false, prev = NaN;
          const N = 600, span = v.y1 - v.y0;
          for (let i = 0; i <= N; i++) {
            const x = a + (b - a) * i / N, y = s.f(x);
            if (!isFinite(y) || isFinite(prev) && Math.abs(y - prev) > 3 * span) {
              pen = false;
              prev = y;
              continue;
            }
            const Y = Math.max(-5e3, Math.min(5e3, this.Y(y)));
            d += (pen ? "L" : "M") + this.X(x).toFixed(2) + "," + Y.toFixed(2);
            pen = true;
            prev = y;
          }
          this.el("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width ?? 2, "stroke-dasharray": s.dash ?? "" }, g);
        } else if (s.kind === "line")
          this.el("polyline", { points: s.pts.map(([x, y]) => `${this.X(x)},${this.Y(y)}`).join(" "), fill: "none", stroke: s.color, "stroke-width": s.width ?? 2, "stroke-dasharray": s.dash ?? "" }, g);
        else if (s.kind === "dots")
          for (const [x, y] of s.pts) this.el("circle", { cx: this.X(x), cy: this.Y(y), r: s.r ?? 4, fill: s.hollow ? "var(--panel)" : s.color, stroke: s.color, "stroke-width": 1.6 }, g);
        else if (s.kind === "implicit") {
          const nx = 220, ny = 150, cell = [];
          const gx = (i) => v.x0 + (v.x1 - v.x0) * i / nx, gy = (j) => v.y0 + (v.y1 - v.y0) * j / ny;
          for (let i = 0; i <= nx; i++) {
            cell.push([]);
            for (let j = 0; j <= ny; j++) cell[i].push(s.F(gx(i), gy(j)));
          }
          let d = "";
          const cut = (a, b, fa, fb) => a + (b - a) * fa / (fa - fb);
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
            const a = cell[i][j], b = cell[i + 1][j], c = cell[i][j + 1], e = cell[i + 1][j + 1];
            if (![a, b, c, e].every(isFinite)) continue;
            const P = [];
            if (a > 0 !== b > 0) P.push([cut(gx(i), gx(i + 1), a, b), gy(j)]);
            if (b > 0 !== e > 0) P.push([gx(i + 1), cut(gy(j), gy(j + 1), b, e)]);
            if (c > 0 !== e > 0) P.push([cut(gx(i), gx(i + 1), c, e), gy(j + 1)]);
            if (a > 0 !== c > 0) P.push([gx(i), cut(gy(j), gy(j + 1), a, c)]);
            if (P.length < 2) continue;
            const mx = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(e));
            if (P.some(([px, py]) => !(Math.abs(s.F(px, py)) < 0.6 * mx))) continue;
            for (let q = 0; q + 1 < P.length; q += 2) d += `M${this.X(P[q][0]).toFixed(1)},${this.Y(P[q][1]).toFixed(1)}L${this.X(P[q + 1][0]).toFixed(1)},${this.Y(P[q + 1][1]).toFixed(1)}`;
          }
          this.el("path", { d, fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linecap": "round" }, g);
        }
      }
      this.el("rect", { x: l, y: t, width: pw, height: ph, class: "frame" });
      const tt = this.el("text", { x: l, y: 20, class: "title" });
      tt.textContent = this.title;
      const xl = this.el("text", { x: l + pw, y: this.H - 4, "text-anchor": "end", class: "axlabel" });
      xl.textContent = this.xName;
      const yl = this.el("text", { x: 12, y: t + 4, class: "axlabel", transform: `rotate(-90 12 ${t + 4})`, "text-anchor": "end" });
      yl.textContent = this.yName;
      const items = this.series.filter((s) => s.label);
      if (items.length) {
        const lg = this.el("g", { class: "legend" });
        const w = Math.max(...items.map((s) => s.label.length)) * 6.6 + 36, h = items.length * 17 + 8;
        const x = l + pw - w - 6, y = t + 6;
        this.el("rect", { x, y, width: w, height: h, rx: 6 }, lg);
        items.forEach((s, i) => {
          const yy = y + 14 + i * 17;
          if (s.kind === "dots") this.el("circle", { cx: x + 14, cy: yy - 4, r: 4, fill: s.color }, lg);
          else if (s.kind === "poly") this.el("rect", { x: x + 6, y: yy - 10, width: 16, height: 11, fill: s.color, "fill-opacity": 0.3, stroke: s.color }, lg);
          else this.el("line", { x1: x + 5, x2: x + 23, y1: yy - 4, y2: yy - 4, stroke: s.color, "stroke-width": 2.2, "stroke-dasharray": s.dash ?? (s.kind === "vline" ? "4 3" : "") }, lg);
          const tx = this.el("text", { x: x + 30, y: yy, class: "ltext" }, lg);
          tx.textContent = s.label;
        });
      }
    }
  };

  // src/ui/main.ts
  var $ = (id) => document.getElementById(id);
  var digits = () => +$("prec").value;
  var fmt = (x) => {
    if (x === void 0 || x === null || Number.isNaN(x)) return "\u2014";
    if (!Number.isFinite(x)) return String(x);
    if (x === 0) return "0";
    const a = Math.abs(x);
    if (a < 1e-4 || a >= 1e7) return pow10(x.toExponential(Math.min(digits() - 1, 3)));
    return String(+x.toPrecision(digits()));
  };
  var SUP = { "-": "\u207B", "0": "\u2070", "1": "\xB9", "2": "\xB2", "3": "\xB3", "4": "\u2074", "5": "\u2075", "6": "\u2076", "7": "\u2077", "8": "\u2078", "9": "\u2079" };
  function pow10(s) {
    const [m, e] = s.split("e");
    const ee = String(+e);
    return ee === "0" ? m : `${m}\xB710${ee.split("").map((c) => SUP[c]).join("")}`;
  }
  var sci = (x) => Number.isFinite(x) ? x === 0 ? "0" : pow10(x.toExponential(2)) : "\u2014";
  var low = ["\u2080", "\u2081", "\u2082", "\u2083", "\u2084", "\u2085", "\u2086", "\u2087", "\u2088", "\u2089"];
  var ix = (i) => String(i).split("").map((d) => low[+d]).join("");
  var esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  var InputErr = class extends Error {
  };
  function fail(id, msg) {
    const el = $(id);
    el.classList.add("invalid");
    el.focus();
    throw new InputErr(msg);
  }
  function caption(id) {
    const s = $(id).closest("label")?.querySelector("span");
    return s ? s.textContent.trim() : id;
  }
  function num(id, o = {}) {
    const el = $(id);
    el.classList.remove("invalid");
    if (!el.value.trim()) {
      if (o.optional) return NaN;
      fail(id, `\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u043F\u043E\u043B\u0435 \xAB${caption(id)}\xBB`);
    }
    let v;
    try {
      v = parseNumber(el.value);
    } catch (e) {
      fail(id, `\xAB${caption(id)}\xBB: \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \xAB${el.value}\xBB ${e.message}`);
    }
    if (o.int && !Number.isInteger(v)) fail(id, `\xAB${caption(id)}\xBB \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0446\u0435\u043B\u044B\u043C`);
    if (o.min !== void 0 && v < o.min) fail(id, `\xAB${caption(id)}\xBB \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435 \u043C\u0435\u043D\u044C\u0448\u0435 ${o.min}`);
    if (o.gt !== void 0 && !(v > o.gt)) fail(id, `\xAB${caption(id)}\xBB \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0431\u043E\u043B\u044C\u0448\u0435 ${o.gt}`);
    return v;
  }
  function nums(id, min = 1) {
    const el = $(id);
    el.classList.remove("invalid");
    let v;
    try {
      v = parseList(el.value);
    } catch (e) {
      fail(id, `\xAB${caption(id)}\xBB: ${e.message}`);
    }
    if (v.length < min) fail(id, `\xAB${caption(id)}\xBB: \u043D\u0443\u0436\u043D\u043E \u043D\u0435 \u043C\u0435\u043D\u044C\u0448\u0435 ${min} \u0447\u0438\u0441\u0435\u043B`);
    return v;
  }
  function f1(id, optional = false) {
    const el = $(id);
    el.classList.remove("invalid");
    if (!el.value.trim()) {
      if (optional) return null;
      fail(id, `\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0444\u0443\u043D\u043A\u0446\u0438\u044E \u0432 \u043F\u043E\u043B\u0435 \xAB${caption(id)}\xBB`);
    }
    try {
      return fn1(el.value);
    } catch (e) {
      fail(id, `\u041E\u0448\u0438\u0431\u043A\u0430 \u0432 \u0444\u043E\u0440\u043C\u0443\u043B\u0435 \xAB${el.value}\xBB: ${e.message}`);
    }
  }
  function guard(prefix, fn) {
    return () => {
      const m = $(prefix + "-msg");
      m.className = "msg";
      m.textContent = "";
      try {
        fn();
      } catch (e) {
        m.textContent = (e instanceof InputErr || e instanceof CalcError ? "" : "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430: ") + e.message;
        m.classList.add("show");
        if (!(e instanceof InputErr || e instanceof CalcError)) console.error(e);
      }
    };
  }
  var table = (head, rows, mark) => `<div class="tw"><table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r, i) => `<tr${mark && mark(i) ? ' class="mark"' : ""}>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>`;
  var kv = (pairs) => `<div class="kv">${pairs.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join("")}</div>`;
  var mat = (M, cap, o = {}) => `<figure><figcaption>${cap}</figcaption><table class="mat">${M.map((r, i) => `<tr>${r.map((v, j) => `<td class="${j === o.sep ? "sep" : ""}${o.pv && o.pv[0] === i && o.pv[1] === j ? " pv" : ""}">${fmt(v)}</td>`).join("")}</tr>`).join("")}</table></figure>`;
  var tag = (ok, yes, no, warn = false) => `<span class="tag ${ok ? "ok" : warn ? "warn" : "bad"}">${ok ? yes : no}</span>`;
  var fold = (title, body, open = false) => `<details${open ? " open" : ""}><summary>${title}</summary>${body}</details>`;
  function frac(x) {
    if (Math.abs(x) < 1e-12) return "0";
    for (let q = 1; q <= 5e3; q++) {
      const p = Math.round(x * q);
      if (Math.abs(p / q - x) < 1e-9 * Math.max(1, Math.abs(x))) return q === 1 ? String(p) : `${p}/${q}`;
    }
    return fmt(x);
  }
  function show(hash) {
    const id = (hash || "#lin").slice(1);
    document.querySelectorAll(".page").forEach((p) => p.classList.toggle("on", p.id === id));
    document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + id));
  }
  window.addEventListener("hashchange", () => show(location.hash));
  show(location.hash);
  var setTheme = (t) => {
    document.documentElement.dataset.theme = t;
    $("theme").textContent = t === "dark" ? "\u25D1 \u0421\u0432\u0435\u0442\u043B\u0430\u044F \u0442\u0435\u043C\u0430" : "\u25D0 \u0422\u0451\u043C\u043D\u0430\u044F \u0442\u0435\u043C\u0430";
    try {
      localStorage.setItem("numkit-theme", t);
    } catch {
    }
  };
  try {
    setTheme(localStorage.getItem("numkit-theme") || "light");
  } catch {
    setTheme("light");
  }
  $("theme").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  document.querySelectorAll(".page").forEach((p) => {
    const res = p.querySelector(".res");
    p.querySelector(".copy").onclick = () => {
      navigator.clipboard?.writeText(res.innerText);
    };
    p.querySelector(".save").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([(p.querySelector("h1").textContent || "") + "\n\n" + res.innerText], { type: "text/plain;charset=utf-8" }));
      a.download = `numkit-${p.id}.txt`;
      a.click();
    };
  });
  document.addEventListener("input", (e) => e.target.classList?.remove("invalid"));
  $("prec").addEventListener("change", () => document.querySelector(".page.on .go")?.click());
  var charts = {
    lin: new SvgChart($("lin-chart")),
    nl: new SvgChart($("nl-chart")),
    ap: new SvgChart($("ap-chart")),
    int: new SvgChart($("in-chart")),
    d1: new SvgChart($("df-chart")),
    d2: new SvgChart($("df-chart2"))
  };
  function readSystem() {
    const lines = $("lin-M").value.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!lines.length) fail("lin-M", "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u043D\u0443\u044E \u043C\u0430\u0442\u0440\u0438\u0446\u0443 \u0441\u0438\u0441\u0442\u0435\u043C\u044B");
    const rows = lines.map((l, i) => {
      try {
        return parseList(l.replace("|", " "));
      } catch (e) {
        fail("lin-M", `\u0421\u0442\u0440\u043E\u043A\u0430 ${i + 1}: ${e.message}`);
      }
    });
    const n = rows.length;
    rows.forEach((r, i) => {
      if (r.length !== n + 1) fail("lin-M", `\u0421\u0442\u0440\u043E\u043A\u0430 ${i + 1}: \u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F ${n + 1} \u0447\u0438\u0441\u0435\u043B (${n} \u043A\u043E\u044D\u0444\u0444\u0438\u0446\u0438\u0435\u043D\u0442\u043E\u0432 \u0438 \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u044B\u0439 \u0447\u043B\u0435\u043D), \u0430 \u0432\u0432\u0435\u0434\u0435\u043D\u043E ${r.length}`);
    });
    return { A: rows.map((r) => r.slice(0, n)), b: rows.map((r) => r[n]) };
  }
  var linMethod = () => $("lin-method").value;
  var syncLin = () => document.querySelectorAll(".iter-only").forEach((e) => {
    e.style.display = ["ja", "se", "cmp"].includes(linMethod()) ? "" : "none";
  });
  $("lin-method").addEventListener("change", () => {
    syncLin();
    $("lin-go").click();
  });
  syncLin();
  $("lin-go").onclick = guard("lin", () => {
    const { A, b } = readSystem();
    const n = A.length, m = linMethod();
    const xs = (x) => kv(x.map((v, i) => [`x${ix(i + 1)}`, fmt(v)]));
    let h = "";
    const ch = charts.lin;
    if (m === "gc" || m === "gr") {
      const r = gauss(A, b, m === "gc" ? "column" : "row");
      h += `<h3>\u0420\u0435\u0448\u0435\u043D\u0438\u0435</h3>${xs(r.x)}` + kv([["det A", fmt(r.det)], ["\u2016Ax \u2212 b\u2016\u221E", sci(r.res) + " " + tag(r.res < 1e-9, "\u0432\u0435\u0440\u043D\u043E", "\u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435")]]);
      h += fold(`\u041F\u0440\u044F\u043C\u043E\u0439 \u0445\u043E\u0434: \u0432\u044B\u0431\u043E\u0440 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430 \u043F\u043E ${m === "gc" ? "\u0441\u0442\u043E\u043B\u0431\u0446\u0443" : "\u0441\u0442\u0440\u043E\u043A\u0435"}`, '<div class="mats">' + r.steps.map((s) => mat(
        s.M,
        s.k ? `\u0428\u0430\u0433 ${s.k}: \u0432\u0435\u0434\u0443\u0449\u0438\u0439 ${fmt(s.pivot)}${s.note ? ", " + s.note : ""}${m === "gr" ? "<br>\u043F\u043E\u0440\u044F\u0434\u043E\u043A: " + s.perm.map((p) => "x" + ix(p + 1)).join(" ") : ""}` : "\u0418\u0441\u0445\u043E\u0434\u043D\u0430\u044F [A | b]",
        { sep: n, pv: s.k ? [s.k - 1, s.k - 1] : void 0 }
      )).join("") + "</div>", true);
      ch.reset("\u041A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u044B \u0440\u0435\u0448\u0435\u043D\u0438\u044F", "i", "x\u1D62").add({ kind: "line", pts: r.x.map((v, i) => [i + 1, v]), color: COLORS[0], dash: "3 3", width: 1 }).add({ kind: "dots", pts: r.x.map((v, i) => [i + 1, v]), color: COLORS[0], label: "x\u1D62", r: 5 }).fit(0.5, n + 0.5).render();
    } else if (m === "el") {
      const r = elementary(A, b);
      h += `<h3>\u0420\u0435\u0448\u0435\u043D\u0438\u0435</h3>${xs(r.x)}` + kv([["det A", fmt(r.det)], ["\u2016Ax \u2212 b\u2016\u221E", sci(r.res)], ["max|A\xB7A\u207B\xB9 \u2212 E|", sci(r.check) + " " + tag(r.check < 1e-9, "\u043E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u0432\u0435\u0440\u043D\u0430", "\u043E\u0448\u0438\u0431\u043A\u0430")]]);
      h += '<h3>\u041E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u043C\u0430\u0442\u0440\u0438\u0446\u0430 A\u207B\xB9 = U\u207B\xB9\xB7G</h3><div class="mats">' + mat(r.inv, "") + "</div>";
      h += fold("\u042D\u043B\u0435\u043C\u0435\u043D\u0442\u0430\u0440\u043D\u044B\u0435 \u043D\u0438\u0436\u043D\u0438\u0435 \u0442\u0440\u0435\u0443\u0433\u043E\u043B\u044C\u043D\u044B\u0435 \u043C\u0430\u0442\u0440\u0438\u0446\u044B L\u2096 (\u0438 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0438 P\u2096)", '<div class="mats">' + r.steps.map((s) => (s.P ? mat(s.P, `P${ix(s.k)}`) : "") + mat(s.L, `L${ix(s.k)}`) + mat(s.A, `L${ix(s.k)}${s.P ? "P" + ix(s.k) : ""}\xB7\u2026\xB7A`)).join("") + "</div>", true);
      h += fold("\u0420\u0430\u0437\u043B\u043E\u0436\u0435\u043D\u0438\u0435 P\xB7A = L\xB7U \u0438 \u043C\u0430\u0442\u0440\u0438\u0446\u0430 G = L\u2099\u208B\u2081P\u2099\u208B\u2081\u2026L\u2081P\u2081", '<div class="mats">' + mat(r.Pfull, "P") + mat(r.Lfull, "L") + mat(r.U, "U") + mat(r.G, "G") + mat(r.y.map((v) => [v]), "y = G\xB7b") + "</div>");
      ch.reset("\u041A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u044B \u0440\u0435\u0448\u0435\u043D\u0438\u044F", "i", "x\u1D62").add({ kind: "dots", pts: r.x.map((v, i) => [i + 1, v]), color: COLORS[2], label: "x\u1D62", r: 5 }).fit(0.5, n + 0.5).render();
    } else {
      const eps = num("lin-eps", { gt: 0 }), max = num("lin-max", { int: true, min: 1 });
      let x0;
      if ($("lin-x0").value.trim()) {
        x0 = nums("lin-x0");
        if (x0.length !== n) fail("lin-x0", `\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u043E\u0435 \u043F\u0440\u0438\u0431\u043B\u0438\u0436\u0435\u043D\u0438\u0435 \u0434\u043E\u043B\u0436\u043D\u043E \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C ${n} \u0447\u0438\u0441\u0435\u043B`);
      }
      const J = iterate(A, b, "jacobi", eps, max, x0), S = iterate(A, b, "seidel", eps, max, x0);
      const main = m === "se" ? S : J;
      const list = m === "cmp" ? [J, S] : [main];
      h += kv([
        ["\u0414\u0438\u0430\u0433\u043E\u043D\u0430\u043B\u044C\u043D\u043E\u0435 \u043F\u0440\u0435\u043E\u0431\u043B\u0430\u0434\u0430\u043D\u0438\u0435", tag(main.dominant, "\u0435\u0441\u0442\u044C", "\u043D\u0435\u0442", true)],
        ["q = \u2016B\u2016\u221E", fmt(main.q) + " " + tag(main.q < 1, "q < 1 \u2014 \u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F", "q \u2265 1 \u2014 \u0441\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u044C \u043D\u0435 \u0433\u0430\u0440\u0430\u043D\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0430", true)],
        ["\u0410\u043F\u0440\u0438\u043E\u0440\u043D\u0430\u044F \u043E\u0446\u0435\u043D\u043A\u0430 (\u042F\u043A\u043E\u0431\u0438)", J.aprioriK !== null ? `k \u2265 ${J.aprioriK}` : "\u2014"]
      ]);
      for (const r of list) {
        const name = r.method === "jacobi" ? "\u042F\u043A\u043E\u0431\u0438" : "\u0417\u0435\u0439\u0434\u0435\u043B\u044F";
        h += `<h3>\u041C\u0435\u0442\u043E\u0434 ${name}</h3>`;
        h += r.ok ? xs(r.x) + kv([["\u0418\u0442\u0435\u0440\u0430\u0446\u0438\u0439", String(r.rows.length - 1)], ["\u2016Ax \u2212 b\u2016\u221E", sci(r.res)]]) : `<div class="formula">${r.diverged ? "\u041F\u0440\u043E\u0446\u0435\u0441\u0441 \u0440\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F." : `\u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u043D\u0435 \u0434\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442\u0430 \u0437\u0430 ${max} \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0439.`} \u041F\u0435\u0440\u0435\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0443\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u044F \u0442\u0430\u043A, \u0447\u0442\u043E\u0431\u044B \u043C\u043E\u0434\u0443\u043B\u044C \u0434\u0438\u0430\u0433\u043E\u043D\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430 \u043F\u0440\u0435\u0432\u043E\u0441\u0445\u043E\u0434\u0438\u043B \u0441\u0443\u043C\u043C\u0443 \u043C\u043E\u0434\u0443\u043B\u0435\u0439 \u043E\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0445 \u0432 \u0441\u0442\u0440\u043E\u043A\u0435.</div>`;
        const rows = r.rows.length > 120 ? [...r.rows.slice(0, 60), ...r.rows.slice(-60)] : r.rows;
        h += fold(`\u0418\u0442\u0435\u0440\u0430\u0446\u0438\u0438 \u043C\u0435\u0442\u043E\u0434\u0430 ${name}`, table(["k", ...A.map((_, i) => `x${ix(i + 1)}`), "\u2016x\u1D4F \u2212 x\u1D4F\u207B\xB9\u2016"], rows.map((q) => [q.k, ...q.x.map(fmt), q.k ? sci(q.d) : "\u2014"])), m !== "cmp");
      }
      ch.reset("\u0421\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u044C: lg \u2016x\u1D4F \u2212 x\u1D4F\u207B\xB9\u2016", "k", "lg \u0394");
      [[J, COLORS[1], "\u042F\u043A\u043E\u0431\u0438"], [S, COLORS[0], "\u0417\u0435\u0439\u0434\u0435\u043B\u044C"]].forEach(([r, c, l]) => {
        const pts = r.rows.filter((q) => q.d > 0).map((q) => [q.k, Math.log10(q.d)]);
        ch.add({ kind: "line", pts, color: c, label: l }).add({ kind: "dots", pts, color: c, r: 2.5 });
      });
      ch.add({ kind: "line", pts: [[0, Math.log10(eps)], [Math.max(J.rows.length, S.rows.length), Math.log10(eps)]], color: COLORS[3], dash: "6 4", label: "lg \u03B5", width: 1.4 });
      ch.fit().render();
    }
    $("lin-res").innerHTML = h;
  });
  var nlMode = "eq";
  document.querySelectorAll("#nl .switch button").forEach((bt) => bt.onclick = () => {
    nlMode = bt.dataset.mode;
    document.querySelectorAll("#nl .switch button").forEach((x) => x.classList.toggle("on", x === bt));
    $("nl-eq").hidden = nlMode !== "eq";
    $("nl-sys").hidden = nlMode !== "sys";
  });
  $("nl-go").onclick = guard("nl", () => nlMode === "eq" ? solveEq() : solveSys());
  function solveEq() {
    const f = f1("nl-f");
    const a = num("nl-a"), b = num("nl-b");
    if (!(a < b)) fail("nl-b", "\u041F\u0440\u0430\u0432\u0430\u044F \u0433\u0440\u0430\u043D\u0438\u0446\u0430 b \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u0431\u043E\u043B\u044C\u0448\u0435 a");
    const N = num("nl-N", { int: true, min: 1 }), len = num("nl-len", { gt: 0 }), eps = num("nl-eps", { gt: 0 });
    const phi = f1("nl-phi", true) ?? void 0;
    const sep = separate(f, a, b, N);
    const ch = charts.nl.reset(`f(x) = ${f.src}`, "x", "f(x)");
    let h = fold(`\u0422\u0430\u0431\u0443\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435: h = ${fmt(sep.h)}`, table(
      ["x", "f(x)"],
      sep.grid.map(([x, y]) => [fmt(x), fmt(y)]),
      (i) => sep.brackets.some((q) => q.a === sep.grid[i][0])
    ));
    if (!sep.brackets.length) {
      $("nl-res").innerHTML = `<div class="formula">\u0421\u043C\u0435\u043D\u0430 \u0437\u043D\u0430\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430: \u043D\u0430 [${fmt(a)}; ${fmt(b)}] \u043A\u043E\u0440\u043D\u0435\u0439 \u043D\u0435\u0442 \u043B\u0438\u0431\u043E N \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u0430\u043B\u043E.</div>` + h;
      ch.add({ kind: "fn", f, color: COLORS[0], label: "f(x)" }).fit(a, b).render();
      return;
    }
    const sum = [], roots = [];
    let det = "";
    sep.brackets.forEach((q, i) => {
      det += `<h3>\u041A\u043E\u0440\u0435\u043D\u044C ${i + 1}: \u043E\u0442\u0440\u0435\u0437\u043E\u043A [${fmt(q.a)}; ${fmt(q.b)}]</h3>`;
      if (q.a === q.b) {
        roots.push(q.a);
        sum.push([i + 1, `[${fmt(q.a)}; ${fmt(q.b)}]`, "\u2014", fmt(q.a), "\u2014", fmt(q.a), "\u2014"]);
        return;
      }
      const bis = bisection(f, q.a, q.b, len);
      det += fold(
        `\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u043D\u043E\u0435 \u0434\u0435\u043B\u0435\u043D\u0438\u0435: ${bis.rows.length} \u0448\u0430\u0433\u043E\u0432 \u2192 [${fmt(bis.a)}; ${fmt(bis.b)}]`,
        table(["k", "c = (a+b)/2", "f(c)", "\u043D\u043E\u0432\u044B\u0439 a", "\u043D\u043E\u0432\u044B\u0439 b", "b \u2212 a"], bis.rows.map((r) => [r.k, fmt(r.c), fmt(r.fc), fmt(r.a), fmt(r.b), fmt(r.len)]))
      );
      const nw = newton(f, bis.a, bis.b, eps);
      det += fold(
        `\u041C\u0435\u0442\u043E\u0434 \u041D\u044C\u044E\u0442\u043E\u043D\u0430: x\u2080 = ${fmt(nw.x0)} (${nw.why}), \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0439 ${nw.rows.length}`,
        table(["k", "f(x\u2096\u208B\u2081)", "f\u2032(x\u2096\u208B\u2081)", "x\u2096", "|x\u2096 \u2212 x\u2096\u208B\u2081|"], nw.rows.map((r) => [r.k, fmt(r.fx), fmt(r.dfx), fmt(r.x), sci(r.dx)])),
        i === 0
      );
      let si = null;
      try {
        si = simpleIteration(f, bis.a, bis.b, eps, phi);
        det += fold(
          `\u041F\u0440\u043E\u0441\u0442\u0430\u044F \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u044F: q = ${fmt(si.q)}, \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0439 ${si.rows.length}`,
          `<div class="formula">${esc(si.descr)}</div>` + table(["k", "x\u2096 = \u03C6(x\u2096\u208B\u2081)", "|x\u2096 \u2212 x\u2096\u208B\u2081|"], si.rows.map((r) => [r.k, fmt(r.x), sci(r.dx)])),
          i === 0
        );
      } catch (e) {
        det += `<div class="formula">\u041F\u0440\u043E\u0441\u0442\u0430\u044F \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u044F: ${esc(e.message)}</div>`;
      }
      roots.push(nw.root);
      sum.push([i + 1, `[${fmt(q.a)}; ${fmt(q.b)}]`, `[${fmt(bis.a)}; ${fmt(bis.b)}]`, fmt(nw.root), nw.rows.length, si ? fmt(si.root) : "\u2014", si ? si.rows.length : "\u2014"]);
      ch.add({ kind: "vline", x: q.a, color: COLORS[3] }).add({ kind: "vline", x: q.b, color: COLORS[3] });
    });
    h = `<h3>\u041D\u0430\u0439\u0434\u0435\u043D\u043E \u043A\u043E\u0440\u043D\u0435\u0439: ${roots.length}</h3>` + table(["\u2116", "\u041E\u0442\u0434\u0435\u043B\u0451\u043D", "\u041F\u043E\u0441\u043B\u0435 \u0434\u0435\u043B\u0435\u043D\u0438\u044F", "\u041D\u044C\u044E\u0442\u043E\u043D", "\u0438\u0442.", "\u041F\u0440\u043E\u0441\u0442\u0430\u044F \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u044F", "\u0438\u0442."], sum) + h + det;
    $("nl-res").innerHTML = h;
    ch.add({ kind: "fn", f, color: COLORS[0], label: "f(x)" }).add({ kind: "dots", pts: roots.map((r) => [r, 0]), color: COLORS[1], label: "\u043A\u043E\u0440\u043D\u0438", r: 5 }).add({ kind: "line", pts: [], color: COLORS[3], dash: "4 3", label: "\u043E\u0442\u0440\u0435\u0437\u043A\u0438 \u043E\u0442\u0434\u0435\u043B\u0435\u043D\u0438\u044F" }).fit(a, b).render();
  }
  function solveSys() {
    const eqs = $("nl-F").value.split("\n").map((s) => s.trim()).filter(Boolean);
    const vars = $("nl-vars").value.trim().split(/[\s,;]+/).filter(Boolean);
    if (!vars.length) fail("nl-vars", "\u041F\u0435\u0440\u0435\u0447\u0438\u0441\u043B\u0438\u0442\u0435 \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0435 \u0447\u0435\u0440\u0435\u0437 \u043F\u0440\u043E\u0431\u0435\u043B");
    if (eqs.length !== vars.length) fail("nl-F", `\u0423\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0439 ${eqs.length}, \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0445 ${vars.length} \u2014 \u0438\u0445 \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043F\u043E\u0440\u043E\u0432\u043D\u0443`);
    const F = eqs.map((s, i) => {
      try {
        return fnN(s, vars);
      } catch (e) {
        fail("nl-F", `\u0423\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0435 ${i + 1}: ${e.message}`);
      }
    });
    const x0 = nums("nl-x0", vars.length);
    if (x0.length !== vars.length) fail("nl-x0", `\u041D\u0443\u0436\u043D\u043E ${vars.length} \u0447\u0438\u0441\u043B\u0430 \u043D\u0430\u0447\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u043F\u0440\u0438\u0431\u043B\u0438\u0436\u0435\u043D\u0438\u044F`);
    const eps = num("nl-seps", { gt: 0 });
    const r = newtonSystem(F, x0, eps);
    let h = `<h3>\u0420\u0435\u0448\u0435\u043D\u0438\u0435 ${r.ok ? "" : tag(false, "", "\u0442\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u043D\u0435 \u0434\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442\u0430")}</h3>` + kv(vars.map((v, i) => [v, fmt(r.x[i])]));
    h += kv([["\u0418\u0442\u0435\u0440\u0430\u0446\u0438\u0439", String(r.rows.length - 1)], ["\u2016F(x*)\u2016\u221E", sci(norm(F.map((f) => f(r.x))))]]);
    h += fold("\u041C\u0430\u0442\u0440\u0438\u0446\u0430 \u042F\u043A\u043E\u0431\u0438 \u0432 \u043D\u0430\u0447\u0430\u043B\u044C\u043D\u043E\u0439 \u0442\u043E\u0447\u043A\u0435 (\u0447\u0430\u0441\u0442\u043D\u044B\u0435 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u043D\u044B\u0435 \u2014 \u0447\u0438\u0441\u043B\u0435\u043D\u043D\u043E)", '<div class="mats">' + mat(r.J0, `J(x\u207D\u2070\u207E)`) + "</div>");
    h += fold("\u0418\u0442\u0435\u0440\u0430\u0446\u0438\u0438: J(x\u1D4F)\xB7\u0394x = \u2212F(x\u1D4F), x\u1D4F\u207A\xB9 = x\u1D4F + \u0394x", table(
      ["k", ...vars, ...eqs.map((_, i) => `f${ix(i + 1)}`), "\u2016\u0394x\u2016"],
      r.rows.map((q) => [q.k, ...q.x.map(fmt), ...q.F.map(sci), q.k ? sci(q.dx) : "\u2014"])
    ), true);
    $("nl-res").innerHTML = h;
    const ch = charts.nl;
    if (vars.length === 2) {
      ch.reset("\u041B\u0438\u043D\u0438\u0438 f\u1D62(x, y) = 0 \u0438 \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0438 \u041D\u044C\u044E\u0442\u043E\u043D\u0430", vars[0], vars[1]);
      F.forEach((f, i) => ch.add({ kind: "implicit", F: (x, y) => f([x, y]), color: COLORS[i], label: eqs[i] }));
      const path = r.rows.map((q) => q.x);
      ch.add({ kind: "line", pts: path, color: COLORS[3], dash: "5 3", width: 1.5, label: "\u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0438" }).add({ kind: "dots", pts: path, color: COLORS[3], r: 3 }).add({ kind: "dots", pts: [r.x], color: COLORS[1], r: 6, label: "\u0440\u0435\u0448\u0435\u043D\u0438\u0435" });
      const span = Math.max(1.5, ...path.map((p) => Math.abs(p[0] - r.x[0]) * 1.4), ...path.map((p) => Math.abs(p[1] - r.x[1]) * 1.4 * 1.6));
      ch.view(r.x[0] - span, r.x[0] + span, r.x[1] - span / 1.6, r.x[1] + span / 1.6).render();
    } else {
      const pts = r.rows.filter((q) => q.dx > 0).map((q) => [q.k, Math.log10(q.dx)]);
      ch.reset("\u0421\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u044C \u043C\u0435\u0442\u043E\u0434\u0430 \u041D\u044C\u044E\u0442\u043E\u043D\u0430", "k", "lg \u2016\u0394x\u2016").add({ kind: "line", pts, color: COLORS[0], label: "lg \u2016\u0394x\u2016" }).add({ kind: "dots", pts, color: COLORS[0] }).fit().render();
    }
  }
  function readTable() {
    const lines = $("ap-T").value.split("\n").map((s) => s.trim()).filter(Boolean);
    const x = [], y = [];
    lines.forEach((l, i) => {
      let p;
      try {
        p = parseList(l);
      } catch (e) {
        fail("ap-T", `\u0421\u0442\u0440\u043E\u043A\u0430 ${i + 1}: ${e.message}`);
      }
      if (p.length !== 2) fail("ap-T", `\u0421\u0442\u0440\u043E\u043A\u0430 ${i + 1}: \u043D\u0443\u0436\u043D\u043E \u0434\u0432\u0430 \u0447\u0438\u0441\u043B\u0430 \xABx y\xBB, \u0430 \u0432\u0432\u0435\u0434\u0435\u043D\u043E ${p.length}`);
      x.push(p[0]);
      y.push(p[1]);
    });
    if (x.length < 2) fail("ap-T", "\u041D\u0443\u0436\u043D\u043E \u043D\u0435 \u043C\u0435\u043D\u044C\u0448\u0435 \u0434\u0432\u0443\u0445 \u0441\u0442\u0440\u043E\u043A \u0442\u0430\u0431\u043B\u0438\u0446\u044B");
    if (new Set(x).size !== x.length) fail("ap-T", "\u0417\u043D\u0430\u0447\u0435\u043D\u0438\u044F x \u0432 \u0442\u0430\u0431\u043B\u0438\u0446\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u044E\u0442\u0441\u044F");
    return { x, y };
  }
  $("ap-bc").addEventListener("change", () => {
    document.querySelector("#ap .bc").style.visibility = $("ap-bc").value === "clamped" ? "" : "hidden";
  });
  document.querySelector("#ap .bc").style.visibility = "hidden";
  $("ap-genbtn").onclick = guard("ap", () => {
    const f = f1("ap-gen");
    const xs = $("ap-T").value.split("\n").map((s) => s.trim()).filter(Boolean).map((l, i) => {
      try {
        return parseList(l)[0];
      } catch {
        fail("ap-T", `\u0421\u0442\u0440\u043E\u043A\u0430 ${i + 1}: \u043D\u0435 \u0447\u0438\u0441\u043B\u043E`);
      }
    });
    if (!xs.length) fail("ap-T", "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0432\u0432\u0435\u0434\u0438\u0442\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F x (\u043F\u043E \u043E\u0434\u043D\u043E\u043C\u0443 \u0432 \u0441\u0442\u0440\u043E\u043A\u0435)");
    $("ap-T").value = xs.map((x) => `${x}  ${+f(x).toPrecision(10)}`).join("\n");
  });
  $("ap-go").onclick = guard("ap", () => {
    const { x, y } = readTable();
    const xs = num("ap-x", { optional: true });
    const tf = f1("ap-true", true);
    const use = { n: $("ap-n").checked, l: $("ap-l").checked, s: $("ap-s").checked, q: $("ap-q").checked, e: $("ap-e").checked };
    if (!Object.values(use).some(Boolean)) throw new InputErr("\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u0438\u043D \u043C\u0435\u0442\u043E\u0434");
    const lo = Math.min(...x), hi = Math.max(...x), pad = (hi - lo) * 0.05;
    const ch = charts.ap.reset("\u0410\u043F\u043F\u0440\u043E\u043A\u0441\u0438\u043C\u0430\u0446\u0438\u044F \u0442\u0430\u0431\u043B\u0438\u0446\u044B", "x", "y");
    if (tf) ch.add({ kind: "fn", f: tf, color: "#94a3b8", dash: "6 4", width: 1.4, label: "\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u0444\u0443\u043D\u043A\u0446\u0438\u044F" });
    const at = [];
    const point = (name, f) => {
      if (!Number.isNaN(xs)) at.push([name, fmt(f(xs)), tf ? sci(Math.abs(tf(xs) - f(xs))) : "\u2014"]);
    };
    let h = "";
    if (use.n) {
      const r = newtonPoly(x, y);
      ch.add({ kind: "fn", f: r.value, color: COLORS[1], label: `\u041D\u044C\u044E\u0442\u043E\u043D, \u0441\u0442\u0435\u043F\u0435\u043D\u044C ${x.length - 1}` });
      point("\u041C\u043D\u043E\u0433\u043E\u0447\u043B\u0435\u043D \u041D\u044C\u044E\u0442\u043E\u043D\u0430", r.value);
      h += `<h3>\u0418\u043D\u0442\u0435\u0440\u043F\u043E\u043B\u044F\u0446\u0438\u043E\u043D\u043D\u044B\u0439 \u043C\u043D\u043E\u0433\u043E\u0447\u043B\u0435\u043D \u041D\u044C\u044E\u0442\u043E\u043D\u0430</h3><div class="formula">N(x) = ${esc(r.form)}</div><div class="formula">N(x) = ${esc(r.power)}</div>` + fold("\u0420\u0430\u0437\u0434\u0435\u043B\u0451\u043D\u043D\u044B\u0435 \u0440\u0430\u0437\u043D\u043E\u0441\u0442\u0438", table(["i", "x\u1D62", "y\u1D62", ...r.dd.slice(1).map((_, k) => `\u043F\u043E\u0440\u044F\u0434\u043E\u043A ${k + 1}`)], x.map((t, i) => [i, fmt(t), ...r.dd.map((c) => c[i] !== void 0 ? fmt(c[i]) : "")])));
    }
    if (use.l) {
      const r = piecewiseLinear(x, y);
      ch.add({ kind: "fn", f: r.value, color: COLORS[3], label: "\u043A\u0443\u0441\u043E\u0447\u043D\u043E-\u043B\u0438\u043D\u0435\u0439\u043D\u0430\u044F", from: lo, to: hi });
      point("\u041A\u0443\u0441\u043E\u0447\u043D\u043E-\u043B\u0438\u043D\u0435\u0439\u043D\u0430\u044F", r.value);
      h += "<h3>\u041A\u0443\u0441\u043E\u0447\u043D\u043E-\u043B\u0438\u043D\u0435\u0439\u043D\u0430\u044F \u0438\u043D\u0442\u0435\u0440\u043F\u043E\u043B\u044F\u0446\u0438\u044F: y = k\u1D62x + b\u1D62</h3>" + fold("\u041A\u043E\u044D\u0444\u0444\u0438\u0446\u0438\u0435\u043D\u0442\u044B \u043D\u0430 \u043E\u0442\u0440\u0435\u0437\u043A\u0430\u0445", table(["\u043E\u0442\u0440\u0435\u0437\u043E\u043A", "k\u1D62", "b\u1D62"], r.k.map((k, i) => [`[${fmt(r.x[i])}; ${fmt(r.x[i + 1])}]`, fmt(k), fmt(r.b[i])])));
    }
    if (use.s) {
      const bc = $("ap-bc").value;
      let s0 = 0, sn = 0;
      if (bc === "clamped") {
        const d = nums("ap-d", 2);
        if (d.length !== 2) fail("ap-d", "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0434\u0432\u0430 \u0447\u0438\u0441\u043B\u0430: S\u2032(x\u2080); S\u2032(x\u2099)");
        [s0, sn] = d;
      }
      const r = cubicSpline(x, y, bc, s0, sn);
      ch.add({ kind: "fn", f: r.value, color: COLORS[2], label: "\u043A\u0443\u0431\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0441\u043F\u043B\u0430\u0439\u043D", from: lo, to: hi });
      point("\u041A\u0443\u0431\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0441\u043F\u043B\u0430\u0439\u043D", r.value);
      h += `<h3>\u041A\u0443\u0431\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0441\u043F\u043B\u0430\u0439\u043D (${bc === "natural" ? "S\u2033(x\u2080) = S\u2033(x\u2099) = 0" : `S\u2032(x\u2080) = ${fmt(s0)}, S\u2032(x\u2099) = ${fmt(sn)}`})</h3><div class="formula">S\u1D62(x) = a\u1D62 + b\u1D62(x \u2212 x\u1D62) + c\u1D62(x \u2212 x\u1D62)\xB2 + d\u1D62(x \u2212 x\u1D62)\xB3; c\u1D62 \u043D\u0430\u0439\u0434\u0435\u043D\u044B \u043F\u0440\u043E\u0433\u043E\u043D\u043A\u043E\u0439</div>` + fold("\u041A\u043E\u044D\u0444\u0444\u0438\u0446\u0438\u0435\u043D\u0442\u044B \u0441\u043F\u043B\u0430\u0439\u043D\u0430", table(["i", "\u043E\u0442\u0440\u0435\u0437\u043E\u043A", "a\u1D62", "b\u1D62", "c\u1D62", "d\u1D62"], r.seg.map((s, i) => [i, `[${fmt(s.x0)}; ${fmt(s.x1)}]`, fmt(s.a), fmt(s.b), fmt(s.c), fmt(s.d)])), true) + fold("\u041F\u0440\u043E\u0433\u043E\u043D\u043E\u0447\u043D\u044B\u0435 \u043A\u043E\u044D\u0444\u0444\u0438\u0446\u0438\u0435\u043D\u0442\u044B", table(["i", "P\u1D62", "Q\u1D62"], r.P.map((p, i) => [i, fmt(p), fmt(r.Q[i])])));
    }
    if (use.q) {
      const m = num("ap-m", { int: true, min: 0 });
      if (m >= x.length) fail("ap-m", `\u0421\u0442\u0435\u043F\u0435\u043D\u044C \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u043C\u0435\u043D\u044C\u0448\u0435 \u0447\u0438\u0441\u043B\u0430 \u0442\u043E\u0447\u0435\u043A (${x.length})`);
      const r = leastSquares(x, y, m);
      ch.add({ kind: "fn", f: r.value, color: COLORS[4], label: `\u041C\u041D\u041A, \u0441\u0442\u0435\u043F\u0435\u043D\u044C ${m}` });
      point(`\u041C\u041D\u041A (\u0441\u0442\u0435\u043F\u0435\u043D\u044C ${m})`, r.value);
      h += `<h3>\u041C\u0435\u0442\u043E\u0434 \u043D\u0430\u0438\u043C\u0435\u043D\u044C\u0448\u0438\u0445 \u043A\u0432\u0430\u0434\u0440\u0430\u0442\u043E\u0432: \u043C\u043D\u043E\u0433\u043E\u0447\u043B\u0435\u043D \u0441\u0442\u0435\u043F\u0435\u043D\u0438 ${m}</h3><div class="formula">P(x) = ${esc(r.str)}</div>` + kv([["\u03A3(y\u1D62 \u2212 P(x\u1D62))\xB2", sci(r.S)], ["\u03B4 = \u221A(S/(n \u2212 m \u2212 1))", fmt(r.delta)]]) + fold("\u041D\u043E\u0440\u043C\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0438\u0441\u0442\u0435\u043C\u0430 \u0438 \u043E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u044F", '<div class="mats">' + mat(r.G.map((row, i) => [...row, r.r[i]]), "\u041D\u043E\u0440\u043C\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0438\u0441\u0442\u0435\u043C\u0430", { sep: m + 1 }) + "</div>" + table(["x\u1D62", "y\u1D62", "P(x\u1D62)", "\u03B5\u1D62"], x.map((t, i) => [fmt(t), fmt(y[i]), fmt(r.value(t)), sci(r.e[i])])));
    }
    if (use.e) {
      const r = expFit(x, y);
      ch.add({ kind: "fn", f: r.value, color: COLORS[5], label: "y = a\xB7e^(bx)" });
      point("\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u0430\u044F", r.value);
      h += `<h3>\u041C\u041D\u041A: \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u0437\u0430\u0432\u0438\u0441\u0438\u043C\u043E\u0441\u0442\u044C (\u0447\u0435\u0440\u0435\u0437 ln y = ln a + b\xB7x)</h3><div class="formula">y = ${fmt(r.a)}\xB7e^(${fmt(r.b)}\xB7x)</div>` + kv([["\u03A3(y\u1D62 \u2212 y\u1D62*)\xB2", sci(r.S)]]);
    }
    if (at.length) h = `<h3>\u0417\u043D\u0430\u0447\u0435\u043D\u0438\u044F \u0432 \u0442\u043E\u0447\u043A\u0435 x* = ${fmt(xs)}${tf ? ` (\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u0444\u0443\u043D\u043A\u0446\u0438\u044F: ${fmt(tf(xs))})` : ""}</h3>` + table(["\u043C\u0435\u0442\u043E\u0434", "\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435", "\u043E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435"], at) + h;
    $("ap-res").innerHTML = h;
    ch.add({ kind: "dots", pts: x.map((t, i) => [t, y[i]]), color: "#0f172a", label: "\u0443\u0437\u043B\u044B", r: 4 });
    if (!Number.isNaN(xs)) ch.add({ kind: "vline", x: xs, color: "#94a3b8" });
    ch.fit(Math.min(lo, xs || lo) - pad, Math.max(hi, xs || hi) + pad);
    const ymin = Math.min(...y), ymax = Math.max(...y), dy = ymax - ymin || 1;
    ch.view(Math.min(lo, xs || lo) - pad, Math.max(hi, xs || hi) + pad, ymin - 0.6 * dy, ymax + 0.6 * dy).render();
  });
  $("in-rule").addEventListener("change", () => $("in-go").click());
  $("in-go").onclick = guard("in", () => {
    const f = f1("in-f");
    const a = num("in-a"), b = num("in-b");
    if (a === b) fail("in-b", "\u041F\u0440\u0435\u0434\u0435\u043B\u044B \u0438\u043D\u0442\u0435\u0433\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u044E\u0442");
    const n = num("in-n", { int: true, min: 1 });
    const rules = Array.from(document.querySelectorAll("#int [data-r]:checked")).map((c) => c.dataset.r);
    if (!rules.length) throw new InputErr("\u041E\u0442\u043C\u0435\u0442\u044C\u0442\u0435 \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u043D\u0443 \u0444\u043E\u0440\u043C\u0443\u043B\u0443");
    if (rules.includes("simpson") && n % 2) fail("in-n", "\u0414\u043B\u044F \u0444\u043E\u0440\u043C\u0443\u043B\u044B \u0421\u0438\u043C\u043F\u0441\u043E\u043D\u0430 \u0447\u0438\u0441\u043B\u043E \u0448\u0430\u0433\u043E\u0432 n \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0447\u0451\u0442\u043D\u044B\u043C");
    const sel = $("in-rule").value;
    if (sel === "simpson" && n % 2) fail("in-n", "\u0414\u043B\u044F \u0444\u043E\u0440\u043C\u0443\u043B\u044B \u0421\u0438\u043C\u043F\u0441\u043E\u043D\u0430 \u0447\u0438\u0441\u043B\u043E \u0448\u0430\u0433\u043E\u0432 n \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0447\u0451\u0442\u043D\u044B\u043C");
    const eps = num("in-eps", { optional: true, gt: 0 });
    const res = rules.map((r) => integrate(f, a, b, n, r));
    const d = integrate(f, a, b, n, sel);
    let h = kv([["\u0418\u043D\u0442\u0435\u0433\u0440\u0430\u043B", `\u222B ${esc(f.src)} dx \u043D\u0430 [${fmt(a)}; ${fmt(b)}]`], ["\u0428\u0430\u0433", `h = ${fmt(d.h)}, n = ${n}`], ["\u041A\u043E\u043D\u0442\u0440\u043E\u043B\u044C\u043D\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435", `${fmt(d.exact)} (\u0413\u0430\u0443\u0441\u0441\u2013\u041B\u0435\u0436\u0430\u043D\u0434\u0440, 5 \u0443\u0437\u043B\u043E\u0432 \xD7 400)`]]);
    h += table(
      ["\u0424\u043E\u0440\u043C\u0443\u043B\u0430", "p", "I(h)", "I(h/2)", "R \u043F\u043E \u0420\u0443\u043D\u0433\u0435", "\u0424\u0430\u043A\u0442. \u043E\u0448\u0438\u0431\u043A\u0430 I(h/2)", "I(h/2) + R"],
      res.map((r) => [r.title, r.p, fmt(r.Ih), fmt(r.Ih2), sci(r.R), sci(r.err), fmt(r.Irich)])
    );
    h += `<h3>\u041F\u043E\u0433\u0440\u0435\u0448\u043D\u043E\u0441\u0442\u044C \u043D\u0430 \u0447\u0430\u0441\u0442\u0438\u0447\u043D\u044B\u0445 \u043E\u0442\u0440\u0435\u0437\u043A\u0430\u0445 \u2014 \u0444\u043E\u0440\u043C\u0443\u043B\u0430 ${sel === "simpson" ? "\u0421\u0438\u043C\u043F\u0441\u043E\u043D\u0430" : RULES[sel].title.toLowerCase()}</h3><div class="formula">R\u1D62 = (I\u1D62(h/2) \u2212 I\u1D62(h)) / (2^${d.p} \u2212 1)</div>` + table(["i", "[x\u1D62; x\u1D62\u208A\u2081]", "I\u1D62(h)", "I\u1D62(h/2)", "R\u1D62", "\u0444\u0430\u043A\u0442."], [
      ...d.parts.map((p) => [p.i, `[${fmt(p.a)}; ${fmt(p.b)}]`, fmt(p.Ih), fmt(p.Ih2), sci(p.R), sci(p.err)]),
      ["\u03A3", "", fmt(d.Ih), fmt(d.Ih2), sci(d.R), sci(d.err)]
    ], (i) => i === d.parts.length);
    if (!Number.isNaN(eps)) {
      const u = untilEps(f, a, b, eps, sel);
      h += fold(`\u0414\u0432\u043E\u0439\u043D\u043E\u0439 \u043F\u0435\u0440\u0435\u0441\u0447\u0451\u0442 \u0434\u043E |R| < ${eps}`, table(["n", "I\u2099", "R"], u.log.map((l) => [l.n, fmt(l.I), sci(l.R)]), (i) => i === u.log.length - 1) + `<div class="formula">${u.ok ? `\u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u0434\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442\u0430 \u043F\u0440\u0438 n = ${u.n}: I \u2248 ${fmt(u.I)}` : "\u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u043D\u0435 \u0434\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442\u0430"}</div>`, true);
    }
    $("in-res").innerHTML = h;
    const ch = charts.int.reset(`f(x) = ${f.src} \u2014 ${RULES[sel].title.toLowerCase()}`, "x", "f(x)");
    if (n <= 300) {
      const polys = [];
      const H = (b - a) / n, span = RULES[sel].span;
      for (let i = 0; i < n; i += span) {
        const x0 = a + i * H, x1 = a + (i + span) * H;
        if (sel === "left" || sel === "right" || sel === "middle") {
          const yv = f(sel === "left" ? x0 : sel === "right" ? x1 : (x0 + x1) / 2);
          polys.push([[x0, 0], [x0, yv], [x1, yv], [x1, 0]]);
        } else if (sel === "trapezoid") polys.push([[x0, 0], [x0, f(x0)], [x1, f(x1)], [x1, 0]]);
        else {
          const xm = (x0 + x1) / 2, y0 = f(x0), ym = f(xm), y1 = f(x1);
          const P = (t) => y0 * (t - xm) * (t - x1) / ((x0 - xm) * (x0 - x1)) + ym * (t - x0) * (t - x1) / ((xm - x0) * (xm - x1)) + y1 * (t - x0) * (t - xm) / ((x1 - x0) * (x1 - xm));
          polys.push([[x0, 0], ...Array.from({ length: 17 }, (_, k) => {
            const t = x0 + (x1 - x0) * k / 16;
            return [t, P(t)];
          }), [x1, 0]]);
        }
      }
      ch.add({ kind: "poly", polys, color: COLORS[0], label: RULES[sel].title });
    }
    const lo = Math.min(a, b), hi = Math.max(a, b), pd = (hi - lo) * 0.08;
    ch.add({ kind: "fn", f, color: COLORS[1], label: "f(x)" }).fit(lo - pd, hi + pd).render();
  });
  var dfSrc = "fn";
  document.querySelectorAll("#dif .switch button").forEach((bt) => bt.onclick = () => {
    dfSrc = bt.dataset.src;
    document.querySelectorAll("#dif .switch button").forEach((x) => x.classList.toggle("on", x === bt));
    syncDf();
  });
  function syncDf() {
    const kind = $("df-kind").value;
    document.querySelectorAll("#dif .tpl").forEach((e) => {
      e.style.visibility = kind === "u" ? "hidden" : "";
    });
    document.querySelector("#dif .lst").hidden = kind !== "u";
    document.querySelector("#dif .tab").hidden = dfSrc !== "tab";
    $("df-fw").hidden = dfSrc !== "fn";
    document.querySelector("#dif .fnonly").hidden = dfSrc !== "fn";
    $("df-chart2").style.display = dfSrc === "fn" ? "" : "none";
  }
  $("df-kind").addEventListener("change", syncDf);
  syncDf();
  $("df-go").onclick = guard("df", () => {
    const xs = num("df-x"), k = num("df-k", { int: true, min: 1 });
    const kind = $("df-kind").value;
    let nodes, h = NaN, offs = [];
    if (kind === "u") nodes = nums("df-nodes", 2);
    else {
      const m = num("df-m", { int: true, min: 2 });
      h = num("df-h", { gt: 0 });
      offs = Array.from({ length: m }, (_, i) => kind === "c" ? i - (m - 1) / 2 : kind === "r" ? i : i - m + 1);
      nodes = offs.map((o) => xs + o * h);
    }
    if (nodes.length <= k) throw new InputErr(`\u0414\u043B\u044F \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u043D\u043E\u0439 \u043F\u043E\u0440\u044F\u0434\u043A\u0430 ${k} \u043D\u0443\u0436\u043D\u043E \u0445\u043E\u0442\u044F \u0431\u044B ${k + 1} \u0443\u0437\u043B\u043E\u0432 (\u0441\u0435\u0439\u0447\u0430\u0441 ${nodes.length})`);
    let values, f = null;
    if (dfSrc === "fn") {
      f = f1("df-f");
      values = nodes.map(f);
      if (values.some((v) => !Number.isFinite(v))) throw new InputErr("\u0424\u0443\u043D\u043A\u0446\u0438\u044F \u043D\u0435 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0430 \u0432 \u043E\u0434\u043D\u043E\u043C \u0438\u0437 \u0443\u0437\u043B\u043E\u0432");
    } else {
      values = nums("df-vals");
      if (values.length !== nodes.length) fail("df-vals", `\u041D\u0443\u0436\u043D\u043E ${nodes.length} \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0439 \u2014 \u0434\u043B\u044F \u0443\u0437\u043B\u043E\u0432 ${nodes.map(fmt).join("; ")}`);
    }
    const r = differentiate(nodes, xs, k, values);
    const exactF = dfSrc === "fn" ? f1("df-exact", true) : null;
    const exact = f ? exactF ? exactF(xs) : reference(f, xs, k) : NaN;
    const dn = k === 1 ? "f\u2032" : k === 2 ? "f\u2033" : `f\u207D${k}\u207E`;
    let formula;
    if (!Number.isNaN(h)) {
      formula = `${dn}(x*) \u2248 (` + r.A.map((a, i) => [a * h ** k, offs[i]]).filter(([a]) => Math.abs(a) > 1e-12).map(([a, o], j) => `${j ? a < 0 ? " \u2212 " : " + " : a < 0 ? "\u2212" : ""}${frac(Math.abs(a))}\xB7f(x*${o ? (o > 0 ? " + " : " \u2212 ") + (Math.abs(o) === 1 ? "" : frac(Math.abs(o))) + "h" : ""})`).join("") + `) / h${k > 1 ? "^" + k : ""}`;
    } else formula = `${dn}(x*) \u2248 ` + r.A.map((a, i) => `${i ? a < 0 ? " \u2212 " : " + " : a < 0 ? "\u2212" : ""}${fmt(Math.abs(a))}\xB7f(${fmt(nodes[i])})`).join("");
    let out = kv([
      [`${dn}(${fmt(xs)})`, fmt(r.value)],
      ...f ? [[exactF ? "\u0442\u043E\u0447\u043D\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435" : "\u044D\u0442\u0430\u043B\u043E\u043D (9 \u0443\u0437\u043B\u043E\u0432)", fmt(exact)], ["\u043F\u043E\u0433\u0440\u0435\u0448\u043D\u043E\u0441\u0442\u044C", sci(exact - r.value)]] : [],
      ["\u043F\u043E\u0440\u044F\u0434\u043E\u043A \u0442\u043E\u0447\u043D\u043E\u0441\u0442\u0438", `O(h${r.order > 1 ? "^" + r.order : ""})`],
      ["\u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0447\u043B\u0435\u043D \u043E\u0441\u0442\u0430\u0442\u043A\u0430", `${fmt(r.remainder)}\xB7f\u207D${r.p}\u207E(\u03BE)`]
    ]);
    out += `<div class="formula">${esc(formula)}</div>`;
    out += fold("\u0421\u0438\u0441\u0442\u0435\u043C\u0430 \u0434\u043B\u044F \u043A\u043E\u044D\u0444\u0444\u0438\u0446\u0438\u0435\u043D\u0442\u043E\u0432: \u03A3 A\u1D62(x\u1D62 \u2212 x*)\u02B2 = j!\xB7[j = k]", '<div class="mats">' + mat(r.V.map((row, j) => [...row, r.rhs[j]]), "\u041C\u0430\u0442\u0440\u0438\u0446\u0430 \u0441\u0438\u0441\u0442\u0435\u043C\u044B | \u043F\u0440\u0430\u0432\u0430\u044F \u0447\u0430\u0441\u0442\u044C", { sep: nodes.length }) + "</div>", true);
    out += table(
      ["i", "x\u1D62", "x\u1D62 \u2212 x*", "f(x\u1D62)", "A\u1D62", ...Number.isNaN(h) ? [] : [`A\u1D62\xB7h${k > 1 ? "^" + k : ""}`]],
      nodes.map((t, i) => [i, fmt(t), fmt(t - xs), fmt(values[i]), fmt(r.A[i]), ...Number.isNaN(h) ? [] : [frac(r.A[i] * h ** k)]])
    );
    if (f) {
      const pts = [], rows = [];
      const base = Math.max(...nodes.map((t) => Math.abs(t - xs)));
      let prev = NaN;
      for (let j = 0; j < 9; j++) {
        const sc = 2 ** -j, nn = nodes.map((t) => xs + (t - xs) * sc);
        const v = differentiate(nn, xs, k, nn.map(f)).value, e = Math.abs(exact - v);
        rows.push([fmt(base * sc), fmt(v), sci(e), j && e > 0 ? fmt(Math.log2(prev / e)) : "\u2014"]);
        prev = e;
        if (e > 0) pts.push([Math.log10(base * sc), Math.log10(e)]);
      }
      out += fold(`\u0423\u043C\u0435\u043D\u044C\u0448\u0435\u043D\u0438\u0435 \u0448\u0430\u0433\u0430 \u0432\u0434\u0432\u043E\u0435: \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0439 \u043F\u043E\u0440\u044F\u0434\u043E\u043A \u2192 ${r.order}`, table(["max|x\u1D62 \u2212 x*|", "\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435", "\u043F\u043E\u0433\u0440\u0435\u0448\u043D\u043E\u0441\u0442\u044C", "log\u2082(e\u2095/e\u2095/\u2082)"], rows));
      const c2 = charts.d2.reset("\u041F\u043E\u0433\u0440\u0435\u0448\u043D\u043E\u0441\u0442\u044C \u043E\u0442 \u0448\u0430\u0433\u0430 (\u043B\u043E\u0433\u0430\u0440\u0438\u0444\u043C\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u043E\u0441\u0438)", "lg h", "lg |e|");
      if (pts.length > 1) c2.add({ kind: "line", pts, color: COLORS[0], label: "\u0444\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0430\u044F" }).add({ kind: "dots", pts, color: COLORS[0], r: 3 }).add({ kind: "line", pts: pts.map(([x]) => [x, pts[0][1] + r.order * (x - pts[0][0])]), color: COLORS[3], dash: "5 4", label: `\u043D\u0430\u043A\u043B\u043E\u043D ${r.order}` });
      c2.fit().render();
    }
    $("df-res").innerHTML = out;
    const c1 = charts.d1.reset(f ? `f(x) = ${f.src}` : "\u0422\u0430\u0431\u043B\u0438\u0446\u0430 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0439", "x", "f(x)");
    const lo = Math.min(...nodes, xs), hi = Math.max(...nodes, xs), pd = Math.max(hi - lo, 0.2) * 0.7;
    if (f) c1.add({ kind: "fn", f, color: COLORS[0], label: "f(x)" });
    else c1.add({ kind: "line", pts: nodes.map((t, i) => [t, values[i]]).sort((p, q) => p[0] - q[0]), color: COLORS[0], width: 1, label: "\u0442\u0430\u0431\u043B\u0438\u0446\u0430" });
    c1.add({ kind: "dots", pts: nodes.map((t, i) => [t, values[i]]), color: "#0f172a", label: "\u0443\u0437\u043B\u044B" });
    const y0 = f ? f(xs) : values[nodes.findIndex((t) => Math.abs(t - xs) < 1e-12)];
    if (k === 1 && y0 !== void 0) c1.add({ kind: "fn", f: (t) => y0 + r.value * (t - xs), color: COLORS[1], dash: "6 4", label: "\u043A\u0430\u0441\u0430\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u0441 \u043D\u0430\u0439\u0434\u0435\u043D\u043D\u043E\u0439 f\u2032", width: 1.5 });
    c1.add({ kind: "vline", x: xs, color: "#94a3b8" }).fit(lo - pd, hi + pd).render();
  });
  var EX = {
    lin1: () => {
      set("lin-method", "gc");
      set("lin-M", "4.2 -1.3 0.8 1.1 | 12.6\n0.7 5.6 -2.1 0.4 | -10\n-1.5 0.9 6.3 -1.8 | -6.3\n1.2 -0.6 1.4 4.9 | 18.4");
    },
    lin2: () => {
      set("lin-method", "el");
      set("lin-M", "1 2 -1 3 | 5\n2 5 1 -2 | 3\n-1 1 7 4 | 9\n3 -2 4 2 | 1");
    },
    lin3: () => {
      set("lin-method", "cmp");
      set("lin-M", "12 -2 3 1 0 | 17\n1 15 -4 2 -3 | 21\n2 -1 10 3 1 | -9\n-3 2 1 18 -5 | 40\n1 0 -2 4 9 | 12");
      set("lin-eps", "1e-6");
      set("lin-x0", "");
    },
    lin4: () => {
      set("lin-method", "se");
      set("lin-M", "1 3 -2 | 5\n4 1 1 | 7\n2 -1 5 | 3");
      set("lin-x0", "");
    },
    nl1: () => {
      mode("eq");
      set("nl-f", "x^3 - 6x + 2");
      set("nl-a", "-4");
      set("nl-b", "4");
      set("nl-N", "16");
      set("nl-len", "0.1");
      set("nl-eps", "1e-6");
      set("nl-phi", "");
    },
    nl2: () => {
      mode("eq");
      set("nl-f", "exp(-x) - sin(x)");
      set("nl-a", "0");
      set("nl-b", "10");
      set("nl-N", "20");
      set("nl-len", "0.1");
      set("nl-eps", "1e-7");
      set("nl-phi", "");
    },
    nl3: () => {
      mode("eq");
      set("nl-f", "x - cos(x)");
      set("nl-a", "0");
      set("nl-b", "1.5");
      set("nl-N", "3");
      set("nl-len", "0.2");
      set("nl-eps", "1e-8");
      set("nl-phi", "cos(x)");
    },
    ns1: () => {
      mode("sys");
      set("nl-F", "sin(y + 0.5) - x - 1\ncos(x - 2) + y");
      set("nl-vars", "x y");
      set("nl-x0", "-0.2 -0.8");
      set("nl-seps", "1e-6");
    },
    ns2: () => {
      mode("sys");
      set("nl-F", "x^2 + y^2 - 9\nx*y - 2");
      set("nl-vars", "x y");
      set("nl-x0", "2.5 1");
      set("nl-seps", "1e-6");
    },
    ns3: () => {
      mode("sys");
      set("nl-F", "x^2 + y^2 + z^2 - 14\nx*y*z - 6\nx + y - z");
      set("nl-vars", "x y z");
      set("nl-x0", "1.2 1.7 2.6");
      set("nl-seps", "1e-8");
    },
    ap1: () => {
      set("ap-T", "1\n1.4\n2.1\n2.5\n3.3\n4\n4.6");
      set("ap-gen", "ln(x)*cos(x/2) + 1");
      $("ap-genbtn").click();
      set("ap-true", "ln(x)*cos(x/2) + 1");
      set("ap-x", "2.8");
      set("ap-m", "2");
      chk({ "ap-n": 1, "ap-l": 1, "ap-s": 1, "ap-q": 1, "ap-e": 0 });
    },
    ap2: () => {
      set("ap-T", [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].join("\n"));
      set("ap-gen", "1/(1+x^2)");
      $("ap-genbtn").click();
      set("ap-true", "1/(1+x^2)");
      set("ap-x", "4.5");
      chk({ "ap-n": 1, "ap-l": 1, "ap-s": 1, "ap-q": 0, "ap-e": 0 });
    },
    ap3: () => {
      set("ap-T", "0.5 2.31\n1 2.96\n1.5 3.82\n2 4.75\n2.5 6.12\n3 7.61\n3.5 9.65\n4 12.1\n4.5 15.3\n5 19.4");
      set("ap-true", "");
      set("ap-x", "5.5");
      set("ap-m", "2");
      chk({ "ap-n": 0, "ap-l": 0, "ap-s": 0, "ap-q": 1, "ap-e": 1 });
    },
    in1: () => {
      set("in-f", "sqrt(1 + x^3)");
      set("in-a", "0");
      set("in-b", "2");
      set("in-n", "12");
      set("in-rule", "trapezoid");
      set("in-eps", "1e-5");
    },
    in2: () => {
      set("in-f", "x*exp(x)");
      set("in-a", "0");
      set("in-b", "1");
      set("in-n", "8");
      set("in-rule", "simpson");
      set("in-eps", "1e-8");
    },
    in3: () => {
      set("in-f", "1/x");
      set("in-a", "1");
      set("in-b", "2");
      set("in-n", "10");
      set("in-rule", "middle");
      set("in-eps", "1e-6");
    },
    d1: () => {
      src("fn");
      set("df-f", "ln(x)*cos(x)");
      set("df-x", "2");
      set("df-k", "1");
      set("df-kind", "c");
      set("df-m", "5");
      set("df-h", "0.1");
      set("df-exact", "cos(x)/x - ln(x)*sin(x)");
    },
    d2: () => {
      src("fn");
      set("df-f", "ln(x)*cos(x)");
      set("df-x", "2");
      set("df-k", "2");
      set("df-kind", "c");
      set("df-m", "5");
      set("df-h", "0.1");
      set("df-exact", "");
    },
    d3: () => {
      src("fn");
      set("df-f", "ln(x)*cos(x)");
      set("df-x", "2");
      set("df-k", "1");
      set("df-kind", "u");
      set("df-nodes", "2 2.15 2.4 2.5");
      set("df-exact", "");
    },
    d4: () => {
      src("tab");
      set("df-x", "0.4");
      set("df-k", "1");
      set("df-kind", "r");
      set("df-m", "4");
      set("df-h", "0.2");
      set("df-vals", "1.4918 1.8221 2.2255 2.7183");
    }
  };
  function set(id, v) {
    const el = $(id);
    el.value = v;
    el.classList.remove("invalid");
    el.dispatchEvent(new Event("change"));
  }
  function chk(o) {
    for (const id in o) $(id).checked = !!o[id];
  }
  function mode(m) {
    document.querySelector(`#nl .switch [data-mode=${m}]`).click();
  }
  function src(s) {
    document.querySelector(`#dif .switch [data-src=${s}]`).click();
  }
  document.querySelectorAll("[data-ex]").forEach((bt) => bt.onclick = () => {
    EX[bt.dataset.ex]();
    bt.closest(".page").querySelector(".go").click();
  });
  for (const e of ["lin1", "nl1", "ap1", "in1", "d1"]) {
    EX[e]();
  }
  ["lin-go", "nl-go", "ap-go", "in-go", "df-go"].forEach((id) => $(id).click());
})();
