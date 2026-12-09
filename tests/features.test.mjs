import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';
import * as P from '../dist/props.js';
import { speed } from '../dist/core.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const src = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const baseSpeed = year => speed({ year, fatigue: 0, slow: 0, boost: 0 });
const { DECK, PAD } = R;
const SPEEDS = year => [baseSpeed(year) * .6, baseSpeed(year), R.MAX_RUN_SPEED];

// ---------------------------------------------------------------- 지면 높이와 수직 이동
check('데크 표면 높이: 오르막 → 평지 → 내리막이 연속이고 모델(쐐기·윗판)과 같은 치수', () => {
  const { length: L, rampUp: Ru, rampDown: Rd, height: H } = DECK;
  assert.equal(R.deckSurface(-1), 0); assert.equal(R.deckSurface(0), 0); assert.equal(R.deckSurface(L), 0); assert.equal(R.deckSurface(L + 5), 0);
  assert(near(R.deckSurface(Ru), H) && near(R.deckSurface(L - Rd), H) && near(R.deckSurface(L / 2), H));
  assert(near(R.deckSurface(Ru / 2), H / 2) && near(R.deckSurface(L - Rd / 2), H / 2));
  let prev = 0;
  for (let s = 0; s <= L; s += .5) { const h = R.deckSurface(s); assert(Math.abs(h - prev) <= H / Ru * .5 + 1e-9, `s=${s} 높이가 갑자기 변함`); prev = h; }
  // 모델 부품과 일치: 오르막 쐐기는 z∈[L/2-Ru, L/2], 내리막은 [-L/2, -L/2+Rd], 윗판 윗면은 H
  const [up, down, slab] = O.SPECIAL_DEFS.deck.parts;
  assert(near(up.p[2] - up.s[2] / 2, L / 2 - Ru) && near(up.p[2] + up.s[2] / 2, L / 2) && near(up.p[1] + up.s[1] / 2, H));
  assert(near(down.p[2] - down.s[2] / 2, -L / 2) && near(down.p[2] + down.s[2] / 2, -L / 2 + Rd) && near(down.p[1] + down.s[1] / 2, H));
  assert(near(slab.p[1] + slab.s[1] / 2, H) && near(slab.s[2], L - Ru - Rd));
  const m = O.SPECIAL_MODEL.deck;
  assert(near(m.depth, L) && m.halfWidth >= DECK.halfWidth && m.halfWidth < 1.4 && m.y1 > H && m.y1 < H + .5);
});

check('지지 높이: 데크 레인 안에서만 올라가고, 옆 레인과 데크 밖은 0', () => {
  const st = [{ lane: -1, z: -50 }];
  const frontEdge = -50 + DECK.length / 2;          // 플레이어가 먼저 닿는 쪽 끝 z
  assert.equal(R.supportHeight(R.laneToX(-1), frontEdge + 1, st), 0);                           // 아직 앞
  assert(near(R.supportHeight(R.laneToX(-1), frontEdge - DECK.rampUp / 2, st), DECK.height / 2));  // 오르막 중간
  assert(near(R.supportHeight(R.laneToX(-1), -50, st), DECK.height));                           // 데크 위
  assert.equal(R.supportHeight(R.laneToX(0), -50, st), 0);                                      // 옆 레인
  assert.equal(R.supportHeight(R.laneToX(-1) + DECK.halfWidth, -50, st), 0);                    // 데크 폭 경계 밖
  assert(near(R.supportHeight(R.laneToX(-1) + DECK.halfWidth - .01, -50, st), DECK.height));
  assert.equal(R.supportHeight(R.laneToX(-1), -50 - DECK.length, st), 0);                       // 뒤쪽 끝 밖
  assert.equal(R.supportHeight(0, 0, []), 0);
});

check('레인 이동: 데크 옆면(높은 지면)은 막히고, 오르막 시작이나 데크 위에서의 이동은 허용', () => {
  const st = [{ lane: 1, z: 4 - DECK.length / 2 + 20 }];     // 플레이어는 앞쪽 끝에서 20m 들어간 위치 (평지 구간)
  assert.equal(R.canEnterLane(1, 0, 4, st), false, '지상에서 데크 옆면으로는 올라갈 수 없다');
  assert.equal(R.canEnterLane(0, 0, 4, st), true);
  assert.equal(R.canEnterLane(1, DECK.height, 4, st), true, '데크 위에서는 데크 레인 유지 가능');
  assert.equal(R.canEnterLane(1, DECK.height + 1.5, 4, st), true, '점프 중 데크 위로 진입');
  const early = [{ lane: 1, z: 4 - DECK.length / 2 + 2 }];   // 오르막 시작 2m: 높이 .31
  assert.equal(R.canEnterLane(1, 0, 4, early), true, '오르막 초입은 진입 가능');
  assert.equal(R.canEnterLane(1, 0, 4, [{ lane: 1, z: 4 - DECK.length / 2 + 10 }]), false, '오르막 중간 이후의 옆면은 막힘');
});

