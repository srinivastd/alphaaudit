/**
 * Scoring rules for AlphaAudit.
 *
 * The dashboard counts the status stored on each prediction. Those verdicts
 * are editorial. classifyOutcome is the same rule set, for scoring a new call:
 * a hit must clear 10% in the predicted direction inside a 12-month window.
 * Calls still inside that window, or marked actively developing, stay ongoing.
 */

export const WINDOW_MONTHS = 12;
export const MOVE_THRESHOLD = 0.1;

const STATUSES = new Set(['correct', 'wrong', 'mixed', 'ongoing']);
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseUtcDate(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Date must be a YYYY-MM-DD string');
  }
  const match = DATE_RE.exec(value);
  if (!match) throw new TypeError('Date must be a YYYY-MM-DD string');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new TypeError('Invalid calendar date');
  }
  return date;
}

function formatUtcDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addMonthsUtc(date, months) {
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay)));
}

export function windowEnd(madeOn, windowMonths = WINDOW_MONTHS) {
  if (!Number.isInteger(windowMonths) || windowMonths < 0) {
    throw new TypeError('windowMonths must be a non-negative integer');
  }
  return formatUtcDate(addMonthsUtc(parseUtcDate(madeOn), windowMonths));
}

/** True through the anniversary, false the following day. */
export function isWithinWindow(madeOn, asOf, windowMonths = WINDOW_MONTHS) {
  const end = parseUtcDate(windowEnd(madeOn, windowMonths));
  return parseUtcDate(asOf).getTime() <= end.getTime();
}

function signedReturn(predictedDirection, realizedReturn) {
  if (predictedDirection !== 'up' && predictedDirection !== 'down') {
    throw new TypeError('predictedDirection must be "up" or "down" when realizedReturn is set');
  }
  if (!Number.isFinite(realizedReturn)) {
    throw new TypeError('realizedReturn must be a finite number');
  }
  return predictedDirection === 'down' ? -realizedReturn : realizedReturn;
}

/**
 * @param {object} input
 * @param {string} input.madeOn YYYY-MM-DD
 * @param {string} input.asOf YYYY-MM-DD
 * @param {'up'|'down'} [input.predictedDirection]
 * @param {number|null} [input.realizedReturn] decimal move of the asset, 0.18 = +18%
 * @param {boolean} [input.partialThesis] only part of the thesis materialized
 * @param {boolean} [input.directionEventuallyRight] right, but after the window
 * @param {boolean} [input.activelyDeveloping] keep the call open past the window
 * @returns {'correct'|'wrong'|'mixed'|'ongoing'}
 */
export function classifyOutcome(input) {
  if (!input || typeof input !== 'object') {
    throw new TypeError('classifyOutcome expects an object');
  }
  const madeOn = parseUtcDate(input.madeOn);
  const asOf = parseUtcDate(input.asOf);
  if (asOf.getTime() < madeOn.getTime()) {
    throw new RangeError('asOf is before madeOn');
  }

  const end = parseUtcDate(windowEnd(input.madeOn));
  const within = asOf.getTime() <= end.getTime();
  const open = asOf.getTime() < end.getTime();

  if (input.activelyDeveloping === true) return 'ongoing';
  if (input.partialThesis === true) return 'mixed';

  const hasReturn = input.realizedReturn !== undefined && input.realizedReturn !== null;
  const signed = hasReturn ? signedReturn(input.predictedDirection, input.realizedReturn) : null;

  if (!within && input.directionEventuallyRight === true) return 'mixed';
  if (signed !== null && signed > MOVE_THRESHOLD) return within ? 'correct' : 'mixed';
  if (signed !== null && signed < 0) return 'wrong';
  if (open) return 'ongoing';
  return 'wrong';
}

export function summarize(predictions) {
  if (!Array.isArray(predictions)) {
    throw new TypeError('predictions must be an array');
  }
  const counts = { correct: 0, wrong: 0, mixed: 0, ongoing: 0 };
  let aligned = 0;
  for (const prediction of predictions) {
    const status = prediction && prediction.status;
    if (!STATUSES.has(status)) {
      throw new Error(`Unknown status: ${status}`);
    }
    counts[status] += 1;
    if (prediction.portfolioAlign) aligned += 1;
  }
  const settled = counts.correct + counts.wrong + counts.mixed;
  const total = predictions.length;
  return {
    correct: counts.correct,
    wrong: counts.wrong,
    mixed: counts.mixed,
    ongoing: counts.ongoing,
    settled,
    total,
    accuracy: settled > 0 ? Math.round((counts.correct / settled) * 100) : 0,
    broadAccuracy: settled > 0 ? Math.round(((counts.correct + counts.mixed) / settled) * 100) : 0,
    aligned,
    alignmentPercent: total > 0 ? Math.round((aligned / total) * 100) : 0,
    insufficientSample: settled < 5,
  };
}

export function rankExperts(experts, predictions) {
  return experts
    .map((expert) => ({
      ...expert,
      ...summarize(predictions.filter((prediction) => prediction.expert === expert.id)),
    }))
    .sort((a, b) => b.accuracy - a.accuracy);
}
