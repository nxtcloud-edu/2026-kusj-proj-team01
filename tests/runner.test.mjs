import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../dist/runner-rules.js';
import { speed } from '../dist/core.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };

check('기존 game.js 하드코딩 값과 상수가 일치 (동작 변경 없음 확인)', () => {
  assert.equal(R.LANE_WIDTH, 2.72);
  assert.equal(R.LANE_DAMP, 14);
  assert.equal(R.JUMP_DURATION, .94);
  assert.equal(R.JUMP_HEIGHT, 2.55);
  assert.equal(R.SLIDE_DURATION, .95);
  assert.equal(R.HIT_WINDOW_FRONT, 4.25);
  assert.equal(R.HIT_WINDOW_BACK, 3.65);
  assert.equal(R.NEAR_DISTANCE, .85);
  assert.equal(R.BARRIER_CLEAR_HEIGHT, 1.05);
  assert.equal(R.GATE_SLIDE_MAX_HEIGHT, .2);
  assert.equal(R.COIN_MAX_HEIGHT, 1.65);
  assert.equal(R.SPAWN_Z, -128);
  assert.equal(R.COIN_SPACING, 3.4);
  assert.equal(R.REMOVE_Z, 17);
  assert.deepEqual(R.OBSTACLE_TYPES, ['barrier', 'gate', 'books']);
});

check('레인 이동은 -1~1 범위로 제한되고 X 좌표로 변환', () => {
  assert.equal(R.moveLane(0, -1), -1);
  assert.equal(R.moveLane(-1, -1), -1);
  assert.equal(R.moveLane(0, 1), 1);
  assert.equal(R.moveLane(1, 1), 1);
  assert.equal(R.laneToX(-1), -2.72);
  assert.equal(R.laneToX(0), 0);
  assert.equal(R.laneToX(1), 2.72);
});

check('점프·슬라이딩은 지상에서만 시작하고 점프는 슬라이딩을 취소', () => {
  assert.deepEqual(R.tryJump(0, 0), { jumpTime: .94, slideTime: 0, started: true });
  assert.deepEqual(R.tryJump(0, .5), { jumpTime: .94, slideTime: 0, started: true });
  assert.deepEqual(R.tryJump(.4, 0), { jumpTime: .4, slideTime: 0, started: false });
  assert.deepEqual(R.trySlide(0, 0), { jumpTime: 0, slideTime: .95, started: true });
  assert.deepEqual(R.trySlide(0, .3), { jumpTime: 0, slideTime: .95, started: true });
  assert.deepEqual(R.trySlide(.4, 0), { jumpTime: .4, slideTime: 0, started: false });
});

check('점프 높이: 시작·종료 0, 중간 최고점', () => {
  assert.equal(R.jumpHeight(0), 0);
  assert.equal(R.jumpHeight(-1), 0);
  assert(Math.abs(R.jumpHeight(.94)) < 1e-9);
  assert(Math.abs(R.jumpHeight(.47) - 2.55) < 1e-9);
  assert.equal(R.jumpHeight(.3), Math.sin(.3 / .94 * Math.PI) * 2.55);
});

check('판정 시점: 이동 전 z<=4.25 이면서 이동 후 z>=3.65', () => {
  assert(R.crossesPlayerZ(3.5, 3.65));
  assert(R.crossesPlayerZ(4.25, 5));
  assert(!R.crossesPlayerZ(3, 3.64));
  assert(!R.crossesPlayerZ(4.26, 5));
});

check('장애물별 회피 조건', () => {
  const x = R.laneToX(0);
  // 책 더미: 같은 레인이면 점프·슬라이딩과 무관하게 충돌, 다른 레인이면 회피
  assert(!R.isObstacleAvoided('books', x, 0, 2.5, 1));
  assert(R.isObstacleAvoided('books', R.laneToX(1), 0, 0, 0));
  // 바리케이드: 높이 1.05 초과여야 통과
  assert(!R.isObstacleAvoided('barrier', x, 0, 1.05, 0));
  assert(R.isObstacleAvoided('barrier', x, 0, 1.06, 0));
  assert(!R.isObstacleAvoided('barrier', x, 0, 0, .9));
  // 현수막: 슬라이딩 중이고 높이 .2 미만
  assert(R.isObstacleAvoided('gate', x, 0, 0, .5));
  assert(!R.isObstacleAvoided('gate', x, 0, 0, 0));
  assert(!R.isObstacleAvoided('gate', x, 0, .2, .5));
  assert(!R.isObstacleAvoided('gate', x, 0, 2.5, 0));
});

