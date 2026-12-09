import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../dist/branch.js';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';
import * as P from '../dist/props.js';
import { speed, eventTimes } from '../dist/core.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

check('선택: 왼쪽 레인=골목, 가운데=직진, 오른쪽 레인=강의동 (레인 이동 중간 지점이 경계)', () => {
  assert.equal(B.chooseBranch(R.laneToX(-1)), 'alley'); assert.equal(B.chooseBranch(R.laneToX(1)), 'hall'); assert.equal(B.chooseBranch(0), 'road');
  assert.equal(B.chooseBranch(-B.FORK.chooseX + .01), 'road'); assert.equal(B.chooseBranch(B.FORK.chooseX + .01), 'hall'); assert.equal(B.chooseBranch(-B.FORK.chooseX - .01), 'alley');
});

check('표지 규칙: 시간·데크 간격·idle 상태일 때만 나오고, 접근 중에는 코인만 허용한다', () => {
  const b = B.newBranch();
  assert.equal(B.canSpawnSign(b, B.FORK.firstAt - 1), false); assert.equal(B.canSpawnSign(b, B.FORK.firstAt + 1), true);
  b.lastDeckAt = B.FORK.firstAt; assert.equal(B.canSpawnSign(b, B.FORK.firstAt + 1), false);
  b.lastDeckAt = -99; b.phase = 'approach'; assert.equal(B.canSpawnSign(b, 99), false);
  const plan = [{ type: 'barrier', lane: 0 }, { type: 'books', lane: 1 }, { type: 'coin', lane: -1 }]; plan.extras = [{ type: 'deck', lane: 0 }];
  const f = B.filterApproachPlan(plan); assert(f.every(p => p.type === 'coin') && f.extras.length === 0 && f.length === 1);
  assert.equal(B.reachedDecision(3.9), false); assert.equal(B.reachedDecision(4), true);
});

check('경로 구간: 처음 구간이 입구(카메라 뒤)부터 줄 생성 위치 너머까지 빈틈없이 덮고, 이어 붙이면 총 8개로 끝난다', () => {
  const zs = B.initialSegmentZ(), L = O.SEGMENT_LENGTH;
  assert.equal(zs.length, B.FORK.initialSegments);
  assert(zs[0] + L / 2 >= B.FORK.frontZ - 1e-9 && zs[0] + L / 2 > R.PLAYER_Z + 8, '플레이어 앞뒤를 덮는다');
  for (let i = 1; i < zs.length; i++) assert(Math.abs(zs[i - 1] - L - zs[i]) < 1e-9);
  assert(zs.at(-1) - L / 2 < R.SPAWN_Z - L, '줄 생성 위치보다 훨씬 멀리까지');
  // 시간 시뮬레이션
  const b = B.newBranch(); b.phase = 'path'; b.segsSpawned = B.FORK.initialSegments;
  let segs = zs.map(z => z), covered = true, ended = -1;
  const v = speed({ year: 3, fatigue: 0, slow: 0, boost: 0 });
  for (let t = 0, i = 0; t < 40; t += 1 / 60, i++) {
    segs = segs.map(z => z + v / 60);
    const last = segs.at(-1), nz = B.nextSegmentZ(b, last);
    if (nz !== null) { assert(Math.abs(last - L - nz) < 1e-6, '이어 붙이는 구간은 앞 구간과 맞닿는다'); segs.push(nz); b.segsSpawned++; }
    if (ended < 0 && B.pathRowsEnded(b, segs.at(-1))) ended = t;
    if (ended < 0) { const far = segs.at(-1) - L / 2; if (far > R.SPAWN_Z) covered = false; }
  }
  assert.equal(b.segsSpawned, B.FORK.segments); assert(covered, '경로 줄이 나오는 동안 SPAWN_Z는 항상 구간 안에 있다');
  assert(ended > 8 && ended < 16, `경로 구간 시간 ${ended.toFixed(1)}초`);
});

