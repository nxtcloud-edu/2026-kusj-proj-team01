import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../dist/anim.js';
import * as C from '../dist/core.js';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';
import { createFx, DUST_MAX, SPARK_MAX, STREAK_COUNT } from '../dist/fx.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const rig = () => ({ g: { rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } }, hips: { position: { y: 0 } }, arms: [0, 1].map(() => ({ rotation: { x: 0, z: 0 } })), legs: [0, 1].map(() => ({ rotation: { x: 0 } })) });

check('달리기 위상은 속도가 바뀌어도 연속이고 단조 증가한다 (위상이 튀지 않음)', () => {
  let ph = 0, prev = 0;
  for (let i = 0; i < 600; i++) {
    const sp = i < 300 ? 20 + i * .1 : 50 - (i - 300) * .1;   // 가속 후 감속
    ph = A.advancePhase(ph, 1 / 60, sp);
    const d = ph - prev; prev = ph;
    assert(d > 0 && d < .6, `프레임당 위상 변화 ${d}`);
  }
  assert(A.cadence(50) > A.cadence(20));
});

check('자세: 모든 동작의 각도가 제한 안이고, 슬라이딩은 SLIDE_SCALE(판정 가정)과 같다', () => {
  for (const st of ['run', 'rise', 'fall', 'superRise', 'superFall', 'drop', 'slide']) {
    for (let ph = 0; ph < 7; ph += .3) for (const sr of [.6, 1, 1.6]) {
      const p = A.playerPose(st, ph, sr);
      for (const v of [...p.armX, ...p.legX, p.pitch, ...p.armZ]) assert(Math.abs(v) < 3.2, `${st} ${v}`);
      assert(p.bob >= 0 && p.bob < .15);
    }
  }
  assert.equal(A.playerPose('slide', 0).scaleY, A.SLIDE_SCALE);
  assert(Math.abs(R.PLAYER_SLIDE_TOP - 2.65 * A.SLIDE_SCALE) < 1e-9, '슬라이딩 판정 높이와 자세 비율이 같아야 한다');
  assert(A.playerPose('slide', 0).pitch > .5, '슬라이딩은 몸이 눕는다');
  assert.equal(A.playerPose('run', 1).scaleY, 1);
});

check('동작 구분: 점프 상승/하강, 점프대, 낙하, 슬라이딩, 달리기', () => {
  assert.equal(A.poseState({ jumpTime: .8, jumpDur: .94 }), 'rise');
  assert.equal(A.poseState({ jumpTime: .2, jumpDur: .94 }), 'fall');
  assert.equal(A.poseState({ jumpTime: .8, jumpDur: 2, jumpPeak: 4.4 }), 'superFall');
  assert.equal(A.poseState({ jumpTime: 1.5, jumpDur: 2, jumpPeak: 4.4 }), 'superRise');
  assert.equal(A.poseState({ fallV: 1, y: 1 }), 'drop');
  assert.equal(A.poseState({ slideTime: .3 }), 'slide');
  assert.equal(A.poseState({}), 'run');
});

check('차선 변경 기울기: 이동 방향 반대로 몸이 기울고 한계를 넘지 않는다', () => {
  assert(Math.abs(A.leanFromVelocity(0).roll) === 0);
  assert(A.leanFromVelocity(10).roll < 0 && A.leanFromVelocity(-10).roll > 0);
  assert(Math.abs(A.leanFromVelocity(1e4).roll) <= .32 && Math.abs(A.leanFromVelocity(-1e4).yaw) <= .25);
});

check('교수님: 가까울수록 팔을 앞으로 뻗고 몸을 숙이며, 충돌 직후엔 더 덮친다', () => {
  const far = A.chasePose(1, 0, 0), near = A.chasePose(1, 1, 1), lunge = A.chasePose(1, 0, 0, 1);
  assert(near.armX[0] > 1.3 && near.armX[1] > 1.3 && far.armX[0] < 1);
  assert(near.pitch < far.pitch && lunge.pitch < far.pitch);
  assert(lunge.armX[0] > far.armX[0]);
});