// 한 레인에 놓인 데크를 달려 지나가는 간단한 시뮬레이션 (플레이어 위치는 고정, 구조물이 다가온다)
function ride({ v, dt, lane = 0, deckLane = 0, jumpAtS = null, leaveAtS = null, speedChange = null }) {
  const st = [{ lane: deckLane, z: 4 - DECK.length - 10 + DECK.length / 2 }];   // 앞쪽 끝이 플레이어보다 10m 앞(z<4)에 있다
  let vs = R.newVertical(), laneX = R.laneToX(lane), target = lane, jumped = false, left = false;
  const ys = [], supports = [], fell = [];
  for (let frame = 0; frame < 4000; frame++) {
    const speedNow = speedChange ? speedChange(frame * dt) * v : v;
    st[0].z += speedNow * dt;
    const s = st[0].z + DECK.length / 2 - R.PLAYER_Z;     // 플레이어가 구조물에 들어간 거리
    if (jumpAtS !== null && !jumped && s >= jumpAtS) { if (R.canJump(vs, R.supportHeight(laneX, R.PLAYER_Z, st))) { vs = R.startJump(vs); jumped = true; } }
    if (leaveAtS !== null && !left && s >= leaveAtS) { target = lane + 1; left = true; }
    laneX += (R.laneToX(target) - laneX) * (1 - Math.exp(-R.LANE_DAMP * dt));
    const support = R.supportHeight(laneX, R.PLAYER_Z, st);
    vs = R.advanceVertical(vs, dt, support);
    ys.push(vs.y); supports.push(support); fell.push(vs.fallV);
    if (s > DECK.length + 25) break;
  }
  return { ys, supports, fell, vs };
}

check('경사로를 타고 올라가 데크 위를 달리고, 내리막으로 자연스럽게 지상에 복귀한다 (모든 속도·프레임)', () => {
  for (const year of [1, 4]) for (const v of SPEEDS(year)) for (const dt of [.008, .016, .033, .05]) {
    const { ys, supports, vs } = ride({ v, dt });
    const tag = `year ${year} v=${v.toFixed(1)} dt=${dt}`;
    assert(near(Math.max(...ys), DECK.height, 1e-6), `${tag} 데크 높이에 도달 ${Math.max(...ys)}`);
    ys.forEach((y, i) => assert(Math.abs(y - supports[i]) < 1e-9, `${tag} 달리는 동안 y가 지면 높이를 벗어남 (프레임 ${i})`));   // 점프 없이는 항상 지면에 붙어 있다
    let maxStep = 0; for (let i = 1; i < ys.length; i++) maxStep = Math.max(maxStep, Math.abs(ys[i] - ys[i - 1]));
    assert(maxStep <= DECK.height / DECK.rampUp * v * dt + 1e-9, `${tag} 한 프레임 높이 변화 ${maxStep}가 경사에서 계산한 값보다 큼`);
    assert.equal(vs.y, 0, `${tag} 끝에서 지상에 복귀`);
  }
});

check('데크 위 점프: 점프 후 데크에 착지하고 지면 아래로 내려가거나 공중에 머물지 않는다', () => {
  for (const v of SPEEDS(2)) for (const dt of [.016, .05]) {
    const { ys, supports } = ride({ v, dt, jumpAtS: 30 });
    const peak = Math.max(...ys);
    assert(peak > DECK.height + 2.4 && peak <= DECK.height + R.JUMP_HEIGHT + 1e-6, `점프 높이 ${peak}`);
    ys.forEach((y, i) => assert(y >= supports[i] - 1e-9, `지면 아래로 내려감 (프레임 ${i})`));
    assert.equal(ys[ys.length - 1], 0);
  }
});

check('데크 옆으로 벗어나면 중력으로 떨어져 지상에 닿고, 낙하 중에는 점프할 수 없다', () => {
  for (const v of SPEEDS(1)) for (const dt of [.016, .05]) {
    const { ys, fell, vs } = ride({ v, dt, leaveAtS: 30 });
    assert.equal(vs.y, 0);
    assert(Math.max(...fell) > 0, '낙하가 발생해야 함');
    const start = ys.findIndex((y, i) => i > 0 && y < ys[i - 1] - 1e-9 && ys[i - 1] >= DECK.height - 1e-6);
    let end = start; while (end < ys.length && ys[end] > 0) end++;
    assert((end - start) * dt < .75, `낙하 시간 ${(end - start) * dt}초`);
    for (let i = start + 1; i < end; i++) assert(ys[i] <= ys[i - 1] + 1e-9, '낙하 중 위로 올라감');
  }
  const falling = { ...R.newVertical(), base: 1.5, y: 1.5, fallV: 3 };
  assert.equal(R.canJump(falling, 0), false);
  assert.equal(R.canJump(R.newVertical(), 0), true);
  assert.equal(R.canJump({ ...R.newVertical(), jumpTime: .3 }, 0), false);
});

check('일반 점프는 기존과 같은 포물선(jumpHeight)이고, 높은 지면 위로 착지하면 그 높이에서 멈춘다', () => {
  for (const dt of [.008, .016, .05]) {
    let v = R.startJump(R.newVertical()), t = v.jumpTime;
    while (v.jumpTime > 0) {
      v = R.advanceVertical(v, dt, 0);
      assert(near(v.y, R.jumpHeight(v.jumpTime), 1e-9), `dt ${dt}: 기존 jumpHeight와 다름`);
    }
    assert.equal(v.y, 0);
  }
  let v = R.startJump(R.newVertical()), landedAt = null;      // 지지 높이 1.0의 플랫폼에 올라서는 점프
  for (let i = 0; i < 200 && v.jumpTime > 0; i++) { v = R.advanceVertical(v, .016, 1.0); if (v.landed) landedAt = v.y; assert(v.y >= 1.0 - 1e-9); }
  assert.equal(landedAt, 1.0); assert.equal(v.base, 1.0);
});

