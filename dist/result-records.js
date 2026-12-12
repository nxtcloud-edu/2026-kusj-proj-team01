import {finalScore} from './core.js';
import {endingIds} from './tiers.js';

const SCORE_VERSION = 4;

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
  // 이전 기록은 원점수를 보존하면서 새 기준으로 한 번만 환산한다.
  // 상세 기록에 없는 옛 최고점만 유지하고, 이전 보너스가 포함된 최고점은 다시 계산한다.
  const oldBest = number(stored?.best);
  let best = scores.some(entry => entry.score === oldBest) ? 0 : oldBest;
  for (const entry of scores) {
    if (entry.scoreVersion !== SCORE_VERSION) {
      if (!Number.isFinite(entry.baseScore)) {
        const oldBonus = entry.scoreVersion === 3
          ? (entry.ending === 'big' ? 10000 : entry.ending === 'job' ? 5000 : 0)
          : (entry.scoreVersion === 2 && entry.ending === 'big' ? 100000 : 0);
        entry.baseScore = Math.max(0, entry.score - oldBonus);
      }
      entry.score = finalScore(entry.baseScore, entry.ending);
      entry.scoreVersion = SCORE_VERSION;
    }
    best = Math.max(best, entry.score);
  }
  return {best, runs: number(stored?.runs), endings: [...new Set(endings)], scores};
}

export function cleanName(value) {
  if (typeof value !== 'string') return '';
  const name = value.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/gu, '').trim();
  return name.length <= 12 ? name : '';
}

export function saveResult(records, {score, baseScore, year, result, student, graduated}, value) {
  const nickname = cleanName(value);
  if (!nickname) return false;
  const run = records.runs + 1;
  const entry = {run, nickname, score, baseScore, scoreVersion: SCORE_VERSION, year, ending: result.id, student, graduated};
  const next = {runs: run, best: Math.max(records.best, score),
    scores: [...records.scores, entry], endings: [...new Set([...records.endings, result.id])]};
  try { localStorage.setItem('campus-run-v1', JSON.stringify(next)); } catch { return false; }
  Object.assign(records, next);
  return true;
}

export function leaderboard(records) {
  const rows = rankedResults(records);
  const index = rows.findIndex(row => row.run > 0 && row.run === records.runs);
  return {top: rows.slice(0, 5), latest: rows[index], rank: index + 1};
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
