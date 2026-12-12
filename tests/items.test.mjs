import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as I from '../dist/items.js';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';
import * as P from '../dist/props.js';
import { getScenario, resolve as resolveChoice } from '../dist/scenarios.js';
import { newGame, collect, apply, eventTimes } from '../dist/core.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// scenarios.js의 실제 선택지를 모두 모은다
const allChoices = [];
// 게임은 4학년 × 선택 이벤트 3개 × 선택지 2개 = 24개다. 3·4학년은 flags(research/intern)에 따라 제목이 달라지므로 세 가지 상태를 모두 모은다.
const FLAG_SETS = [{}, { research: true }, { intern: true }];
const perSet = [];
for (const flags of FLAG_SETS) {
  let count = 0;
  for (let year = 1; year <= 4; year++) for (let eventIndex = 0; eventIndex < eventTimes({ year, skipClassYear: 0 }).length; eventIndex++) {
    const ev = getScenario({ ...newGame(), skipClassYear: 0, registrationRoll: 1, year1Plan: ['freshman', 'exam', 'meeting', 'vacation'], year, eventIndex, flags });   // 1학년 무작위 구성은 고정해 비교   // 수업 결석 이벤트는 아래에서 따로 확인
    assert.equal(ev.choices.length, 2, `${year}학년 ${eventIndex}번째 선택지 수`);
    for (const c of ev.choices) { allChoices.push({ year, eventIndex, title: c.title, type: c.type, choice: c }); count++; }
  }
  perSet.push(count);
}

check('실제 선택지 전체가 정해진 아이템으로 매핑된다 (술→술병, 공부→전공책, 휴식→베개, 아르바이트→지폐, 프로젝트·인턴→트로피, 연구→노트북, 나머지→코인)', () => {
  assert.deepEqual(perSet, [26, 26, 26], '상태마다 선택지는 정확히 26개((4 + 3 × 3)이벤트 × 2)');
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
  const skip = getScenario({ ...newGame(), skipClassYear: 1, year: 1, eventIndex: 1 });   // 팀의 수업 결석 이벤트: 놀러 간다(party)→술병, 강의 참석→코인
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
  const a = newGame(), b = newGame(); b.skipClassYear = a.skipClassYear; b.year1Plan = a.year1Plan; b.registrationRoll = a.registrationRoll; collect(a); collect(b);   // 무작위로 정해지는 값은 맞춘 뒤 비교
  assert.deepEqual(a, b, '아이템이어도 core.collect의 보상은 같다(코인 보상 유지)');
});

check('효과 연결: 기본은 꺼짐(알림만), 켜고 applyEffect를 채우면 제안값이 전달된다. 새 능력치를 만들지 않는다', () => {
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

check('runner.js 연결: 선택 때 갱신, 재시작 때 초기화, 모든 코인(지상·공중·데크)에 적용, 수집 FX, 성장 규칙 파일은 그대로', () => {
  const g = src('dist/runner.js');
  for (const needle of ['itemTracker.onChoice(choice,state.elapsed)', 'itemTracker.reset()', 'itemTracker.current(state.elapsed)', 'p.type===\'coin\')p.item=itemId', '[...plan,...(plan.extras||[])]', 'onItemCollected(it.item,state)', 'ITEM_COLOR[it.item]', '`item_${opts.item}`'])
    assert(g.includes(needle), needle);
  assert(/function reset\(\)\{[^\n]*itemTracker\.reset\(\)/.test(g), 'reset()에서 초기화');
  assert(/result==='collect'\)\{collect\(state\)/.test(g), '코인 보상은 그대로');
  for (const f of ['dist/core.js', 'dist/scenarios.js', 'dist/index.html', 'dist/style.css', 'package.json']) assert(!/items\.js|itemHooks|item_/.test(src(f)), `${f} 수정 금지`);
  assert(!/THREE|document/.test(src('dist/items.js').replace(/\/\/.*$/gm, '')));
});

check('즉시 전환: 러닝 재개 첫 프레임에 이미 깔린 미획득 코인의 외형을 풀에서 바꿔 끼우고, 판정 정보는 그대로 둔다', () => {
  const g = src('dist/runner.js');
  const body = g.slice(g.indexOf('function syncItems(state)'), g.indexOf('\n', g.indexOf('function syncItems(state)') + 80) + 400);
  for (const needle of ['itemTracker.current(state.elapsed)', 'if(id===shownItem)return', 'it.type!==\'coin\'||it.done', 'itemPool.acquire(key)', 'g.position.copy(old.position)', 'g.rotation.copy(old.rotation)', 'releaseItem({g:old})', 'it.g=g'])
    assert(body.includes(needle), needle);
  assert(!/it\.(lane|baseY|air|done)\s*=/.test(body), '위치·높이·획득 여부·레인은 건드리지 않는다');
  assert(/function step\(state,dt\)\{\r?\n\s*syncItems\(state\);/.test(g), '러닝 프레임마다 맨 앞에서 동기화');
  assert(/function reset\(\)\{[^\n]*shownItem=null[^\n]*choiceObserver\.reset\(\)/.test(g), '재시작 시 초기화');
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
check('선택 감지: 매 선택 직후 고른 선택지를 찾는다 (반복 선택·시간 초과 B·수업 결석 이벤트·강제 알바 기록·재시작)', () => {
  for (const skipClassYear of [1, 2, 3]) for (const pick of [0, 1]) {
    const s = newGame(), obs = I.createChoiceObserver(getScenario), t = I.createItemTracker(); s.skipClassYear = skipClassYear; s.registrationRoll = 1; s.mode = 'running';
    let n = 0, skipSeen = false;
    for (let year = 1; year <= 4; year++) {
      s.year = year; s.eventIndex = 0;
      while (s.eventIndex < eventTimes(s).length) {
        if (getScenario(s).title.includes('공강')) skipSeen = true;
        const { choice, got } = playChoice(s, obs, (pick + n) % 2); n++;   // 선택지를 번갈아 골라 반복 선택을 확인
        assert(got && got.title === choice.title && got.type === choice.type, `${year}학년 ${s.eventIndex}번째: ${choice.title} → ${got && got.title}`);   // getScenario는 매번 새 객체를 만들므로 제목·type으로 비교
        t.onChoice(got, s.elapsed); assert.equal(t.current(s.elapsed), I.itemForChoice(choice), '선택 직후 바로 해당 아이템');
        s.history.push(`${s.year}학년 · 생활비 부족 → 강제 알바`);   // 결과 화면 뒤 다른 기록이 붙어도 다음 선택 감지에 영향이 없다
      }
    }
    assert(skipSeen, '수업 결석 이벤트를 거쳤다'); assert.equal(n, 14, '선택 14회(1학년 4회 + 결석 이벤트 1회)');
  }
  const s = newGame(), obs = I.createChoiceObserver(getScenario); s.mode = 'choice'; obs.observe(s); obs.reset(); s.mode = 'running';
  assert.equal(obs.observe(s), null, '선택 중 재시작하면 이전 선택을 알리지 않는다');
  const g = src('dist/game.js');
  assert(g.includes('state.history.push(`${state.year}학년 · ${choice.title} → ${result.title}`)'), 'game.js 선택 기록 형식이 감지 규칙과 같다(형식이 바뀌면 이 검사가 알린다)');
  assert(/function choose[\s\S]*?resolve\(state, choice\)[\s\S]*?state\.history\.push/.test(g), 'game.js는 선택 직후 기록한다');
});

console.log(`${checks} item checks passed.`);