check('점프대: 속도와 상관없이 거리 기준으로 같은 포물선을 그리고 출발 지면으로 착지한다', () => {
  for (const speedNow of [15, baseSpeed(1), baseSpeed(4), R.MAX_RUN_SPEED]) {
    const dur = R.padDuration(speedNow);
    assert(dur >= PAD.minDuration && dur <= PAD.maxDuration);
    if (speedNow >= PAD.arcLength / PAD.maxDuration && speedNow <= PAD.arcLength / PAD.minDuration) assert(near(dur * speedNow, PAD.arcLength, 1e-6), '비행 거리가 arcLength');
    let v = R.padJump(R.newVertical(), speedNow), peak = 0, time = 0;
    while (v.jumpTime > 0) { v = R.advanceVertical(v, .004, 0); peak = Math.max(peak, v.y); time += .004; }
    assert(near(peak, PAD.peak, .05) && Math.abs(time - dur) < .01 && v.y === 0);
  }
});

// ---------------------------------------------------------------- 판정: 점프대, 공중 코인, 층
const still = (y = 0) => ({ laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .0001, y0: y, y1: y });
const run = (item, motion, zb = -2, za = 9) => R.sweepItem(item, zb, za, motion).outcome;

check('점프대 판정: 지면에서 같은 레인이면 한 번만 발동하고, 점프 중이거나 옆 레인이면 발동하지 않는다', () => {
  assert.equal(run({ type: 'pad', kind: 'pad', lane: 0, done: false }, still(0)), 'launch');
  assert.equal(run({ type: 'pad', kind: 'pad', lane: 0, done: false }, still(1.2)), 'miss');
  assert.equal(run({ type: 'pad', kind: 'pad', lane: 0, done: false }, { ...still(0), laneX0: PAD.halfWidth, laneX1: PAD.halfWidth }), 'miss');
  assert.equal(run({ type: 'pad', kind: 'pad', lane: 0, done: false }, { ...still(0), laneX0: PAD.halfWidth - .01, laneX1: PAD.halfWidth - .01 }), 'launch');
  const pad = { type: 'pad', kind: 'pad', lane: 0, done: false };
  assert.equal(run(pad, still(0)), 'launch'); assert.equal(run(pad, still(0)), 'none', '같은 점프대가 두 번 발동하지 않는다');
  for (const dt of [.008, .05]) for (const v of [15, 42.7]) {            // 프레임 크기와 상관없이 누락 없이 1회
    const item = { type: 'pad', kind: 'pad', lane: 0, done: false }; let z = -40, outcomes = [];
    while (z < 14) { const b = z; z += v * dt; const o = R.sweepItem(item, b, z, { ...still(0), dt }).outcome; if (o !== 'none') outcomes.push(o); }
    assert.deepEqual(outcomes, ['launch']);
  }
});

check('공중 코인: 발 높이 차이 1.3 미만이면 획득, 지상 코인(기존)은 규칙 그대로', () => {
  const air = (baseY) => ({ type: 'coin', lane: 0, done: false, baseY, air: true });
  assert.equal(run(air(2.2), still(2.2)), 'collect');
  assert.equal(run(air(2.2), still(2.2 + 1.29)), 'collect');
  assert.equal(run(air(2.2), still(2.2 + 1.31)), 'miss');
  assert.equal(run(air(2.2), still(2.2 - 1.29)), 'collect');
  assert.equal(run(air(2.2), still(0)), 'miss', '지상에서는 데크 위 코인을 먹을 수 없다');
  assert.equal(run(air(2.2), { ...still(2.2), laneX0: R.NEAR_DISTANCE, laneX1: R.NEAR_DISTANCE }), 'miss');
  assert.equal(run({ type: 'coin', lane: 0, done: false }, still(1.64)), 'collect');     // 기존 규칙
  assert.equal(run({ type: 'coin', lane: 0, done: false }, still(1.65)), 'miss');
  assert.equal(run({ type: 'coin', lane: 0, done: false }, still(0)), 'collect');
});

check('층 규칙: 데크 위 장애물은 데크 높이 기준으로 판정하고, 지상의 플레이어에게는 충돌하지 않는다', () => {
  const fence = () => ({ type: 'barrier', kind: 'fence', lane: 0, done: false, baseY: DECK.height });
  assert.equal(run(fence(), still(DECK.height)), 'hit', '데크 위에서 점프하지 않으면 충돌');
  const clear = O.KIND_HITBOX.fence.clearHeight;
  assert.equal(run(fence(), still(DECK.height + clear + .01)), 'avoid');
  assert.equal(run(fence(), still(DECK.height + clear - .01)), 'hit');
  assert.equal(run(fence(), still(0)), 'avoid', '아래층(지상) 플레이어와는 겹치지 않는다');
  assert.equal(run({ type: 'barrier', kind: 'fence', lane: 0, done: false }, still(0)), 'hit', '지상 장애물(baseY 없음)은 기존대로');
  assert.equal(run({ type: 'books', kind: 'cart', lane: 0, done: false }, still(.3)), 'hit');
});

// ---------------------------------------------------------------- 줄 생성기 기능
const planRows = (year, seed, rows, opts = { features: true }) => { const p = R.createRowPlanner(R.createRng(seed), opts); return Array.from({ length: rows }, () => p.next(year)); };

