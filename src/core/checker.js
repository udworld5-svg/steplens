// StepLens checker: reads a student's working (one step per line), finds the
// FIRST line that is mathematically wrong, and names the likely misconception.
import { parse, normalizeText, varsOf } from './parser.js';
import { Rat } from './rational.js';
import {
  toLinear,
  evalAt,
  exprEqual,
  equationsEquivalent,
  ltrValue,
  topLevelOps,
  collectSubterms,
  replaceAt,
  approxRat,
  approxNum,
  fmtRat,
  astToString,
  solveLinear,
  buildAst,
  numAst,
  negAst,
} from './algebra.js';
import { MISCONCEPTIONS } from './misconceptions.js';

// ---------------------------------------------------------------- line prep
const UNIT_RE =
  /\s*(cm\s*\^?\s*2|cm2|sq\.?\s*cm|sq\.?\s*m|m\s*\^?\s*2|m2|units\s*\^?\s*2|units2|units|cm|mm|km|rupees|rs\.?|inr)\s*\.?\s*$/i;

function splitTopLevelEquals(text) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === '=' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

function cleanSideText(side) {
  let s = side.trim().replace(/[.;]+$/, '').trim();
  for (let i = 0; i < 3; i++) {
    const next = s.replace(UNIT_RE, '').trim();
    if (next === s) break;
    s = next;
  }
  s = s.replace(/^(₹|rs\.?|inr)\s*/i, '').trim();
  // "20%" or "16.67%" as a whole side is the final answer in percent, not 0.2
  if (/^[+-]?\d+(\.\d+)?\s*%$/.test(s)) s = s.replace('%', '').trim();
  // two-part ratio "4 : 6" is read as the fraction 4/6
  if (/^[^:]+:[^:]+$/.test(s)) s = s.replace(':', '/');
  return s;
}

function isLabelSide(s) {
  // "Area of triangle", "Price after 20% discount", "Final price" are labels;
  // "2x", "x", "800 - 160" and "1/2" are maths.
  return /^[A-Za-z0-9%.\s]+$/.test(s) && /[A-Za-z]{2,}/.test(s);
}

export function parseLine(raw) {
  let t = normalizeText(raw).trim();
  t = t.replace(/^[*•>]+\s*/, '');
  t = t.replace(/^(step|line)\s*\d+\s*[:.)\-]\s*/i, '');
  t = t.replace(/^(=>|→|=)\s*/, '');
  t = t.replace(/^[A-Za-z][A-Za-z ]*:\s*/, '');
  if (!t) return { raw, empty: true, sides: [], label: null };
  let parts = splitTopLevelEquals(t).map((p) => p.trim());
  let label = null;
  if (parts.length >= 2 && isLabelSide(parts[0]) && parts[1].length > 0) {
    label = parts[0];
    parts = parts.slice(1);
  }
  const cleaned = parts.map(cleanSideText);
  if (cleaned.some((c) => c === '')) {
    return { raw, sides: [], label, error: 'A part of this line is empty' };
  }
  try {
    const sides = cleaned.map((c) => parse(c));
    return { raw, sides, label, error: null };
  } catch (e) {
    return { raw, sides: [], label, error: e.message || 'Could not read this line' };
  }
}

