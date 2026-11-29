import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MOVE_THRESHOLD,
  WINDOW_MONTHS,
  classifyOutcome,
  isWithinWindow,
  rankExperts,
  summarize,
  windowEnd,
} from '../lib/scoring.js';

test('evaluation window is 12 calendar months and a hit must clear 10%', () => {
  assert.equal(WINDOW_MONTHS, 12);
  assert.equal(MOVE_THRESHOLD, 0.1);
});

test('windowEnd uses calendar months and clamps month-end dates', () => {
  assert.equal(windowEnd('2024-01-15'), '2025-01-15');
  assert.equal(windowEnd('2024-01-31', 1), '2024-02-29');
  assert.equal(windowEnd('2024-02-29'), '2025-02-28');
  assert.equal(windowEnd('2023-02-28'), '2024-02-28');
});

test('isWithinWindow is inclusive on the 12-month anniversary and exclusive the next day', () => {
  assert.equal(isWithinWindow('2024-03-15', '2025-03-15'), true);
  assert.equal(isWithinWindow('2024-03-15', '2025-03-16'), false);
  assert.equal(isWithinWindow('2024-03-15', '2024-03-15'), true);
  assert.equal(isWithinWindow('2024-02-29', '2025-02-28'), true);
  assert.equal(isWithinWindow('2024-02-29', '2025-03-01'), false);
});

test('classifyOutcome: correct when the market moves more than 10% the predicted way inside 12 months', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-03-01',
    asOf: '2024-09-01',
    predictedDirection: 'up',
    realizedReturn: 0.18,
  }), 'correct');
});

test('classifyOutcome: a favorable move can settle before the window closes', () => {
  assert.equal(classifyOutcome({
    madeOn: '2026-01-10',
    asOf: '2026-04-02',
    predictedDirection: 'up',
    realizedReturn: 0.11,
  }), 'correct');
});

test('classifyOutcome: a down call is correct when price falls more than 10% inside the window', () => {
  assert.equal(classifyOutcome({
    madeOn: '2022-01-05',
    asOf: '2022-10-01',
    predictedDirection: 'down',
    realizedReturn: -0.19,
  }), 'correct');
});

test('classifyOutcome: wrong when price moves opposite the call inside the window', () => {
  assert.equal(classifyOutcome({
    madeOn: '2022-01-05',
    asOf: '2022-06-01',
    predictedDirection: 'up',
    realizedReturn: -0.08,
  }), 'wrong');
  assert.equal(classifyOutcome({
    madeOn: '2022-01-05',
    asOf: '2022-06-01',
    predictedDirection: 'down',
    realizedReturn: 0.12,
  }), 'wrong');
});

test('classifyOutcome: exactly 10% is not a hit', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-01-15',
    asOf: '2024-06-15',
    predictedDirection: 'up',
    realizedReturn: 0.1,
  }), 'ongoing');
  assert.equal(classifyOutcome({
    madeOn: '2024-01-15',
    asOf: '2025-01-15',
    predictedDirection: 'up',
    realizedReturn: 0.1,
  }), 'wrong');
});

test('classifyOutcome: a right-way move under 10% stays ongoing until the window closes, then is wrong', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-01-15',
    asOf: '2024-11-01',
    predictedDirection: 'up',
    realizedReturn: 0.04,
  }), 'ongoing');
  assert.equal(classifyOutcome({
    madeOn: '2024-01-15',
    asOf: '2025-01-15',
    predictedDirection: 'up',
    realizedReturn: 0.04,
  }), 'wrong');
});

test('classifyOutcome: ongoing when less than 12 months have passed and there is no measured return', () => {
  assert.equal(classifyOutcome({
    madeOn: '2026-01-20',
    asOf: '2026-04-01',
  }), 'ongoing');
});

test('classifyOutcome: the anniversary with no measured move is wrong, the day before is still ongoing', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-06-01',
    asOf: '2025-05-31',
  }), 'ongoing');
  assert.equal(classifyOutcome({
    madeOn: '2024-06-01',
    asOf: '2025-06-01',
  }), 'wrong');
});

test('classifyOutcome: actively developing stays ongoing after the window, even if a return is known', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-01-01',
    asOf: '2026-04-01',
    predictedDirection: 'up',
    realizedReturn: 0.4,
    activelyDeveloping: true,
  }), 'ongoing');
});

test('classifyOutcome: mixed when the direction is right only after 12 months', () => {
  assert.equal(classifyOutcome({
    madeOn: '2020-01-15',
    asOf: '2022-03-01',
    predictedDirection: 'up',
    realizedReturn: 0.35,
  }), 'mixed');
  assert.equal(classifyOutcome({
    madeOn: '2020-01-15',
    asOf: '2022-03-01',
    directionEventuallyRight: true,
  }), 'mixed');
});

