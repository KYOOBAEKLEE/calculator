// 계산기 식 해석기: 숫자·+ − × ÷ ^ ( ) ! % √ π e Ans, sin cos tan asin acos atan log ln abs
// 결과는 유효숫자 15자리로 반올림(0.1+0.2 → 0.3). 오류는 Error('메시지')로 던진다.
var FUNCS = ['asin', 'acos', 'atan', 'sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'abs'];

function tokenize(s) {
  s = s.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/,/g, '').replace(/\s+/g, '').toLowerCase();
  var t = [], i = 0, m;
  while (i < s.length) {
    var r = s.slice(i);
    if ((m = r.match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/))) { t.push({ n: parseFloat(m[0]) }); i += m[0].length; continue; }
    if ((m = r.match(/^(asin|acos|atan|sin|cos|tan|log|ln|sqrt|abs|pi|ans|e)/))) { t.push({ w: m[0] }); i += m[0].length; continue; }
    if ('+-*/^()!%'.indexOf(s[i]) >= 0) { t.push({ o: s[i] }); i++; continue; }
    throw new Error('알 수 없는 문자: ' + s[i]);
  }
  return t;
}

function evaluate(src, opt) {
  opt = opt || {};
  var deg = opt.deg !== false, ans = opt.ans || 0, t = tokenize(String(src)), p = 0;
  if (!t.length) throw new Error('식을 입력하세요');
  var peek = function () { return t[p]; }, isO = function (o) { return t[p] && t[p].o === o; };
  // 다음 토큰이 값으로 시작하면 곱셈 생략(2π, 2(3), (1)(2), 2sin30)
  var startsValue = function () { var k = t[p]; return k && (k.n !== undefined || k.w || k.o === '('); };

  function expr() { // 덧·뺄셈. "A ± B%"는 A의 B%를 더하고 뺀다
    var f = term(), a = f.pct ? f.v / 100 : f.v;
    while (isO('+') || isO('-')) {
      var op = t[p++].o, b = term();
      var bv = b.pct ? a * b.v / 100 : b.v;
      a = op === '+' ? a + bv : a - bv;
    }
    return a;
  }
  function term() {
    var f = unary(), a = f.pct ? f.v / 100 : f.v, single = true;
    for (;;) {
      if (isO('*') || isO('/')) {
        var op = t[p++].o, g = unary(), b = g.pct ? g.v / 100 : g.v;
        if (op === '/' && b === 0) throw new Error('0으로 나눌 수 없습니다');
        a = op === '*' ? a * b : a / b; single = false;
      } else if (startsValue()) { var h = unary(); a *= h.pct ? h.v / 100 : h.v; single = false; }
      else break;
    }
    return single && f.pct ? { v: f.v, pct: true } : { v: a };
  }
  function unary() {
    if (isO('-')) { p++; var u = unary(); return { v: -u.v, pct: u.pct }; }
    if (isO('+')) { p++; return unary(); }
    return power();
  }
  function power() {
    var b = postfix();
    if (isO('^')) {
      p++; var e = unary(), ev = e.pct ? e.v / 100 : e.v, bv = b.pct ? b.v / 100 : b.v;
      var r = Math.pow(bv, ev);
      if (isNaN(r)) throw new Error('음수의 분수 거듭제곱은 실수가 아닙니다');
      return { v: r };
    }
    return b;
  }
  function postfix() {
    var v = primary(), pct = false;
    while (isO('!') || isO('%')) {
      if (t[p++].o === '!') { if (pct) v /= 100, pct = false; v = fact(v); } else { if (pct) v /= 100; pct = true; }
    }
    return { v: v, pct: pct };
  }
  function primary() {
    var k = peek();
    if (!k) throw new Error('식이 끝나지 않았습니다');
    if (k.n !== undefined) { p++; return k.n; }
    if (k.o === '(') { p++; var v = expr(); if (isO(')')) p++; return v; } // 닫는 괄호는 빠져도 끝에서 자동으로 닫음
    if (k.w === 'pi') { p++; return Math.PI; }
    if (k.w === 'e') { p++; return Math.E; }
    if (k.w === 'ans') { p++; return ans; }
    if (k.w) { p++; var x = isO('(') ? primary() : power().v; return fn(k.w, x); }
    throw new Error('식이 올바르지 않습니다');
  }
  function fn(name, x) {
    var D = Math.PI / 180;
    if (name === 'sin' || name === 'cos' || name === 'tan') {
      if (deg) { // 90°의 배수는 정확값
        var q = ((x % 360) + 360) % 360;
        if (q % 90 === 0) {
          var k = q / 90, s = [0, 1, 0, -1][k], c = [1, 0, -1, 0][k];
          if (name === 'sin') return s; if (name === 'cos') return c;
          if (c === 0) throw new Error('tan ' + x + '°는 정의되지 않습니다');
          return s / c;
        }
        x *= D;
      }
      var r = Math[name](x); // π의 근사 탓에 생기는 sin π = 1.2e-16 같은 찌꺼기를 0으로
      return Math.abs(r) < 1e-14 * Math.abs(x) ? 0 : r; // shortcut: 라디안 tan(π/2)는 오류 대신 큰 수, 필요하면 근사 판정 추가
    }
    if (name === 'asin' || name === 'acos') { if (x < -1 || x > 1) throw new Error(name + '의 입력은 −1~1입니다'); }
    if (name === 'asin' || name === 'acos' || name === 'atan') return Math[name](x) / (deg ? D : 1);
    if (name === 'log' || name === 'ln') { if (x <= 0) throw new Error('로그의 입력은 0보다 커야 합니다'); return name === 'log' ? Math.log10(x) : Math.log(x); }
    if (name === 'sqrt') { if (x < 0) throw new Error('음수의 제곱근은 실수가 아닙니다'); return Math.sqrt(x); }
    return Math.abs(x);
  }
  var v = expr();
  if (p < t.length) throw new Error('식이 올바르지 않습니다');
  if (!isFinite(v)) throw new Error('계산 범위를 넘었습니다');
  return round15(v);
}

