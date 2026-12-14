/**
 * SvgChart — построение графиков в SVG (без сторонних библиотек).
 * Серии: функция, ломаная, точки, закрашенные многоугольники, вертикальные линии,
 * неявные кривые F(x, y) = 0. Масштаб — кнопки «+ / − / ⟲» и колесо, сдвиг — перетаскивание.
 */
type XY = [number, number];
type Series =
  | { kind: 'fn'; f: (x: number) => number; color: string; label?: string; dash?: string; from?: number; to?: number; width?: number }
  | { kind: 'line'; pts: XY[]; color: string; label?: string; dash?: string; width?: number }
  | { kind: 'dots'; pts: XY[]; color: string; label?: string; r?: number; hollow?: boolean }
  | { kind: 'poly'; polys: XY[][]; color: string; label?: string }
  | { kind: 'vline'; x: number; color: string; label?: string }
  | { kind: 'implicit'; F: (x: number, y: number) => number; color: string; label?: string };

export const COLORS = ['#0f766e', '#e11d48', '#7c3aed', '#d97706', '#2563eb', '#059669', '#db2777', '#475569'];
const NS = 'http://www.w3.org/2000/svg';

function step(range: number, n: number) {
  const r = range / n, p = 10 ** Math.floor(Math.log10(r)), m = r / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
const lab = (v: number, s: number) => {
  if (Math.abs(v) < s / 1e6) return '0';
  if (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) return v.toExponential(1);
  return String(+v.toFixed(Math.max(0, -Math.floor(Math.log10(s)) + 1)));
};

export class SvgChart {
  private svg: SVGSVGElement;
  private series: Series[] = [];
  private v = { x0: -1, x1: 1, y0: -1, y1: 1 };
  private home = { ...this.v };
  private W = 600; private H = 360;
  private m = { l: 54, r: 14, t: 34, b: 34 };
  private readout: HTMLElement;
  title = ''; xName = 'x'; yName = 'y';

  constructor(private host: HTMLElement) {
    host.classList.add('chart');
    host.innerHTML = `<div class="chart-tools"><button title="Увеличить">+</button><button title="Уменьшить">−</button><button title="Исходный масштаб">⟲</button><span class="readout"></span></div>`;
    this.svg = document.createElementNS(NS, 'svg');
    host.appendChild(this.svg);
    this.readout = host.querySelector('.readout') as HTMLElement;
    const [bi, bo, br] = Array.from(host.querySelectorAll('button'));
    bi.onclick = () => this.zoom(0.7); bo.onclick = () => this.zoom(1 / 0.7);
    br.onclick = () => { this.v = { ...this.home }; this.render(); };
    let drag: { x: number; y: number; v: { x0: number; x1: number; y0: number; y1: number } } | null = null;
    this.svg.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, v: { ...this.v } }; this.svg.setPointerCapture(e.pointerId); });
    this.svg.addEventListener('pointerup', () => { drag = null; });
    this.svg.addEventListener('pointermove', e => {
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
    this.svg.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    this.render();
  }
  private pw() { return this.W - this.m.l - this.m.r; }
  private ph() { return this.H - this.m.t - this.m.b; }
  private zoom(k: number) {
    const cx = (this.v.x0 + this.v.x1) / 2, cy = (this.v.y0 + this.v.y1) / 2;
    this.v = { x0: cx + (this.v.x0 - cx) * k, x1: cx + (this.v.x1 - cx) * k, y0: cy + (this.v.y0 - cy) * k, y1: cy + (this.v.y1 - cy) * k };
    this.render();
  }
  reset(title = '', xName = 'x', yName = 'y') { this.series = []; this.title = title; this.xName = xName; this.yName = yName; return this; }
  add(s: Series) { this.series.push(s); return this; }
  view(x0: number, x1: number, y0: number, y1: number) { this.v = { x0, x1, y0, y1 }; this.home = { ...this.v }; return this; }

  /** Автомасштаб: по x — заданный отрезок или данные, по y — значения с отсечением выбросов */
  fit(x0?: number, x1?: number, pad = 0.06) {
    const xs: number[] = [], ys: number[] = [];
    for (const s of this.series) {
      if (s.kind === 'line' || s.kind === 'dots') s.pts.forEach(([x, y]) => { xs.push(x); ys.push(y); });
      if (s.kind === 'poly') s.polys.flat().forEach(([x, y]) => { xs.push(x); ys.push(y); });
    }
    if (x0 === undefined || x1 === undefined) {
      x0 = Math.min(...xs); x1 = Math.max(...xs);
      if (!isFinite(x0)) { x0 = -1; x1 = 1; }
      const d = (x1 - x0) || 1; x0 -= d * pad; x1 += d * pad;
    }
    for (const s of this.series) if (s.kind === 'fn') {
      const a = Math.max(x0, s.from ?? -Infinity), b = Math.min(x1, s.to ?? Infinity);
      for (let i = 0; i <= 200; i++) { const y = s.f(a + (b - a) * i / 200); if (isFinite(y)) ys.push(y); }
    }
    ys.sort((p, q) => p - q);
    let y0 = ys[0] ?? -1, y1 = ys[ys.length - 1] ?? 1;
    if (ys.length > 40) {
      const lo = ys[Math.floor(ys.length * 0.03)], hi = ys[Math.ceil(ys.length * 0.97) - 1];
      if (y1 - y0 > 15 * (hi - lo + 1e-12)) { y0 = lo; y1 = hi; }
    }
    const d = (y1 - y0) || Math.max(1, Math.abs(y1));
    return this.view(x0, x1, y0 - d * 0.1, y1 + d * 0.1);
  }

  private X(x: number) { return this.m.l + (x - this.v.x0) / (this.v.x1 - this.v.x0) * this.pw(); }
  private Y(y: number) { return this.m.t + (this.v.y1 - y) / (this.v.y1 - this.v.y0) * this.ph(); }
  private el(tag: string, attrs: Record<string, string | number>, parent: Element = this.svg) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    parent.appendChild(e);
    return e;
  }

  render() {
    const svg = this.svg;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`);
    const { l, t } = this.m, pw = this.pw(), ph = this.ph(), v = this.v;
    this.el('rect', { x: 0, y: 0, width: this.W, height: this.H, class: 'bg' });
    const sx = step(v.x1 - v.x0, 8), sy = step(v.y1 - v.y0, 6);
    const grid = this.el('g', { class: 'grid' });
    for (let x = Math.ceil(v.x0 / sx) * sx; x <= v.x1 + 1e-12; x += sx) {
      this.el('line', { x1: this.X(x), x2: this.X(x), y1: t, y2: t + ph }, grid);
      const tx = this.el('text', { x: this.X(x), y: t + ph + 15, 'text-anchor': 'middle', class: 'tick' }); tx.textContent = lab(x, sx);
    }
    for (let y = Math.ceil(v.y0 / sy) * sy; y <= v.y1 + 1e-12; y += sy) {
      this.el('line', { x1: l, x2: l + pw, y1: this.Y(y), y2: this.Y(y) }, grid);
      const ty = this.el('text', { x: l - 6, y: this.Y(y) + 4, 'text-anchor': 'end', class: 'tick' }); ty.textContent = lab(y, sy);
    }
    if (v.y0 < 0 && v.y1 > 0) this.el('line', { x1: l, x2: l + pw, y1: this.Y(0), y2: this.Y(0), class: 'axis' });
    if (v.x0 < 0 && v.x1 > 0) this.el('line', { x1: this.X(0), x2: this.X(0), y1: t, y2: t + ph, class: 'axis' });
    const clipId = 'c' + Math.random().toString(36).slice(2);
    const cp = this.el('clipPath', { id: clipId }); this.el('rect', { x: l, y: t, width: pw, height: ph }, cp);
    const g = this.el('g', { 'clip-path': `url(#${clipId})` });

    for (const s of this.series) {
      if (s.kind === 'poly') for (const p of s.polys)
        this.el('polygon', { points: p.map(([x, y]) => `${this.X(x)},${this.Y(y)}`).join(' '), fill: s.color, 'fill-opacity': 0.18, stroke: s.color, 'stroke-opacity': 0.6, 'stroke-width': 0.8 }, g);
      else if (s.kind === 'vline')
        this.el('line', { x1: this.X(s.x), x2: this.X(s.x), y1: t, y2: t + ph, stroke: s.color, 'stroke-dasharray': '4 3', 'stroke-width': 1 }, g);
      else if (s.kind === 'fn') {
        const a = Math.max(v.x0, s.from ?? -Infinity), b = Math.min(v.x1, s.to ?? Infinity);
        if (b <= a) continue;
        let d = '', pen = false, prev = NaN;
        const N = 600, span = v.y1 - v.y0;
        for (let i = 0; i <= N; i++) {
          const x = a + (b - a) * i / N, y = s.f(x);
          if (!isFinite(y) || (isFinite(prev) && Math.abs(y - prev) > 3 * span)) { pen = false; prev = y; continue; }
          const Y = Math.max(-5000, Math.min(5000, this.Y(y)));
          d += (pen ? 'L' : 'M') + this.X(x).toFixed(2) + ',' + Y.toFixed(2);
          pen = true; prev = y;
        }
        this.el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': s.width ?? 2, 'stroke-dasharray': s.dash ?? '' }, g);
      } else if (s.kind === 'line')
        this.el('polyline', { points: s.pts.map(([x, y]) => `${this.X(x)},${this.Y(y)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': s.width ?? 2, 'stroke-dasharray': s.dash ?? '' }, g);
      else if (s.kind === 'dots')
        for (const [x, y] of s.pts) this.el('circle', { cx: this.X(x), cy: this.Y(y), r: s.r ?? 4, fill: s.hollow ? 'var(--panel)' : s.color, stroke: s.color, 'stroke-width': 1.6 }, g);
      else if (s.kind === 'implicit') {
        const nx = 220, ny = 150, cell: number[][] = [];
        const gx = (i: number) => v.x0 + (v.x1 - v.x0) * i / nx, gy = (j: number) => v.y0 + (v.y1 - v.y0) * j / ny;
        for (let i = 0; i <= nx; i++) { cell.push([]); for (let j = 0; j <= ny; j++) cell[i].push(s.F(gx(i), gy(j))); }
        let d = '';
        const cut = (a: number, b: number, fa: number, fb: number) => a + (b - a) * fa / (fa - fb);
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const a = cell[i][j], b = cell[i + 1][j], c = cell[i][j + 1], e = cell[i + 1][j + 1];
          if (![a, b, c, e].every(isFinite)) continue;
          const P: XY[] = [];
          if ((a > 0) !== (b > 0)) P.push([cut(gx(i), gx(i + 1), a, b), gy(j)]);
          if ((b > 0) !== (e > 0)) P.push([gx(i + 1), cut(gy(j), gy(j + 1), b, e)]);
          if ((c > 0) !== (e > 0)) P.push([cut(gx(i), gx(i + 1), c, e), gy(j + 1)]);
          if ((a > 0) !== (c > 0)) P.push([gx(i), cut(gy(j), gy(j + 1), a, c)]);
          if (P.length < 2) continue;
          const mx = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(e));
          if (P.some(([px, py]) => !(Math.abs(s.F(px, py)) < 0.6 * mx))) continue; // разрыв, а не ноль
          for (let q = 0; q + 1 < P.length; q += 2) d += `M${this.X(P[q][0]).toFixed(1)},${this.Y(P[q][1]).toFixed(1)}L${this.X(P[q + 1][0]).toFixed(1)},${this.Y(P[q + 1][1]).toFixed(1)}`;
        }
        this.el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
      }
    }
    this.el('rect', { x: l, y: t, width: pw, height: ph, class: 'frame' });
    const tt = this.el('text', { x: l, y: 20, class: 'title' }); tt.textContent = this.title;
    const xl = this.el('text', { x: l + pw, y: this.H - 4, 'text-anchor': 'end', class: 'axlabel' }); xl.textContent = this.xName;
    const yl = this.el('text', { x: 12, y: t + 4, class: 'axlabel', transform: `rotate(-90 12 ${t + 4})`, 'text-anchor': 'end' }); yl.textContent = this.yName;
    // легенда
    const items = this.series.filter(s => s.label);
    if (items.length) {
      const lg = this.el('g', { class: 'legend' });
      const w = Math.max(...items.map(s => s.label!.length)) * 6.6 + 36, h = items.length * 17 + 8;
      const x = l + pw - w - 6, y = t + 6;
      this.el('rect', { x, y, width: w, height: h, rx: 6 }, lg);
      items.forEach((s, i) => {
        const yy = y + 14 + i * 17;
        if (s.kind === 'dots') this.el('circle', { cx: x + 14, cy: yy - 4, r: 4, fill: s.color }, lg);
        else if (s.kind === 'poly') this.el('rect', { x: x + 6, y: yy - 10, width: 16, height: 11, fill: s.color, 'fill-opacity': 0.3, stroke: s.color }, lg);
        else this.el('line', { x1: x + 5, x2: x + 23, y1: yy - 4, y2: yy - 4, stroke: s.color, 'stroke-width': 2.2, 'stroke-dasharray': (s as { dash?: string }).dash ?? (s.kind === 'vline' ? '4 3' : '') }, lg);
        const tx = this.el('text', { x: x + 30, y: yy, class: 'ltext' }, lg); tx.textContent = s.label!;
      });
    }
  }
}
