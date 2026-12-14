import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as O from '../dist/obstacles.js';
import * as R from '../dist/runner-rules.js';
import * as P from '../dist/props.js';
import { createObjectPool } from '../dist/pool.js';
import { speed } from '../dist/core.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const src = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const KINDS = O.KIND_NAMES, NEW_KINDS = ['scooter', 'cart', 'bike', 'banner', 'barricade', 'bookpile'], LEGACY = [];
const DETAILED_KINDS = ['scooter', 'cart', 'bike', 'banner'];
const baseSpeed = year => speed({ year, fatigue: 0, slow: 0, boost: 0 });
const SPEEDS = [baseSpeed(1) * .6, baseSpeed(1), baseSpeed(4), R.MAX_RUN_SPEED], DTS = [.008, .016, .033, .05];

check('3차선 현수막은 모든 레인을 점유하고 슬라이딩 시간창에서만 회피된다', () => {
  const make = () => ({ type: 'gate', kind: 'banner', lane: 0, occupiedLanes: [-1, 0, 1], done: false });
  const base = { laneX0: 0, laneX1: 0, jumpTime: 0, dt: .016, y0: 0, y1: 0 };
  assert.equal(R.sweepItem(make(), -2, 8, { ...base, slideTime: 0 }).outcome, 'hit');
  assert.equal(R.sweepItem(make(), -2, 8, { ...base, slideTime: R.SLIDE_DURATION }).outcome, 'avoid');
  assert.equal(R.sweepItem(make(), -2, 8, { ...base, slideTime: 0, jumpTime: R.JUMP_DURATION, y0: 0, y1: R.JUMP_HEIGHT }).outcome, 'hit');
});

check('확정 장애물 6종의 type·판정 방식이 맞다', () => {
  assert.deepEqual([...KINDS].sort(), [...NEW_KINDS, ...LEGACY].sort());
  const expected = { scooter: ['books', 'dodge'], barricade: ['barrier', 'jump'], banner: ['gate', 'slide'], bike: ['books', 'dodge'], cart: ['books', 'dodge'], bookpile: ['books', 'dodge'] };
  for (const [kind, [type, mode]] of Object.entries(expected)) {
    assert.equal(O.KIND_DEFS[kind].type, type, kind);
    assert.equal(O.KIND_HITBOX[kind].mode, mode, kind);
    assert(O.KIND_DEFS[kind].label.length > 0);
  }
  assert.deepEqual(O.LEGACY_KIND, { barrier: 'barricade', gate: 'banner', books: 'bookpile' });
  for (const t of ['barrier', 'gate', 'books']) assert(O.KINDS_BY_TYPE[t].length >= 1, `${t} 분류에는 최종 장애물이 있다`);
});

check('부품 목록: 값이 유효하고 부품 수가 예산 안에 있다', () => {
  for (const kind of KINDS) {
    const parts = O.KIND_DEFS[kind].parts;
    const minimum = DETAILED_KINDS.includes(kind) ? 12 : 4;
    assert(parts.length >= minimum && parts.length <= 80, `${kind} 부품 ${parts.length}개`);
    for (const p of parts) {
      assert(['box', 'cylinder', 'cone', 'sphere', 'torus'].includes(p.shape), kind);
      assert([...p.p, ...p.s, ...p.r].every(Number.isFinite), kind);
      assert(p.s.every(v => v > 0), `${kind} 크기는 양수`);
      assert(Number.isInteger(p.c) && p.c >= 0 && p.c <= 0xffffff, kind);
      if (p.shape === 'torus') assert(p.tr > 0 && p.tr < .5);
    }
  }
});

