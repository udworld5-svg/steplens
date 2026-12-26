import { describe, it, expect } from 'vitest';
import { analyzeWorking, checkAnswer, parseLine } from '../../src/core/checker.js';
import { detectTopic, TOPICS } from '../../src/core/topics.js';

const run = (...lines) => analyzeWorking(lines.join('\n'));

describe('first wrong step detection', () => {
  it('accepts fully correct working', () => {
    const r = run('2x + 3 = 11', '2x = 11 - 3', '2x = 8', 'x = 4');
    expect(r.ok).toBe(true);
    expect(r.firstWrong).toBeNull();
    expect(r.totalSteps).toBe(4);
  });

  it('finds the FIRST wrong line and ignores later lines', () => {
    const r = run('5x - 7 = 18', '5x = 18 - 7', '5x = 11', 'x = 2.2');
    expect(r.ok).toBe(false);
    expect(r.firstWrong).toBe(2);
    expect(r.misconceptionId).toBe('sign_error_move');
  });

  it('reports a wrong single-line statement', () => {
    const r = analyzeWorking('12 + 8 × 3 = 46');
    expect(r.ok).toBe(false);
    expect(r.firstWrong).toBe(1);
    expect(r.misconceptionId).toBe('arithmetic_slip');
  });

  it('checks chains inside one line and stops at the first bad link', () => {
    const r = analyzeWorking('3 + 4 × 2 = 3 + 8 = 12');
    expect(r.firstWrong).toBe(1);
    expect(r.inLine).toBe(true);
    expect(r.misconceptionId).toBe('arithmetic_slip');
  });

  it('reports unreadable lines with a clear message', () => {
    const r = run('2x + 3 = 11', '2x = 11 -');
    expect(r.ok).toBe(false);
    expect(r.firstWrong).toBe(2);
    expect(r.unreadable).toBe(true);
    expect(r.message).toMatch(/Line 2 could not be read/);
  });

  it('handles empty input', () => {
    const r = analyzeWorking('   \n  ');
    expect(r.empty).toBe(true);
    expect(r.message).toMatch(/at least one step/);
  });

  it('accepts unicode symbols, spaces and units', () => {
    const r = run('Area = 8 × 5 = 40 cm^2', 'Perimeter = 2 × (8 + 5) = 2 × 13 = 26 cm');
    expect(r.ok).toBe(true);
  });

  it('treats a label as the start of a new independent calculation', () => {
    const r = run('Discount = 20% of 800', '= 160', 'Final price = 800 - 160', '= 640');
    expect(r.ok).toBe(true);
  });

  it('accepts answers rounded to 2 decimals', () => {
    const r = run('Percentage increase = 10/50 × 100', '= 20%');
    expect(r.ok).toBe(true);
    const r2 = run('1/3', '= 0.33');
    expect(r2.ok).toBe(true);
  });

  it('accepts identities written as two-sided lines and continues', () => {
    const r = run('3(x + 2) - 4x = 3x + 6 - 4x', '= -x + 6');
    expect(r.ok).toBe(true);
  });

  it('accepts ratios written with a colon', () => {
    expect(run('4 : 6', '= 2 : 3').ok).toBe(true);
    expect(run('3 : 4', '= 9 : 12').ok).toBe(true);
    const bad = run('4 : 6', '= 3 : 5');
    expect(bad.firstWrong).toBe(2);
    expect(bad.misconceptionId).toBe('ratio_added_parts');
  });
});

