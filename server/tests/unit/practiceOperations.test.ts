import { describe, expect, it } from 'vitest';
import {
  MAINTENANCE_INTERVAL_DAYS,
  REVIEW_INTERVAL_TIERS,
  formatLocalDate,
  intervalDaysForLevel,
  isFutureDate,
  REVIEW_STEP_COUNT,
  baselineIntervalDays,
  reviewIntervalDays,
  summarizePractice,
  toContainsPattern,
} from '../../features/practice/operations.ts';
import type { PracticeRow } from '../../features/practice/operations.ts';
import {
  validateBaseline,
  validateEntryId,
  validateLogList,
  validateLogPractice,
  validatePracticeSettings,
} from '../../features/practice/validation.ts';

const today = '2026-11-24';

function entry(
  choreographyId: number,
  id: number,
  practicedOn: string,
  confidence: 'sure' | 'unsure' | 'forgotten' = 'sure',
  levelValue = 30,
): PracticeRow {
  return {
    choreography_id: choreographyId,
    entry_id: id,
    practiced_on: practicedOn,
    confidence,
    note: null,
    step: null,
    level_value: levelValue,
  };
}

function never(choreographyId: number): PracticeRow {
  return {
    choreography_id: choreographyId,
    entry_id: null,
    practiced_on: null,
    confidence: null,
    note: null,
    step: null,
    level_value: 30,
  };
}

describe('review intervals', () => {
  it('grows slowly with each sure practice up to half a year and stays there', () => {
    const sure = (count: number): ('sure' | 'unsure')[] => Array(count).fill('sure');
    expect(
      [1, 2, 3, 4, 5, 6, 7, 8, 40].map((count) => reviewIntervalDays(sure(count), 30)),
    ).toEqual([1, 2, 4, 7, 10, 14, 21, 30, 182]);
  });

  it('starts again after a forgotten practice', () => {
    expect(reviewIntervalDays(['sure', 'sure', 'sure', 'forgotten'], 30)).toBe(1);
    expect(reviewIntervalDays(['sure', 'sure', 'forgotten', 'sure'], 30)).toBe(1);
    expect(reviewIntervalDays(['forgotten', 'sure', 'sure'], 30)).toBe(2);
  });

  it('repeats higher levels more often', () => {
    const fourSure = Array<'sure'>(4).fill('sure');
    expect([30, 70, 110, 150].map((level) => reviewIntervalDays(fourSure, level))).toEqual([
      7, 5, 4, 3,
    ]);
  });

  it('picks the tier by the level value, including its upper bound', () => {
    expect(intervalDaysForLevel(0)).toEqual(intervalDaysForLevel(40));
    expect(intervalDaysForLevel(41)).toEqual(intervalDaysForLevel(80));
    expect(intervalDaysForLevel(81)).toEqual(intervalDaysForLevel(120));
    expect(intervalDaysForLevel(121)).toEqual(intervalDaysForLevel(160));
    expect(intervalDaysForLevel(40)).not.toEqual(intervalDaysForLevel(41));
  });

  it('ends every tier at the same half year step, which repeats for good', () => {
    REVIEW_INTERVAL_TIERS.forEach((tier) => {
      expect(tier.intervalDays.at(-1)).toBe(MAINTENANCE_INTERVAL_DAYS);
      expect(Math.max(...tier.intervalDays)).toBe(MAINTENANCE_INTERVAL_DAYS);
      expect(tier.intervalDays).toEqual([...tier.intervalDays].sort((a, b) => a - b));
    });
    expect(new Set(REVIEW_INTERVAL_TIERS.map((tier) => tier.intervalDays.length)).size).toBe(1);
    const manySure = Array<'sure'>(500).fill('sure');
    expect([30, 70, 110, 150].map((level) => reviewIntervalDays(manySure, level))).toEqual([
      182, 182, 182, 182,
    ]);
  });

  it('never makes a higher level wait longer for the same practice count', () => {
    const levels = [30, 70, 110, 150].map((level) => intervalDaysForLevel(level));
    levels.slice(1).forEach((intervals, index) => {
      intervals.forEach((days, step) => expect(days).toBeLessThanOrEqual(levels[index][step]));
    });
  });
});