// ---------------------------------------------------------------- helpers
function isConst(ast) {
  return varsOf(ast).size === 0;
}
function constVal(ast) {
  try {
    return evalAt(ast, {});
  } catch {
    return null;
  }
}
function formOf(ast) {
  return toLinear(ast);
}
function formsEqual(a, b) {
  if (!a || !b || a.c.size !== b.c.size) return false;
  for (const [v, coef] of a.c) {
    const other = b.c.get(v);
    if (!other || !approxRat(coef, other)) return false;
  }
  return approxRat(a.k, b.k);
}
function linIs(form, other, op, k) {
  // does form == other (op) k for constant k?
  if (!form || !other) return false;
  const vars = new Set([...form.c.keys(), ...other.c.keys()]);
  for (const v of vars) {
    const a = form.c.get(v) ?? new Rat(0n);
    const b = other.c.get(v) ?? new Rat(0n);
    let want;
    if (op === '*') want = b.mul(k);
    else if (op === '/') want = b.div(k);
    else if (op === '+') want = b.add(k);
    else want = b.sub(k);
    if (!approxRat(a, want)) return false;
  }
  let want;
  if (op === '*') want = other.k.mul(k);
  else if (op === '/') want = other.k.div(k);
  else if (op === '+') want = other.k.add(k);
  else want = other.k.sub(k);
  return approxRat(form.k, want);
}
function sumTerms(ast) {
  if (ast.type === 'group') return sumTerms(ast.inner);
  if (ast.type === 'op' && (ast.op === '+' || ast.op === '-')) {
    const L = sumTerms(ast.left);
    const R = sumTerms(ast.right);
    return [...L, ...R.map((t) => ({ node: t.node, sign: ast.op === '+' ? t.sign : -t.sign }))];
  }
  return [{ node: ast, sign: 1 }];
}
function buildSum(terms) {
  if (terms.length === 0) return numAst(0);
  let acc = terms[0].sign === 1 ? terms[0].node : negAst(terms[0].node);
  for (let i = 1; i < terms.length; i++) {
    acc = buildAst(terms[i].sign === 1 ? '+' : '-', acc, terms[i].node);
  }
  return acc;
}
function prodFactors(ast) {
  if (ast.type === 'group') return prodFactors(ast.inner);
  if (ast.type === 'op' && ast.op === '*') return [...prodFactors(ast.left), ...prodFactors(ast.right)];
  return [ast];
}
function buildProduct(nodes) {
  if (nodes.length === 0) return numAst(1);
  let acc = nodes[0];
  for (let i = 1; i < nodes.length; i++) acc = buildAst('*', acc, nodes[i]);
  return acc;
}
function isBracketSum(ast) {
  const inner = ast.type === 'group' ? ast.inner : null;
  return inner && inner.type === 'op' && (inner.op === '+' || inner.op === '-');
}
function constForm(ast) {
  const f = toLinear(ast);
  return f && f.c.size === 0 ? f.k : null;
}
function flip(op) {
  return op === '+' ? '-' : '+';
}
function lcmBig(a, b) {
  const x = a < 0n ? -a : a;
  const y = b < 0n ? -b : b;
  let p = x;
  let q = y;
  while (q) {
    const t = p % q;
    p = q;
    q = t;
  }
  return (x / p) * y;
}

