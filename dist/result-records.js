import {endingIds} from './tiers.js';

export const statFields = [
  ['gpa', '학점', 4.5, '◈'],
  ['spec', '취업 스펙', 100, '▣'],
  ['money', '보유 재산', 80, '◉'],
  ['fatigue', '피로도', 100, '♡'],
  ['interest', '교수 관심도', 100, '◎'],
];

export const seasons = [
  ['봄', 'spring-campus-single-banner.png'],
  ['여름', 'summer-campus-shared.png'],
  ['가을', 'autumn-campus-final.png'],
  ['겨울', 'winter-background.png'],
];

export function readResults() {
  let stored;
  try { stored = JSON.parse(localStorage.getItem('campus-run-v1')); } catch {}
  const number = value => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const endings = Array.isArray(stored?.endings) ? stored.endings.filter(id => endingIds.includes(id)) : [];
  const scores = Array.isArray(stored?.scores) ? stored.scores.filter(entry =>
    Number.isFinite(entry?.score) && Number.isInteger(entry?.run) && Number.isInteger(entry?.year) &&
    entry.year >= 1 && entry.year <= 4 && endingIds.includes(entry.ending)) : [];
  return {best: number(stored?.best), runs: number(stored?.runs), endings: [...new Set(endings)], scores};
}

export function saveResult(records, {score, year, result, student, graduated}) {
  const run = ++records.runs;
  records.scores.push({run, score, year, ending: result.id, student, graduated});
  records.best = Math.max(records.best, score);
  if (!records.endings.includes(result.id)) records.endings.push(result.id);
  try { localStorage.setItem('campus-run-v1', JSON.stringify(records)); } catch {}
}

export function rankedResults(records) {
  const scores = [...records.scores];
  if ((records.runs || records.best) && !scores.some(entry => entry.score >= records.best)) {
    scores.unshift({run: 0, score: records.best});
  }
  return scores.sort((a, b) => b.score - a.score || a.run - b.run);
}

export function snapshotStats(state) {
  return Object.fromEntries(statFields.map(([key]) => [key, state[key]]));
}

export function yearReport(state, year, opening, status, student) {
  return {year, opening, status, student, score: Math.floor(state.score), stats: snapshotStats(state)};
}