check('레인 근접 경계(.85)와 코인 획득 조건', () => {
  assert(R.isNearLane(.84, 0));
  assert(!R.isNearLane(.85, 0));
  assert(R.canCollectCoin(0, 0, 1.64));
  assert(!R.canCollectCoin(0, 0, 1.65));
  assert(!R.canCollectCoin(R.laneToX(1), 0, 0));
});

check('학년별 스폰 간격은 기존 값 유지', () => {
  assert.equal(R.spawnInterval(1), 1.45);
  assert.equal(R.spawnInterval(2), 1.3);
  assert.equal(R.spawnInterval(3), 1.17);
  assert.equal(R.spawnInterval(4), 1.17);
});

check('시드 난수 생성기는 결정적이고 0~1 범위', () => {
  const a = R.createRng(42), b = R.createRng(42), c = R.createRng(43);
  const sa = Array.from({ length: 20 }, a), sb = Array.from({ length: 20 }, b), sc = Array.from({ length: 20 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  for (const v of sa) assert(v >= 0 && v < 1);
});

// 이전 game.js spawnRow의 로직을 그대로 옮긴 기준 구현 (동등성 비교용)
function legacyRow(year, rng) {
  const out = [];
  const obstacleLane = Math.floor(rng() * 3) - 1;
  const type = ['barrier', 'gate', 'books'][Math.floor(rng() * 3)];
  out.push({ type, lane: obstacleLane, z: -128 });
  let free = [-1, 0, 1].filter(l => l !== obstacleLane);
  if (year >= 3 && rng() < .3) { const second = free.shift(); out.push({ type: type === 'books' ? 'barrier' : 'books', lane: second, z: -128 }); }
  const coinLane = free[Math.floor(rng() * free.length)];
  for (let i = 0; i < 4; i++) out.push({ type: 'coin', lane: coinLane, z: -128 - i * 3.4 });
  return out;
}

check('planRow는 기존 spawnRow와 같은 시드에서 동일한 결과 (1~4학년 × 300시드)', () => {
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 300; seed++) {
    assert.deepEqual(R.planRow(year, R.createRng(seed)), legacyRow(year, R.createRng(seed)), `year ${year} seed ${seed}`);
  }
});

check('planRow 구조: 1~2학년 장애물 1개, 3~4학년 최대 2개, 코인 4개, 레인 겹침 없음', () => {
  let seconds = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 500; seed++) {
    const plan = R.planRow(year, R.createRng(seed));
    const obstacles = plan.filter(p => p.type !== 'coin'), coins = plan.filter(p => p.type === 'coin');
    assert.equal(coins.length, 4);
    if (year < 3) assert.equal(obstacles.length, 1); else { assert(obstacles.length >= 1 && obstacles.length <= 2); if (obstacles.length === 2) seconds++; }
    const lanes = new Set(obstacles.map(o => o.lane));
    assert.equal(lanes.size, obstacles.length);
    assert(!lanes.has(coins[0].lane), '코인 레인은 장애물 레인과 달라야 함');
    assert(coins.every(c => c.lane === coins[0].lane));
  }
  assert(seconds > 0, '3~4학년에서 두 번째 장애물이 나와야 함');
});

check('난수 생성기를 주지 않으면 Math.random을 사용', () => {
  const original = Math.random;
  let calls = 0;
  Math.random = () => { calls++; return 0; };
  try {
    const plan = R.planRow(1);
    assert(calls >= 3);
    assert.equal(plan[0].lane, -1);
    assert.equal(plan[0].type, 'barrier');
  } finally { Math.random = original; }
});

// =====================================================================
// 2단계 테스트: 연속 판정, 중복 방지, 장애물 패턴 공정성
// =====================================================================
const TYPES = ['barrier', 'gate', 'books'];
const baseSpeed = year => speed({ year, fatigue: 0, slow: 0, boost: 0 });
const SPEEDS = [baseSpeed(1) * .6, baseSpeed(1), baseSpeed(4), R.MAX_RUN_SPEED];
const DTS = [.008, .016, .033, .05];
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