// ---------------------------------------------------------------- subterm bug variants
// Each variant is a likely wrong rewrite of one subterm. If replacing that
// subterm in the previous line gives the student's line, we have a diagnosis.
function subtermVariants(node) {
  const out = [];
  if (node.type === 'percent') {
    out.push({ ast: node.operand, id: 'percent_as_amount' });
  }
  if (node.type === 'op' && node.op === '*' && (node.left.type === 'percent' || node.right.type === 'percent')) {
    const p = node.left.type === 'percent' ? node.left : node.right;
    out.push({ ast: p.operand, id: 'percent_as_amount' });
  }
  if (node.type === 'op' && node.op === '^') {
    const e = constForm(node.right);
    if (e && e.equals(new Rat(2n))) {
      out.push({ ast: buildAst('*', node.left, numAst(2)), id: 'square_as_double' });
    }
  }
  if (node.type === 'neg' && isBracketSum(node.operand)) {
    const inner = node.operand.inner;
    // -(a - b) -> -a - b ; -(a + b) -> -a + b  (sign of the second term is not flipped)
    out.push({ ast: buildAst(inner.op, negAst(inner.left), inner.right), id: 'distribute_negative' });
  }
  if (node.type === 'op' && node.op === '*') {
    const pairs = [
      [node.left, node.right],
      [node.right, node.left],
    ];
    for (const [mSide, brSide] of pairs) {
      if (!isBracketSum(brSide)) continue;
      const m = constForm(mSide);
      if (!m || m.isZero() || m.equals(new Rat(1n))) continue;
      const inner = brSide.inner;
      const t1 = inner.left;
      const t2 = inner.right;
      if (m.toNumber() < 0) {
        // distribute_negative: second term multiplied but with the wrong sign, or not multiplied
        out.push({ ast: buildAst(inner.op, buildAst('*', mSide, t1), t2), id: 'distribute_negative' });
        out.push({
          ast: buildAst(flip(inner.op), buildAst('*', mSide, t1), buildAst('*', mSide, t2)),
          id: 'distribute_negative',
        });
      } else {
        // bodmas_before_brackets: multiplied only the nearest term inside the bracket
        out.push({ ast: buildAst(inner.op, buildAst('*', mSide, t1), t2), id: 'bodmas_before_brackets' });
      }
    }
  }
  if (node.type === 'op' && node.op === '-') {
    // X - m(t1 op t2): the minus reaches the first term but not the second
    let mAst = null;
    if (node.right.type === 'op' && node.right.op === '*' && isBracketSum(node.right.right)) mAst = node.right.left;
    else if (node.right.type === 'op' && node.right.op === '*' && isBracketSum(node.right.left)) mAst = node.right.right;
    if (mAst && mAst.type !== 'neg') {
      const m = constForm(mAst);
      const br = node.right.right.type === 'group' ? node.right.right : node.right.left;
      if (m && m.toNumber() > 0 && !m.equals(new Rat(1n))) {
        const inner = br.inner;
        const t2Signed = inner.op === '+' ? inner.right : negAst(inner.right);
        const buggy = buildAst(
          '+',
          buildAst('-', node.left, buildAst('*', mAst, inner.left)),
          buildAst('*', mAst, t2Signed),
        );
        out.push({ ast: buggy, id: 'distribute_negative' });
      }
    }
  }
  return out;
}

function subtermDiagnose(P, C, allowedIds = null) {
  const subs = collectSubterms(P);
  // Most specific patterns first: percentages, then brackets, then powers.
  const order = ['percent_wrong_base', 'percent_as_amount', 'square_as_double', 'distribute_negative', 'bodmas_before_brackets'];
  const found = [];
  for (const { node, path } of subs) {
    for (const v of subtermVariants(node)) {
      if (allowedIds && !allowedIds.includes(v.id)) continue;
      try {
        const cand = replaceAt(P, path, v.ast);
        if (exprEqual(cand, C)) found.push(v.id);
      } catch {
        /* ignore */
      }
    }
  }
  for (const id of order) if (found.includes(id)) return id;
  return null;
}

// ---------------------------------------------------------------- expression diagnosis
function topLevelPercentBase(P) {
  // top level has a factor 100 and a division subterm whose denominator can be
  // swapped with "denominator +/- numerator" (the other amount).
  const factors = prodFactors(P);
  const has100 = factors.some((f) => {
    const v = constForm(f);
    return v && v.equals(new Rat(100n));
  });
  if (!has100) return null;
  const out = [];
  for (const { node, path } of collectSubterms(P)) {
    if (node.type !== 'op' || node.op !== '/') continue;
    const a = constForm(node.left);
    const b = constForm(node.right);
    if (!a || !b || a.isZero()) continue;
    for (const alt of [b.add(a), b.sub(a)]) {
      if (alt.isZero() || alt.equals(b)) continue;
      out.push({ ast: replaceAt(P, path, buildAst('/', node.left, numAst(alt))), id: 'percent_wrong_base' });
    }
  }
  return out;
}

