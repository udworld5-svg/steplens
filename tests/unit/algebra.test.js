import { describe, it, expect } from 'vitest';
import {
  exprEqual,
  equationsEquivalent,
  solveLinear,
  ltrValue,
  topLevelOps,
  fmtRat,
  toLinear,
  replaceAt,
  collectSubterms,
} from '../../src/core/algebra.js';
import { parse } from '../../src/core/parser.js';
import { Rat } from '../../src/core/rational.js';

const P = (s) => parse(s);

describe('equivalence checker', () => {
  it('accepts equal expressions', () => {
    expect(exprEqual(P('3(x + 2) - 4x'), P('-x + 6'))).toBe(true);
    expect(exprEqual(P('(x + 1)(x - 1)'), P('x^2 - 1'))).toBe(true);
    expect(exprEqual(P('20% of 800'), P('20/100 * 800'))).toBe(true);
    expect(exprEqual(P('2/4'), P('1/2'))).toBe(true);
  });

  it('rejects different expressions', () => {
    expect(exprEqual(P('3(x + 4) - 2x'), P('x + 4'))).toBe(false);
    expect(exprEqual(P('2x + 3'), P('5x'))).toBe(false);
    expect(exprEqual(P('x^2'), P('2x'))).toBe(false);
    expect(exprEqual(P('(x+1)(x-1)'), P('x^2 + 1'))).toBe(false);
  });

  it('accepts answers rounded to 2 decimal places, not wrong ones', () => {
    expect(exprEqual(P('50/3'), P('16.67'))).toBe(true);
    expect(exprEqual(P('16.67'), P('16.66'))).toBe(false);
    expect(exprEqual(P('17 * 3'), P('50'))).toBe(false);
  });

  it('compares equations by solution set', () => {
    expect(equationsEquivalent(P('2x + 3'), P('11'), P('2x'), P('8'))).toBe(true);
    expect(equationsEquivalent(P('2x'), P('8'), P('x'), P('4'))).toBe(true);
    expect(equationsEquivalent(P('2x'), P('8'), P('x'), P('8'))).toBe(false);
    expect(equationsEquivalent(P('x/3 + 2'), P('5'), P('x/3'), P('3'))).toBe(true);
    expect(equationsEquivalent(P('2/3'), P('x/6'), P('3x'), P('12'))).toBe(true);
    expect(equationsEquivalent(P('3x'), P('12'), P('x'), P('36'))).toBe(false);
  });

  it('handles identities and contradictions', () => {
    expect(equationsEquivalent(P('x + 1'), P('x + 1'), P('2x + 2'), P('2x + 2'))).toBe(true);
    expect(equationsEquivalent(P('x + 1'), P('x + 1'), P('x + 1'), P('x + 2'))).toBe(false);
  });

  it('solves linear equations', () => {
    expect(solveLinear(P('2x + 3'), P('11'))).toBe('x = 4');
    expect(solveLinear(P('x/4'), P('3'))).toBe('x = 12');
    expect(solveLinear(P('x + 1'), P('x + 1'))).toBe('true for every value');
    expect(solveLinear(P('x + 1'), P('x + 2'))).toBe('no solution');
  });

  it('evaluates left to right for wrong-order diagnosis', () => {
    expect(ltrValue(P('2 + 3 * 4'), {}).toNumber()).toBe(20);
    expect(ltrValue(P('8 + 12 / 4'), {}).toNumber()).toBe(5);
    expect(ltrValue(P('2 * (3 + 4)'), {}).toNumber()).toBe(14); // brackets still first
    expect(topLevelOps(P('2 + 3 * 4'))).toEqual(['+', '*']);
  });

  it('builds linear forms and replaces subterms', () => {
    const f = toLinear(P('3(x + 2) - 4x'));
    expect(f.c.get('x').toString()).toBe('-1');
    expect(f.k.toString()).toBe('6');
    expect(toLinear(P('x^2'))).toBeNull();
    const ast = P('2 + 3 * 4');
    const mul = collectSubterms(ast).find((s) => s.node.type === 'op' && s.node.op === '*');
    const replaced = replaceAt(ast, mul.path, { type: 'num', value: new Rat(12n) });
    expect(exprEqual(replaced, P('14'))).toBe(true);
  });

  it('formats fractions cleanly', () => {
    expect(fmtRat(new Rat(4n))).toBe('4');
    expect(fmtRat(new Rat(1n, 2n))).toBe('0.5');
    expect(fmtRat(new Rat(1n, 3n))).toBe('0.3333');
  });
});