check('경로별 장애물: 강의동에는 자전거·공사 펜스가 나오지 않고, 골목은 공사·자전거·카트가 많다. 새 종류는 만들지 않는다', () => {
  assert.equal(Object.keys(O.KIND_DEFS).length, 9);
  for (let year = 1; year <= 4; year++) {
    const rng = R.createRng(77 + year), pl = R.createRowPlanner(rng, { features: true }), cnt = { alley: {}, hall: {}, road: {} };
    for (const path of ['alley', 'hall', 'road']) for (let i = 0; i < 400; i++) {
      const plan = pl.next(year, path);
      for (const p of [...plan, ...(plan.extras || [])]) if (p.type !== 'coin' && O.KIND_DEFS[p.kind]) cnt[path][p.kind] = (cnt[path][p.kind] || 0) + 1;
    }
    assert(!cnt.hall.bike && !cnt.hall.fence && !cnt.hall.barricade, `year ${year} 강의동에 금지 종류 ${JSON.stringify(cnt.hall)}`);
    const share = (c, ks) => ks.reduce((a, k) => a + (c[k] || 0), 0) / Math.max(1, Object.values(c).reduce((a, b) => a + b, 0));
    assert(share(cnt.alley, ['fence', 'barricade', 'bike', 'cart']) >= share(cnt.road, ['fence', 'barricade', 'bike', 'cart']) + (year >= 2 ? .08 : 0), `year ${year} 골목 비율`);
    assert(share(cnt.hall, ['homework', 'bookpile', 'cart', 'banner', 'careerGate', 'thesis']) === 1);
  }
});

check('공정성: 경로 안에서도 모든 줄이 이어지고 코인 경로가 유지된다 (골목·강의동 × 4학년 × 여러 seed)', () => {
  for (const path of ['alley', 'hall']) for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 12; seed++) {
    const planner = R.createRowPlanner(R.createRng(seed * 59 + year), { features: true });
    const plans = Array.from({ length: 120 }, () => planner.next(year, path));
    assert.deepEqual(R.verifyRowSequence(plans), { ok: true, failedRow: -1 }, `${path} year ${year} seed ${seed}`);
    assert.deepEqual(R.verifyCoinChain(plans), { ok: true, failedRow: -1 }, `${path} year ${year} seed ${seed}`);
  }
});

check('모델: 표지·골목·복도는 합쳐진 지오메트리이고 벽 안쪽 면이 레인과 도로 가장자리 자전거(x=4)를 모두 포함한다', () => {
  assert(O.WALL_X > R.laneToX(1) + 1.2 && O.WALL_X > R.BIKE_EDGE_X + .9, '벽이 레인·장애물·이동 자전거 바깥');
  for (const kind of ['fork', 'alley', 'hall']) {
    const baked = P.bakeKind(kind), m = O.SPECIAL_MODEL[kind];
    assert(baked.solid.attributes.position.count > 100 && baked.solid.attributes.color.count === baked.solid.attributes.position.count);
    assert.equal(O.SPECIAL_HITBOX[kind].mode, 'none');
    if (kind !== 'fork') { assert(m.depth >= O.SEGMENT_LENGTH - 1e-6 && m.depth <= O.SEGMENT_LENGTH + 1, `${kind} 길이`); assert(m.y1 >= 9, '벽 높이'); }
  }
  const hall = P.bakeKind('hall'), alley = P.bakeKind('alley');
  assert(hall.glow && alley.glow, '창·조명은 발광 지오메트리');
  assert(hall.solid.attributes.position.count !== alley.solid.attributes.position.count, '색만 다른 같은 모델이 아니다');
  const colors = parts => new Set(parts.map(p => p.c)), count = parts => parts.length;
  assert(colors(O.SPECIAL_DEFS.hall.parts).size >= 8 && colors(O.SPECIAL_DEFS.alley.parts).size >= 8, '색만 바꾼 단순 모델이 아니다');
  assert(count(O.SPECIAL_DEFS.hall.parts) > 80 && count(O.SPECIAL_DEFS.alley.parts) > 60, '문·창·사물함·실외기 등 부품이 충분하다');
  assert(O.SPECIAL_DEFS.hall.parts.some(p => p.glow) && O.SPECIAL_DEFS.alley.parts.some(p => p.glow));
});