check('모델 경계 제약: 점프형은 낮고, 슬라이딩형은 통로가 있고 높으며, 좌우 이동형은 점프로 못 넘을 만큼 높다', () => {
  for (const kind of KINDS) {
    const m = O.KIND_MODEL[kind], h = O.KIND_HITBOX[kind];
    assert(m.y0 >= -1e-9 && m.y0 < .1, `${kind} 바닥에 붙어 있어야 함`);
    assert(m.halfWidth >= .25 && m.halfWidth <= 1.4, `${kind} 반폭 ${m.halfWidth}`);
    assert(h.halfWidth <= 1.6, `${kind} 판정 반폭 ${h.halfWidth}: 옆 레인 중심(2.72)과 충분히 떨어져야 함`);
    assert(m.depth >= .35 && m.depth <= 2.8, `${kind} 깊이 ${m.depth}`);
    if (h.mode === 'jump') assert(m.y1 >= .9 && m.y1 <= 1.55, `${kind} 점프 가능한 높이 ${m.y1}`);
    if (h.mode === 'slide') {
      assert(m.underY >= O.PLAYER_SLIDE_TOP + .15, `${kind} 통로 ${m.underY}가 슬라이딩 자세(${O.PLAYER_SLIDE_TOP.toFixed(2)})보다 충분히 높아야 함`);
      assert(m.y1 >= 3.0, `${kind} 점프로 넘을 수 없는 높이`);
    }
    if (h.mode === 'dodge') assert(m.y1 >= 1.1, `${kind} 좌우 이동 장애물 높이 ${m.y1}`);
  }
});

check('히트박스는 모델 경계에서 정해진 공식으로 계산된다', () => {
  for (const kind of KINDS) {
    const m = O.KIND_MODEL[kind], h = O.KIND_HITBOX[kind];
    assert(near(h.halfWidth, m.halfWidth + .54 - .35), `${kind} 반폭`);
    assert(near(h.depth, m.depth), `${kind} 깊이`);
    if (h.mode === 'jump') assert(near(h.clearHeight, m.y1 - .05 - .08), `${kind} clearHeight`);
    else assert.equal(h.clearHeight, undefined, `${kind}에는 clearHeight 없음`);
    if (h.mode === 'slide') { assert.equal(h.slideMax, .25); assert(near(h.underY, m.underY)); } else assert.equal(h.slideMax, undefined);
  }
  // 대표값 고정 (모델을 바꾸면 이 값과 문서를 함께 갱신)
  assert(near(O.KIND_MODEL.bike.y1, 2.31) && near(O.KIND_MODEL.scooter.y1, 2.442) && near(O.KIND_MODEL.cart.y1, 1.2));
  assert(near(O.KIND_MODEL.banner.underY, 1.57));
});

check('시각 겹침 허용치: 몸이 모델과 겹쳐 보이는 정도가 모든 종류에서 일정 범위 이내', () => {
  for (const kind of KINDS) {
    const m = O.KIND_MODEL[kind], h = O.KIND_HITBOX[kind];
    const lateralOverlap = m.halfWidth + O.PLAYER_VISUAL_HALF_WIDTH - h.halfWidth;   // 판정 밖인데 시각적으로 겹치는 폭
    assert(near(lateralOverlap, .35), `${kind} 좌우 ${lateralOverlap}`);
    if (h.mode === 'jump') assert(near(m.y1 - (h.clearHeight + O.PLAYER_FOOT_OFFSET), .08), `${kind} 세로`);   // 발 바닥이 윗면과 겹치는 높이
  }
});

check('점프 장애물을 넘을 수 있는 시간 여유(발 높이가 clearHeight를 넘는 시간)가 충분하다', () => {
  for (const kind of KINDS.filter(k => O.KIND_HITBOX[k].mode === 'jump')) {
    const c = O.KIND_HITBOX[kind].clearHeight;
    const seconds = R.JUMP_DURATION * (Math.PI - 2 * Math.asin(c / R.JUMP_HEIGHT)) / Math.PI;
    assert(seconds >= .5, `${kind} 점프 유효 시간 ${seconds.toFixed(3)}초`);
  }
});