function fact(n) {
  if (n < 0 || n !== Math.floor(n)) throw new Error('팩토리얼은 0 이상의 정수만 됩니다');
  if (n > 170) throw new Error('170!보다 크면 계산 범위를 넘습니다');
  var r = 1; for (var i = 2; i <= n; i++) r *= i; return r;
}
function round15(v) { var r = Number(v.toPrecision(15)); return r === 0 ? 0 : r; } // -0 → 0

// 화면 표시: 1e15 이상·1e-7 미만은 지수 표기
function show(v) {
  var a = Math.abs(v);
  if (a !== 0 && (a >= 1e15 || a < 1e-7)) return v.toExponential().replace(/\.?0+e/, 'e').replace('e+', '×10^').replace('e-', '×10^-');
  return v.toLocaleString('en-US', { maximumFractionDigits: 14 });
}

if (typeof module !== 'undefined' && require.main === module) {
  var a = require('assert'), E = function (s, o) { return evaluate(s, o); };
  a.strictEqual(E('0.1+0.2'), 0.3);                 // 부동소수점 오차 제거
  a.strictEqual(E('1.1×3'), 3.3);
  a.strictEqual(E('2+3×4'), 14);                     // 곱셈 먼저
  a.strictEqual(E('(2+3)×4'), 20);
  a.strictEqual(E('10÷4'), 2.5);
  a.strictEqual(E('−2^2'), -4);                      // 거듭제곱이 부호보다 먼저
  a.strictEqual(E('(−2)^2'), 4);
  a.strictEqual(E('2^3^2'), 512);                    // 오른쪽부터
  a.strictEqual(E('2^-1'), 0.5);
  a.strictEqual(E('200+10%'), 220);                  // 휴대폰 계산기식 %
  a.strictEqual(E('200-10%'), 180);
  a.strictEqual(E('200×10%'), 20);
  a.strictEqual(E('50%'), 0.5);
  a.strictEqual(E('5!'), 120);
  a.strictEqual(E('0!'), 1);
  a.strictEqual(E('3!!'), 720);
  a.strictEqual(E('sin(30)'), 0.5);                  // 도 단위
  a.strictEqual(E('sin180'), 0);
  a.strictEqual(E('cos(90)'), 0);
  a.strictEqual(E('cos(60)'), 0.5);
  a.strictEqual(E('tan45'), 1);
  a.strictEqual(E('tan(-45)'), -1);
  a.throws(function () { E('tan(90)'); }, /정의되지/);
  a.strictEqual(E('asin(0.5)'), 30);
  a.strictEqual(E('atan(1)'), 45);
  a.strictEqual(E('sin(π)', { deg: false }), 0);     // 라디안: 1.22e-16 → 0
  a.strictEqual(E('cos(π)', { deg: false }), -1);
  a.strictEqual(E('sin(π÷6)', { deg: false }), 0.5);
  a.strictEqual(E('log(1000)'), 3);
  a.strictEqual(E('ln(e)'), 1);
  a.strictEqual(E('√16'), 4);
  a.strictEqual(E('√(2)^2'), 2);
  a.strictEqual(E('2π'), round15(2 * Math.PI));      // 곱셈 생략
  a.strictEqual(E('2(3+4)'), 14);
  a.strictEqual(E('(1+1)(2+2)'), 8);
  a.strictEqual(E('2sin30'), 1);
  a.strictEqual(E('(2+3'), 5);                       // 닫는 괄호 자동
  a.strictEqual(E('Ans×2', { ans: 21 }), 42);
  a.strictEqual(E('1,000,000÷3'), 333333.333333333);
  a.strictEqual(E('1e3+1'), 1001);
  a.strictEqual(E('abs(-7)'), 7);
  a.strictEqual(E('-0×5'), 0);
  a.strictEqual(E('170!'), round15(fact(170)));
  a.throws(function () { E('171!'); }, /170/);
  a.throws(function () { E('1÷0'); }, /0으로/);
  a.throws(function () { E('√(-4)'); }, /제곱근/);
  a.throws(function () { E('log(0)'); }, /로그/);
  a.throws(function () { E('2+'); }, /끝나지/);
  a.throws(function () { E('2+*3'); });
  a.throws(function () { E('abc'); });
  a.throws(function () { E('(-8)^(1/3)'); }, /실수/);
  a.throws(function () { E(''); }, /입력/);
  // 페이지 본문 예시
  a.strictEqual(E('39,900−20%'), 31920);
  a.strictEqual(E('650,000×12+120,000×12'), 9240000);
  a.strictEqual(E('5sin(30)'), 2.5);
  a.strictEqual(Math.round(E('log(2)÷log(1.05)') * 10) / 10, 14.2);
  a.strictEqual(E('2^10'), 1024);
  a.strictEqual(E('2e'), round15(2 * Math.E));       // e 상수와 1e3 지수 표기 구분
  a.strictEqual(E('1e+21'), 1e21);                   // 큰 결과를 다시 식으로 써도 됨
  a.strictEqual(show(1234567.5), '1,234,567.5');
  a.strictEqual(show(1e21), '1×10^21');
  a.strictEqual(show(1.5e-9), '1.5×10^-9');
  // 무작위 대조: 사칙연산 결과가 JS 계산값과 15자리 안에서 같다
  for (var i = 0; i < 5000; i++) {
    var x = Math.round(Math.random() * 2e6 - 1e6) / 100, y = Math.round(Math.random() * 2e4 - 1e4) / 100 || 1;
    var ops = [['+', x + y], ['-', x - y], ['×', x * y], ['÷', x / y]];
    ops.forEach(function (o) { a.strictEqual(E('(' + x + ')' + o[0] + '(' + y + ')'), round15(o[1])); });
  }
  console.log('ok 계산기 검증 통과');
}
if (typeof module !== 'undefined') module.exports = { evaluate: evaluate, show: show };