// 플레이어가 고정된 상태로 아이템 하나가 프레임 단위로 접근하는 과정을 game.js와 같은 순서로 재현한다.
function approach({ type, lane = 0, v, dt, phase = 0, laneX = 0, jumpElapsed = null, slideElapsed = null }) {
  const [enter] = R.contactWindow(type);
  const z0 = -40 - phase * v * dt;
  const tc = (enter - z0) / v;
  const item = { type, lane, done: false };
  let z = z0, t = 0, jumpTime = 0, slideTime = 0, jumped = false, slid = false;
  const outcomes = [];
  while (z < 12) {
    if (!jumped && jumpElapsed !== null && t >= tc - jumpElapsed) { jumpTime = R.JUMP_DURATION; slideTime = 0; jumped = true; }
    if (!slid && slideElapsed !== null && t >= tc - slideElapsed) { slideTime = R.SLIDE_DURATION; slid = true; }
    const motion = { laneX0: laneX, laneX1: laneX, jumpTime, slideTime, dt };
    jumpTime = Math.max(0, jumpTime - dt); slideTime = Math.max(0, slideTime - dt);
    const before = z; z += v * dt;
    const outcome = R.sweepItem(item, before, z, motion).outcome;
    if (outcome !== 'none') outcomes.push(outcome);
    t += dt;
  }
  return outcomes;
}

check('접촉 구간은 아이템 깊이에서 계산되고 기존 판정 위치(3.65)를 포함', () => {
  const expected = { barrier: [3.55, 4.45], gate: [3.55, 4.45], books: [3.2, 4.8], coin: [3.37, 4.63] };
  for (const [type, [a, b]] of Object.entries(expected)) {
    const [enter, exit] = R.contactWindow(type);
    assert(near(enter, a) && near(exit, b), type);
  }
  for (const type of TYPES) { const [enter, exit] = R.contactWindow(type); assert(enter <= 3.65 && 3.65 <= exit, type); }
});

check('프레임 크기·속도·위상과 무관하게 아이템마다 결과가 정확히 한 번 나온다', () => {
  for (const type of TYPES) for (const v of SPEEDS) for (const dt of DTS) for (const phase of [0, .25, .5, .75]) {
    const tag = `${type} v=${v.toFixed(1)} dt=${dt} phase=${phase}`;
    assert.deepEqual(approach({ type, v, dt, phase }), ['hit'], tag);
    assert.deepEqual(approach({ type, v, dt, phase, laneX: R.laneToX(1) }), ['avoid'], tag);
  }
  for (const v of SPEEDS) for (const dt of DTS) for (const phase of [0, .5]) {
    const tag = `coin v=${v.toFixed(1)} dt=${dt}`;
    assert.deepEqual(approach({ type: 'coin', v, dt, phase }), ['collect'], tag);
    assert.deepEqual(approach({ type: 'coin', v, dt, phase, laneX: R.laneToX(1) }), ['miss'], tag);
    assert.deepEqual(approach({ type: 'coin', v, dt, phase, jumpElapsed: .47 }), ['miss'], tag + ' 점프로 놓침');
  }
});

check('점프·슬라이딩 조작 시점별 회피 결과 (모든 속도·프레임)', () => {
  for (const v of SPEEDS) for (const dt of DTS) {
    const tag = `v=${v.toFixed(1)} dt=${dt}`;
    for (const e of [.3, .45, .6]) assert.deepEqual(approach({ type: 'barrier', v, dt, jumpElapsed: e }), ['avoid'], `barrier 점프 ${e} ${tag}`);
    for (const e of [0, .95]) assert.deepEqual(approach({ type: 'barrier', v, dt, jumpElapsed: e }), ['hit'], `barrier 점프 너무 이르거나 늦음 ${e} ${tag}`);
    for (const e of [.1, .5, .8]) assert.deepEqual(approach({ type: 'gate', v, dt, slideElapsed: e }), ['avoid'], `gate 슬라이딩 ${e} ${tag}`);
    assert.deepEqual(approach({ type: 'gate', v, dt, slideElapsed: 1.1 }), ['hit'], `gate 슬라이딩 만료 ${tag}`);
    assert.deepEqual(approach({ type: 'gate', v, dt, jumpElapsed: .47 }), ['hit'], `gate 점프 ${tag}`);
    assert.deepEqual(approach({ type: 'books', v, dt, jumpElapsed: .47 }), ['hit'], `books 점프 ${tag}`);
    assert.deepEqual(approach({ type: 'books', v, dt, slideElapsed: .3 }), ['hit'], `books 슬라이딩 ${tag}`);
  }
});