describe('summarizePractice', () => {
  it('schedules both extra days without advancing or resetting the existing interval', () => {
    const rows = [
      entry(1, 1, '2026-11-01'),
      entry(1, 2, '2026-11-02'),
      entry(1, 3, '2026-11-03'),
      entry(1, 4, '2026-11-04'),
      entry(1, 5, '2026-11-24', 'unsure'),
    ];
    expect(summarizePractice(rows, '2026-11-24')[0].next_due_on).toBe('2026-11-25');
    expect(summarizePractice(rows, '2026-11-25')[0].is_due).toBe(true);
    rows.push(entry(1, 6, '2026-11-25'));
    expect(summarizePractice(rows, '2026-11-25')[0].next_due_on).toBe('2026-11-26');
    expect(summarizePractice(rows, '2026-11-26')[0].is_due).toBe(true);
    rows.push(entry(1, 7, '2026-11-26'));
    expect(summarizePractice(rows, '2026-11-26')[0].next_due_on).toBe('2026-12-03');
    rows.push(entry(1, 8, '2026-12-03'));
    expect(summarizePractice(rows, '2026-12-03')[0].next_due_on).toBe('2026-12-13');
  });

  it('keeps the second extra day when the first is missed or forgotten', () => {
    const start = entry(1, 5, '2026-11-24', 'unsure');
    const history = [entry(1, 1, '2026-11-01'), entry(1, 2, '2026-11-02'), start];
    expect(summarizePractice(history, '2026-11-26')[0].is_due).toBe(true);
    const forgotten = [...history, entry(1, 6, '2026-11-25', 'forgotten')];
    expect(summarizePractice(forgotten, '2026-11-25')[0].next_due_on).toBe('2026-11-26');
    forgotten.push(entry(1, 7, '2026-11-26'));
    expect(summarizePractice(forgotten, '2026-11-26')[0].next_due_on).toBe('2026-11-27');
  });

  it('preserves a baseline through extra reviews and respects later baseline changes', () => {
    const marker = entry(1, 2, '2026-11-24', 'unsure');
    const first = entry(1, 3, '2026-11-25');
    const second = entry(1, 4, '2026-11-26');
    const rows = [second, baseline(1, 1, '2026-11-01', 5), marker, first];
    expect(summarizePractice(rows, '2026-11-26')[0].next_due_on).toBe('2026-12-06');
    rows.push(baseline(1, 5, '2026-11-26', 8));
    expect(summarizePractice(rows, '2026-11-26')[0].next_due_on).toBe('2026-12-27');
  });

  it('treats a learned dance without entries as due and most urgent', () => {
    const [first, second] = summarizePractice([entry(1, 1, '2026-01-01'), never(2)], today);
    expect(first).toMatchObject({
      choreography_id: 2,
      last_practiced_on: null,
      practice_count: 0,
      next_due_on: null,
      is_due: true,
      days_overdue: null,
    });
    expect(second.choreography_id).toBe(1);
  });

  it('computes last practice, count, next due date and overdue days', () => {
    const [summary] = summarizePractice(
      [entry(1, 1, '2026-11-01'), entry(1, 2, '2026-11-10')],
      today,
    );
    expect(summary).toMatchObject({
      last_practiced_on: '2026-11-10',
      practice_count: 2,
      next_due_on: '2026-11-12',
      is_due: true,
      days_overdue: 12,
    });
  });

  it('is not due before the interval has passed', () => {
    const [summary] = summarizePractice([entry(1, 1, '2026-11-24')], today);
    expect(summary).toMatchObject({ next_due_on: '2026-11-25', is_due: false, days_overdue: -1 });
  });

  it('reports the level value of the dance', () => {
    const rows = [entry(1, 1, '2026-11-24', 'sure', 70), { ...entry(2, 2, today), entry_id: null }];
    const byId = Object.fromEntries(
      summarizePractice(rows, today).map((summary) => [summary.choreography_id, summary]),
    );
    expect(byId[1].level_value).toBe(70);
    expect(byId[2].level_value).toBe(30);
  });

  it('uses the level of the dance for the next due date', () => {
    const rows = [
      entry(1, 1, '2026-11-20', 'sure', 30),
      entry(1, 2, '2026-11-21', 'sure', 30),
      entry(1, 3, '2026-11-22', 'sure', 30),
      entry(2, 4, '2026-11-20', 'sure', 150),
      entry(2, 5, '2026-11-21', 'sure', 150),
      entry(2, 6, '2026-11-22', 'sure', 150),
    ];
    const byId = Object.fromEntries(
      summarizePractice(rows, today).map((summary) => [summary.choreography_id, summary]),
    );
    expect(byId[1].next_due_on).toBe('2026-11-26');
    expect(byId[2].next_due_on).toBe('2026-11-24');
  });

  it('orders by the time since the last practice relative to the interval', () => {
    const rows = [
      entry(1, 1, '2026-11-20'), // 1 sure -> 1 day, 4 days elapsed: ratio 4
      entry(2, 2, '2026-11-10'),
      entry(2, 3, '2026-11-11'),
      entry(2, 4, '2026-11-12'), // 3 sure -> 7 days, 12 elapsed: ratio ~1.7
      entry(3, 5, '2026-11-23'),
    ];
    expect(summarizePractice(rows, today).map((summary) => summary.choreography_id)).toEqual([
      1, 2, 3,
    ]);
  });

  it('orders late entered practices by date, not by entry order', () => {
    const [summary] = summarizePractice(
      [entry(1, 5, '2026-11-20', 'forgotten'), entry(1, 6, '2026-11-01', 'sure')],
      today,
    );
    expect(summary).toMatchObject({ last_practiced_on: '2026-11-20', next_due_on: '2026-11-21' });
  });

  it('keeps the note of the latest practice', () => {
    const rows = [
      { ...entry(1, 1, '2026-11-01'), note: 'old' },
      { ...entry(1, 2, '2026-11-02'), note: 'new' },
    ];
    expect(summarizePractice(rows, today)[0].last_note).toBe('new');
  });
});