check('runner.js 연결: 표지는 줄 하나를 대신하고, 판정 없는 구조물이며, 재시작 시 초기화되고, 카메라 흔들림·암전이 있다', () => {
  const g = src('dist/runner.js');
  for (const needle of ['canSpawnSign(branch,state.elapsed,forkWindowClear(', 'filterApproachPlan(plan)', 'chooseBranch(laneX)', 'initialSegmentZ()', 'it.noJudge', 'branch=newBranch()', 'cameraSwing(bb.yaw)', 'camera.rotateZ(sw.roll)', 'fadeEl'])
    assert(g.includes(needle), needle);
  assert(/rowPlanner\.next\(state\.year,branch\.phase==='path'\?branch\.path:'road'\)/.test(g));
  for (const f of ['dist/scenarios.js', 'dist/index.html', 'dist/style.css', 'package.json']) assert(!/branch\.js|alley|fork/.test(src(f)), `${f} 수정 금지`);
  assert(!/THREE|document/.test(src('dist/branch.js').replace(/\/\/.*$/gm, '')), 'branch.js는 순수 모듈');
});

check('선택 이벤트·학년 전환 직전에는 표지를 내지 않는다 (표지~결정선 시간 + 여유가 이벤트와 겹치지 않음)', () => {
  const v = 30;
  assert.equal(B.forkWindowClear(.5, 0, v), false);    // 6초 이벤트와 겹침
  assert.equal(B.forkWindowClear(7, 1, v), true);      // 이벤트 0은 이미 지났고 13.5초 전에 결정선에 닿는다
  assert.equal(B.forkWindowClear(8, 1, v), false);
  assert.equal(B.forkWindowClear(14, 2, v), true);
  assert.equal(B.forkWindowClear(15, 2, v), false);
  assert.equal(B.forkWindowClear(21, 3, v), false, '학년 전환(26초)과 겹침');
  const skipTimes = eventTimes({ year: 2, skipClassYear: 2 }), normalTimes = eventTimes({ year: 2, skipClassYear: 1 });
  assert.deepEqual(normalTimes, [6, 13.5, 20.5], '기본값과 팀 규칙이 같다');
  assert.equal(B.forkWindowClear(1, 0, v, skipTimes), false, '결석 학년 5초 이벤트와 겹침');
  assert.equal(B.forkWindowClear(11, 2, v, skipTimes), false, '결석 학년 16초 이벤트와 겹침');
  assert.equal(B.forkWindowClear(11, 2, v, normalTimes), true, '같은 시각이라도 일반 학년은 13.5초 이벤트가 지나 표지 가능');
  assert(src('dist/runner.js').includes('forkWindowClear(state.yearTime,state.eventIndex,baseSpeedOf(state.year),eventTimes(state))'), 'runner.js는 현재 state의 이벤트 시각을 넘긴다');
  const b = B.newBranch(); assert.equal(B.canSpawnSign(b, 99, false), false, '창이 막히면 표지 없음');
  b.count = B.FORK.maxForks; assert.equal(B.canSpawnSign(b, 99, true), false, '최대 횟수');
});

check('안내: 결정선 약 3초 전에 한 번만 안내하고, 접근 중일 때만 한다', () => {
  const b = B.newBranch(), v = 30; b.phase = 'approach';
  assert.equal(B.shouldWarn(b, R.SPAWN_Z, v), false);
  const zAt = s => B.FORK.decisionZ - s * v;
  assert.equal(B.shouldWarn(b, zAt(3.5), v), false); assert.equal(B.shouldWarn(b, zAt(2.9), v), true); assert.equal(B.shouldWarn(b, zAt(2), v), true);
  assert(B.FORK.warnSeconds >= 2 && B.FORK.warnSeconds <= 3);
  b.warned = true; assert.equal(B.shouldWarn(b, zAt(2), v), false); b.warned = false; b.phase = 'path'; assert.equal(B.shouldWarn(b, zAt(2), v), false);
  const g = src('dist/runner.js'); assert(g.includes('shouldWarn(b,b.sign.g.position.z,runSpeed)') && g.includes('branchTick(state,runSpeed)') && g.includes('banner(') && g.includes('레인을 옮겨 길을 고르세요'));
});

