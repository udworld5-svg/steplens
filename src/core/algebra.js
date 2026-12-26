// Algebra helpers: exact linear forms, numeric sampling, equality checks,
// left-to-right (wrong order) evaluation, and AST subterm search/replace.
import { Rat } from './rational.js';
import { varsOf } from './parser.js';

// Answers rounded to 2 decimal places are accepted. 0.005 absolute tolerance.
export const TOL = 0.005;

export function approxNum(a, b, tol = TOL) {
  const diff = Math.abs(a - b);
  return diff <= tol + 1e-9 * Math.max(Math.abs(a), Math.abs(b));
}
export function approxRat(a, b, tol = TOL) {
  return approxNum(a.toNumber(), b.toNumber(), tol);
}

// ---------- linear forms ----------
// A linear form is { c: Map<var, Rat>, k: Rat } meaning sum(c[v]*v) + k.
export function linConst(r) {
  return { c: new Map(), k: r };
}
function linVar(name) {
  return { c: new Map([[name, new Rat(1n)]]), k: new Rat(0n) };
}
function linAdd(a, b, sign = 1n) {
  const c = new Map(a.c);
  for (const [v, coef] of b.c) {
    const cur = c.get(v) ?? new Rat(0n);
    c.set(v, sign === 1n ? cur.add(coef) : cur.sub(coef));
  }
  return { c, k: sign === 1n ? a.k.add(b.k) : a.k.sub(b.k) };
}
function linScale(a, r) {
  const c = new Map();
  for (const [v, coef] of a.c) c.set(v, coef.mul(r));
  return { c, k: a.k.mul(r) };
}

// Returns a linear form, or null when the expression is not linear.
export function toLinear(ast) {
  if (!ast) return null;
  switch (ast.type) {
    case 'num':
      return linConst(ast.value);
    case 'var':
      return linVar(ast.name);
    case 'group':
      return toLinear(ast.inner);
    case 'percent': {
      const l = toLinear(ast.operand);
      return l ? linScale(l, new Rat(1n, 100n)) : null;
    }
    case 'neg': {
      const l = toLinear(ast.operand);
      return l ? linScale(l, new Rat(-1n)) : null;
    }
    case 'op': {
      const a = toLinear(ast.left);
      const b = toLinear(ast.right);
      if (!a || !b) return null;
      if (ast.op === '+') return linAdd(a, b, 1n);
      if (ast.op === '-') return linAdd(a, b, -1n);
      if (ast.op === '*') {
        const aConst = a.c.size === 0;
        const bConst = b.c.size === 0;
        if (aConst) return linScale(b, a.k);
        if (bConst) return linScale(a, b.k);
        return null;
      }
      if (ast.op === '/') {
        if (b.c.size !== 0 || b.k.isZero()) return null;
        return linScale(a, new Rat(1n).div(b.k));
      }
      if (ast.op === '^') {
        if (b.c.size !== 0) return null;
        const e = b.k;
        if (e.d !== 1n) return null;
        const ei = Number(e.n);
        if (a.c.size === 0) {
          try {
            return linConst(a.k.pow(ei));
          } catch {
            return null;
          }
        }
        if (ei === 0) return linConst(new Rat(1n));
        if (ei === 1) return a;
        return null;
      }
      return null;
    }
    default:
      return null;
  }
}

// ---------- numeric evaluation ----------
export function evalAt(ast, env = {}) {
  switch (ast.type) {
    case 'num':
      return ast.value;
    case 'var': {
      const v = env[ast.name];
      if (v === undefined) throw new Error('Unknown variable ' + ast.name);
      return Rat.of(v);
    }
    case 'group':
      return evalAt(ast.inner, env);
    case 'percent':
      return evalAt(ast.operand, env).div(new Rat(100n));
    case 'neg':
      return evalAt(ast.operand, env).neg();
    case 'op': {
      const a = evalAt(ast.left, env);
      const b = evalAt(ast.right, env);
      if (ast.op === '+') return a.add(b);
      if (ast.op === '-') return a.sub(b);
      if (ast.op === '*') return a.mul(b);
      if (ast.op === '/') {
        if (b.isZero()) throw new Error('Division by zero');
        return a.div(b);
      }
      if (ast.op === '^') {
        if (b.d !== 1n) throw new Error('Non-integer exponent');
        return a.pow(Number(b.n));
      }
      throw new Error('Unknown operator');
    }
    default:
      throw new Error('Unknown node');
  }
}