function baseline(
  choreographyId: number,
  id: number,
  practicedOn: string,
  step: number,
  levelValue = 30,
): PracticeRow {
  return { ...entry(choreographyId, id, practicedOn, 'sure', levelValue), step };
}

describe('interval step baseline', () => {
  it('is due after the interval of the step, is no practice and continues from the step', () => {
    // Dance 10, beginner, step 8: 30 days plus 10 % 9 = 1 day.
    const [summary] = summarizePractice([baseline(10, 1, '2026-11-20', 8)], today);
    expect(summary).toMatchObject({
      last_practiced_on: null,
      last_note: null,
      practice_count: 0,
      next_due_on: '2026-12-21',
      is_due: false,
      days_overdue: -27,
    });
  });

  it('is not due on the day it was set, whatever the step', () => {
    const rows = Array.from({ length: REVIEW_STEP_COUNT }, (_, index) =>
      baseline(index + 1, index + 1, today, index + 1),
    );
    summarizePractice(rows, today).forEach((summary) => {
      expect(summary.is_due).toBe(false);
      expect(summary.days_overdue).toBeLessThan(0);
    });
  });

  it('puts the longest step half a year ahead and never earlier', () => {
    const [summary] = summarizePractice([baseline(1, 1, '2026-11-24', REVIEW_STEP_COUNT)], today);
    // 182 days plus 1 % 47 = 1 day.
    expect(summary.next_due_on).toBe('2027-05-26');
  });

  it('counts the next sure practice as the step after the baseline', () => {
    const rows = [baseline(1, 1, '2026-11-01', 8), entry(1, 2, '2026-11-24')];
    const [summary] = summarizePractice(rows, today);
    expect(summary).toMatchObject({ practice_count: 1, last_practiced_on: '2026-11-24' });
    // Step 9 of the beginner ladder is 45 days.
    expect(summary.next_due_on).toBe('2027-01-08');
  });

  it('starts again after a forgotten practice following the baseline', () => {
    const rows = [baseline(1, 1, '2026-11-01', 8), entry(1, 2, '2026-11-24', 'forgotten')];
    expect(summarizePractice(rows, today)[0].next_due_on).toBe('2026-11-25');
  });

  it('lets a later baseline replace the history', () => {
    const rows = [
      entry(1, 1, '2026-01-01'),
      entry(1, 2, '2026-01-02'),
      baseline(1, 3, '2026-11-24', 3),
    ];
    // Step 3 of the beginner ladder: 4 days plus 1 % 2 = 1 day.
    expect(summarizePractice(rows, today)[0]).toMatchObject({
      practice_count: 2,
      next_due_on: '2026-11-29',
    });
  });

  it('follows the level of the dance', () => {
    const [beginner, advanced] = [30, 150].map(
      (level) => summarizePractice([baseline(2, 1, '2026-11-24', 8, level)], today)[0],
    );
    expect(beginner.next_due_on).toBe('2026-12-26'); // 30 + 2 % 9 = 32 days
    expect(advanced.next_due_on).toBe('2026-12-11'); // 15 + 2 % 5 = 17 days
  });

  it('ranks a baseline relative to its own interval', () => {
    const rows = [
      baseline(1, 1, '2026-11-14', 8), // 31 days, 10 of them over
      baseline(2, 2, '2026-11-14', 5), // 10 + 2 % 4 = 12 days, 10 of them over
    ];
    expect(summarizePractice(rows, today).map((summary) => summary.choreography_id)).toEqual([
      2, 1,
    ]);
  });
});

