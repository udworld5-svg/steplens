import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MISCONCEPTIONS, MISCONCEPTION_IDS } from '../../src/core/misconceptions.js';
import { checkAnswer } from '../../src/core/checker.js';

describe('misconception library', () => {
  it('has at least 12 named misconceptions', () => {
    expect(MISCONCEPTION_IDS.length).toBeGreaterThanOrEqual(12);
  });

  it('every entry has a name, explanation, hint, correction and follow-up', () => {
    for (const id of MISCONCEPTION_IDS) {
      const m = MISCONCEPTIONS[id];
      expect(m.name.length, id).toBeGreaterThan(8);
      expect(m.topic.length, id).toBeGreaterThan(3);
      expect(m.explanation.length, id).toBeGreaterThan(40);
      expect(m.hint.length, id).toBeGreaterThan(20);
      expect(Array.isArray(m.correction), id).toBe(true);
      expect(m.correction.length, id).toBeGreaterThanOrEqual(2);
      expect(m.correction.length, id).toBeLessThanOrEqual(3);
      expect(m.followUp.question.length, id).toBeGreaterThan(10);
      expect(m.followUp.hint.length, id).toBeGreaterThan(10);
      // the expected answer must be accepted by the answer checker
      const res = checkAnswer(m.followUp.expected, m.followUp.expected);
      expect(res.correct, `${id}: expected "${m.followUp.expected}" should check as correct`).toBe(true);
      expect(checkAnswer('99999', m.followUp.expected).correct, id).toBe(false);
    }
  });

  it('covers the misconceptions asked for in the brief', () => {
    for (const id of [
      'sign_error_move',
      'fraction_add_denominators',
      'distribute_negative',
      'divide_one_side',
      'bodmas_before_brackets',
      'percent_wrong_base',
      'cancel_added_terms',
    ]) {
      expect(MISCONCEPTIONS[id], id).toBeTruthy();
    }
  });

  it('benchmark only uses misconceptions that exist in the library', () => {
    const bench = JSON.parse(readFileSync(new URL('../../public/benchmark/benchmark.json', import.meta.url), 'utf8'));
    for (const s of bench.samples) {
      if (s.firstWrong === null) {
        expect(s.misconception, s.id).toBeNull();
      } else {
        expect(MISCONCEPTIONS[s.misconception], `${s.id}: ${s.misconception}`).toBeTruthy();
      }
    }
  });
});