// 플레이어 위치는 고정하고 아이템이 프레임 단위로 접근하는 과정을 game.js와 같은 순서로 재현한다.
function approach({ kind, lane = 0, v, dt, phase = 0, laneX = 0, jumpElapsed = null, slideElapsed = null }) {
  const hb = O.KIND_HITBOX[kind], [enter] = R.contactWindowForDepth(hb.depth);
  const z0 = -40 - phase * v * dt, tc = (enter - z0) / v;
  const item = { type: O.KIND_DEFS[kind].type, kind, lane, done: false };
  let z = z0, t = 0, jumpTime = 0, slideTime = 0, jumped = false, slid = false;
  const outcomes = [];
  while (z < 14) {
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

check('장애물별 회피 조건: 아무것도 안 하면 충돌, 옆 레인은 회피, 맞는 동작만 통과 (모든 속도·프레임)', () => {
  for (const kind of KINDS) {
    const mode = O.KIND_HITBOX[kind].mode;
    for (const v of SPEEDS) for (const dt of DTS) for (const phase of [0, .5]) {
      const tag = `${kind} v=${v.toFixed(1)} dt=${dt}`;
      assert.deepEqual(approach({ kind, v, dt, phase }), ['hit'], `${tag} 무동작`);
      assert.deepEqual(approach({ kind, v, dt, phase, laneX: R.laneToX(1) }), ['avoid'], `${tag} 옆 레인`);
      assert.deepEqual(approach({ kind, v, dt, phase, laneX: R.laneToX(-1) }), ['avoid'], `${tag} 반대 옆 레인`);
      const jump = approach({ kind, v, dt, phase, jumpElapsed: .45 }), slide = approach({ kind, v, dt, phase, slideElapsed: .5 });
      assert.deepEqual(jump, [mode === 'jump' ? 'avoid' : 'hit'], `${tag} 점프`);
      assert.deepEqual(slide, [mode === 'slide' ? 'avoid' : 'hit'], `${tag} 슬라이딩`);
      if (mode === 'jump') for (const e of [0, .95]) assert.deepEqual(approach({ kind, v, dt, phase, jumpElapsed: e }), ['hit'], `${tag} 점프 시점 ${e}`);
      if (mode === 'slide') assert.deepEqual(approach({ kind, v, dt, phase, slideElapsed: 1.1 }), ['hit'], `${tag} 슬라이딩 만료`);
    }
  }
});

check('판정 경계값: 좌우(halfWidth)와 점프 높이(clearHeight)', () => {
  const still = { jumpTime: 0, slideTime: 0, dt: .0001 };
  const heightToJumpTime = h => R.JUMP_DURATION * Math.asin(h / R.JUMP_HEIGHT) / Math.PI;
  const sweep = (kind, motion) => R.sweepItem({ type: O.KIND_DEFS[kind].type, kind, lane: 0, done: false }, 2, 7, motion).outcome;
  for (const kind of KINDS) {
    const hb = O.KIND_HITBOX[kind];
    assert.equal(sweep(kind, { ...still, laneX0: hb.halfWidth - .001, laneX1: hb.halfWidth - .001 }), 'hit', `${kind} 반폭 안쪽`);
    assert.equal(sweep(kind, { ...still, laneX0: hb.halfWidth, laneX1: hb.halfWidth }), 'avoid', `${kind} 반폭 경계`);
    if (hb.mode === 'jump') {
      assert.equal(sweep(kind, { ...still, laneX0: 0, laneX1: 0, jumpTime: heightToJumpTime(hb.clearHeight + .002) }), 'avoid', `${kind} clearHeight 바로 위`);
      assert.equal(sweep(kind, { ...still, laneX0: 0, laneX1: 0, jumpTime: heightToJumpTime(hb.clearHeight - .002) }), 'hit', `${kind} clearHeight 바로 아래`);
    }
    if (hb.mode === 'slide') {
      assert.equal(sweep(kind, { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: .5, dt: .0001 }), 'avoid');
      assert.equal(sweep(kind, { laneX0: 0, laneX1: 0, jumpTime: heightToJumpTime(hb.slideMax + .01), slideTime: .5, dt: .0001 }), 'hit', `${kind} 공중에서는 슬라이딩 불인정`);
    }
  }
});

check('프레임을 크게 건너뛰어도 kind별 판정이 누락되거나 중복되지 않는다', () => {
  for (const kind of KINDS) {
    const item = () => ({ type: O.KIND_DEFS[kind].type, kind, lane: 0, done: false });
    const still = { laneX0: 0, laneX1: 0, jumpTime: 0, slideTime: 0, dt: .05 };
    assert.equal(R.sweepItem(item(), 1, 9, still).outcome, 'hit', `${kind} 8m를 한 프레임에`);
    assert.equal(R.sweepItem(item(), 6, 7, still).outcome, 'hit', `${kind} 접촉 구간을 지난 상태로 처음 관측`);
    const it = item();
    assert.equal(R.sweepItem(it, 1, 9, still).outcome, 'hit');
    assert.equal(R.sweepItem(it, 9, 11, still).outcome, 'none', `${kind} 중복 판정 방지`);
    assert.equal(R.sweepItem(item(), 1, 9, { ...still, laneX0: 0, laneX1: .4 }).outcome, 'hit', `${kind} 접근 시점에는 아직 같은 레인`);
  }
});

check('kind가 없는 아이템은 기존 type 기반 판정을 그대로 사용 (기존 수치 보존)', () => {
  const still = { laneX0: .84, laneX1: .84, jumpTime: 0, slideTime: 0, dt: .0001 };
  assert.equal(R.sweepItem({ type: 'books', lane: 0, done: false }, 2, 7, still).outcome, 'hit');
  assert.equal(R.sweepItem({ type: 'books', lane: 0, done: false }, 2, 7, { ...still, laneX0: .85, laneX1: .85 }).outcome, 'avoid');
  // 기존 판정은 반폭 .85, 새 kind 판정은 장애물마다 다르다
  assert.equal(R.sweepItem({ type: 'barrier', kind: 'barricade', lane: 0, done: false }, 2, 7, { ...still, laneX0: 1.0, laneX1: 1.0 }).outcome, 'hit');
  assert(R.NEAR_DISTANCE === .85 && R.BARRIER_CLEAR_HEIGHT === 1.05);
});

check('학년별 가중치: 같은 type 안에서만 비교하고, 0인 종류는 나오지 않는다', () => {
  for (const [type, kinds] of Object.entries(O.KINDS_BY_TYPE)) for (let year = 1; year <= 4; year++) {
    const weights = kinds.map(k => O.kindWeight(k, year)), total = weights.reduce((a, b) => a + b, 0);
    assert(total > 0, `${type} ${year}학년`);
    const rng = R.createRng(year * 100 + type.length), counts = Object.fromEntries(kinds.map(k => [k, 0]));
    const N = 30000;
    for (let i = 0; i < N; i++) counts[O.pickKind(type, year, rng)]++;
    kinds.forEach((k, i) => {
      assert(Math.abs(counts[k] / N - weights[i] / total) < .015, `${type} ${year}학년 ${k}: 기대 ${(weights[i] / total).toFixed(3)} 실제 ${(counts[k] / N).toFixed(3)}`);
      if (weights[i] === 0) assert.equal(counts[k], 0, `${k}는 ${year}학년에 나오면 안 됨`);
    });
  }
  // 최근에 나온 종류는 확률이 낮아진다
  const rng = R.createRng(5); let withRecent = 0, without = 0;
  for (let i = 0; i < 20000; i++) { if (O.pickKind('books', 3, rng, ['scooter']) === 'scooter') withRecent++; if (O.pickKind('books', 3, rng, []) === 'scooter') without++; }
  assert(withRecent < without * .6, `${withRecent} vs ${without}`);
  assert.equal(O.pickKind('barrier', 9, () => .999999), O.pickKind('barrier', 4, () => .999999), '4학년 이후는 4학년 가중치');
});

function collect(year, seeds, rows) {
  const kinds = {}, types = {}, firsts = [];
  let total = 0, tripleSame = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const planner = R.createRowPlanner(R.createRng(seed * 977 + year));
    const firstKinds = [];
    for (let i = 0; i < rows; i++) {
      const plan = planner.next(year), obstacles = plan.filter(p => p.type !== 'coin');
      for (const o of obstacles) { assert(o.kind, '모든 장애물에 kind가 있어야 함'); assert.equal(O.KIND_DEFS[o.kind].type, o.type, `${o.kind}의 type`); kinds[o.kind] = (kinds[o.kind] || 0) + 1; total++; }
      types[plan[0].type] = (types[plan[0].type] || 0) + 1;   // type 분포는 줄의 첫 장애물 기준 (두 번째 장애물은 규칙상 gate가 될 수 없다)
      for (const p of plan.filter(p => p.type === 'coin')) assert.equal(p.kind, undefined, '코인에는 kind가 없다');
      firstKinds.push(plan[0].kind);
      if (firstKinds.length >= 3 && firstKinds.slice(-3).every(k => k === firstKinds.at(-1))) tripleSame++;
    }
    firsts.push(...firstKinds);
  }
  const share = (names) => names.reduce((a, k) => a + (kinds[k] || 0), 0) / total;
  return { kinds, types, total, share, tripleSame, rows: seeds * rows };   // rows = 줄 수 (types의 합)
}

check('학년별 장애물 구성은 확정 6종으로 제한되고 type 분포를 유지한다', () => {
  const y = [null, collect(1, 40, 150), collect(2, 40, 150), collect(3, 40, 150), collect(4, 40, 150)];
  for (let year = 1; year <= 4; year++) {
    assert(Object.keys(y[year].kinds).every(k => KINDS.includes(k)), `${year}학년에 최종 6종 외 종류 없음`);
  }
  for (let year = 1; year <= 4; year++) {
    assert(Object.keys(y[year].kinds).length >= 5, `${year}학년 종류 수 ${Object.keys(y[year].kinds).length}`);
    for (const t of ['barrier', 'gate', 'books']) assert(y[year].types[t] / y[year].rows > .27 && y[year].types[t] / y[year].rows < .40, `${year}학년 ${t} 비율 ${y[year].types[t] / y[year].rows}`);   // type 분포(난이도)는 3-0과 같다
    assert(y[year].tripleSame / y[year].rows < .03, `${year}학년 같은 종류 3연속 ${y[year].tripleSame / y[year].rows}`);
  }
});

check('kind가 붙어도 회피 경로·코인 경로 보장은 유지된다', () => {
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 40; seed++) {
    const planner = R.createRowPlanner(R.createRng(seed * 41 + year));
    const plans = Array.from({ length: 120 }, () => planner.next(year));
    assert.deepEqual(R.verifyRowSequence(plans), { ok: true, failedRow: -1 }, `year ${year} seed ${seed}`);
    assert.deepEqual(R.verifyCoinChain(plans), { ok: true, failedRow: -1 }, `year ${year} seed ${seed}`);
  }
});