describe('baselineIntervalDays', () => {
  it('adds at most a quarter of the interval and never shortens it', () => {
    for (let step = 1; step <= REVIEW_STEP_COUNT; step += 1) {
      const interval = baselineIntervalDays(step, 30, 0);
      for (let id = 1; id <= 400; id += 1) {
        const days = baselineIntervalDays(step, 30, id);
        expect(days).toBeGreaterThanOrEqual(interval);
        expect(days).toBeLessThanOrEqual(interval + Math.ceil(interval * 0.25));
      }
    }
  });

  it('spreads dances that are set one by one over several days', () => {
    const days = Array.from({ length: 200 }, (_, index) => baselineIntervalDays(8, 30, index + 1));
    const perDay = new Map<number, number>();
    days.forEach((value) => perDay.set(value, (perDay.get(value) ?? 0) + 1));
    expect(perDay.size).toBe(9);
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(23);
  });

  it('always gives a dance the same result', () => {
    expect(baselineIntervalDays(10, 70, 123)).toBe(baselineIntervalDays(10, 70, 123));
  });
});

describe('baseline validation', () => {
  it('accepts only the steps of the ladder', () => {
    expect(validateBaseline({ choreography_ids: [1, 1], step: REVIEW_STEP_COUNT })).toEqual({
      value: { choreography_ids: [1], step: REVIEW_STEP_COUNT },
    });
    expect(validateBaseline({ choreography_ids: [1], step: 0 })).toEqual({ error: 'invalid_step' });
    expect(validateBaseline({ choreography_ids: [1], step: REVIEW_STEP_COUNT + 1 })).toEqual({
      error: 'invalid_step',
    });
    expect(validateBaseline({ choreography_ids: [1], step: '3' })).toEqual({
      error: 'invalid_step',
    });
    expect(validateBaseline({ choreography_ids: [], step: 3 })).toEqual({
      error: 'invalid_choreography_ids',
    });
  });
});

describe('toContainsPattern', () => {
  it('matches the query literally', () => {
    expect(toContainsPattern('boogie')).toBe('%boogie%');
    expect(toContainsPattern('100%_a\\b')).toBe('%100\\%\\_a\\\\b%');
  });
});

describe('dates', () => {
  it('formats local dates and detects the future', () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(isFutureDate('2026-11-25', today)).toBe(true);
    expect(isFutureDate(today, today)).toBe(false);
    expect(isFutureDate('2025-12-31', today)).toBe(false);
  });
});