check('features를 켜지 않으면 기존 줄 생성기와 완전히 같고(extras 없음), 켜면 달라진다', () => {
  for (let year = 1; year <= 4; year++) {
    const a = planRows(year, 5, 120, {}), b = planRows(year, 5, 120, { features: false });
    assert.deepEqual(a, b);
    assert(a.every(p => p.extras === undefined && p.blocked === undefined && !p.some(e => e.move)));
  }
  assert.notDeepEqual(planRows(2, 5, 200), planRows(2, 5, 200, { features: false }));
});

function analyze(plans) {
  const info = { decks: [], pads: [], movers: 0, bikes: 0, carts: 0, risk: 0, airCoins: 0 };
  plans.forEach((plan, i) => {
    for (const e of plan.extras || []) {
      if (e.type === 'deck') info.decks.push(i); if (e.type === 'pad') info.pads.push(i);
      if (e.type === 'coin' && e.air) info.airCoins++;
    }
    for (const o of plan.filter(p => p.type !== 'coin')) if (o.move) { info.movers++; if (o.kind === 'bike') info.bikes++; if (o.kind === 'cart') info.carts++; }
  });
  return info;
}

check('고가 데크 구간 규칙: 가장자리 레인, 3줄 동안 지상 경로 보장, 구간 사이 쉬는 줄, 점프로 넘는 장애물 최대 1개', () => {
  let totalDecks = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 30; seed++) {
    const plans = planRows(year, seed * 13 + year, 300), info = analyze(plans);
    totalDecks += info.decks.length;
    info.decks.forEach((i, n) => {
      if (i + 2 >= plans.length) return;      // 시퀀스 끝에서 시작한 구간은 뒤 줄이 없어 검사할 수 없다
      const deck = plans[i].extras.find(e => e.type === 'deck'), L = deck.lane, tag = `year ${year} seed ${seed} row ${i}`;
      assert(L === -1 || L === 1, `${tag} 데크는 가장자리 레인이어야 지상 경로가 끊기지 않는다`);
      assert(near(deck.z, -128 - DECK.length / 2) && deck.kind === 'deck');
      for (const k of [0, 1]) {
        const plan = plans[i + k], obstacles = plan.filter(p => p.type !== 'coin');
        assert.deepEqual(plan.blocked, [L], `${tag}+${k} 데크 레인은 지상 경로에서 막힘`);
        assert.equal(obstacles.length, 1, `${tag}+${k} 지상 장애물은 1개`);
        assert(obstacles[0].lane !== L && R.coinLaneOf(plan) !== L, `${tag}+${k}`);
      }
      assert(plans[i + 2].filter(p => p.type !== 'coin').every(o => o.lane !== L), `${tag}+2 출구 여유: 데크 레인에 장애물 없음`);
      assert.deepEqual(plans[i + 2].blocked, []);
      if (info.decks[n + 1] !== undefined) assert(info.decks[n + 1] - i >= 3 + R.FEATURE_COOLDOWN, `${tag} 구간 사이 간격`);
      const deckItems = plans[i].extras.filter(e => e.lane === L && e.type !== 'deck');
      const obstaclesOnDeck = deckItems.filter(e => e.type !== 'coin');
      assert(obstaclesOnDeck.length <= 1);
      for (const o of obstaclesOnDeck) { assert.equal(o.type, 'barrier'); assert.equal(O.KIND_HITBOX[o.kind].mode, 'jump'); assert.equal(o.baseY, DECK.height); assert(near(o.z, -128 - R.DECK_OBSTACLE_S)); }
      const coins = deckItems.filter(e => e.type === 'coin');
      assert(coins.length >= 6 && coins.every(c => c.air), `${tag} 데크 코인은 모두 공중(층) 코인`);
      const straight = coins.filter(c => c.baseY === DECK.height), arc = coins.filter(c => c.baseY > DECK.height);
      for (const c of coins) { const s = -128 - c.z; assert(s >= DECK.rampUp - 1e-9 && s <= DECK.length - DECK.rampDown + 1e-9, `${tag} 데크 코인은 평지 구간 위: s=${s}`); }
      if (obstaclesOnDeck.length) {
        const os = -128 - obstaclesOnDeck[0].z;
        assert.equal(arc.length, R.RISK_ARC.length, `${tag} 장애물 위 코인 호`);
        for (const c of straight) assert(Math.abs(-128 - c.z - os) >= R.DECK_ARC_CLEAR - 1e-9, `${tag} 장애물 근처에는 평지 코인 없음`);
        arc.forEach(c => { const dz = c.z - obstaclesOnDeck[0].z; const [, by] = R.RISK_ARC.find(([d]) => near(d, dz)); assert(near(c.baseY, DECK.height + by)); });
      } else assert.equal(arc.length, 0);
    });
    assert.deepEqual(R.verifyRowSequence(plans), { ok: true, failedRow: -1 }, `year ${year} seed ${seed}`);
    assert.deepEqual(R.verifyCoinChain(plans), { ok: true, failedRow: -1 }, `year ${year} seed ${seed}`);
  }
  assert(totalDecks > 100, `데크 구간이 충분히 나와야 함: ${totalDecks}`);
});

