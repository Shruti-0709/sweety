import assert from 'node:assert/strict';
import test from 'node:test';
import { rangesFor, validDate } from '../src/dates.js';

test('report ranges cross the calendar year and respect leap years', () => {
  assert.deepEqual(rangesFor('2026-01-15'), {
    daily: { start: '2026-01-15', end: '2026-01-15' },
    monthToDate: { start: '2026-01-01', end: '2026-01-15' },
    monthly: { start: '2025-12-01', end: '2025-12-31' },
  });
  assert.equal(rangesFor('2024-03-01').monthly.end, '2024-02-29');
  assert.equal(rangesFor('2026-03-01').monthly.end, '2026-02-28');
});

test('calendar validation rejects impossible dates and ambiguous formats', () => {
  for (const date of ['2026-02-29', '2026-04-31', '2026-5-01', '0000-05-01', null]) {
    assert.equal(validDate(date), false);
  }
  assert.equal(validDate('2024-02-29'), true);
});