describe('practice validation', () => {
  it('accepts a batch, removes duplicates and applies defaults', () => {
    expect(validateLogPractice({ choreography_ids: [1, 2, 2] })).toEqual({
      value: {
        choreography_ids: [1, 2],
        practiced_on: null,
        confidence: 'sure',
        song_id: null,
        note: null,
      },
    });
  });

  it('trims the note and turns a blank note into null', () => {
    expect(validateLogPractice({ choreography_ids: [1], note: '  restart  ' })).toMatchObject({
      value: { note: 'restart' },
    });
    expect(validateLogPractice({ choreography_ids: [1], note: '   ' })).toMatchObject({
      value: { note: null },
    });
  });

  it.each([
    [{}, 'invalid_choreography_ids'],
    [{ choreography_ids: [] }, 'invalid_choreography_ids'],
    [{ choreography_ids: ['1'] }, 'invalid_choreography_ids'],
    [{ choreography_ids: [0] }, 'invalid_choreography_ids'],
    [
      { choreography_ids: Array.from({ length: 101 }, (_, i) => i + 1) },
      'invalid_choreography_ids',
    ],
    [{ choreography_ids: [1], practiced_on: '2026-02-30' }, 'invalid_date'],
    [{ choreography_ids: [1], practiced_on: '24.11.2026' }, 'invalid_date'],
    [{ choreography_ids: [1], confidence: 'maybe' }, 'invalid_confidence'],
    [{ choreography_ids: [1, 2], song_id: 3 }, 'invalid_song'],
    [{ choreography_ids: [1], note: 'x'.repeat(501) }, 'invalid_note'],
  ])('rejects %j as %s', (input, error) => {
    expect(validateLogPractice(input)).toEqual({ error });
  });

  it('validates the list limit and entry ids', () => {
    expect(validateLogList({})).toEqual({
      value: { limit: 100, offset: 0, query: '', choreographyId: null },
    });
    expect(validateLogList({ limit: '20', offset: '40', q: '  waltz ' })).toEqual({
      value: { limit: 20, offset: 40, query: 'waltz', choreographyId: null },
    });
    expect(validateLogList({ choreography_id: '7' })).toEqual({
      value: { limit: 100, offset: 0, query: '', choreographyId: 7 },
    });
    expect(validateLogList({ choreography_id: '0' })).toEqual({ error: 'invalid_choreography_id' });
    expect(validateLogList({ choreography_id: 'x' })).toEqual({
      error: 'invalid_choreography_id',
    });
    expect(validateLogList({ offset: '-1' })).toEqual({ error: 'invalid_offset' });
    expect(validateLogList({ offset: 'x' })).toEqual({ error: 'invalid_offset' });
    expect(validateLogList({ q: ['a', 'b'] })).toEqual({ error: 'invalid_query' });
    expect(validateLogList({ q: 'x'.repeat(101) })).toEqual({ error: 'invalid_query' });
    expect(validateLogList({ limit: '0' })).toEqual({ error: 'invalid_limit' });
    expect(validateLogList({ limit: '501' })).toEqual({ error: 'invalid_limit' });
    expect(validateLogList({ limit: 'abc' })).toEqual({ error: 'invalid_limit' });
    expect(validateEntryId('12')).toEqual({ value: 12 });
    expect(validateEntryId('0')).toEqual({ error: 'invalid_id' });
    expect(validateEntryId('1x')).toEqual({ error: 'invalid_id' });
  });
});

describe('practice settings validation', () => {
  it('accepts a non-negative integer level value', () => {
    expect(validatePracticeSettings({ min_level_value: 0 })).toEqual({
      value: { min_level_value: 0 },
    });
    expect(validatePracticeSettings({ min_level_value: 40, extra: 1 })).toEqual({
      value: { min_level_value: 40 },
    });
  });

  it.each([{}, { min_level_value: -1 }, { min_level_value: 1.5 }, { min_level_value: '40' }, null])(
    'rejects %j',
    (input) => {
      expect(validatePracticeSettings(input)).toEqual({ error: 'invalid_min_level_value' });
    },
  );
});