// 코인 경로만 따라가는 봇 (kind별 히트박스 사용)
function botRun({ year, seed, speedAt, dt, seconds = 30 }) {
  const planner = R.createRowPlanner(R.createRng(seed)), coinExit = R.contactWindow('coin')[1];
  let items = [], rows = [], spawnTime = .3, lane = 0, laneX = 0, lastMove = -9, t = 0, hits = 0, avoided = 0, collected = 0, missed = 0;
  while (t < seconds) {
    const v = speedAt(t);
    spawnTime -= R.spawnProgress(dt, v, year);
    if (spawnTime <= 0) {
      const plan = planner.next(year), row = { plan, coins: [] };
      for (const p of plan) { const it = { type: p.type, kind: p.kind, lane: p.lane, z: p.z, done: false }; items.push(it); if (p.type === 'coin') row.coins.push(it); }
      rows.push(row); spawnTime = R.spawnInterval(year);
    }
    while (rows.length && rows[0].coins.every(c => c.z > coinExit)) rows.shift();
    if (rows.length) { const goal = R.coinLaneOf(rows[0].plan); if (goal !== lane && t - lastMove >= R.LANE_STEP_TIME) { lane += Math.sign(goal - lane); lastMove = t; } }
    const laneX1 = laneX + (R.laneToX(lane) - laneX) * (1 - Math.exp(-R.LANE_DAMP * dt));
    const motion = { laneX0: laneX, laneX1, jumpTime: 0, slideTime: 0, dt };
    for (const it of items) {
      const before = it.z; it.z += v * dt;
      const r = R.sweepItem(it, before, it.z, motion).outcome;
      if (r === 'hit') hits++; else if (r === 'avoid') avoided++; else if (r === 'collect') collected++; else if (r === 'miss') missed++;
    }
    items = items.filter(i => i.z <= R.REMOVE_Z);
    laneX = laneX1; t += dt;
  }
  return { hits, avoided, collected, missed };
}