check('판정 경계값: 점프 높이 1.05, 슬라이딩 만료, 레인 거리 .85, 접촉 구간 끝', () => {
  const grounded = { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .0001 };
  const jumpTimeForHeight = h => R.JUMP_DURATION * Math.asin(h / R.JUMP_HEIGHT) / Math.PI;
  const sweep = (type, motion, zb = 3.4, za = 4.6) => R.sweepItem({ type, lane: 0, done: false }, zb, za, motion).outcome;
  assert.equal(sweep('barrier', { ...grounded, jumpTime: jumpTimeForHeight(1.06) }), 'avoid');
  assert.equal(sweep('barrier', { ...grounded, jumpTime: jumpTimeForHeight(1.04) }), 'hit');
  // 접촉 구간 도중에 슬라이딩이 끝나면 충돌
  assert.equal(sweep('gate', { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: .0005, dt: .001 }, 3.5, 4.5), 'hit');
  assert.equal(sweep('gate', { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: .002, dt: .001 }, 3.5, 4.5), 'avoid');
  // 레인 거리 경계
  assert.equal(sweep('books', { ...grounded, laneX0: .849, laneX1: .849 }, 3.0, 5.0), 'hit');
  assert.equal(sweep('books', { ...grounded, laneX0: .85, laneX1: .85 }, 3.0, 5.0), 'avoid');
  // 접촉 구간 진입 전/후
  const item = { type: 'books', lane: 0, done: false };
  assert.equal(R.sweepItem(item, 2.0, 3.19, grounded).outcome, 'none');
  assert.equal(item.done, false);
  assert.equal(R.sweepItem(item, 3.19, 4.0, grounded).outcome, 'hit');
});

check('프레임 사이에 구간 전체를 건너뛰어도 판정이 누락되지 않고, 프레임 내 이동을 보간한다', () => {
  const item = () => ({ type: 'books', lane: 0, done: false });
  // 한 프레임(4m)에 접촉 구간(3.2~4.8)을 완전히 통과해도 충돌
  assert.equal(R.sweepItem(item(), 2, 6, { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .05 }).outcome, 'hit');
  // 접촉 구간을 이미 지난 상태로 처음 관측돼도 시작 상태로 판정
  assert.equal(R.sweepItem(item(), 5, 6, { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .05 }).outcome, 'hit');
  assert.equal(R.sweepItem(item(), 5, 6, { laneX0: 2.72, laneX1: 2.72, jumpTime: 0, slideTime: 0, dt: .05 }).outcome, 'avoid');
  // 프레임 끝 위치만 보면 피한 것처럼 보이지만, 접촉 시점에는 아직 같은 레인에 있었다
  assert.equal(R.sweepItem(item(), 2, 6, { laneX0: 0, laneX1: 2.72, jumpTime: 0, slideTime: 0, dt: .05 }).outcome, 'hit');
  // 접촉 전에 이미 레인을 벗어났다면 회피
  assert.equal(R.sweepItem(item(), 2, 6, { laneX0: 1.6, laneX1: 2.72, jumpTime: 0, slideTime: 0, dt: .05 }).outcome, 'avoid');
  // 옆 레인에서 지나가는 장애물 쪽으로 끼어들면 충돌
  assert.equal(R.sweepItem(item(), 2, 6, { laneX0: 2.72, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .05 }).outcome, 'hit');
});

check('같은 아이템의 충돌·회피 보상은 한 번만 적용', () => {
  for (const type of [...TYPES, 'coin']) {
    const it = { type, lane: 0, done: false };
    const results = [];
    let z = -5;
    while (z < 12) {
      const before = z; z += .7;
      results.push(R.sweepItem(it, before, z, { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .02 }).outcome);
    }
    assert.equal(results.filter(r => r !== 'none').length, 1, type);
    assert(it.done);
    assert.equal(R.sweepItem(it, 3, 5, { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .02 }).outcome, 'none');
  }
});

