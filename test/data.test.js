import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { rankExperts, summarize } from '../lib/scoring.js';

const expertsDoc = JSON.parse(readFileSync(new URL('../data/experts.json', import.meta.url), 'utf8'));
const predictionsDoc = JSON.parse(readFileSync(new URL('../data/predictions.json', import.meta.url), 'utf8'));
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const PREDICTION_KEYS = [
  'expert', 'date', 'year', 'title', 'quote', 'outcome',
  'ticker', 'mktReturn', 'returnClass', 'status', 'portfolioAlign',
];

test('data files use schema version 1', () => {
  assert.equal(expertsDoc.schemaVersion, 1);
  assert.equal(predictionsDoc.schemaVersion, 1);
  assert.ok(Array.isArray(expertsDoc.experts));
  assert.ok(Array.isArray(predictionsDoc.predictions));
});

test('experts have unique ids and the fields the page renders', () => {
  const ids = new Set();
  for (const expert of expertsDoc.experts) {
    assert.equal(ids.has(expert.id), false, expert.id);
    ids.add(expert.id);
    for (const key of ['id', 'name', 'handle', 'initials', 'style', 'cssVar', 'has13F']) {
      assert.notEqual(expert[key], undefined, `${expert.id} ${key}`);
    }
    assert.equal(typeof expert.has13F, 'boolean');
  }
  assert.ok(expertsDoc.experts.length > 0);
});

test('predictions reference a known expert and carry a scored status', () => {
  const ids = new Set(expertsDoc.experts.map((expert) => expert.id));
  for (const prediction of predictionsDoc.predictions) {
    assert.equal(ids.has(prediction.expert), true, prediction.title);
    for (const key of PREDICTION_KEYS) {
      assert.notEqual(prediction[key], undefined, `${key} on ${prediction.title}`);
    }
    assert.equal(['pos', 'neg', 'neutral'].includes(prediction.returnClass), true, prediction.title);
    assert.equal(typeof prediction.portfolioAlign, 'boolean');
    assert.equal(Number.isInteger(prediction.year), true);
  }

  const stats = summarize(predictionsDoc.predictions);
  assert.equal(stats.total, predictionsDoc.predictions.length);
  assert.equal(stats.correct + stats.wrong + stats.mixed + stats.ongoing, stats.total);
  assert.equal(stats.settled, stats.correct + stats.wrong + stats.mixed);

  const ranked = rankExperts(expertsDoc.experts, predictionsDoc.predictions);
  assert.equal(ranked.length, expertsDoc.experts.length);
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].accuracy >= ranked[i].accuracy);
  }
});

test('the page loads JSON and computes the hero count instead of hardcoding 117+', () => {
  assert.equal(html.includes('117+'), false);
  assert.equal(html.includes('const EXPERTS'), false);
  assert.equal(html.includes('const PREDICTIONS'), false);
  assert.match(html, /from '\.\/lib\/scoring\.js'/);
  assert.match(html, /data\/experts\.json/);
  assert.match(html, /data\/predictions\.json/);
  assert.match(html, /id="hero-prediction-count"/);
});
