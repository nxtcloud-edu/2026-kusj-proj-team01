import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as I from '../dist/items.js';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';
import * as P from '../dist/props.js';
import { getScenario, candidateScenario, resolve as resolveChoice } from '../dist/scenarios.js';
import { newGame, collect, apply, eventTimes } from '../dist/core.js';
import { ITEM_WEIGHTS, pickCollectible, CHOICE_MODELS, COLLECTIBLE_MODELS } from '../dist/collectible-models.js';
import { readItemTest } from '../dist/item-test.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

check('최종 GLB 16종, 기존 선택 ID 연결 및 테스트 URL 범위를 확인한다', () => {
  const models = Object.values(COLLECTIBLE_MODELS);
  assert.equal(models.length, 16);
  assert.equal(new Set(models.map(model => model.path)).size, 16);
  assert.equal(COLLECTIBLE_MODELS.certificate.path, 'academic/certificate.glb');
  for (const model of models) {
    const data = readFileSync(new URL(`../dist/assets/collectibles/${model.path}`, import.meta.url));
    assert.equal(data.toString('ascii', 0, 4), 'glTF', model.path);
  }
  assert.deepEqual(Object.keys(CHOICE_MODELS).sort(), Object.keys(I.ITEM_LABEL).sort());
  assert(Object.values(CHOICE_MODELS).every(id => COLLECTIBLE_MODELS[id]));
  assert.deepEqual(readItemTest('?itemTest=all').ids, models.map(model => model.id));
  assert.deepEqual(readItemTest('?itemTest=research&itemTestYear=4'), {
    category: 'research', ids: ['research_paper', 'laptop'], year: 4,
  });
  assert.equal(readItemTest('?itemTest=invalid'), null);
});

// scenarios.js의 실제 선택지를 모두 모은다
const allChoices = [];
// 게임은 4학년 × 선택 이벤트 3개 × 선택지 2개 = 24개다. 3·4학년은 flags(research/intern)에 따라 제목이 달라지므로 세 가지 상태를 모두 모은다.
check('선택 분류별 가중치로 15종을 빠짐없이 뽑고, 기본 구간은 별로 유지한다', () => {
  assert.equal(pickCollectible(null), 'star-point');
  const seen = ['star-point'];
  for (const [group, representative] of Object.entries(CHOICE_MODELS)) {
    const weights = ITEM_WEIGHTS[group];
    const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    let start = 0;
    for (const [id, weight] of Object.entries(weights)) {
      assert(weight > 0);
      assert.equal(COLLECTIBLE_MODELS[id].category, COLLECTIBLE_MODELS[representative].category);
      assert.equal(pickCollectible(group, () => (start + weight / 2) / total), id);
      start += weight;
      seen.push(id);
    }
  }
  assert.deepEqual(seen.sort(), Object.keys(COLLECTIBLE_MODELS).sort());
  const calls = [];
  I.onItemCollected('book', newGame(), {modelId: 'exam_notes', hooks: {onCollect: e => calls.push([e.id, e.modelId])}});
  assert.deepEqual(calls, [['book', 'exam_notes']]);
});

const FLAG_SETS = [{}, { research: true }, { intern: true }];
const perSet = [];
for (const flags of FLAG_SETS) {
  let count = 0;
  for (let year = 1; year <= 4; year++) for (let eventIndex = 0; eventIndex < (year===1?4:3); eventIndex++) {
    const ev = candidateScenario({ ...newGame(), skipClassYear: 0, registrationRoll: 1, year1Plan: ['freshman', 'exam', 'meeting', 'vacation'], year, eventIndex, flags });   // 수업 결석 이벤트는 아래에서 따로 확인
    assert.equal(ev.choices.length, 2, `${year}학년 ${eventIndex}번째 선택지 수`);
    for (const c of ev.choices) { allChoices.push({ year, eventIndex, title: c.title, type: c.type, choice: c }); count++; }
  }
  perSet.push(count);
}

