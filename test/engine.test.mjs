import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate } from '../src/engine.mjs';

const row = { line: 2, period: '2026-08', branch: '010', company: 'PT1', supervisor: 'SPV01', metric: 'Penjualan' };
const rule = { line: 2, metric: 'Penjualan', weight: '40%', base_payout: 1000, multiplier: 1 };
const data = [
  { kind: 'actual', source: 'SQL', file: 'SQL.xlsx', sheet: 'Data', rows: [{ ...row, branch: 10, actual: 75 }] },
  { kind: 'actual', source: 'ATENA', file: 'Atena.xlsx', sheet: 'Data', rows: [{ ...row, actual: 25 }, { ...row, period: '2026-09', actual: 200 }] },
  { kind: 'target', file: 'Target.xlsx', sheet: 'Target', rows: [{ ...row, target: 100 }] },
  { kind: 'rules', file: 'Bobot.xlsx', sheet: 'Bobot', rows: [
    { ...rule, min_achievement: '80%' },
    { ...rule, line: 3, min_achievement: '100%', multiplier: 1.25 },
  ] },
];

test('joins two sources to target and uses the highest qualifying tier', () => {
  const report = calculate(data, '2026-08');
  assert.deepEqual(report.issues, []);
  assert.equal(report.detail[0].actual, 100);
  assert.equal(report.detail[0].sql, 75);
  assert.equal(report.detail[0].atena, 25);
  assert.equal(report.detail[0].achievement, 1);
  assert.equal(report.summary[0].payout, 500);
  assert.equal(report.detail[0].ruleReference, 'Bobot.xlsx / Bobot / 3');
});

test('validates missing and duplicate targets', () => {
  const result = calculate([data[0], data[3]], '2026-08');
  assert.equal(result.summary.length, 0);
  assert.match(result.issues[0].message, /target SPV/);
  assert.match(calculate([...data, data[2]], '2026-08').issues[0].message, /ganda/);
});

test('returns zero payout when achievement falls below every tier', () => {
  const report = calculate([data[0], data[2], data[3]], '2026-08');
  assert.equal(report.detail[0].payout, 0);
  assert.equal(report.detail[0].threshold, undefined);
});
