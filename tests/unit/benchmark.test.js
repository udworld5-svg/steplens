import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeWorking } from '../../src/core/checker.js';
import { TOPICS } from '../../src/core/topics.js';

const bench = JSON.parse(readFileSync(new URL('../../public/benchmark/benchmark.json', import.meta.url), 'utf8'));

function evaluate() {
  return bench.samples.map((s) => {
    const r = analyzeWorking(s.steps.join('\n'));
    const gotLine = r.ok ? null : r.firstWrong;
    const gotMis = r.ok ? null : r.misconceptionId;
    return {
      id: s.id,
      lineOk: gotLine === s.firstWrong,
      misOk: gotLine === s.firstWrong && gotMis === s.misconception,
      expectedLine: s.firstWrong,
      gotLine,
      expectedMis: s.misconception,
      gotMis,
    };
  });
}

describe('benchmark set', () => {
  it('has 30 to 40 labelled samples', () => {
    expect(bench.samples.length).toBeGreaterThanOrEqual(30);
    expect(bench.samples.length).toBeLessThanOrEqual(40);
  });

  it('has unique ids and a valid shape', () => {
    const ids = new Set();
    for (const s of bench.samples) {
      expect(ids.has(s.id), s.id).toBe(false);
      ids.add(s.id);
      expect(Array.isArray(s.steps), s.id).toBe(true);
      expect(s.steps.length, s.id).toBeGreaterThan(0);
      expect(s.problem.length, s.id).toBeGreaterThan(5);
      if (s.firstWrong !== null) {
        expect(Number.isInteger(s.firstWrong), s.id).toBe(true);
        expect(s.firstWrong, s.id).toBeGreaterThanOrEqual(1);
        expect(s.firstWrong, s.id).toBeLessThanOrEqual(s.steps.length);
        expect(s.misconception, s.id).toBeTruthy();
      } else {
        expect(s.misconception, s.id).toBeNull();
      }
    }
  });

  it('covers every supported topic with wrong and correct samples', () => {
    const topicIds = TOPICS.map((t) => t.id);
    for (const t of topicIds) {
      const list = bench.samples.filter((s) => s.topic === t);
      expect(list.length, t).toBeGreaterThanOrEqual(3);
      expect(list.some((s) => s.firstWrong === null), t).toBe(true);
      expect(list.some((s) => s.firstWrong !== null), t).toBe(true);
    }
  });

  it('includes at least 10 fully correct samples', () => {
    expect(bench.samples.filter((s) => s.firstWrong === null).length).toBeGreaterThanOrEqual(10);
  });

  it('finds the first wrong line on at least 95% of samples', () => {
    const rows = evaluate();
    const hits = rows.filter((r) => r.lineOk).length;
    const accuracy = hits / rows.length;
    if (accuracy < 0.95) console.error('First-line misses:', rows.filter((r) => !r.lineOk));
    expect(accuracy).toBeGreaterThanOrEqual(0.95);
  });

  it('names the expected misconception on at least 90% of samples', () => {
    const rows = evaluate();
    const hits = rows.filter((r) => r.misOk).length;
    const accuracy = hits / rows.length;
    if (accuracy < 0.9) console.error('Diagnosis misses:', rows.filter((r) => !r.misOk));
    expect(accuracy).toBeGreaterThanOrEqual(0.9);
  });

  it('accepts at least 90% of the fully correct samples as correct', () => {
    const rows = evaluate().filter((r) => r.expectedLine === null);
    const hits = rows.filter((r) => r.lineOk).length;
    expect(hits / rows.length).toBeGreaterThanOrEqual(0.9);
  });
});