check('점프대 구간 규칙: 점프대 레인은 비어 있는 레인, 공중 코인은 포물선 위, 다음 줄도 그 레인이 비어 있다', () => {
  let totalPads = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 30; seed++) {
    const plans = planRows(year, seed * 29 + year, 300), info = analyze(plans);
    totalPads += info.pads.length;
    info.pads.forEach(i => {
      if (i + 1 >= plans.length) return;
      const pad = plans[i].extras.find(e => e.type === 'pad'), tag = `year ${year} seed ${seed} row ${i}`;
      const obstacles = plans[i].filter(p => p.type !== 'coin');
      assert.equal(obstacles.length, 1, `${tag} 점프대 줄은 장애물 1개`);
      assert(pad.lane !== obstacles[0].lane && pad.lane !== R.coinLaneOf(plans[i]), `${tag} 점프대 레인은 세 번째 레인`);
      assert(plans[i + 1].filter(p => p.type !== 'coin').every(o => o.lane !== pad.lane), `${tag} 다음 줄에서 점프대 레인이 비어 있어야 공중 경로가 안전`);
      const arc = plans[i].extras.filter(e => e.type === 'coin' && e.air && e.lane === pad.lane);
      assert.equal(arc.length, R.PAD_COIN_COUNT);
      for (const c of arc) { const s = -128 - c.z; assert(near(c.baseY, PAD.peak * Math.sin(Math.PI * s / PAD.arcLength), .002) && s > 0 && s < PAD.arcLength, `${tag} 코인 호`); }
    });
  }
  assert(totalPads > 100, `점프대 구간이 충분히 나와야 함: ${totalPads}`);
});

check('위험 코인과 이동 장애물 규칙: 점프·슬라이딩 장애물 레인에 코인, 이동은 단일 장애물 줄에서만, 자전거는 반대편 가장자리에서', () => {
  let bikes = 0, carts = 0, arcs = 0, unders = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 25; seed++) {
    const plans = planRows(year, seed * 7 + year, 300);
    plans.forEach((plan, i) => {
      const obstacles = plan.filter(p => p.type !== 'coin'), coin = R.coinLaneOf(plan), special = plan.extras.some(e => e.type === 'deck' || e.type === 'pad');
      for (const o of obstacles) {
        const mine = plan.extras.filter(e => e.type === 'coin' && e.lane === o.lane && !special);
        if (o.type === 'barrier') { const n = plan.extras.filter(e => e.type === 'coin' && e.lane === o.lane && e.air && !(plan.blocked || []).includes(e.lane)).length; if (n >= R.RISK_ARC.length && !special) arcs++; }
        if (o.type === 'gate') unders += mine.length >= R.RISK_UNDER.length ? 1 : 0;
        if (o.move) {
          assert.equal(obstacles.length, 1, '이동 장애물은 단일 장애물 줄에서만');
          assert(!plan.extras.some(e => e.type === 'deck' || e.type === 'pad') && !(plan.blocked || []).length, '특수 구간 줄에서는 이동 장애물 금지');
          if (o.kind === 'bike') {
            bikes++; assert(Math.abs(Math.abs(o.move.x0) - R.BIKE_EDGE_X) < 1e-9);
            if (o.lane !== 0) assert(Math.sign(o.move.x0) === -Math.sign(R.laneToX(o.lane)), '반대편 가장자리에서 가로질러 온다');
            assert.equal(o.move.z0, R.BIKE_MOVE_Z0); assert.equal(o.move.z1, R.BIKE_MOVE_Z1);
          } else {
            carts++; assert.equal(o.kind, 'cart'); assert(year >= 2);
            const from = Math.round(o.move.x0 / R.LANE_WIDTH);
            assert(Math.abs(from - o.lane) === 1 && from !== coin && o.lane !== coin && near(o.move.x0, R.laneToX(from)), '카트는 코인 레인을 건드리지 않고 인접 레인에서 옮겨 온다');
            assert.equal(o.move.z0, R.CART_MOVE_Z0); assert.equal(o.move.z1, R.CART_MOVE_Z1);
          }
          // 이동은 접촉 구간보다 충분히 앞에서 끝난다 (최고 속도에서 최소 .3초)
          const [enter] = R.contactWindowForDepth(O.KIND_HITBOX[o.kind].depth);
          assert((enter - o.move.z1) / R.MAX_RUN_SPEED >= .3, `${o.kind} 이동 종료 후 피할 시간 ${((enter - o.move.z1) / R.MAX_RUN_SPEED).toFixed(2)}초`);
        }
      }
    });
  }
  assert(bikes > 50 && carts > 20, `이동 장애물이 나와야 함: 자전거 ${bikes}, 카트 ${carts}`);
  assert(arcs > 100 && unders > 50, `위험 코인이 나와야 함: 호 ${arcs}, 아래 ${unders}`);
});

check('이동 장애물 경로: 시작·끝 위치, 부드러운 가속, 바퀴 회전량이 이동 거리와 일치', () => {
  const move = { x0: -4, z0: -30, z1: -12, wheelR: .4 }, x1 = 2.72;
  assert.equal(R.moverX(move, x1, -128), -4); assert.equal(R.moverX(move, x1, -30), -4); assert.equal(R.moverX(move, x1, -12), x1); assert.equal(R.moverX(move, x1, 4), x1);
  let prev = -4, total = 0;
  for (let z = -30; z <= -12; z += .25) { const x = R.moverX(move, x1, z); assert(x >= prev - 1e-12, '한 방향으로만 이동'); total += x - prev; prev = x; }
  assert(near(total, x1 + 4, 1e-9));
  assert(Math.abs(R.moverX(move, x1, -29.9) - -4) < .01 && Math.abs(R.moverX(move, x1, -12.1) - x1) < .01, '양 끝에서 부드럽게 시작·정지');
  let spin = 0; for (let i = 0; i < 100; i++) spin += R.wheelDelta((x1 + 4) / 100, move.wheelR);
  assert(near(spin, -(x1 + 4) / move.wheelR, 1e-9), '굴러간 거리 / 반지름');
  assert.equal(R.wheelDelta(-1, .4), R.wheelDelta(1, .4), '방향과 상관없이 모델 기준 같은 부호(그룹을 뒤집어 처리)');
});

