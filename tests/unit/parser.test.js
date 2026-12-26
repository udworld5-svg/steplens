import { describe, it, expect } from 'vitest';
import { parse, normalizeText, varsOf } from '../../src/core/parser.js';
import { evalAt, approxRat } from '../../src/core/algebra.js';
import { Rat } from '../../src/core/rational.js';

const val = (s) => evalAt(parse(s), {});

describe('parser', () => {
  it('reads numbers, decimals and exact fractions', () => {
    expect(val('42').toString()).toBe('42');
    expect(val('0.5').toString()).toBe('1/2');
    expect(val('1/3 + 1/6').toString()).toBe('1/2');
    expect(val('0.1 + 0.2').toString()).toBe('3/10');
  });

  it('follows operator precedence', () => {
    expect(val('2 + 3 * 4').toNumber()).toBe(14);
    expect(val('(2 + 3) * 4').toNumber()).toBe(20);
    expect(val('2 ^ 3 ^ 2').toNumber()).toBe(512);
    expect(val('10 - 4 - 3').toNumber()).toBe(3);
    expect(val('24 / 4 / 2').toNumber()).toBe(3);
  });

  it('handles unary minus', () => {
    expect(val('-3 + 5').toNumber()).toBe(2);
    expect(val('-(2 - 7)').toNumber()).toBe(5);
    expect(val('2 ^ -1').toNumber()).toBe(0.5);
    expect(evalAt(parse('-x'), { x: 3 }).toNumber()).toBe(-3);
  });

  it('handles implicit multiplication and variables', () => {
    const ast = parse('3(x + 1) - 2x');
    expect([...varsOf(ast)]).toEqual(['x']);
    expect(evalAt(ast, { x: 2 }).toNumber()).toBe(5);
    expect(evalAt(parse('2x'), { x: 4 }).toString()).toBe('8');
    expect(evalAt(parse('(x+1)(x-1)'), { x: 3 }).toNumber()).toBe(8);
  });

  it('handles percent and the word "of"', () => {
    expect(val('20% of 50').toNumber()).toBe(10);
    expect(val('20%').toNumber()).toBe(0.2);
    expect(val('15 percent of 240').toNumber()).toBe(36);
  });

  it('normalises unicode maths symbols', () => {
    expect(normalizeText('3 × 4 ÷ 2 − 1')).toBe('3 * 4 / 2 - 1');
    expect(val('5²').toNumber()).toBe(25);
  });

  it('rejects bad input instead of running it', () => {
    expect(() => parse('2 +')).toThrow();
    expect(() => parse('2 + * 3')).toThrow();
    expect(() => parse('(2 + 3')).toThrow();
    expect(() => parse('2 3 4 ..')).toThrow();
    expect(() => parse('constructor(1)')).not.toThrow(); // read as variables, never executed
    expect(evalAt(parse('2 + 3'), {})).toBeInstanceOf(Rat);
    expect(() => evalAt(parse('1 / 0'), {})).toThrow();
    expect(() => parse('2 @ 3')).toThrow();
  });

  it('is not confused by dangerous strings', () => {
    // "constructor" is split into single-letter variables, not run as code
    const ast = parse('constructor');
    expect(ast.type).toBe('op');
    expect(() => evalAt(ast, {})).toThrow();
  });

  it('rounds nothing during arithmetic (BigInt rationals)', () => {
    expect(approxRat(val('1/3 + 1/3 + 1/3'), new Rat(1n), 1e-12)).toBe(true);
  });
});
