// Safe expression parser. Recursive descent. Never uses eval or Function.
// Supports: numbers (int/decimal), single-letter variables, + - * / ^,
// parentheses, unary minus, postfix %, implicit multiplication (2x, 3(x+1), (x+1)(x-2)),
// the keyword "of" (as in "20% of 50" -> 0.2 * 50), and "=" chains handled by the caller.
import { Rat } from './rational.js';

const KEYWORDS = new Set(['of']);

export function normalizeText(input) {
  return String(input)
    .replace(/[×·∙✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/[²]/g, '^2')
    .replace(/[³]/g, '^3')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[，]/g, ',');
}

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      let dots = 0;
      while (j < src.length && /[0-9.]/.test(src[j])) {
        if (src[j] === '.') dots++;
        j++;
      }
      const raw = src.slice(i, j);
      if (dots > 1 || raw === '.') throw new SyntaxError(`Bad number "${raw}"`);
      tokens.push({ t: 'num', v: raw });
      i = j;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z]/.test(src[j])) j++;
      const word = src.slice(i, j);
      i = j;
      if (KEYWORDS.has(word.toLowerCase())) {
        tokens.push({ t: 'op', v: '*' });
      } else if (word.length === 1) {
        tokens.push({ t: 'var', v: word });
      } else if (word.toLowerCase() === 'percent') {
        tokens.push({ t: 'pct' });
      } else {
        // Split unknown words like "xy" into single-letter variables (implicit product).
        for (const c of word) tokens.push({ t: 'var', v: c });
      }
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ t: ch });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ t: 'pct' });
      i++;
      continue;
    }
    throw new SyntaxError(`Unexpected character "${ch}"`);
  }
  return tokens;
}

class Parser {
  constructor(tokens) {
    this.toks = tokens;
    this.pos = 0;
  }
  peek() {
    return this.toks[this.pos];
  }
  next() {
    return this.toks[this.pos++];
  }
  expect(t) {
    const tok = this.next();
    if (!tok || tok.t !== t) throw new SyntaxError('Unexpected end or token');
    return tok;
  }
  parseExpression() {
    let left = this.parseTerm();
    while (this.peek() && this.peek().t === 'op' && (this.peek().v === '+' || this.peek().v === '-')) {
      const op = this.next().v;
      const right = this.parseTerm();
      left = { type: 'op', op, left, right };
    }
    return left;
  }
  startsPrimary(tok) {
    return tok && (tok.t === 'num' || tok.t === 'var' || tok.t === '(');
  }
  parseTerm() {
    let left = this.parseUnary();
    for (;;) {
      const tok = this.peek();
      if (tok && tok.t === 'op' && (tok.v === '*' || tok.v === '/')) {
        this.next();
        const right = this.parseUnary();
        left = { type: 'op', op: tok.v, left, right };
      } else if (this.startsPrimary(tok)) {
        // implicit multiplication: 2x, 3(x+1), (a)(b), x y
        const right = this.parseUnary();
        left = { type: 'op', op: '*', left, right, implicit: true };
      } else {
        break;
      }
    }
    return left;
  }
  parseUnary() {
    const tok = this.peek();
    if (tok && tok.t === 'op' && (tok.v === '-' || tok.v === '+')) {
      this.next();
      const operand = this.parseUnary();
      return tok.v === '-' ? { type: 'neg', operand } : operand;
    }
    return this.parsePower();
  }
  parsePower() {
    let base = this.parsePostfix();
    const tok = this.peek();
    if (tok && tok.t === 'op' && tok.v === '^') {
      this.next();
      const exp = this.parseUnary(); // right associative, allows 2^-1
      return { type: 'op', op: '^', left: base, right: exp };
    }
    return base;
  }
  parsePostfix() {
    let node = this.parsePrimary();
    while (this.peek() && this.peek().t === 'pct') {
      this.next();
      node = { type: 'percent', operand: node };
    }
    return node;
  }
  parsePrimary() {
    const tok = this.next();
    if (!tok) throw new SyntaxError('Unexpected end of expression');
    if (tok.t === 'num') return { type: 'num', value: Rat.parse(tok.v), raw: tok.v };
    if (tok.t === 'var') return { type: 'var', name: tok.v };
    if (tok.t === '(') {
      const inner = this.parseExpression();
      this.expect(')');
      return { type: 'group', inner };
    }
    throw new SyntaxError(`Unexpected token "${tok.v ?? tok.t}"`);
  }
}

export function parse(src) {
  const text = normalizeText(src).trim();
  if (!text) throw new SyntaxError('Empty expression');
  const tokens = tokenize(text);
  const p = new Parser(tokens);
  const ast = p.parseExpression();
  if (p.pos !== tokens.length) throw new SyntaxError('Unexpected extra input');
  return ast;
}

export function varsOf(ast, out = new Set()) {
  if (!ast) return out;
  if (ast.type === 'var') out.add(ast.name);
  else if (ast.type === 'op') {
    varsOf(ast.left, out);
    varsOf(ast.right, out);
  } else if (ast.type === 'neg' || ast.type === 'group' || ast.type === 'percent') {
    varsOf(ast.operand ?? ast.inner, out);
  }
  return out;
}