// ---------------------------------------------------------------- 통합 시뮬레이션
// 계획(plans)을 줄 간격대로 늘어놓고, game.js simulate()와 같은 순서(아이템 이동 → 수직 → 판정)로 진행한다.
function playPlans({ plans, year, v, dt, laneStart = 0, controller = () => ({}), seconds = 16, noRowsBefore = 0 }) {
  const S = R.rowSpacing(year), items = [];
  plans.forEach((plan, k) => { for (const e of [...plan, ...(plan.extras || [])]) items.push({ ...e, z: e.z - k * S, done: false }); });
  let vs = R.newVertical(), lane = laneStart, laneX = R.laneToX(lane), slideTime = 0;
  const log = { hits: 0, deckHits: 0, collects: 0, misses: 0, avoids: 0, launches: 0, maxY: 0, coinsByKind: { air: 0, ground: 0 }, finalY: 0, time: 0, hitKinds: [] };
  for (let t = 0; t < seconds; t += dt) {
    const decks = () => items.filter(i => i.type === 'deck').map(i => ({ lane: i.lane, z: i.z }));
    const act = controller({ t, items, vs, lane, laneX, v }) || {};
    if (act.lane !== undefined && act.lane !== lane && R.canEnterLane(act.lane, vs.y, R.PLAYER_Z, decks())) lane = act.lane;
    if (act.jump && R.canJump(vs, R.supportHeight(laneX, R.PLAYER_Z, decks()))) { vs = R.startJump(vs); slideTime = 0; }
    if (act.slide && R.canJump(vs, R.supportHeight(laneX, R.PLAYER_Z, decks()))) slideTime = R.SLIDE_DURATION;
    for (const it of items) { it.zPrev = it.z; it.z += v * dt; }
    const laneXNext = laneX + (R.laneToX(lane) - laneX) * (1 - Math.exp(-R.LANE_DAMP * dt));
    const support = R.supportHeight(laneXNext, R.PLAYER_Z, decks()), y0 = vs.y, st0 = slideTime;
    vs = R.advanceVertical(vs, dt, support); slideTime = Math.max(0, slideTime - dt);
    log.maxY = Math.max(log.maxY, vs.y);
    const motion = { laneX0: laneX, laneX1: laneXNext, jumpTime: 0, slideTime: st0, dt, y0, y1: vs.y };
    for (const it of items) {
      if (it.type === 'deck') continue;
      const r = R.sweepItem(it, it.zPrev, it.z, motion).outcome;
      if (r === 'hit') { log.hits++; if (it.baseY) log.deckHits++; log.hitKinds.push(it.kind || it.type); } else if (r === 'collect') { log.collects++; log.coinsByKind[it.air ? 'air' : 'ground']++; }
      else if (r === 'avoid') log.avoids++; else if (r === 'miss' && it.type === 'coin') log.misses++;
      else if (r === 'launch') { vs = R.padJump(vs, v); slideTime = 0; log.launches++; }
    }
    laneX = laneXNext; log.time = t;
  }
  log.finalY = vs.y;
  return log;
}

// 강제로 특정 특수 구간이 나오게 한 계획 몇 줄
// (구간 뒤의 일반 줄은 제외한다: 착지 후 같은 레인에 있으면 일반 장애물에 부딪힐 수 있고, 그건 플레이어가 피해야 하는 정상 상황이다)
function featurePlans(feature, year, seed, rows = 4) {
  const p = R.createRowPlanner(R.createRng(seed), { features: true });
  p.force(feature);
  return Array.from({ length: rows }, () => p.next(year));
}

check('점프대 통합: 점프대를 밟으면 자동으로 높이 날고, 공중 코인을 대부분 모으며, 같은 레인에서 안전하게 착지한다', () => {
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 6; seed++) for (const v of SPEEDS(year)) for (const dt of [.016, .05]) {
    const plans = featurePlans('pad', year, seed * 11 + year, 2), padLane = plans[0].extras.find(e => e.type === 'pad').lane;
    const log = playPlans({ plans, year, v, dt, laneStart: padLane });
    const tag = `year ${year} seed ${seed} v=${v.toFixed(1)} dt=${dt}`;
    assert.equal(log.launches, 1, `${tag} 점프대 발동`);
    assert(log.maxY > PAD.peak - .3 && log.maxY < PAD.peak + .3, `${tag} 최고 높이 ${log.maxY}`);
    assert(log.coinsByKind.air >= R.PAD_COIN_COUNT - 1, `${tag} 공중 코인 ${log.coinsByKind.air}/${R.PAD_COIN_COUNT}`);
    assert.equal(log.hits, 0, `${tag} 충돌 ${log.hitKinds}`);
    assert.equal(log.finalY, 0, `${tag} 지상 착지`);
  }
});