check('applyPose는 캐릭터 객체에 값을 적용하고 착지 눌림은 슬라이딩 비율을 덮어쓰지 않는다', () => {
  const c = rig(); A.applyPose(c, A.playerPose('slide', 0), { roll: .1, yaw: .05 }, 0);
  assert.equal(c.g.scale.y, A.SLIDE_SCALE); assert.equal(c.g.rotation.z, .1);
  A.applyPose(c, A.playerPose('run', 1), { roll: 0, yaw: 0 }, 0, A.landingSquash(1));
  assert(c.g.scale.y < 1 && c.g.scale.x > 1);
});

check('fx: 파티클 수는 상한을 넘지 않고 draw call은 4개 이하이며 reset으로 비워진다', () => {
  const fx = createFx({ add() {} }), st = {}, player = { position: { x: 0, y: 0, z: 4 } };
  for (let i = 0; i < 2000; i++) {
    fx.runDust(0, 0, 4, 30, 1.3, 1 / 60, st); fx.slideSparks(0, 0, 4, 30, 1 / 60, st);
    if (i % 50 === 0) { fx.landBurst(0, 0, 4, 30, 1.5); fx.itemBurst(0, 1, 4, 30, 0xffcc00); fx.hitBurst(0, 0, 4, 30); }
    fx.update(1 / 60, { flow: 30, ratio: 1.3, boost: true, player, show: true });
    const s = fx.stats(); assert(s.dust <= DUST_MAX && s.spark <= SPARK_MAX && s.drawCalls <= 4);
  }
  assert(fx.stats().streaksVisible && fx.stats().ghostsVisible > 0 && STREAK_COUNT > 0);
  fx.reset(); const s = fx.stats(); assert.equal(s.dust + s.spark + s.ghostsVisible, 0);
  fx.update(1 / 60, { flow: 7, ratio: 1, boost: false, player, show: true });
  assert.equal(fx.stats().streaksVisible, false, '평속에서는 속도선이 보이지 않는다');
});

check('위협 회피: 멀리 떨어진 레인의 장애물은 threatened=false, 인접 레인은 true', () => {
  const run = (itemLane, playerLane) => {
    const item = { type: 'barrier', kind: 'fence', lane: itemLane, done: false };
    let out = { outcome: 'none' };
    for (let z = -6; z < 12 && out.outcome === 'none'; z += .4) out = R.sweepItem(item, z, z + .4, { laneX0: R.laneToX(playerLane), laneX1: R.laneToX(playerLane), jumpTime: 0, slideTime: 0, dt: .016, y0: 0, y1: 0 });
    return out;
  };
  const far = run(-1, 1), same = run(0, 1), onLane = run(1, 1);
  assert.equal(onLane.outcome, 'hit');
  assert.equal(far.outcome, 'avoid'); assert.equal(far.threatened, false);
  assert.equal(same.outcome, 'avoid'); assert.equal(same.threatened, true);
});

// 학년별 추격·보상 수치(CHASE_PRESSURE, 학년별 HIT_GAP·COIN_GAP·DODGE_GAP)는 core.js(허은정 담당) 변경이 필요한 제안이다.
// 팀 core.js에 적용되기 전에는 통과로 세지 않고 PENDING으로 표시한다(검증 조건은 그대로 두고, 적용되면 자동으로 검사한다).
const proposalApplied = Array.isArray(C.HIT_GAP) && Array.isArray(C.CHASE_PRESSURE);
const pending = [];
const checkProposal = (name, fn) => { if (proposalApplied) check(name, fn); else { pending.push(name); console.log('PENDING', name, '— 팀 core.js에 학년별 추격 수치 미적용(협의 대기)'); } };
checkProposal('난이도 수치: 1학년은 기존값, 학년이 오를수록 추격은 강해지고 코인·회피 보상은 줄어든다', () => {
  assert.deepEqual([C.CHASE_PRESSURE[0], C.HIT_GAP[0], C.COIN_GAP[0], C.DODGE_GAP[0]], [1, 4.6, .23, .6]);
  for (let i = 1; i < 4; i++) { assert(C.CHASE_PRESSURE[i] > C.CHASE_PRESSURE[i - 1] && C.HIT_GAP[i] > C.HIT_GAP[i - 1] && C.COIN_GAP[i] < C.COIN_GAP[i - 1] && C.DODGE_GAP[i] < C.DODGE_GAP[i - 1]); }
  assert(C.CHASE_PRESSURE[3] - C.CHASE_PRESSURE[2] >= .25, '3학년과 4학년이 뚜렷이 다르다');
});