check('실제 선택지 전체가 정해진 아이템으로 매핑된다 (술→술병, 공부→전공책, 휴식→베개, 아르바이트→지폐, 프로젝트·인턴→트로피, 연구→노트북, 나머지→코인)', () => {
  assert.deepEqual(perSet, [26, 26, 26], '기본 이벤트 13개 × 선택지 2개');
  const expect = {
    '동기들과 어울린다': 'bottle', '일찍 귀가한다': 'pillow', '도서관에서 공부한다': 'book', '잠을 충분히 잔다': 'pillow', '아르바이트를 한다': 'cash',
    '전공 시험에 집중한다': 'book', '밤을 새워 완성한다': 'trophy', '자격증 시험에 도전한다': 'book', '이번 방학은 재충전한다': 'pillow',
    '학부연구생으로 참여한다': 'flask', '기업 인턴에 지원한다': 'trophy', '쉬면서 컨디션을 관리한다': 'pillow', '모의 면접에 참여한다': null,
    '연구를 조금 더 돕는다': 'flask', '졸업 논문부터 마무리한다': 'book', '논문과 남은 과목에 집중': 'book', '면접 연습에 집중한다': null,
    '정중하게 취업 의사를 밝힌다': null, '채용 지원에 집중한다': null,
  };
  const seen = new Set();
  for (const { title, choice } of allChoices) {
    const got = I.itemForChoice(choice);
    assert(got === null || got in I.ITEM_LABEL, `${title} → ${got}`);
    for (const [key, id] of Object.entries(expect)) if (title.startsWith(key.slice(0, 6)) || title === key) { assert.equal(got, id, `${title}`); seen.add(key); }
  }
  assert(seen.size >= 12, `확인한 대표 선택지 ${seen.size}개`);
  const used = new Set(allChoices.map(c => I.itemForChoice(c.choice)));
  for (const id of Object.keys(I.ITEM_LABEL)) assert(used.has(id), `${id} 아이템이 쓰이는 선택지가 있다`);
  assert(used.has(null), '매핑이 없는 선택지는 기존 코인으로 남는다');
  const skip = candidateScenario({ ...newGame(), skipClassYear: 1, year: 1, eventIndex: 1 });   // 팀의 수업 결석 이벤트: 놀러 간다(party)→술병, 강의 참석→코인
  assert.match(skip.title, /공강/); assert.equal(I.itemForChoice(skip.choices[0]), 'bottle'); assert.equal(I.itemForChoice(skip.choices[1]), null);
  assert.equal(I.itemForChoice({ title: '??' }), null); assert.equal(I.itemForChoice(null), null);
  assert.equal(I.itemForChoice({ title: '아무거나', type: 'party' }), 'bottle'); assert.equal(I.itemForChoice({ title: '사이드 프로젝트에 도전', type: 'project' }), 'trophy');
});

check('추적기: 선택 후 유지, 다음 선택에서 교체, 매핑 없으면 코인 복귀, 시간 지나면 코인 복귀, reset', () => {
  const t = I.createItemTracker(), party = { title: '동기들과 어울린다', type: 'party' }, study = { title: '도서관에서 공부한다', type: 'study' }, none = { title: '모의 면접에 참여한다' };
  assert.equal(t.current(0), null);
  assert.equal(t.onChoice(party, 6), 'bottle'); assert.equal(t.current(6.1), 'bottle'); assert.equal(t.current(6 + I.ITEM_DURATION - .1), 'bottle');
  assert.equal(t.current(6 + I.ITEM_DURATION + .1), null, '시간이 지나면 코인');
  t.onChoice(party, 6); t.onChoice(study, 13.5); assert.equal(t.current(13.6), 'book', '다음 선택에서 교체');
  t.onChoice(none, 20.5); assert.equal(t.current(20.6), null, '매핑 없는 선택은 이전 아이템을 해제');
  t.onChoice(party, 30); t.reset(); assert.equal(t.current(30.1), null, '재시작 초기화');
});

check('모델: 6종 모두 부품·발광 모델이 있고 코인과 같은 높이·크기 범위이며 판정이 없다', () => {
  for (const id of O.ITEM_IDS) {
    const key = `item_${id}`, m = O.SPECIAL_MODEL[key], baked = P.bakeKind(key);
    assert(baked.solid.attributes.position.count > 100, id); assert.equal(O.SPECIAL_HITBOX[key].mode, 'none');
    assert(m.y0 >= .6 && m.y1 <= 1.8 && m.halfWidth <= .62 && m.depth <= .9, `${id} 크기 ${JSON.stringify(m)}`);
    assert(O.SPECIAL_DEFS[key].parts.length >= 4, `${id} 부품`);
  }
  assert.equal(I.ITEM_LABEL.flask, '노트북');
  const laptop = O.SPECIAL_DEFS.item_flask.parts;
  assert(laptop.some(p => p.glow) && laptop.filter(p => p.glow).length >= 8, '화면 발광 부품(코드 줄·그래프)');
  assert(new Set(laptop.filter(p => p.glow).map(p => p.c)).size >= 4, '화면 색 패턴');
  assert(laptop.some(p => p.r[0] !== 0), '뒤로 젖혀진 화면');
  assert.deepEqual([...O.ITEM_IDS].sort(), Object.keys(I.ITEM_LABEL).sort()); assert.deepEqual(Object.keys(I.ITEM_COLOR).sort(), Object.keys(I.ITEM_LABEL).sort());
});