check('줄 간격은 기본 속도에서 기존 시간 기반 간격과 같고, 감속·가속에서도 거리가 일정', () => {
  for (let year = 1; year <= 4; year++) {
    assert(near(R.rowSpacing(year), R.spawnInterval(year) * baseSpeed(year)), `year ${year}`);
    // 기본 속도에서 스폰 타이머는 기존처럼 dt만큼 줄어든다
    assert(near(R.spawnProgress(.016, baseSpeed(year), year), .016));
    // 속도가 1.28배면 타이머도 1.28배 빨리 줄어 이동 거리당 진행량은 같다
    assert(near(R.spawnProgress(.016, baseSpeed(year) * 1.28, year), .016 * 1.28));
    assert(near(R.spawnProgress(.016, baseSpeed(year) * .6, year), .016 * .6));
  }
  let travelled = 0, timer = R.spawnInterval(2), rows = 0, lastRowDistance = 0;
  const gaps = [];
  for (let frame = 0; frame < 20000; frame++) {
    const v = baseSpeed(2) * [1, .6, 1.28, .768][Math.floor(frame / 40) % 4];
    travelled += v * .016; timer -= R.spawnProgress(.016, v, 2);
    if (timer <= 0) { timer = R.spawnInterval(2); gaps.push(travelled - lastRowDistance); lastRowDistance = travelled; rows++; }
  }
  for (const gap of gaps.slice(1)) assert(Math.abs(gap - R.rowSpacing(2)) < baseSpeed(2) * 1.28 * .016 + 1e-6, `간격 ${gap}`);
  assert(rows > 100);
});

check('최악 조건의 줄 사이 시간으로 레인 이동 가능 횟수를 계산', () => {
  assert(near(R.MAX_RUN_SPEED, speed({ year: 4, fatigue: 0, slow: 0, boost: 1 })));
  assert(R.MIN_ROW_SPACING > 30 && R.MIN_ROW_SPACING < R.rowSpacing(3));
  assert(R.MIN_COIN_GAP_SECONDS < R.MIN_OBSTACLE_GAP_SECONDS);
  assert(R.laneReach(R.MIN_COIN_GAP_SECONDS) >= 2, '현재 속도에서는 코인 경로가 3개 레인 전체를 오갈 수 있어야 함');
  assert.equal(R.laneReach(.3), 1);
  assert.equal(R.laneReach(.44), 2);
  assert.equal(R.laneReach(.1), 0);
});

check('검증 함수는 시간이 부족한 패턴을 실제로 거부한다', () => {
  const rowA = [{ type: 'barrier', lane: 0 }, { type: 'books', lane: 1 }, { type: 'coin', lane: -1 }];   // 빈 레인 -1
  const rowB = [{ type: 'gate', lane: -1 }, { type: 'books', lane: 0 }, { type: 'coin', lane: 1 }];      // 빈 레인 1
  assert.equal(R.verifyRowSequence([rowA, rowB], { gapSeconds: .3 }).ok, false);
  assert.deepEqual(R.verifyRowSequence([rowA, rowB], { gapSeconds: .3 }), { ok: false, failedRow: 1 });
  assert.equal(R.verifyRowSequence([rowA, rowB], { gapSeconds: .5 }).ok, true);
  assert.equal(R.verifyCoinChain([rowA, rowB], { gapSeconds: .3 }).ok, false);
  assert.equal(R.verifyCoinChain([rowA, rowB], { gapSeconds: .5 }).ok, true);
  // 모든 레인이 막힌 줄
  const blocked = [{ type: 'barrier', lane: -1 }, { type: 'gate', lane: 0 }, { type: 'books', lane: 1 }];
  assert.equal(R.verifyRowSequence([blocked]).ok, false);
  // 코인이 장애물 레인에 놓인 경우
  assert.equal(R.verifyCoinChain([[{ type: 'barrier', lane: 0 }, { type: 'coin', lane: 0 }]]).ok, false);
});

check('줄 생성기: 같은 시드는 같은 결과, 다른 시드는 다른 결과', () => {
  const run = seed => { const p = R.createRowPlanner(R.createRng(seed)); return Array.from({ length: 50 }, () => p.next(3)); };
  assert.deepEqual(run(7), run(7));
  assert.notDeepEqual(run(7), run(8));
  // reset()은 이력을 비우므로 코인 경로 제약 없이 새로 시작한다
  const p = R.createRowPlanner(R.createRng(3));
  for (let i = 0; i < 10; i++) p.next(2);
  p.reset();
  const plan = p.next(2);
  assert.equal(plan.filter(x => x.type === 'coin').length, 4);
  assert(plan[0].type !== 'coin');
});