// 전략 시뮬레이션: 한 학년을 끝까지(26초) 달리며 초당 코인 4.5개/장애물 2개 상황
// 한 학년(26초)을 달리며 줄마다(실제 줄 간격) 지상 코인 4개를 먹는다. 'risk'는 장애물 회피 1회와 위험 코인(점프대·데크·공중) 2~3개를 더 얻는다.
function simulate(year, strategy) {
  const s = C.newGame(); s.year = year; const dt = .016;
  let dist = 0, t = 0, queue = [], sum = 0, n = 0;
  while (s.yearTime < 25.5 && s.year === year) {
    const r = C.tick(s, dt); t += dt;
    if (r === 'caught') return { caught: true, avg: 0, gap: 0 };
    if (r === 'choice' || r === 'scholarship') { s.eventIndex = Math.min(3, s.eventIndex + 1); if (r === 'scholarship') s.scholarship = true; }
    if (r === 'work') s.money = 30; if (r === 'burnout') s.fatigue = 48;
    dist += C.speed(s) * dt;
    if (dist >= R.rowSpacing(year)) {
      dist -= R.rowSpacing(year);
      for (let i = 0; i < 4; i++) queue.push(t + i * .13);
      if (strategy === 'risk') { C.dodge(s); for (let i = 0; i < 3; i++) queue.push(t + .5 + i * .1); }
    }
    while (queue.length && queue[0] <= t) { queue.shift(); C.collect(s); }
    sum += s.gap; n++;
  }
  return { caught: false, avg: sum / n, gap: s.gap };
}
checkProposal('코인만 따라가면 거리가 최대로 유지되지 않고(학년 갈수록 좁아짐), 위험을 감수하면 더 벌린다', () => {
  const coins = [1, 2, 3, 4].map(y => simulate(y, 'safe'));
  const risk = [1, 2, 3, 4].map(y => simulate(y, 'risk'));
  assert(coins[0].avg < 24 - 4, `1학년 코인만 평균 ${coins[0].avg} (최대 유지 금지)`);
  assert(coins[0].avg > coins[1].avg && coins[1].avg > coins[2].avg && coins[2].avg > coins[3].avg, `학년별 감소 ${coins.map(c => c.avg.toFixed(1))}`);
  for (let i = 1; i < 4; i++) assert(risk[i].avg > coins[i].avg + 2 || coins[i].caught, `${i + 1}학년 위험 감수 ${risk[i].avg} > 코인만 ${coins[i].avg}`);
});

check('위험 코인·공중 코인 보너스가 정의되어 있고 runner.js가 위협 회피만 보상한다', () => {
  assert(R.AIR_COIN_BONUS > 0 && R.THREAT_MARGIN > 0);
  const g = src('dist/runner.js');
  assert(g.includes('swept.threatened') && g.includes('createFx(scene)') && g.includes("const catching=mode==='ended'&&state.gap<=0") && g.includes('AIR_COIN_BONUS'));
  assert(!/tick\(|ending\(/.test(src('dist/anim.js') + src('dist/fx.js')));
  for (const f of ['dist/scenarios.js', 'dist/index.html', 'dist/style.css', 'package.json']) {
    assert(!/anim\.js|fx\.js|AIR_COIN_BONUS|CHASE_PRESSURE/.test(src(f)), `${f}는 수정 금지`);
  }
});

console.log(`${checks} chase checks passed.${pending.length ? ` ${pending.length} pending (core.js 협의 대기).` : ''}`);