test('classifyOutcome: directionEventuallyRight does not override a hit that already landed inside the window', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-01-15',
    asOf: '2024-08-01',
    predictedDirection: 'up',
    realizedReturn: 0.22,
    directionEventuallyRight: true,
  }), 'correct');
});

test('classifyOutcome: mixed when only part of the thesis materialized', () => {
  assert.equal(classifyOutcome({
    madeOn: '2024-01-15',
    asOf: '2024-08-01',
    predictedDirection: 'up',
    realizedReturn: 0.25,
    partialThesis: true,
  }), 'mixed');
});

test('classifyOutcome rejects an asOf date before the prediction', () => {
  assert.throws(
    () => classifyOutcome({ madeOn: '2024-05-01', asOf: '2024-04-30' }),
    RangeError,
  );
});

test('strict accuracy is correct divided by settled calls, ongoing excluded, rounded', () => {
  const stats = summarize([
    { status: 'correct', portfolioAlign: true },
    { status: 'correct', portfolioAlign: false },
    { status: 'wrong', portfolioAlign: true },
    { status: 'mixed', portfolioAlign: true },
    { status: 'ongoing', portfolioAlign: false },
    { status: 'ongoing', portfolioAlign: true },
    { status: 'ongoing', portfolioAlign: false },
  ]);
  assert.deepEqual(
    {
      correct: stats.correct,
      wrong: stats.wrong,
      mixed: stats.mixed,
      ongoing: stats.ongoing,
      settled: stats.settled,
      total: stats.total,
      accuracy: stats.accuracy,
      broadAccuracy: stats.broadAccuracy,
      aligned: stats.aligned,
      alignmentPercent: stats.alignmentPercent,
      insufficientSample: stats.insufficientSample,
    },
    {
      correct: 2,
      wrong: 1,
      mixed: 1,
      ongoing: 3,
      settled: 4,
      total: 7,
      accuracy: 50,
      broadAccuracy: 75,
      aligned: 4,
      alignmentPercent: 57,
      insufficientSample: true,
    },
  );
});

test('strict accuracy rounds half up and is zero when nothing is settled', () => {
  assert.equal(summarize([
    { status: 'correct' },
    { status: 'wrong' },
    { status: 'wrong' },
    { status: 'wrong' },
    { status: 'wrong' },
    { status: 'wrong' },
  ]).accuracy, 17);
  assert.equal(summarize([
    { status: 'correct' },
    { status: 'wrong' },
    { status: 'mixed' },
  ]).broadAccuracy, 67);
  const empty = summarize([]);
  assert.equal(empty.accuracy, 0);
  assert.equal(empty.broadAccuracy, 0);
  assert.equal(empty.alignmentPercent, 0);
  assert.equal(empty.insufficientSample, true);
});

test('five settled calls clear the insufficient-sample flag', () => {
  const stats = summarize([
    { status: 'correct' },
    { status: 'correct' },
    { status: 'wrong' },
    { status: 'mixed' },
    { status: 'ongoing' },
    { status: 'correct' },
  ]);
  assert.equal(stats.settled, 5);
  assert.equal(stats.insufficientSample, false);
  assert.equal(stats.accuracy, 60);
});

test('summarize trusts the stored status and does not rescore from dates', () => {
  const stats = summarize([
    { status: 'correct', date: 'Jan 2026', portfolioAlign: false },
  ]);
  assert.equal(stats.correct, 1);
  assert.equal(stats.accuracy, 100);
});

test('summarize rejects an unknown status', () => {
  assert.throws(() => summarize([{ status: 'maybe' }]), /Unknown status/);
});

test('rankExperts orders by strict accuracy and keeps ties in input order', () => {
  const experts = [
    { id: 'a', name: 'Ada' },
    { id: 'b', name: 'Bea' },
    { id: 'c', name: 'Cy' },
  ];
  const predictions = [
    { expert: 'a', status: 'correct' },
    { expert: 'a', status: 'wrong' },
    { expert: 'b', status: 'wrong' },
    { expert: 'c', status: 'correct' },
    { expert: 'c', status: 'wrong' },
    { expert: 'c', status: 'ongoing' },
  ];
  const ranked = rankExperts(experts, predictions);
  assert.deepEqual(ranked.map((e) => [e.id, e.accuracy, e.total, e.ongoing]), [
    ['a', 50, 2, 0],
    ['c', 50, 3, 1],
    ['b', 0, 1, 0],
  ]);
});