check('수집과 중복 방지: 아이템은 코인과 같은 type이라 한 번만 먹히고, 공중·데크 코인도 같은 판정이다', () => {
  const motion = { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .016, y0: 0, y1: 0 };
  for (const extra of [{}, { air: true, baseY: 1.4 }, { baseY: R.DECK.height }]) {
    const it = { type: 'coin', lane: 0, item: 'bottle', done: false, ...extra }, motionY = { ...motion, y0: extra.baseY || 0, y1: extra.baseY || 0 };
    const outs = []; for (let z = -2; z < 10; z += .3) outs.push(R.sweepItem(it, z, z + .3, motionY).outcome);
    assert.equal(outs.filter(o => o === 'collect').length, 1, JSON.stringify(extra));
  }
  const state = newGame(); collect(state); assert.equal(state.coins, 0); assert.equal(state.score, 80);
});

check('구버전 분류별 제안 효과는 기본 비활성이고 명시적으로 활성화한 경우에만 전달된다', () => {
  assert.equal(I.ITEM_EFFECTS.enabled, false);
  const state = newGame(), before = JSON.stringify(state), calls = [], applied = [];
  const hooks = { onCollect: e => calls.push(e), applyEffect: (s, p, id) => applied.push([id, p]) };
  assert.equal(I.onItemCollected('bottle', state, { hooks }), false); assert.equal(calls.length, 1); assert.equal(calls[0].id, 'bottle'); assert.equal(applied.length, 0);
  assert.equal(JSON.stringify(state), before, '기본 상태에서는 상태를 바꾸지 않는다');
  const on = { enabled: true, proposals: I.ITEM_EFFECTS.proposals };
  assert.equal(I.onItemCollected('bottle', state, { hooks, effects: on }), true); assert.deepEqual(applied[0], ['bottle', I.ITEM_EFFECTS.proposals.bottle]);
  assert.equal(I.onItemCollected('x', state, { hooks, effects: on }), false);
  assert.equal(I.onItemCollected('cash', state), false, '콜백이 없어도 오류 없음');
  const statKeys = Object.keys(newGame());
  for (const p of Object.values(I.ITEM_EFFECTS.proposals)) for (const k of Object.keys(p)) assert(statKeys.includes(k), `기존 능력치만 가리킨다: ${k}`);
});