check('경로 진입 직후: 0.5~1초 안에 첫 코인, 안전 구간 뒤 첫 줄, SPAWN_Z까지 평소 줄 간격으로 이어진다 (학년·감속·부스터 속도)', () => {
  for (let year = 1; year <= 4; year++) for (const mult of [.6 * .87, 1, 1.28]) {
    const v = speed({ year, fatigue: 0, slow: 0, boost: 0 }) * mult, S = R.rowSpacing(year), { coins, rows } = B.entryLayout(v, S), tag = `${year}학년 x${mult}`;
    const tFirst = (R.PLAYER_Z - coins[0]) / v;
    assert(coins.length >= 1 && tFirst >= .5 - 1e-9 && tFirst <= 1, `${tag} 첫 코인 ${tFirst.toFixed(2)}초`);
    for (let i = 1; i < coins.length; i++) assert(Math.abs(coins[i - 1] - coins[i] - R.COIN_SPACING) < 1e-9, `${tag} 코인 간격`);
    const tRow = (R.PLAYER_Z - rows[0]) / v;
    assert(tRow >= B.FORK.entrySafeSeconds - 1e-9, `${tag} 안전 구간 ${tRow.toFixed(2)}초`);
    assert(tRow <= B.FORK.entrySafeSeconds + S / v + 1e-9, `${tag} 안전 구간이 한 줄 간격 이상 길어지지 않는다`);
    assert((coins.at(-1) - rows[0]) / v >= B.FORK.entryCoinClear - 1e-9, `${tag} 코인 줄은 첫 줄보다 앞에서 끝난다`);
    for (let i = 1; i < rows.length; i++) assert(Math.abs(rows[i - 1] - rows[i] - S) < 1e-9, `${tag} 줄 간격`);
    assert.equal(rows.at(-1), R.SPAWN_Z, `${tag} 마지막 줄은 SPAWN_Z(이후 스폰 간격과 이어짐)`);
    // 코인 줄이 끝난 뒤 첫 줄까지 레인 2칸을 옮길 시간이 있어, 첫 줄의 장애물이 어느 레인에 있어도 피할 수 있다
    assert(R.laneReach(B.FORK.entryCoinClear) >= 2);
  }
  const g = src('dist/runner.js');
  const enter = g.slice(g.indexOf('function enterPath('), g.indexOf('function branchTick('));
  for (const needle of ['entryLayout(runSpeed,rowSpacing(state.year))', "spawnItem('coin',lane,z,undefined,itemId?{item:itemId}:{})", 'spawnPlan(rowPlanner.next(state.year,pick),state,z-SPAWN_Z)', 'spawnTime=spawnInterval(state.year)', 'itemTracker.current(state.elapsed)'])
    assert(enter.includes(needle), needle);
  assert(enter.indexOf('toast(') < enter.indexOf('releaseItem('), '안내는 화면 전환과 같은 프레임(배치 전에)');
  assert(g.includes('enterPath(pick,state,runSpeed)'));
});

check('빈도: 한 판(약 104초)에서 모든 경로 선택·모두 직진·번갈아 선택해도 3~5회, 복귀 후 간격이 있다', () => {
  const L = O.SEGMENT_LENGTH, v = 30;
  const approach = (B.FORK.decisionZ - R.SPAWN_Z) / v;
  const pathTotal = ((B.FORK.segments - B.FORK.initialSegments) * L + (R.REMOVE_Z + L / 2 - B.initialSegmentZ().at(-1))) / v;
  const run = pick => {
    let t = B.FORK.firstAt, n = 0, count = 0, decisions = [];
    while (count < B.FORK.maxForks && t + approach < 104) {
      const d = t + approach; decisions.push(d); count++;
      const p = pick(n++); t = p === 'road' ? B.nextForkAt(d, 'road') : B.nextForkAt(d + pathTotal, 'alley');
      if (p !== 'road') assert(B.FORK.afterPath >= 5, '복귀 후 간격');
    }
    return decisions;
  };
  for (const [name, pick] of [['경로만', () => 'alley'], ['직진만', () => 'road'], ['번갈아', i => i % 2 ? 'road' : 'hall']]) {
    const d = run(pick); assert(d.length >= 3 && d.length <= 5, `${name} ${d.length}회`);
    for (let i = 1; i < d.length; i++) assert(d[i] - d[i - 1] >= approach + Math.min(B.FORK.afterPath, B.FORK.afterRoad), `${name} 간격`);
  }
  assert(pathTotal > 14 && pathTotal < 20, `경로 한 번 ${pathTotal.toFixed(1)}초`);
});

console.log(`${checks} branch checks passed.`);