export function isConstantAst(ast) {
  return varsOf(ast).size === 0;
}

function samplePoints(vars) {
  const bases = [0.37, 1.13, -0.71, 2.29, 3.41];
  return bases.map((b) => {
    const env = {};
    vars.forEach((v, i) => {
      env[v] = b + 0.17 * i + (i === 0 ? 0 : 0.05 * i);
    });
    return env;
  });
}

// Compare two expressions as functions of their variables.
// Linear forms first (exact), then sampling for nonlinear expressions.
export function exprEqual(a, b) {
  const vars = new Set([...varsOf(a), ...varsOf(b)]);
  if (vars.size === 0) {
    try {
      return approxRat(evalAt(a, {}), evalAt(b, {}));
    } catch {
      return false;
    }
  }
  const la = toLinear(a);
  const lb = toLinear(b);
  if (la && lb) {
    for (const v of vars) {
      const ca = la.c.get(v) ?? new Rat(0n);
      const cb = lb.c.get(v) ?? new Rat(0n);
      if (!approxRat(ca, cb)) return false;
    }
    return approxRat(la.k, lb.k);
  }
  let compared = 0;
  for (const env of samplePoints([...vars])) {
    let va, vb;
    try {
      va = evalAt(a, env);
      vb = evalAt(b, env);
    } catch {
      continue;
    }
    if (!approxRat(va, vb)) return false;
    compared++;
  }
  return compared > 0;
}

// Are the two equations (lhs1 = rhs1) and (lhs2 = rhs2) equivalent?
// Linear: compare solution sets. Nonlinear: compare the zero sets of (lhs - rhs)
// by sampling and checking that one difference is a constant multiple of the other.
export function equationsEquivalent(lhs1, rhs1, lhs2, rhs2) {
  const vars = new Set([...varsOf(lhs1), ...varsOf(rhs1), ...varsOf(lhs2), ...varsOf(rhs2)]);
  if (vars.size === 0) {
    // Both are plain statements: each side pair must be numerically equal to be valid.
    try {
      const ok1 = approxRat(evalAt(lhs1, {}), evalAt(rhs1, {}));
      const ok2 = approxRat(evalAt(lhs2, {}), evalAt(rhs2, {}));
      return ok1 && ok2;
    } catch {
      return false;
    }
  }
  const l1 = toLinear(lhs1);
  const r1 = toLinear(rhs1);
  const l2 = toLinear(lhs2);
  const r2 = toLinear(rhs2);
  if (l1 && r1 && l2 && r2) {
    const d1 = linAdd(l1, r1, -1n);
    const d2 = linAdd(l2, r2, -1n);
    if (vars.size === 1) {
      const v = [...vars][0];
      const solve = (d) => {
        const a = d.c.get(v) ?? new Rat(0n);
        if (a.isZero()) return d.k.isZero() ? { kind: 'all' } : { kind: 'none' };
        return { kind: 'one', x: d.k.neg().div(a) };
      };
      const s1 = solve(d1);
      const s2 = solve(d2);
      if (s1.kind !== s2.kind) return false;
      if (s1.kind === 'one') return approxRat(s1.x, s2.x);
      return true;
    }
    // several variables: proportional differences
    return proportionalSample(lhs1, rhs1, lhs2, rhs2, [...vars]);
  }
  return proportionalSample(lhs1, rhs1, lhs2, rhs2, [...vars]);
}

function proportionalSample(lhs1, rhs1, lhs2, rhs2, vars) {
  let k = null;
  let compared = 0;
  for (const env of samplePoints(vars)) {
    let v1, v2;
    try {
      v1 = evalAt(lhs1, env).sub(evalAt(rhs1, env)).toNumber();
      v2 = evalAt(lhs2, env).sub(evalAt(rhs2, env)).toNumber();
    } catch {
      continue;
    }
    compared++;
    if (Math.abs(v2) < 1e-9) {
      if (Math.abs(v1) > 1e-6) return false;
      continue;
    }
    if (k === null) k = v1 / v2;
    else if (Math.abs(v1 - k * v2) > 1e-6 * Math.max(1, Math.abs(v1))) return false;
  }
  return compared > 0;
}