check('줄 생성기: 1~4학년 × 다수 시드에서 회피 경로와 코인 경로가 항상 존재', () => {
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 60; seed++) {
    const planner = R.createRowPlanner(R.createRng(seed * 31 + year));
    const plans = Array.from({ length: 120 }, () => planner.next(year));
    const tag = `year ${year} seed ${seed}`;
    assert.deepEqual(R.verifyRowSequence(plans), { ok: true, failedRow: -1 }, tag);
    assert.deepEqual(R.verifyCoinChain(plans), { ok: true, failedRow: -1 }, tag);
    for (const plan of plans) {
      const obstacles = plan.filter(p => p.type !== 'coin');
      assert.equal(obstacles.length, year < 3 ? 1 : obstacles.length);
      assert(obstacles.length >= 1 && obstacles.length <= 2, tag);
      assert.equal(new Set(obstacles.map(o => o.lane)).size, obstacles.length, tag);
    }
  }
});

check('줄 생성기는 코인 경로 시간 조건을 따른다 (조건을 좁히면 레인 이동 폭도 줄어듦)', () => {
  for (const [gap, maxStep] of [[0, 0], [.3, 1], [.5, 2]]) {
    for (let seed = 1; seed <= 40; seed++) {
      const planner = R.createRowPlanner(R.createRng(seed), { coinGapSeconds: gap });
      const plans = Array.from({ length: 80 }, () => planner.next(3));
      assert.equal(R.verifyCoinChain(plans, { gapSeconds: gap }).ok, true, `gap ${gap} seed ${seed}`);
      for (let i = 1; i < plans.length; i++) assert(Math.abs(R.coinLaneOf(plans[i]) - R.coinLaneOf(plans[i - 1])) <= maxStep);
    }
  }
});

check('줄 생성기: 패턴 반복 억제와 다양성 (종류·레인·이중 장애물 비율)', () => {
  for (let year = 1; year <= 4; year++) {
    const typeCount = { barrier: 0, gate: 0, books: 0 }, laneCount = { '-1': 0, 0: 0, 1: 0 };
    let doubles = 0, repeatRows = 0, tripleType = 0, tripleLane = 0, total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const planner = R.createRowPlanner(R.createRng(seed * 17 + year));
      const plans = Array.from({ length: 150 }, () => planner.next(year));
      plans.forEach((plan, i) => {
        total++; typeCount[plan[0].type]++; laneCount[plan[0].lane]++;
        if (plan.filter(p => p.type !== 'coin').length === 2) doubles++;
        if (i > 0 && R.planSignature(plans[i - 1]) === R.planSignature(plan)) repeatRows++;
        if (i > 1 && plans[i - 2][0].type === plans[i - 1][0].type && plans[i - 1][0].type === plan[0].type) tripleType++;
        if (i > 1 && plans[i - 2][0].lane === plans[i - 1][0].lane && plans[i - 1][0].lane === plan[0].lane) tripleLane++;
      });
    }
    const tag = `year ${year}`;
    for (const c of Object.values(typeCount)) assert(c / total > .27 && c / total < .40, `${tag} 종류 비율 ${c / total}`);
    for (const c of Object.values(laneCount)) assert(c / total > .27 && c / total < .40, `${tag} 레인 비율 ${c / total}`);
    assert(repeatRows / total < .005, `${tag} 같은 줄 반복 ${repeatRows / total}`);
    assert(tripleType / total < .005, `${tag} 같은 종류 3연속 ${tripleType / total}`);
    assert(tripleLane / total < .005, `${tag} 같은 레인 3연속 ${tripleLane / total}`);
    if (year < 3) assert.equal(doubles, 0, tag); else assert(doubles / total > .2 && doubles / total < .4, `${tag} 이중 장애물 ${doubles / total}`);
  }
});