export function diagnoseExpression(P, C) {
  const Pconst = constForm(P);
  const Cconst = constForm(C);
  const pVars = varsOf(P);

  // 1. Ratio: a/b -> (a-k)/(b-k) or (a+k)/(b+k)
  if (Pconst !== null && Cconst !== null) {
    const pd = topDiv(P);
    const cd = topDiv(C);
    if (pd && cd) {
      const [a, b] = pd;
      const [c, d] = cd;
      const diff1 = [c.sub(a), d.sub(b)];
      const diff2 = [a.sub(c), b.sub(d)];
      if (diff1[0].equals(diff1[1]) && !diff1[0].isZero() && a.toNumber() > 0 && b.toNumber() > 0) return 'ratio_added_parts';
      if (diff2[0].equals(diff2[1]) && !diff2[0].isZero() && a.toNumber() > 0 && b.toNumber() > 0) return 'ratio_added_parts';
    }
  }

  // 2. combine unlike terms: 2x + 3 -> 5x ; 3x + 2x^2 -> 5x
  if (pVars.size === 1) {
    const v = [...pVars][0];
    const terms = sumTerms(P);
    if (terms.length === 2) {
      const forms = terms.map((t) => toLinear(t.node));
      if (forms[0] && forms[1]) {
        const [f1, f2] = forms;
        const c1 = f1.c.get(v) ?? new Rat(0n);
        const c2 = f2.c.get(v) ?? new Rat(0n);
        const s1 = terms[0].sign;
        const s2 = terms[1].sign;
        const linLike = (f, c) => c && !c.isZero() && f.k.isZero() && f.c.size === 1;
        const quadLike = (f, c) => c && !c.isZero() && f.k.isZero() && f.c.size === 0;
        // c1*x and constant b: (c1 + b) x  (or c1 - b)
        if (linLike(f1, c1) && f2.c.size === 0 && !f2.k.isZero()) {
          const cand = new Rat(0n).add(c1.mul(new Rat(s1))).add(f2.k.mul(new Rat(s2)));
          if (exprEqual(buildAst('*', numAst(cand), { type: 'var', name: v }), C)) return 'combine_unlike_terms';
        }
        if (linLike(f2, c2) && f1.c.size === 0 && !f1.k.isZero()) {
          const cand = c2.mul(new Rat(s2)).add(f1.k.mul(new Rat(s1)));
          if (exprEqual(buildAst('*', numAst(cand), { type: 'var', name: v }), C)) return 'combine_unlike_terms';
        }
        // c1*x and c2*x^2: (c1 + c2) x
        if (linLike(f1, c1) && quadLike(f2, c2)) {
          const cand = new Rat(0n).add(c1.mul(new Rat(s1))).add(c2.mul(new Rat(s2)));
          if (exprEqual(buildAst('*', numAst(cand), { type: 'var', name: v }), C)) return 'combine_unlike_terms';
        }
      }
    }
  }

  // 3. BODMAS left to right
  if (Cconst !== null && pVars.size === 0) {
    const ops = new Set(topLevelOps(P));
    const mixed = (ops.has('*') || ops.has('/') || ops.has('^')) && (ops.has('+') || ops.has('-') || ((ops.has('*') || ops.has('/')) && ops.has('^')));
    if (mixed) {
      try {
        const wrong = ltrValue(P, {});
        if (approxRat(wrong, Cconst)) return 'bodmas_left_to_right';
      } catch {
        /* ignore */
      }
    }
  }

  // 4. Triangle area: product with factor 1/2 lost
  {
    const factors = prodFactors(P);
    const halfIdx = factors.findIndex((f) => {
      const v = constForm(f);
      return v && v.equals(new Rat(1n, 2n));
    });
    if (halfIdx >= 0 && factors.length >= 3) {
      const rest = factors.filter((_, i) => i !== halfIdx);
      if (exprEqual(buildProduct(rest), C)) return 'area_forgot_half';
    }
  }

  // 5. Cancelled added terms: (A + B) / D -> A or B
  for (const { node, path } of collectSubterms(P)) {
    if (node.type === 'op' && node.op === '/' && node.right.type !== 'percent') {
      const num = node.left.type === 'group' ? node.left.inner : node.left;
      if (num.type === 'op' && (num.op === '+' || num.op === '-')) {
        for (const t of sumTerms(num)) {
          try {
            if (exprEqual(replaceAt(P, path, t.node), C)) return 'cancel_added_terms';
            if (exprEqual(replaceAt(P, path, buildAst('/', t.node, node.right)), C)) return 'cancel_added_terms';
          } catch {
            /* ignore */
          }
        }
      }
    }
  }

  // 6. Percent of wrong base: 10/50 * 100 -> 10/60 * 100
  {
    const variants = topLevelPercentBase(P);
    if (variants) {
      for (const v of variants) {
        if (exprEqual(v.ast, C)) return v.id;
      }
    }
  }

  // 7. Fraction addition with wrong denominator handling
  if (pVars.size === 0) {
    const terms = sumTerms(P);
    if (terms.length === 2) {
      const d1 = topDiv(terms[0].node);
      const d2 = topDiv(terms[1].node);
      if (d1 && d2) {
        const [a, b] = d1;
        const [c, d] = d2;
        const s2 = terms[1].sign;
        if (!b.equals(d)) {
          const num = s2 === 1 ? a.add(c) : a.sub(c);
          const addDen = s2 === 1 ? b.add(d) : b.sub(d);
          if (!addDen.isZero() && approxRat(evalAt(buildAst('/', numAst(num), numAst(addDen)), {}), Cconst)) return 'fraction_add_denominators';
          const lcm = new Rat(lcmBig(b.n, d.n), gcdBig(b.d, d.d));
          const noScale = buildAst('/', numAst(num), numAst(lcm));
          if (exprEqual(noScale, C)) return 'fraction_forgot_scale';
        }
      }
    }
  }

  // 8. Subterm rewrites (percent as amount, wrong base, bracket errors, squares)
  const sub = subtermDiagnose(P, C);
  if (sub) return sub;

  // 9. Arithmetic slip
  if (pVars.size === 0 && Cconst !== null) return 'arithmetic_slip';
  if (pVars.size > 0) {
    const pf = formOf(P);
    const cf = formOf(C);
    if (pf && cf) {
      const keysP = [...pf.c.keys()].sort().join(',');
      const keysC = [...cf.c.keys()].sort().join(',');
      if (keysP === keysC) return 'arithmetic_slip';
    }
  }
  return 'other_error';
}

