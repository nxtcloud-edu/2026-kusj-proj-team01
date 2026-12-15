import assert from 'node:assert/strict';
import {collect, newGame, finalScore} from '../dist/core.js';
import {readResults, saveResult, leaderboard} from '../dist/result-records.js';
import {ITEM_EFFECTS} from '../dist/items.js';

// 아이템 종류별 10개 누적 효과
const rewards = {
  'star-point': {gap: .5, fatigue: -2}, textbook: {gpa: .03, fatigue: -2}, exam_notes: {gpa: .06, fatigue: -2},
  certificate: {spec: 2, fatigue: -2}, pillow: {fatigue: -5},
  headphones: {fatigue: -7}, energy_drink: {fatigue: -10},
  alcohol_bottle: {interest: -2, fatigue: 3}, friend_message: {fatigue: 3, gap: .15},
  cash_bundle: {money: 1, fatigue: -2}, scholarship: {money: 5, interest: 3, fatigue: -2}, resume: {spec: 1, fatigue: -2},
  trophy: {spec: 2.5, interest: 2, fatigue: -2}, briefcase: {spec: 1.5, money: .5, fatigue: -2},
  research_paper: {gpa: .05, spec: 1.5, fatigue: -2}, laptop: {gpa: .02, spec: .5, fatigue: -2},
};
for (const [id, delta] of Object.entries(rewards)) {
  const state = {...newGame(), fatigue: 12, gap: 10};
  const before = {...state};
  for(let i=0;i<10;i++) collect(state, id);
  assert.equal(state.score, 800); assert.equal(state.coins, 0);
  for (const [key, amount] of Object.entries(delta)) assert.ok(Math.abs(state[key] - (before[key] + amount)) < 1e-9, id + ' ' + key);
}
const capped = {...newGame(), fatigue: 0, gap: 24};
collect(capped, 'pillow');
assert.equal(capped.fatigue, 0); assert.equal(capped.gap, 24);
for (const effect of Object.values(ITEM_EFFECTS.proposals)) assert.ok(!(effect.fatigue < 0));
assert.equal(finalScore(1200.7, 'big'), 11200);
assert.equal(finalScore(1200.7, 'job'), 7200);
assert.equal(finalScore(150000, 'job'), 156000);
assert.equal(finalScore(1200, 'prepare'), 4200);
for (const id of ['delay','master','phd']) assert.equal(finalScore(1200,id),1200);

let saved = JSON.stringify({runs:1, best:500, scores:[{run:1, year:4, score:500, ending:'big'}]});
Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
  getItem: () => saved, setItem: () => { throw Error('full'); }
}});
const records = readResults();
const run = {score:6100, baseScore:100, year:4, result:{id:'job'}};
assert.equal(saveResult(records, run, '가나다'), false);
assert.equal(records.runs, 1);
localStorage.setItem = (_, value) => { saved = value; };
for (const bad of ['   ', '', 'a'.repeat(13)]) assert.equal(saveResult(records, run, bad), false);
for (let i=0;i<6;i++) assert.ok(saveResult(records, run, ' 학생'+i+' '));
const {top, latest, rank} = leaderboard(readResults());
assert.equal(top.length, 5);
assert.equal(top[0].score, 10500);
assert.equal(latest.nickname, '학생5');
assert.equal(rank, 7);
assert.equal(readResults().best, 10500);
saved = JSON.stringify({runs:2, best:100500, scores:[
  {run:1, year:4, score:100500, baseScore:500, ending:'big', scoreVersion:2},
  {run:2, year:4, score:7000, baseScore:7000, ending:'job', scoreVersion:2}
]});
const migrated = readResults();
assert.equal(migrated.best, 13000);
assert.deepEqual(leaderboard(migrated).top.map(row => row.score), [13000, 10500]);
saved = JSON.stringify({runs:3, best:12000, scores:[
  {run:1, year:4, score:12000, baseScore:2000, ending:'big', scoreVersion:3},
  {run:2, year:4, score:11000, baseScore:6000, ending:'job', scoreVersion:3},
  {run:3, year:4, score:10000, baseScore:10000, ending:'prepare', scoreVersion:3}
]});
const updated = readResults();
assert.equal(updated.best,13000);
assert.deepEqual(updated.scores.map(row => row.score),[12000,12000,13000]);
saved = JSON.stringify(updated);
assert.deepEqual(readResults(),updated);