describe('misconception diagnosis', () => {
  const cases = [
    ['sign error moving a term', ['5x - 7 = 18', '5x = 18 - 7'], 2, 'sign_error_move'],
    ['moving a term from the right', ['x + 3 = 7', 'x = 7 + 3'], 2, 'sign_error_move'],
    ['divide only one side', ['3x = 15', 'x = 15'], 2, 'divide_one_side'],
    ['multiply only one side', ['x/3 = 4', 'x = 4'], 2, 'multiply_one_side'],
    ['wrong inverse operation', ['2x = 8', 'x = 16'], 2, 'inverse_operation'],
    ['wrong inverse: subtract instead of multiply', ['x/4 = 3', 'x = 3 - 4'], 2, 'inverse_operation'],
    ['negative before bracket', ['-(x - 5) + 2x', '-x - 5 + 2x'], 2, 'distribute_negative'],
    ['negative multiplier in an equation', ['5 - 2(x + 3) = 9', '5 - 2x + 6 = 9'], 2, 'distribute_negative'],
    ['multiplied before brackets', ['2 × (3 + 4)', '2 × 3 + 4'], 2, 'bodmas_before_brackets'],
    ['partial distribution with a variable', ['3(x + 4) - 2x', '3x + 4 - 2x'], 2, 'bodmas_before_brackets'],
    ['left to right order', ['2 + 3 × 4', '20'], 2, 'bodmas_left_to_right'],
    ['left to right with division', ['8 + 12 ÷ 4', '5'], 2, 'bodmas_left_to_right'],
    ['fraction denominators added', ['1/2 + 1/3', '2/5'], 2, 'fraction_add_denominators'],
    ['fraction numerator not scaled', ['1/2 + 1/4', '2/4'], 2, 'fraction_forgot_scale'],
    ['percent of the wrong base', ['Percentage increase = 10/50 × 100', '= 10/60 × 100'], 2, 'percent_wrong_base'],
    ['percent treated as an amount', ['Price = 800 - 20% of 800', '= 800 - 20'], 2, 'percent_as_amount'],
    ['percent not divided by 100', ['15% of 240', '15 × 240'], 2, 'percent_as_amount'],
    ['ratio parts shifted', ['4 : 6', '= 3 : 5'], 2, 'ratio_added_parts'],
    ['unlike terms combined', ['7 + 2x', '9x'], 2, 'combine_unlike_terms'],
    ['constant subtracted from x-term', ['5x + 2x - 3', '7x - 3', '4x'], 3, 'combine_unlike_terms'],
    ['added term cancelled with factor', ['(6x + 3)/3', '2x'], 2, 'cancel_added_terms'],
    ['triangle half forgotten', ['Area of triangle = 1/2 × 8 × 5', '= 8 × 5'], 2, 'area_forgot_half'],
    ['square treated as double', ['Area of circle = 3.14 × 5^2', '= 3.14 × 10'], 2, 'square_as_double'],
    ['arithmetic slip in a linear equation', ['4x + 5 = 25', '4x = 20', 'x = 7'], 3, 'arithmetic_slip'],
    ['arithmetic slip in a simplification', ['7x - 2x', '4x'], 2, 'arithmetic_slip'],
  ];

  for (const [name, lines, idx, mis] of cases) {
    it(name, () => {
      const r = run(...lines);
      expect(r.ok).toBe(false);
      expect(r.firstWrong).toBe(idx);
      expect(r.misconceptionId).toBe(mis);
      expect(r.misconception.name).toBeTruthy();
      expect(r.misconception.explanation.length).toBeGreaterThan(20);
      expect(r.misconception.hint.length).toBeGreaterThan(10);
      expect(r.misconception.correction.length).toBeGreaterThanOrEqual(2);
      expect(r.misconception.followUp.question).toBeTruthy();
    });
  }

  it('falls back to a general step when no known rewrite matches', () => {
    const r = run('2x + 3 = 11', '2x = 10');
    expect(r.ok).toBe(false);
    expect(r.firstWrong).toBe(2);
    expect(['other_error', 'arithmetic_slip']).toContain(r.misconceptionId);
  });

  it('mentions the first wrong line number in the note', () => {
    const r = run('3x = 15', 'x = 15');
    expect(r.note).toMatch(/Line 2/);
  });
});

describe('follow-up answer checking', () => {
  it('accepts equivalent answers', () => {
    expect(checkAnswer('x = 5', 'x = 5').correct).toBe(true);
    expect(checkAnswer('5', 'x = 5').correct).toBe(true);
    expect(checkAnswer('3/4', '3/4').correct).toBe(true);
    expect(checkAnswer('0.75', '3/4').correct).toBe(true);
    expect(checkAnswer('-x + 4', '-x + 4').correct).toBe(true);
    expect(checkAnswer('4 - x', '-x + 4').correct).toBe(true);
    expect(checkAnswer('2x + 3', '2x + 3').correct).toBe(true);
    expect(checkAnswer('2 : 3', '2/3').correct).toBe(true);
  });

  it('rejects wrong answers and garbage', () => {
    expect(checkAnswer('x = 4', 'x = 5').correct).toBe(false);
    expect(checkAnswer('20', '50').correct).toBe(false);
    expect(checkAnswer('', '5').correct).toBe(false);
    expect(checkAnswer('2 +', '5').correct).toBe(false);
  });
});

describe('line cleaning', () => {
  it('reads labels, units and ratio colons', () => {
    const a = parseLine('Final price = 800 - 160 = 640');
    expect(a.label).toBe('Final price');
    expect(a.sides.length).toBe(2);
    const b = parseLine('Area of triangle = 1/2 × 8 × 5');
    expect(b.label).toBe('Area of triangle');
    const c = parseLine('4 : 6');
    expect(c.sides.length).toBe(1);
    const d = parseLine('2x + 3 = 11');
    expect(d.label).toBeNull();
  });
});

describe('topic detection and coverage', () => {
  it('supports at least 6 topics', () => {
    expect(TOPICS.length).toBeGreaterThanOrEqual(6);
    const ids = TOPICS.map((t) => t.id);
    for (const id of ['linear-equations', 'simplifying-expressions', 'fractions', 'percentages', 'ratio-proportion', 'bodmas', 'area-perimeter']) {
      expect(ids).toContain(id);
    }
  });

  it('detects topics from working text', () => {
    expect(detectTopic('2x + 3 = 11\n2x = 8')).toBe('linear-equations');
    expect(detectTopic('3(x + 2) - 4x\n3x + 6 - 4x')).toBe('simplifying-expressions');
    expect(detectTopic('1/2 + 1/3\n3/6 + 2/6')).toBe('fractions');
    expect(detectTopic('Discount = 20% of 800\n= 160')).toBe('percentages');
    expect(detectTopic('4 : 6\n= 2 : 3')).toBe('ratio-proportion');
    expect(detectTopic('Area of triangle = 1/2 × 8 × 5\n= 20')).toBe('area-perimeter');
    expect(detectTopic('2 + 3 × 4\n2 + 12')).toBe('bodmas');
  });
});