check('점프대를 피해 코인 레인만 따라가면 점프대는 발동하지 않는다 (선택 가능)', () => {
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 6; seed++) {
    const plans = featurePlans('pad', year, seed * 5 + year, 1), coin = R.coinLaneOf(plans[0]);   // 한 줄만: 같은 레인에 계속 머물면 다음 줄 장애물과 부딪힐 수 있다
    const log = playPlans({ plans, year, v: baseSpeed(year), dt: .016, laneStart: coin });
    assert.equal(log.launches, 0); assert.equal(log.hits, 0); assert.equal(log.maxY, 0);
  }
});

check('고가 데크 통합: 경사로로 올라 데크 코인을 모으고 장애물을 점프로 넘은 뒤 지상으로 복귀한다', () => {
  let withObstacle = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 12; seed++) for (const v of SPEEDS(year)) for (const dt of [.016, .05]) {
    const plans = featurePlans('deck', year, seed * 17 + year, 3), deck = plans[0].extras.find(e => e.type === 'deck'), L = deck.lane;
    const obstacle = plans[0].extras.find(e => e.type === 'barrier');
    if (obstacle) withObstacle++;
    const jumper = ({ items }) => {                         // 장애물이 접촉 구간에 들어오기 직전(점프 .45초 전)에 점프
      const o = items.find(i => i.type === 'barrier' && i.baseY === DECK.height);
      return o && !o.pressed && o.z >= R.PLAYER_Z - v * .45 ? (o.pressed = true, { jump: true }) : {};
    };
    const log = playPlans({ plans, year, v, dt, laneStart: L, controller: jumper, seconds: 20 });
    const tag = `year ${year} seed ${seed} v=${v.toFixed(1)} dt=${dt}`;
    assert(log.maxY >= DECK.height - 1e-6, `${tag} 데크 높이 도달 ${log.maxY}`);
    assert.equal(log.hits, 0, `${tag} 충돌 ${log.hitKinds}`);
    const deckCoins = plans[0].extras.filter(e => e.type === 'coin' && e.lane === L && e.baseY >= DECK.height).length;
    // 기준 속도에서는 85% 이상, 가속(1.28배)에서는 점프 한 번에 40m를 날아 평지 코인 일부가 공중 높이를 벗어나므로 60% 이상
    const needed = Math.floor(deckCoins * (v > baseSpeed(year) * 1.2 ? .6 : .85));
    assert(log.coinsByKind.air >= needed, `${tag} 데크 코인 ${log.coinsByKind.air}/${deckCoins} (필요 ${needed})`);
    assert.equal(log.finalY, 0, `${tag} 지상 복귀`);
  }
  assert(withObstacle > 20, '데크 장애물이 있는 경우도 검증해야 함');
});

check('데크 장애물은 점프하지 않으면 충돌하고, 데크 옆으로 내려가면 피할 수 있다', () => {
  let tried = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 30; seed++) {
    const plans = featurePlans('deck', year, seed * 19 + year, 3), L = plans[0].extras.find(e => e.type === 'deck').lane;
    if (!plans[0].extras.some(e => e.type === 'barrier')) continue;
    tried++;
    const v = baseSpeed(year), noJump = playPlans({ plans, year, v, dt: .016, laneStart: L, seconds: 20 });
    assert(noJump.deckHits >= 1, `year ${year} seed ${seed}: 점프하지 않으면 데크 장애물에 부딪혀야 함`);
    // 장애물이 가까워지면(약 .6초 전) 데크 옆 지상 레인(0)으로 내려간다: 데크 위 장애물은 아래층 플레이어와 겹치지 않는다
    const drop = ({ items }) => { const o = items.find(i => i.type === 'barrier' && i.baseY === DECK.height); return o && o.z > R.PLAYER_Z - v * .6 ? { lane: 0 } : {}; };
    const dropped = playPlans({ plans, year, v, dt: .016, laneStart: L, controller: drop, seconds: 20 });
    assert.equal(dropped.deckHits, 0, `year ${year} seed ${seed}: 데크 옆으로 내려가면 데크 장애물은 피한다`);
    assert.equal(dropped.finalY, 0, '내려온 뒤 지상');
  }
  assert(tried > 15, `데크 장애물이 있는 경우가 충분해야 함: ${tried}`);
});