check('장애물별 히트박스를 쓰는 코인 경로 봇은 모든 학년·속도에서 충돌하지 않는다', () => {
  let avoided = 0, collected = 0, missed = 0;
  for (let year = 1; year <= 4; year++) {
    const base = baseSpeed(year);
    const profiles = { 기본: () => base, 가속: () => base * 1.28, 감속: () => base * .6, 반복: t => [1, .6, 1.28, .768, 1][Math.floor(t / .7) % 5] * base, 최대: () => R.MAX_RUN_SPEED };
    for (const [name, speedAt] of Object.entries(profiles)) for (const dt of [.016, .05]) for (const seed of [1, 2, 3]) {
      const r = botRun({ year, seed: seed * 53 + year, speedAt, dt });
      assert.equal(r.hits, 0, `충돌: year ${year} ${name} dt ${dt} seed ${seed}`);
      avoided += r.avoided; collected += r.collected; missed += r.missed;
    }
  }
  assert(avoided > 800, '충분한 장애물을 통과해야 의미가 있다');
  assert(collected / (collected + missed) > .9, `코인 획득률 ${collected / (collected + missed)}`);
});

check('종류가 가장 넓은 장애물도 옆 레인 이동으로 충분히 빨리 벗어날 수 있다', () => {
  // 레인 중심에서 판정 반폭 밖으로 나가는 데 걸리는 시간 (laneX 감쇠 14)
  for (const kind of KINDS) {
    const hw = O.KIND_HITBOX[kind].halfWidth, seconds = -Math.log(1 - hw / R.LANE_WIDTH) / R.LANE_DAMP;
    assert(seconds < .07, `${kind} 이탈 시간 ${seconds.toFixed(3)}초`);
  }
});