function gcdBig(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

function topDiv(ast) {
  let a = ast;
  while (a.type === 'group') a = a.inner;
  if (a.type !== 'op' || a.op !== '/') return null;
  const n = constForm(a.left);
  const d = constForm(a.right);
  if (!n || !d || d.isZero()) return null;
  return [n, d];
}

// ---------------------------------------------------------------- equation diagnosis
function sideSubtermDiagnose(P, C) {
  // One side is rewritten by a known buggy rewrite and the other side is unchanged.
  for (const [ps, cs, os, oc] of [
    [P.lhs, C.lhs, P.rhs, C.rhs],
    [P.rhs, C.rhs, P.lhs, C.lhs],
  ]) {
    if (!exprEqual(ps, cs) && exprEqual(os, oc)) {
      const id = subtermDiagnose(ps, cs, ['percent_as_amount', 'percent_wrong_base', 'square_as_double', 'distribute_negative', 'bodmas_before_brackets']);
      if (id) return id;
    }
  }
  return null;
}

function diagnoseEquation(P, C) {
  // 1. A side rewritten by a buggy subterm rule, other side untouched.
  const sub = sideSubtermDiagnose(P, C);
  if (sub) return sub;

  // 2. Sign error when moving a term across the equals sign.
  const moveChecks = [
    { from: 'lhs', fromAst: P.lhs, toAst: P.rhs },
    { from: 'rhs', fromAst: P.rhs, toAst: P.lhs },
  ];
  for (const mc of moveChecks) {
    const terms = sumTerms(mc.fromAst);
    if (terms.length < 2) continue;
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i];
      if (t.sign === 0) continue;
      const rest = terms.filter((_, j) => j !== i);
      const fromNew = buildSum(rest);
      // wrong move: same sign added to the other side (should subtract)
      const toNew = buildAst(t.sign === 1 ? '+' : '-', mc.toAst, t.node);
      const cand = mc.from === 'lhs' ? { lhs: fromNew, rhs: toNew } : { lhs: toNew, rhs: fromNew };
      if (exprEqual(cand.lhs, C.lhs) && exprEqual(cand.rhs, C.rhs)) return 'sign_error_move';
    }
  }

  const l1 = formOf(P.lhs);
  const r1 = formOf(P.rhs);
  const l2 = formOf(C.lhs);
  const r2 = formOf(C.rhs);
  if (!l1 || !r1 || !l2 || !r2) return 'other_error';

  const lhsSame = formsEqual(l1, l2);
  const rhsSame = formsEqual(r1, r2);

  // 3. One side only (divide / multiply)
  if (rhsSame && !lhsSame) {
    return oneSideLabel(l1, l2);
  }
  if (lhsSame && !rhsSame) {
    return oneSideLabel(r1, r2);
  }

  // 4. Inverse operation used wrongly on the two sides:
  // 2x = 8 -> x = 16 (divided left, multiplied right)
  // x/4 = 3 -> x = 3 - 4 (multiplied left, subtracted right)
  const ks = candidateKs(l1, l2);
  for (const k of ks) {
    const lDiv = linIs(l2, l1, '/', k);
    const lMul = linIs(l2, l1, '*', k);
    const rDiv = linIs(r2, r1, '/', k);
    const rMul = linIs(r2, r1, '*', k);
    const rAdd = linIs(r2, r1, '+', k);
    const rSub = linIs(r2, r1, '-', k);
    if ((lDiv && rMul) || (lMul && rDiv) || (lMul && rSub) || (lDiv && rAdd)) return 'inverse_operation';
  }

  // 5. Arithmetic slip: one side scaled correctly, the other numerically off
  for (const k of ks) {
    if (linIs(l2, l1, '/', k) || linIs(l2, l1, '*', k)) {
      const scaled = linIs(l2, l1, '/', k) ? scaleForm(r1, new Rat(1n).div(k)) : scaleForm(r1, k);
      if (!scaled) continue;
      if (scaled.c.size === 0 && r2.c.size === 0) {
        if (!approxRat(scaled.k, r2.k)) return 'arithmetic_slip';
      }
    }
  }
  if (lhsSame || rhsSame) return 'other_error';

  // 6. Same variable part on both sides (LHS and RHS transformed by the same kind of op)
  return 'arithmetic_slip';
}

