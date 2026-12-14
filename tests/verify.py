"""
Самопроверка NumKit: сравнение с готовыми реализациями numpy / scipy.
Запуск из папки tests:  python verify.py   (нужны Node.js, numpy, scipy)
run.js — собранная из run.ts программа, которая прогоняет библиотеку на контрольных примерах.
"""
import json, os, subprocess, sys
import numpy as np
from scipy import optimize, interpolate, integrate, linalg

d = os.path.dirname(os.path.abspath(__file__))
R = json.loads(subprocess.check_output(['node', os.path.join(d, 'run.js')], text=True))
results = []

def cmp(title, mine, ref, tol=1e-8):
    e = float(np.max(np.abs(np.asarray(mine, float) - np.asarray(ref, float))))
    results.append((title, e, e <= tol))
    print(f"[{'+' if e <= tol else '-'}] {title:<58} {e:.1e}")

print('--- Раздел 1: СЛАУ ---')
A, b = np.array(R['lin']['A']), np.array(R['lin']['b'])
ref = np.linalg.solve(A, b)
cmp('Гаусс, выбор по столбцу / numpy.linalg.solve', R['lin']['col'], ref)
cmp('Гаусс, выбор по строке / numpy.linalg.solve', R['lin']['row'], ref)
cmp('Определитель / numpy.linalg.det', R['lin']['det'], np.linalg.det(A), 1e-9)
B = np.array(R['elem']['A'])
cmp('Элементарные матрицы: решение / numpy', R['elem']['x'], np.linalg.solve(B, R['elem']['b']))
cmp('Элементарные матрицы: обратная / numpy.linalg.inv', R['elem']['inv'], np.linalg.inv(B))
cmp('Элементарные матрицы: определитель / scipy.linalg.det', R['elem']['det'], linalg.det(B), 1e-9)
C, dd = np.array(R['iter']['A']), np.array(R['iter']['b'])
cmp(f"Якоби, {R['iter']['jn']} итераций / numpy", R['iter']['jac'], np.linalg.solve(C, dd), 1e-9)
cmp(f"Зейдель, {R['iter']['sn']} итераций / numpy", R['iter']['sei'], np.linalg.solve(C, dd), 1e-9)

print('--- Раздел 2: нелинейные уравнения ---')
f = lambda x: x**3 - 6*x + 2
roots = [optimize.brentq(f, a, b, xtol=1e-15) for a, b in R['nl']['br']]
cmp('Ньютон / scipy.optimize.brentq', R['nl']['newton'], roots, 1e-10)
cmp('Простая итерация / scipy.optimize.brentq', R['nl']['simple'], roots, 1e-10)
cmp('Все корни / numpy.roots', sorted(R['nl']['newton']), sorted(np.roots([1, 0, -6, 2]).real), 1e-10)
F = lambda v: [np.sin(v[1] + 0.5) - v[0] - 1, np.cos(v[0] - 2) + v[1]]
cmp('Ньютон для системы / scipy.optimize.fsolve', R['sys'], optimize.fsolve(F, [-0.2, -0.8], xtol=1e-14), 1e-10)

print('--- Раздел 3: аппроксимация ---')
X, Y, P = np.array(R['ap']['X']), np.array(R['ap']['Y']), np.array(R['ap']['pr'])
cmp('Многочлен Ньютона / scipy KroghInterpolator', R['ap']['newton'], interpolate.KroghInterpolator(X, Y)(P))
cmp('Многочлен Ньютона, коэффициенты / numpy.polyfit', R['ap']['coef'][::-1], np.polyfit(X, Y, len(X) - 1), 1e-7)
cmp('Кусочно-линейная / numpy.interp', R['ap']['lin'], np.interp(P, X, Y))
cmp('Сплайн естественный / scipy CubicSpline', R['ap']['spl'], interpolate.CubicSpline(X, Y, bc_type='natural')(P))
cmp('Сплайн с S′ на концах / scipy CubicSpline', R['ap']['splc'], interpolate.CubicSpline(X, Y, bc_type=((1, 0.5), (1, -1)))(P))
lx, ly = np.array(R['lsq']['x']), np.array(R['lsq']['y'])
cmp('МНК, степень 2 / numpy.polyfit', R['lsq']['c2'][::-1], np.polyfit(lx, ly, 2))
cmp('МНК, степень 3 / numpy.polyfit', R['lsq']['c3'][::-1], np.polyfit(lx, ly, 3))
bb, la = np.polyfit(lx, np.log(ly), 1)
cmp('Показательная y = a·e^(bx) / numpy.polyfit(ln y)', R['lsq']['exp'], [np.exp(la), bb])

print('--- Раздел 4: интегрирование ---')
g = lambda x: np.sqrt(1 + x**3)
I, _ = integrate.quad(g, 0, 2, epsabs=1e-14)
x = np.linspace(0, 2, 13); h = 2 / 12
cmp('Левые прямоугольники (n = 12)', R['int']['left']['Ih'], h * g(x[:-1]).sum())
cmp('Правые прямоугольники (n = 12)', R['int']['right']['Ih'], h * g(x[1:]).sum())
cmp('Средние прямоугольники (n = 12)', R['int']['middle']['Ih'], h * g(x[:-1] + h / 2).sum())
cmp('Трапеции (n = 12) / scipy.integrate.trapezoid', R['int']['trapezoid']['Ih'], integrate.trapezoid(g(x), x))
cmp('Симпсон (n = 12) / scipy.integrate.simpson', R['int']['simpson']['Ih'], integrate.simpson(g(x), x=x))
cmp('Контрольное значение (Гаусс–Лежандр) / scipy.integrate.quad', R['int']['simpson']['exact'], I, 1e-12)
for k, v in R['int'].items():
    print(f"      {k:10s} I(h/2) = {v['Ih2']:.10f}  оценка Рунге = {v['R']:+.2e}  факт. = {I - v['Ih2']:+.2e}")

print('--- Раздел 5: дифференцирование ---')
fd1 = lambda t: np.cos(t) / t - np.log(t) * np.sin(t)
fd2 = lambda t: -np.sin(t) / t - np.cos(t) / t**2 - np.sin(t) / t - np.log(t) * np.cos(t)
cmp('Коэффициенты f′ (5 узлов) = [1, −8, 0, 8, −1]/(12h)', R['dif']['d1']['A'], np.array([1, -8, 0, 8, -1]) / 1.2, 1e-9)
cmp('Коэффициенты f″ (5 узлов) = [−1, 16, −30, 16, −1]/(12h²)', R['dif']['d2']['A'], np.array([-1, 16, -30, 16, -1]) / 0.12, 1e-7)
cmp('f′(2), формула O(h⁴) / аналитическая производная', R['dif']['d1']['value'], fd1(2), 1e-4)
cmp('f″(2), формула O(h⁴) / аналитическая производная', R['dif']['d2']['value'], fd2(2), 1e-4)
cmp('Эталон f′(2) / аналитическая производная', R['dif']['ref1'], fd1(2), 1e-9)
cmp('Эталон f″(2) / аналитическая производная', R['dif']['ref2'], fd2(2), 1e-7)

bad = [r for r in results if not r[2]]
print(f"\nВсего проверок: {len(results)}; не пройдено: {len(bad)}")
sys.exit(1 if bad else 0)