check('모델 합치기: 종류별 지오메트리는 한 번만 만들어지고 경계가 모델 계산값과 일치', () => {
  const T = new Set();
  for (const kind of KINDS) {
    const baked = P.bakeKind(kind), again = P.bakeKind(kind);
    assert.equal(baked, again, `${kind} 캐시`);
    assert(baked.solid, `${kind} solid`);
    const geometries = [baked.solid, baked.glow].filter(Boolean);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let triangles = 0;
    for (const g of geometries) {
      assert(g.attributes.color && g.attributes.normal && g.attributes.position);
      assert.equal(g.attributes.color.count, g.attributes.position.count);
      triangles += g.attributes.position.count / 3;
      for (const [i, key] of ['x', 'y', 'z'].entries()) { min[i] = Math.min(min[i], g.boundingBox.min[key]); max[i] = Math.max(max[i], g.boundingBox.max[key]); }
    }
    // 4단계: 자전거·카트의 바퀴는 따로 회전하는 별도 메시라서, 바퀴 위치마다 경계와 삼각형 수를 더해 모델 경계와 비교한다
    if (baked.wheel) for (const c of O.KIND_DEFS[kind].wheelCenters) {
      triangles += baked.wheel.attributes.position.count / 3;
      for (const [i, key] of ['x', 'y', 'z'].entries()) { min[i] = Math.min(min[i], baked.wheel.boundingBox.min[key] + c[i]); max[i] = Math.max(max[i], baked.wheel.boundingBox.max[key] + c[i]); }
    }
    const m = O.KIND_MODEL[kind], lo = [m.minX, m.y0, m.minZ], hi = [m.maxX, m.y1, m.maxZ];
    if (!['bike', 'scooter', 'cart'].includes(kind)) for (let i = 0; i < 3; i++) {
      assert(min[i] >= lo[i] - 1e-6 && max[i] <= hi[i] + 1e-6, `${kind} 축${i} 실제 메시가 모델 경계를 벗어남`);
      assert((max[i] - min[i]) >= (hi[i] - lo[i]) * .9 - 1e-6, `${kind} 축${i} 모델 경계가 실제 메시보다 지나치게 큼`);
    }
    assert(triangles >= (DETAILED_KINDS.includes(kind) ? 150 : 40) && triangles <= 3500, `${kind} 삼각형 ${triangles}`);
    T.add(kind);
  }
  assert.equal(T.size, KINDS.length);
  assert.equal(P.propStats().bakedKinds, KINDS.length);
});

