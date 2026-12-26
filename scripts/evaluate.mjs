// Runs the StepLens checker over the labelled benchmark and reports accuracy.
// Usage: node scripts/evaluate.mjs [--json]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeWorking } from '../src/core/checker.js';
import { topicName } from '../src/core/topics.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const bench = JSON.parse(readFileSync(resolve(root, 'public/benchmark/benchmark.json'), 'utf8'));

const rows = [];
for (const s of bench.samples) {
  const res = analyzeWorking(s.steps.join('\n'));
  const gotLine = res.ok ? null : res.firstWrong;
  const gotMis = res.ok ? null : res.misconceptionId;
  const lineOk = gotLine === s.firstWrong;
  const misOk = lineOk && gotMis === s.misconception;
  rows.push({
    id: s.id,
    topic: s.topic,
    expectedLine: s.firstWrong,
    gotLine,
    expectedMis: s.misconception,
    gotMis,
    lineOk,
    misOk,
    note: res.unreadable ? res.message : undefined,
  });
}

const total = rows.length;
const lineHits = rows.filter((r) => r.lineOk).length;
const misHits = rows.filter((r) => r.misOk).length;
const correctSamples = bench.samples.filter((s) => s.firstWrong === null);
const correctHits = rows.filter((r) => r.expectedLine === null && r.lineOk).length;
const wrongSamples = bench.samples.filter((s) => s.firstWrong !== null);
const wrongLineHits = rows.filter((r) => r.expectedLine !== null && r.lineOk).length;

const pct = (a, b) => (b === 0 ? '0.0' : ((100 * a) / b).toFixed(1)) + '%';

const byTopic = {};
for (const r of rows) {
  byTopic[r.topic] ??= { total: 0, line: 0, mis: 0 };
  byTopic[r.topic].total++;
  if (r.lineOk) byTopic[r.topic].line++;
  if (r.misOk) byTopic[r.topic].mis++;
}

const summary = {
  total,
  firstWrongLineAccuracy: { hits: lineHits, total, pct: pct(lineHits, total) },
  misconceptionAccuracyWhenLineRight: { hits: misHits, total, pct: pct(misHits, total) },
  correctSamples: { hits: correctHits, total: correctSamples.length, pct: pct(correctHits, correctSamples.length) },
  wrongSamplesLine: { hits: wrongLineHits, total: wrongSamples.length, pct: pct(wrongLineHits, wrongSamples.length) },
  byTopic: Object.fromEntries(
    Object.entries(byTopic).map(([k, v]) => [k, { ...v, linePct: pct(v.line, v.total), misPct: pct(v.mis, v.total) }]),
  ),
  misses: rows.filter((r) => !r.misOk),
  generatedAt: new Date().toISOString().slice(0, 10),
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log('StepLens benchmark: ' + bench.samples.length + ' labelled samples (authored, not real student data)\n');
  console.log('First wrong line correct : ' + lineHits + '/' + total + ' (' + pct(lineHits, total) + ')');
  console.log('Misconception correct    : ' + misHits + '/' + total + ' (' + pct(misHits, total) + ')  [counts a sample only when the line is right too]');
  console.log('Correct samples accepted : ' + correctHits + '/' + correctSamples.length + ' (' + pct(correctHits, correctSamples.length) + ')');
  console.log('Wrong samples: line right: ' + wrongLineHits + '/' + wrongSamples.length + ' (' + pct(wrongLineHits, wrongSamples.length) + ')\n');
  console.log('By topic:');
  for (const [k, v] of Object.entries(summary.byTopic)) {
    console.log(`  ${topicName(k).padEnd(24)} line ${v.line}/${v.total}  misconception ${v.mis}/${v.total}`);
  }
  if (summary.misses.length) {
    console.log('\nMisses:');
    for (const m of summary.misses) {
      console.log(`  ${m.id}: expected line ${m.expectedLine} / ${m.expectedMis}; got line ${m.gotLine} / ${m.gotMis}${m.note ? ' (' + m.note + ')' : ''}`);
    }
  }
}

mkdirSync(resolve(root, 'submission'), { recursive: true });
writeFileSync(resolve(root, 'submission/benchmark-results.json'), JSON.stringify(summary, null, 2) + '\n');