check('runner.js 연결: 선택과 재시작, 지상·공중·데크 수집품, 획득 효과와 모델 ID 전달', () => {
  const g = src('dist/runner.js');
  for (const needle of ['itemTracker.onChoice(choice,state.elapsed)', 'itemTracker.reset()', 'itemTracker.current(state.elapsed)', 'p.type===\'coin\')p.item=itemId', '[...plan,...(plan.extras||[])]', 'onItemCollected(it.item,state,{modelId:it.modelId})', 'ITEM_COLOR[it.item]', 'choiceKey(opts.item, modelId)'])
    assert(g.includes(needle), needle);
  assert(/function reset\(\)\{[^\n]*itemTracker\.reset\(\)/.test(g), 'reset()에서 초기화');
  assert(g.includes('collect(state, it.modelId)'), '획득한 모델 ID로 보상을 계산한다');
  for (const f of ['dist/core.js', 'dist/scenarios.js', 'dist/index.html', 'dist/style.css', 'package.json']) assert(!/items\.js|itemHooks|item_/.test(src(f)), `${f} 수정 금지`);
  assert(!/THREE|document/.test(src('dist/items.js').replace(/\/\/.*$/gm, '')));
});

check('즉시 전환: 러닝 재개 첫 프레임에 이미 깔린 미획득 코인의 외형을 풀에서 바꿔 끼우고, 판정 정보는 그대로 둔다', () => {
  const g = src('dist/runner.js');
  const body = g.slice(g.indexOf('function replaceVisual('), g.indexOf('function fillTestRows('));
  for (const needle of ['itemTracker.current(state.elapsed)', 'it.modelId = pickCollectible(id)', 'choiceKey(id, it.modelId)', "it.type !== 'coin' || it.done", 'itemPool.acquire(key)', 'g.position.copy(old.position)', 'g.rotation.copy(old.rotation)', 'releaseItem({g:old})', 'it.g=g'])
    assert(body.includes(needle), needle);
  assert(!/it\.(lane|baseY|air|done)\s*=/.test(body), '위치·높이·획득 여부·레인은 건드리지 않는다');
  assert(!g.includes("pickup?.("));
  assert(/function step\(state,dt,runSpeed=speed\(state\)\)\{[\s\S]*?syncItems\(state\);/.test(g), '러닝 프레임에서 수집품 동기화');
  assert(/function reset\(\)\{[^\n]*itemTracker\.reset\(\)[^\n]*choiceObserver\.reset\(\)/.test(g), '재시작 시 초기화');
  assert.equal((g.match(/scene\.remove\(/g) || []).length, 1, 'scene.remove는 releaseItem 한 곳뿐(풀 반납 경로 유지)');
  assert(!/\.dispose\(/.test(g), '공유 자원은 dispose하지 않는다');
  assert.equal(I.ITEM_EFFECTS.enabled, false);
});

// game.js choose()와 같은 순서(resolve → onChoice 대상 → apply → history 기록 → eventIndex++ → 결과 화면)로 한 판을 진행하며,
// runner.js가 쓰는 선택 감지(createChoiceObserver)가 매 선택 직후 정확한 선택지를 찾는지 확인한다.
function playChoice(s, obs, index) {
  s.mode = 'choice'; assert.equal(obs.observe(s), null, '선택 중에는 아직 결정되지 않음'); obs.observe(s);
  const ev = getScenario(s), choice = ev.choices[index], result = resolveChoice(s, choice);
  apply(s, result.delta); s.history.push(`${s.year}학년 · ${choice.title} → ${result.title}`); s.eventIndex++;
  s.mode = 'result'; const got = obs.observe(s); s.mode = 'running'; assert.equal(obs.observe(s), null, '한 번만 알린다');
  return { choice, got };
}
check('선택 감지: 매 선택 직후 고른 선택지를 찾는다 (반복 선택·수업 결석 이벤트·강제 알바 기록·재시작)', () => {
  for (const skipClassYear of [1, 2, 3]) for (const pick of [0, 1]) {
    const s = newGame(), obs = I.createChoiceObserver(getScenario), t = I.createItemTracker(); s.skipClassYear = skipClassYear; s.mode = 'running';
    let n = 0, skipSeen = false;
    for (let year = 1; year <= 4; year++) {
      s.year = year; s.eventIndex = 0;
      while (s.eventIndex < eventTimes(s).length) {
        if (getScenario(s).title.includes('공강')) skipSeen = true;
        const { choice, got } = playChoice(s, obs, (pick + n) % 2); n++;   // 선택지를 번갈아 골라 반복 선택을 확인
        assert(got && got.title === choice.title && got.type === choice.type, `${year}학년 ${s.eventIndex}번째: ${choice.title} → ${got && got.title}`);   // 선택지 제목·type으로 비교
        t.onChoice(got, s.elapsed); assert.equal(t.current(s.elapsed), I.itemForChoice(choice), '선택 직후 바로 해당 아이템');
        s.history.push(`${s.year}학년 · 생활비 부족 → 강제 알바`);   // 결과 화면 뒤 다른 기록이 붙어도 다음 선택 감지에 영향이 없다
      }
    }
    assert(skipSeen, '수업 결석 이벤트를 거쳤다'); assert.equal(n, 20, '매 학년 다섯 번');
  }
  const s = newGame(), obs = I.createChoiceObserver(getScenario); s.mode = 'choice'; obs.observe(s); obs.reset(); s.mode = 'running';
  assert.equal(obs.observe(s), null, '선택 중 재시작하면 이전 선택을 알리지 않는다');
  const g = src('dist/game.js');
  assert(g.includes('state.history.push(`${state.year}학년 · ${choice.title} → ${result.title}`)'), 'game.js 선택 기록 형식이 감지 규칙과 같다(형식이 바뀌면 이 검사가 알린다)');
  assert(/function choose[\s\S]*?resolve\(state, choice\)[\s\S]*?state\.history\.push/.test(g), 'game.js는 선택 직후 기록한다');
});

check('16개 모델은 각각 80점과 지정된 능력치만 한 번 적용한다', () => {
  const expected = {
    'star-point': {gap: 16.05, fatigue: 11.8},
    textbook: {gpa: 2.703, fatigue: 11.8}, exam_notes: {gpa: 2.706, fatigue: 11.8},
    certificate: {spec: 12.2, fatigue: 11.8}, pillow: {fatigue: 11.5},
    headphones: {fatigue: 11.3}, energy_drink: {fatigue: 11},
    alcohol_bottle: {interest: 17.8, fatigue: 12.3}, friend_message: {fatigue: 12.3, gap: 16.015},
    cash_bundle: {money: 45.1, fatigue: 11.8}, scholarship: {money: 45.5, interest: 18.3, fatigue: 11.8}, resume: {spec: 12.1, fatigue: 11.8},
    trophy: {spec: 12.25, interest: 18.2, fatigue: 11.8}, briefcase: {spec: 12.15, money: 45.05, fatigue: 11.8},
    research_paper: {gpa: 2.705, spec: 12.15, fatigue: 11.8}, laptop: {gpa: 2.702, spec: 12.05, fatigue: 11.8},
  };
  assert.deepEqual(Object.keys(expected).sort(), Object.keys(COLLECTIBLE_MODELS).sort());
  for (const [id, stats] of Object.entries(expected)) {
    const s = {...newGame(), coins: 7};
    const after = {...s, ...stats, score: 80};
    collect(s, id);
    assert.deepEqual(s, after, id);
  }
});

check('분류별 100개 등간격 표본은 지정 확률과 일치한다', () => {
  const expected = {
    book: {textbook: 60, exam_notes: 30, certificate: 10},
    pillow: {pillow: 45, headphones: 40, energy_drink: 15},
    bottle: {alcohol_bottle: 50, friend_message: 50},
    cash: {cash_bundle: 85, scholarship: 15},
    trophy: {resume: 55, trophy: 15, briefcase: 30},
    flask: {research_paper: 30, laptop: 70},
  };
  for (const [group, weights] of Object.entries(expected)) {
    const counts = {};
    for (let i = 0; i < 100; i++) {
      const id = pickCollectible(group, () => (i + .5) / 100);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    assert.deepEqual(counts, weights);
  }
  assert.equal(I.ITEM_DURATION, 14);
});

check('선택 결과와 연속 획득 누적, 한계값, 실제 변경량, 분류 효과 중복 방지', () => {
  const s = newGame();
  s.year1Plan=['freshman','exam','meeting','vacation'];
  const choice = getScenario(s).choices.find(c => c.title === '일찍 귀가한다');
  apply(s, resolveChoice(s, choice).delta);
  const before = {...s};
  for (let i = 0; i < 30; i++) collect(s, 'textbook');
  assert.equal(s.gpa, Number((before.gpa + .09).toFixed(2)));
  assert.equal(s.fatigue, Math.max(0, before.fatigue - 6));
  assert.equal(s.score, 2400);
  Object.assign(s, {gpa: 4.499, fatigue: 99.98, spec: 99.9, interest: 99.9, gap: 23.999, money: 80});
  assert.deepEqual(collect(s, 'textbook'), [['gpa', .001], ['fatigue', -.2]]);
  collect(s, 'trophy'); collect(s, 'scholarship'); collect(s);
  assert.deepEqual([s.spec, s.interest, s.money, s.gap], [100, 100, 80.5, 24]);
  Object.assign(s, {fatigue: .1, charge: 99.99, gap: .01, interest: .1});
  assert.deepEqual(collect(s, 'pillow'), [['fatigue', -.1]]);
  collect(s, 'alcohol_bottle'); assert.equal(s.interest, 0);
  I.onItemCollected('book', s, {modelId: 'textbook', effects: {...I.ITEM_EFFECTS, enabled: true},
    hooks: {applyEffect: () => assert.fail('분류 보상 중복')}});
});

console.log(`${checks} item checks passed.`);