check('장애물 인스턴스: 지오메트리·재질·데칼 텍스처를 공유하고 메시 수가 적다', () => {
  let canvases = 0;
  const ctx = { fillRect() {}, fillText() {}, measureText: () => ({ width: 100 }) };
  globalThis.document = { createElement: () => { canvases++; return { width: 0, height: 0, getContext: () => ctx }; } };
  const first = {};
  for (let round = 0; round < 40; round++) for (const kind of KINDS) {
    const g = P.buildProp(kind);
    assert.equal(g.userData.poolKey, kind);
    assert(g.children.length >= 1 && g.children.length <= 5, `${kind} 메시 ${g.children.length}개`);
    if (!first[kind]) first[kind] = g; else {
      assert.equal(g.children[0].geometry, first[kind].children[0].geometry, `${kind} 지오메트리 공유`);
      assert.equal(g.children[0].material, first[kind].children[0].material, `${kind} 재질 공유`);
      assert.notEqual(g, first[kind]);
    }
  }
  const decalCount = KINDS.reduce((a, k) => a + (O.KIND_DEFS[k].decals || []).length, 0);
  assert.equal(canvases, decalCount, '데칼 캔버스는 문구마다 한 번만 만든다');
  assert.equal(P.propStats().decalMaterials, decalCount);
  assert(KINDS.every(k => first[k].children.some(c => c.material === P.solidMaterial)));
  assert(first.barricade.children.length > 0, '공사 바리케이드 메시가 있다');
  assert.equal(P.solidMaterial.vertexColors, true);
  delete globalThis.document;
});

check('객체 풀: kind별 key, 상한(maxFree) 초과분은 버리고 총 생성량은 동시 사용량으로 제한', () => {
  const discards = [];
  const pool = createObjectPool({ create: key => ({ key }), maxFree: 4, onDiscard: (o, k) => discards.push(k) });
  const rng = R.createRng(9), live = [];
  for (let i = 0; i < 20000; i++) {
    live.push(pool.acquire(KINDS[Math.floor(rng() * KINDS.length)]));
    while (live.length > 18) pool.release(live.splice(Math.floor(rng() * live.length), 1)[0]);
  }
  const stats = pool.stats();
  for (const [kind, s] of Object.entries(stats)) {
    assert(s.free <= 4, `${kind} 보관 ${s.free}`);
    assert(s.created - s.discarded <= 18 + 4, `${kind} 살아 있는 객체 ${s.created - s.discarded}: 동시 사용량(18)+보관 상한(4)을 넘으면 안 됨`);   // 총 생성 수는 버린 만큼 늘 수 있다
    assert.equal(s.created - s.discarded, s.free + s.inUse, `${kind} 객체 수 일치`);
  }
  assert(Object.keys(stats).length <= KINDS.length);
  assert(discards.length > 0, '상한을 넘은 반납은 버려져야 함');
  while (live.length) pool.release(live.pop());
  assert.equal(pool.inUse, 0);
  assert.equal(pool.release({}), false);
});