function oneSideLabel(before, after) {
  if (!before || !after) return 'other_error';
  const vars = new Set([...before.c.keys(), ...after.c.keys()]);
  for (const v of vars) {
    const a = before.c.get(v) ?? new Rat(0n);
    const b = after.c.get(v) ?? new Rat(0n);
    if (a.isZero() || b.isZero()) continue;
    const k = a.div(b); // after = before / k
    if (k.isZero() || k.equals(new Rat(1n))) continue;
    if (linIs(after, before, '/', k)) {
      // whole-number k means the side was divided; a fraction means it was multiplied
      return k.d === 1n ? 'divide_one_side' : 'multiply_one_side';
    }
  }
  return 'other_error';
}

function candidateKs(l1, l2) {
  const out = [];
  const vars = new Set([...l1.c.keys(), ...l2.c.keys()]);
  for (const v of vars) {
    const a = l1.c.get(v) ?? new Rat(0n);
    const b = l2.c.get(v) ?? new Rat(0n);
    if (!a.isZero() && !b.isZero()) {
      for (const k of [a.div(b), b.div(a)]) {
        if (!k.isZero() && !k.equals(new Rat(1n)) && !out.some((x) => x.equals(k))) out.push(k);
      }
    }
  }
  return out;
}
function scaleForm(f, k) {
  const c = new Map();
  for (const [v, coef] of f.c) c.set(v, coef.mul(k));
  return { c, k: f.k.mul(k) };
}