// Solve a single-variable linear equation (lhs = rhs). Returns display string or null.
export function solveLinear(lhs, rhs) {
  const l = toLinear(lhs);
  const r = toLinear(rhs);
  if (!l || !r) return null;
  const vars = new Set([...l.c.keys(), ...r.c.keys()]);
  if (vars.size === 0) return approxRat(evalAt(lhs, {}), evalAt(rhs, {})) ? 'true for every value' : 'no solution';
  if (vars.size > 1) return null;
  const v = [...vars][0];
  const a = (l.c.get(v) ?? new Rat(0n)).sub(r.c.get(v) ?? new Rat(0n));
  const b = l.k.sub(r.k);
  if (a.isZero()) return b.isZero() ? 'true for every value' : 'no solution';
  return `${v} = ${fmtRat(b.neg().div(a))}`;
}

// ---------- wrong order (left to right) evaluation ----------
function flattenInOrder(ast, seq) {
  if (ast.type === 'op') {
    flattenInOrder(ast.left, seq);
    seq.push({ op: ast.op });
    flattenInOrder(ast.right, seq);
  } else {
    seq.push({ operand: ast });
  }
  return seq;
}

// Evaluate ignoring operator precedence: every top-level operator is applied left to right.
// Parenthesised groups are still evaluated first.
export function ltrValue(ast, env = {}) {
  const seq = flattenInOrder(ast, []);
  if (seq.length === 1) return evalAt(seq[0].operand, env);
  let acc = evalAt(seq[0].operand, env);
  for (let i = 1; i < seq.length; i += 2) {
    const op = seq[i].op;
    const rhs = evalAt(seq[i + 1].operand, env);
    if (op === '+') acc = acc.add(rhs);
    else if (op === '-') acc = acc.sub(rhs);
    else if (op === '*') acc = acc.mul(rhs);
    else if (op === '/') {
      if (rhs.isZero()) throw new Error('Division by zero');
      acc = acc.div(rhs);
    } else if (op === '^') acc = acc.pow(Number(rhs.n));
    else throw new Error('Unknown operator');
  }
  return acc;
}

// Does the top level contain a mix of operators with different precedence?
export function topLevelOps(ast) {
  const seq = flattenInOrder(ast, []);
  return seq.filter((s) => s.op).map((s) => s.op);
}

// ---------- subterm utilities ----------
export function collectSubterms(ast, path = [], out = []) {
  out.push({ node: ast, path });
  if (ast.type === 'op') {
    collectSubterms(ast.left, [...path, 'left'], out);
    collectSubterms(ast.right, [...path, 'right'], out);
  } else if (ast.type === 'neg') {
    collectSubterms(ast.operand, [...path, 'operand'], out);
  } else if (ast.type === 'group') {
    collectSubterms(ast.inner, [...path, 'inner'], out);
  } else if (ast.type === 'percent') {
    collectSubterms(ast.operand, [...path, 'operand'], out);
  }
  return out;
}

export function replaceAt(ast, path, newNode) {
  if (path.length === 0) return newNode;
  const [head, ...rest] = path;
  const copy = { ...ast };
  copy[head] = replaceAt(ast[head], rest, newNode);
  return copy;
}

export function buildAst(...args) {
  return { type: 'op', op: args[0], left: args[1], right: args[2] };
}
export function numAst(r) {
  return { type: 'num', value: Rat.of(r) };
}
export function negAst(a) {
  return { type: 'neg', operand: a };
}

// ---------- display ----------
export function fmtRat(r) {
  r = Rat.of(r);
  if (r.d === 1n) return r.n.toString();
  const num = r.toNumber();
  if (Number.isFinite(num)) {
    const s = num.toFixed(4);
    if (!/9{3,}|0{3,}9/.test(s) && Math.abs(Number(s) - num) < 5e-5) {
      return s.replace(/0+$/, '').replace(/\.$/, '');
    }
    const s2 = num.toString();
    if (s2.length <= 8) return s2;
  }
  return `${r.n}/${r.d}`;
}

export function astToString(ast) {
  switch (ast.type) {
    case 'num':
      return fmtRat(ast.value);
    case 'var':
      return ast.name;
    case 'group':
      return `(${astToString(ast.inner)})`;
    case 'percent':
      return `${astToString(ast.operand)}%`;
    case 'neg':
      return `-${astToString(ast.operand)}`;
    case 'op': {
      const l = astToString(ast.left);
      const r = astToString(ast.right);
      if (ast.op === '*') {
        const needParenL = ast.left.type === 'op' && ast.left.op !== '^';
        const needParenR = ast.right.type === 'op' && ast.right.op !== '^';
        return `${needParenL ? `(${l})` : l} * ${needParenR ? `(${r})` : r}`;
      }
      return `${l} ${ast.op} ${r}`;
    }
    default:
      return '';
  }
}