// 코인 경로만 따라가는 봇이 실제 판정 함수와 스폰 타이머로 게임을 재현한다.
// 레인은 LANE_STEP_TIME마다 한 칸만 이동할 수 있어 사람의 입력 속도를 흉내 낸다.
function botRun({ year, seed, speedAt, dt, seconds = 40 }) {
  const planner = R.createRowPlanner(R.createRng(seed));
  const coinExit = R.contactWindow('coin')[1];
  let items = [], rows = [], spawnTime = .3, lane = 0, laneX = 0, lastMove = -9, t = 0, hits = 0, collected = 0, missed = 0, avoided = 0;
  while (t < seconds) {
    const v = speedAt(t);
    spawnTime -= R.spawnProgress(dt, v, year);
    if (spawnTime <= 0) {
      const plan = planner.next(year), row = { plan, coins: [] };
      for (const p of plan) { const it = { type: p.type, lane: p.lane, z: p.z, done: false }; items.push(it); if (p.type === 'coin') row.coins.push(it); }
      rows.push(row); spawnTime = R.spawnInterval(year);
    }
    while (rows.length && rows[0].coins.every(c => c.z > coinExit)) rows.shift();
    if (rows.length) {
      const goal = R.coinLaneOf(rows[0].plan);
      if (goal !== lane && t - lastMove >= R.LANE_STEP_TIME) { lane += Math.sign(goal - lane); lastMove = t; }
    }
    const laneX1 = laneX + (R.laneToX(lane) - laneX) * (1 - Math.exp(-R.LANE_DAMP * dt));
    const motion = { laneX0: laneX, laneX1, jumpTime: 0, slideTime: 0, dt };
    for (const it of items) {
      const before = it.z; it.z += v * dt;
      const r = R.sweepItem(it, before, it.z, motion).outcome;
      if (r === 'hit') hits++; else if (r === 'collect') collected++; else if (r === 'miss') missed++; else if (r === 'avoid') avoided++;
    }
    items = items.filter(i => i.z <= R.REMOVE_Z);
    laneX = laneX1; t += dt;
  }
  return { hits, collected, missed, avoided };
}

check('코인 경로를 따르는 봇은 모든 학년·속도 조건에서 한 번도 충돌하지 않는다', () => {
  let totalCollected = 0, totalMissed = 0, totalAvoided = 0;
  for (let year = 1; year <= 4; year++) {
    const base = baseSpeed(year);
    const profiles = {
      '기본': () => base,
      '가속': () => base * 1.28,
      '감속': () => base * .6,
      '가속+감속 반복': t => [1, .6, 1.28, .768, 1][Math.floor(t / .7) % 5] * base,
      '최대 속도': () => R.MAX_RUN_SPEED,
    };
    for (const [name, speedAt] of Object.entries(profiles)) for (const dt of [.016, .05]) for (const seed of [1, 2, 3]) {
      const r = botRun({ year, seed: seed * 101 + year, speedAt, dt });
      assert.equal(r.hits, 0, `충돌 발생: year ${year} ${name} dt ${dt} seed ${seed}`);
      totalCollected += r.collected; totalMissed += r.missed; totalAvoided += r.avoided;
    }
  }
  assert(totalAvoided > 1000, '장애물을 충분히 통과해야 검증이 의미 있음');
  assert(totalCollected / (totalCollected + totalMissed) > .9, `코인 획득률 ${totalCollected / (totalCollected + totalMissed)}`);
});

check('game.js가 신규 로직(연속 판정, 줄 생성기, 거리 기반 스폰)을 호출', () => {
  const src = readFileSync(new URL('../dist/runner.js', import.meta.url), 'utf8');
  for (const needle of ['sweepItem(', 'createRowPlanner(', 'rowPlanner.next(', 'rowPlanner.reset()', 'spawnProgress(']) assert(src.includes(needle), `game.js에 ${needle} 없음`);
  for (const old of ['crossesPlayerZ', 'isObstacleAvoided', 'canCollectCoin', 'planRow']) assert(!src.includes(old), `game.js에 이전 판정 ${old} 잔존`);
  assert(!/spawnTime-=dt;/.test(src), '시간 기반 스폰 타이머 잔존');
});

// game.js가 가져오는 이름이 모두 존재하는지 모듈 링크 단계에서 확인한다.
// 브라우저 전용 코드(document)에서 ReferenceError가 나는 것은 정상이며, SyntaxError(없는 export)면 실패다.
const gameLinkError = await import('../dist/runner.js').then(() => null, error => error);
check('game.js import가 모두 유효 (모듈 링크 성공)', () => {
  assert(gameLinkError === null || gameLinkError.name === 'ReferenceError', `링크 오류: ${gameLinkError?.name}: ${gameLinkError?.message}`);
});

console.log(`${checks} runner checks passed.`);