check('runner.js 연결: props.js 모델, kind 전달, 풀 key, 경고등 갱신, 옛 모델 코드 제거', () => {
  const game = src('dist/runner.js');
  for (const needle of ["import {buildProp,updateProps,propStats} from './props.js'", "import {LEGACY_KIND, KIND_DEFS} from './obstacles.js'", 'return buildProp(key)', 'function spawnItem(type,l,z,kind,opts', 'spawnItem(p.type,p.lane,p.z,p.kind,p)', 'updateProps(time)', 'maxFree:48', 'LEGACY_KIND[type]'])
    assert(game.includes(needle), `game.js에 ${needle} 없음`);
  for (const old of ['0xf1773e', "sign(g,'진로 상담'", '0xb85549', 'if(type===\'barrier\')', "type==='gate'){"]) assert(!game.includes(old), `game.js에 옛 모델 코드 ${old} 잔존`);
  assert(game.includes('createDebugTools({renderer,scene,player,spawnItem,clearItems,'), '디버그 쇼케이스용 함수 전달');
  const debug = src('dist/debug.js');
  assert(debug.includes('hitboxBoxes(item.type, item.kind)') && debug.includes('function showcase('));
  for (const file of ['dist/core.js', 'dist/scenarios.js', 'dist/index.html', 'dist/style.css', 'package.json']) assert(!/obstacles|props\.js|sweepItem/.test(src(file)), `${file}은 수정하지 않는다`);
});

check('디버그 히트박스 상자: kind별 판정·모델 치수와 중심', () => {
  for (const kind of KINDS) {
    const type = O.KIND_DEFS[kind].type, b = R.hitboxBoxes(type, kind), m = O.KIND_MODEL[kind], h = O.KIND_HITBOX[kind];
    assert(near(b.hit.w, 2 * h.halfWidth) && near(b.hit.d, h.depth) && b.hit.cx === 0 && b.hit.cz === 0);
    assert(near(b.hit.h, h.mode === 'jump' ? h.clearHeight : m.y1));
    assert(near(b.model.w, m.maxX - m.minX) && near(b.model.h, m.y1 - m.y0) && near(b.model.d, m.maxZ - m.minZ));
    assert(near(b.model.cx, (m.minX + m.maxX) / 2) && near(b.model.cz, (m.minZ + m.maxZ) / 2));
  }
  assert.equal(R.hitboxBoxes('barrier').hit.w, 1.7, 'kind가 없으면 3-0 기록 사용');
});

check('이동형 장애물은 1.1배 크기와 80% 횡이동 속도를 사용한다', () => {
  assert(near(O.KIND_MODEL.bike.y1, 2.31) && near(O.KIND_MODEL.scooter.y1, 2.442));
  assert(near(O.KIND_MODEL.bike.halfWidth, .47784) && near(O.KIND_MODEL.scooter.halfWidth, .39204));
  assert.equal(R.BIKE_MOVE_Z1 - R.BIKE_MOVE_Z0, 22.5);
  const move = {x0: 4, z0: R.BIKE_MOVE_Z0, z1: R.BIKE_MOVE_Z1};
  assert.equal(R.moverX(move, 0, R.BIKE_MOVE_Z0), 4);
  assert.equal(R.moverX(move, 0, R.BIKE_MOVE_Z1), 0);
});

check('이동형 장애물 방향 전환은 실제 횡이동 변화 때만 Y축 회전한다', () => {
  const game = src('dist/runner.js');
  assert(game.includes('vehicleYaw(direction)') && game.includes('direction!==it.move.lastDirection'));
  assert(game.includes('VEHICLE_FORWARD_YAW = -Math.PI / 2'));
});

check('최종 6종 플래너에는 패드·데크가 생성되지 않는다', () => {
  const planner = R.createRowPlanner(R.createRng(123), {features: true});
  for (let i = 0; i < 120; i++) {
    const plan = planner.next(4);
    assert(!(plan.extras || []).some(e => e.type === 'pad' || e.type === 'deck'));
    for (const obstacle of plan.filter(p => p.type !== 'coin')) assert(KINDS.includes(obstacle.kind));
  }
});

console.log(`${checks} obstacle checks passed.`);