// ---------------------------------------------------------------- public API
const MIS_LINE = /\b(line|step)\b/i;

function resultBad(index, raw, lineText, id, details = {}) {
  const mis = MISCONCEPTIONS[id] ?? MISCONCEPTIONS.other_error;
  return {
    ok: false,
    firstWrong: index + 1, // 1-based
    line: raw,
    text: lineText,
    misconceptionId: mis === MISCONCEPTIONS[id] ? id : 'other_error',
    misconception: mis,
    ...details,
  };
}

/**
 * Analyse a student's working.
 * @param {string} text one step per line
 * @returns {{ok:boolean, firstWrong:number|null, totalSteps:number, lines:Array, misconceptionId?:string, misconception?:object, text?:string}}
 */
export function analyzeWorking(text) {
  const rawLines = String(text ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const totalSteps = rawLines.length;
  if (totalSteps === 0) {
    return { ok: false, firstWrong: null, totalSteps: 0, lines: [], empty: true, message: 'Type at least one step of your working.' };
  }
  const parsed = rawLines.map(parseLine);
  const lines = parsed.map((p) => ({ ...p }));

  // helper: build a printable description of a link between two ASTs
  const desc = (a, b) => `${astToString(a)} = ${astToString(b)}`;

  let prev = null; // { kind, valueAst, lhs, rhs, index, raw }
  for (let i = 0; i < parsed.length; i++) {
    const ln = parsed[i];
    if (ln.error) {
      return resultBad(i, ln.raw, ln.raw, 'other_error', {
        unreadable: true,
        message: `Line ${i + 1} could not be read as maths (${ln.error}). Check for a missing number, bracket or operator.`,
      });
    }
    const sides = ln.sides;
    const allVars = new Set();
    sides.forEach((s) => varsOf(s, allVars));
    const hasVars = allVars.size > 0;

    // --- internal chain checks -------------------------------------------------
    if (sides.length >= 3 || (sides.length === 2 && !hasVars)) {
      for (let j = 1; j < sides.length; j++) {
        if (!exprEqual(sides[j - 1], sides[j])) {
          const id = diagnoseExpression(sides[j - 1], sides[j]);
          return resultBad(i, ln.raw, desc(sides[j - 1], sides[j]), id, {
            inLine: true,
            expected: astToString(sides[j - 1]),
            note: `Inside line ${i + 1}: "${astToString(sides[j - 1])}" is not equal to "${astToString(sides[j])}".`,
          });
        }
      }
    }

    // --- classify current line ------------------------------------------------
    let cur;
    if (sides.length === 1) {
      cur = { kind: 'expr', valueAst: sides[0], index: i, raw: ln.raw, label: ln.label };
    } else if (sides.length === 2) {
      const identity = hasVars && exprEqual(sides[0], sides[1]);
      cur = identity
        ? { kind: 'expr', valueAst: sides[0], index: i, raw: ln.raw, label: ln.label }
        : { kind: 'equation', lhs: sides[0], rhs: sides[1], index: i, raw: ln.raw, label: ln.label };
    } else {
      // 3+ sides with variables: every pair was checked equal above, so it is an identity
      cur = { kind: 'expr', valueAst: sides[0], index: i, raw: ln.raw, label: ln.label };
    }

    // A new label starts a new, independent calculation in the same working.
    if (ln.label !== null && prev && (prev.label === null || prev.label !== ln.label)) {
      prev = null;
    }

    // --- transition from the previous line ------------------------------------
    if (prev) {
      if (prev.kind === 'expr' && cur.kind === 'expr') {
        if (!exprEqual(prev.valueAst, cur.valueAst)) {
          const id = diagnoseExpression(prev.valueAst, cur.valueAst);
          return resultBad(i, ln.raw, desc(prev.valueAst, cur.valueAst), id, {
            expected: astToString(prev.valueAst),
            note: `Line ${i}: "${astToString(prev.valueAst)}" is not equal to line ${i + 1}: "${astToString(cur.valueAst)}".`,
          });
        }
      } else if (prev.kind === 'equation' && cur.kind === 'equation') {
        if (!equationsEquivalent(prev.lhs, prev.rhs, cur.lhs, cur.rhs)) {
          const id = diagnoseEquation({ lhs: prev.lhs, rhs: prev.rhs }, { lhs: cur.lhs, rhs: cur.rhs });
          const prevText = `${astToString(prev.lhs)} = ${astToString(prev.rhs)}`;
          const curText = `${astToString(cur.lhs)} = ${astToString(cur.rhs)}`;
          const solvedPrev = solveLinear(prev.lhs, prev.rhs);
          const solvedCur = solveLinear(cur.lhs, cur.rhs);
          let note = `Line ${i + 1} is not equivalent to line ${i}.`;
          if (solvedPrev && solvedCur) note += ` Line ${i} means ${solvedPrev}; line ${i + 1} means ${solvedCur}.`;
          return resultBad(i, ln.raw, desc(prev.lhs, prev.rhs) + ' → ' + curText, id, {
            expected: prevText,
            note,
          });
        }
      } else {
        const prevText = prev.kind === 'expr' ? astToString(prev.valueAst) : `${astToString(prev.lhs)} = ${astToString(prev.rhs)}`;
        return resultBad(i, ln.raw, prevText, 'other_error', {
          expected: prevText,
          note: `Line ${i + 1} changes the kind of statement. Keep one side of the working: either simplify expressions, or keep both sides of the equation.`,
        });
      }
      void MIS_LINE;
    }
    prev = cur;
  }

  return {
    ok: true,
    firstWrong: null,
    totalSteps,
    lines: parsed.map((p, i) => ({ index: i + 1, raw: p.raw, parsed: p.sides.map(astToString) })),
  };
}

// Check a student's follow-up answer against the expected answer text.
export function checkAnswer(answerText, expectedText) {
  const norm = (s) =>
    normalizeText(String(s ?? ''))
      .trim()
      .replace(/^[A-Za-z]\s*=\s*/, (m) => m)
      .replace(/^(answer|ans)\s*[:=]?\s*/i, '')
      .trim();
  const aText = norm(answerText);
  const eText = norm(expectedText);
  if (!aText) return { correct: false, message: 'Type an answer first.' };
  let aSides, eSides;
  try {
    const split = (t) => {
      let s = t;
      if (/^[^:]+:[^:]+$/.test(s)) s = s.replace(':', '/');
      return splitTopLevelEquals(s).map((x) => parse(x));
    };
    aSides = split(aText);
    eSides = split(eText);
  } catch {
    return { correct: false, message: 'I could not read that answer. Use numbers, letters and + - * / ( ).' };
  }
  let ok = false;
  if (eSides.length === 1 && aSides.length === 1) {
    ok = exprEqual(aSides[0], eSides[0]);
  } else if (eSides.length === 2 && aSides.length === 2) {
    ok = equationsEquivalent(eSides[0], eSides[1], aSides[0], aSides[1]);
  } else if (eSides.length === 2 && aSides.length === 1) {
    // expected "x = 5", student typed "5"
    const sol = solveLinear(eSides[0], eSides[1]);
    const m = sol && /^[a-z] = (.*)$/.exec(sol);
    if (m) {
      try {
        ok = exprEqual(aSides[0], parse(m[1]));
      } catch {
        ok = false;
      }
    }
  }
  return { correct: ok, message: ok ? '' : 'Not yet. Check the hint and try again.' };
}

export { fmtRat };