check('지상 경로 봇(코인 레인만 따라감)은 데크·점프대·이동 장애물·위험 코인이 섞인 줄에서도 충돌하지 않는다', () => {
  let launches = 0, specials = 0;
  for (let year = 1; year <= 4; year++) for (const v of SPEEDS(year)) for (const dt of [.016, .05]) for (const seed of [1, 2, 3]) {
    const plans = planRows(year, seed * 61 + year, 40);
    specials += plans.filter(p => (p.extras || []).some(e => e.type === 'deck' || e.type === 'pad')).length;
    const S = R.rowSpacing(year), items = [];
    plans.forEach((plan, k) => { for (const e of [...plan, ...(plan.extras || [])]) items.push({ ...e, z: e.z - k * S, done: false, row: k }); });
    let vs = R.newVertical(), lane = 0, laneX = 0, lastMove = -9, hits = 0, t = 0;
    const hitKinds = [];
    const coinExit = R.contactWindow('coin')[1];
    const rowCoins = plans.map((plan, k) => items.filter(i => i.row === k && i.type === 'coin' && i.lane === R.coinLaneOf(plan) && !i.air && !i.baseY));
    while (t < 22) {
      const decks = items.filter(i => i.type === 'deck').map(i => ({ lane: i.lane, z: i.z }));
      const current = plans.findIndex((p, k) => rowCoins[k].some(c => c.z <= coinExit));
      if (current >= 0) { const goal = R.coinLaneOf(plans[current]); if (goal !== lane && t - lastMove >= R.LANE_STEP_TIME && R.canEnterLane(lane + Math.sign(goal - lane), vs.y, R.PLAYER_Z, decks)) { lane += Math.sign(goal - lane); lastMove = t; } }
      for (const it of items) { it.zPrev = it.z; it.z += v * dt; }
      const laneXNext = laneX + (R.laneToX(lane) - laneX) * (1 - Math.exp(-R.LANE_DAMP * dt));
      const support = R.supportHeight(laneXNext, R.PLAYER_Z, decks), y0 = vs.y;
      vs = R.advanceVertical(vs, dt, support);
      const motion = { laneX0: laneX, laneX1: laneXNext, jumpTime: 0, slideTime: 0, dt, y0, y1: vs.y };
      for (const it of items) { if (it.type === 'deck') continue; const r = R.sweepItem(it, it.zPrev, it.z, motion).outcome; if (r === 'hit') { hits++; hitKinds.push(`${it.kind || it.type}@row${it.row}`); } else if (r === 'launch') { launches++; vs = R.padJump(vs, v); } }
      laneX = laneXNext; t += dt;
    }
    assert.equal(hits, 0, `충돌 year ${year} v=${v.toFixed(1)} dt=${dt} seed ${seed}: ${hitKinds}`);
  }
  assert(specials > 20, '특수 구간이 섞여 있어야 의미가 있음');
  assert.equal(launches, 0, '지상 경로 봇은 점프대를 밟지 않는다');
});

check('모델: 점프대와 데크 지오메트리가 합쳐지고, 쐐기 경계가 모델 계산값과 일치하며, 바퀴는 별도 메시로 회전한다', () => {
  for (const kind of ['pad', 'deck']) {
    const baked = P.bakeKind(kind), m = O.SPECIAL_MODEL[kind];
    assert(baked.solid && baked.solid.attributes.color.count === baked.solid.attributes.position.count);
    const b = baked.solid.boundingBox, g = baked.glow?.boundingBox;
    for (const [i, key] of ['x', 'y', 'z'].entries()) {
      const lo = [m.minX, m.y0, m.minZ][i], hi = [m.maxX, m.y1, m.maxZ][i];
      const min = Math.min(b.min[key], g ? g.min[key] : Infinity), max = Math.max(b.max[key], g ? g.max[key] : -Infinity);
      assert(min >= lo - 1e-6 && max <= hi + 1e-6 && (max - min) >= (hi - lo) * .95 - 1e-6, `${kind} 축 ${key}`);
    }
  }
  assert(near(O.SPECIAL_MODEL.pad.y1, PAD.height, .08) && near(O.SPECIAL_MODEL.pad.depth, PAD.depth, .01) && O.SPECIAL_MODEL.pad.halfWidth < 1.1);
  const ctx = { fillRect() {}, fillText() {}, measureText: () => ({ width: 100 }) };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const bike = P.buildProp('bike'), cart = P.buildProp('cart'), deck = P.buildProp('deck'), pad = P.buildProp('pad');
  assert.equal(bike.userData.wheels.length, 2); assert.equal(cart.userData.wheels.length, 4); assert.equal(bike.userData.wheelRadius, .4);
  assert(deck.children.length <= 2 && pad.children.length <= 2, '구조물은 메시 1~2개');
  assert.equal(bike.userData.wheels[0].geometry, P.buildProp('bike').userData.wheels[0].geometry, '바퀴 지오메트리 공유');
  const geo = bike.userData.wheels[0].geometry; geo.computeBoundingBox();
  assert(near(geo.boundingBox.max.y, .36 * 1.11, .03), '바퀴는 원점 기준(타이어 반지름 약 .4)');
  delete globalThis.document;
});

check('runner.js 연결: 수직 이동·점프대·데크·이동 장애물·카메라 추종, 금지 파일은 수정하지 않음', () => {
  const game = src('dist/runner.js');
  for (const needle of ['advanceVertical(vs,dt,support)', 'padJump(vs,runSpeed)', 'canEnterLane(target,vs.y,PLAYER_Z,deckList())', 'createRowPlanner(Math.random,{features:true})', 'supportHeight(laneXNext,PLAYER_Z,decks)', 'moverX(it.move', 'wheelDelta(dx,it.move.wheelR)', "if(it.type==='deck')continue", 'camBase+.6*vs.y', 'y0,y1:vs.y', 'forceFeature:name=>rowPlanner.force(name)', 'vs=newVertical();deckRun=false;', 'it.baseY||0', 'removeZ:type===\'deck\''])
    assert(game.includes(needle), `game.js에 ${needle} 없음`);
  for (const old of ['jumpHeight(jumpTime)', 'tryJump(', 'trySlide(']) assert(!game.includes(old), `옛 수직 처리 ${old} 잔존`);
  for (const file of ['dist/core.js', 'dist/scenarios.js', 'dist/index.html', 'dist/style.css', 'package.json']) assert(!/advanceVertical|supportHeight|padJump|features/.test(src(file)), `${file}은 수정하지 않는다`);
  assert(src('dist/debug.js').includes('force: forceFeature'));
});

console.log(`${checks} feature checks passed.`);
