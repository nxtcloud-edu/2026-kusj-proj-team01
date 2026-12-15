import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';
import {speed} from '../dist/core.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const src = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const baseSpeed = year => speed({year, fatigue: 0, slow: 0, boost: 0});
const planRows = (year, seed, count, options = {features: true}) => {
  const planner = R.createRowPlanner(R.createRng(seed), options);
  return Array.from({length: count}, () => planner.next(year));
};

check('일반 점프는 기존 포물선을 따르고 지상에 착지한다', () => {
  for (const dt of [.008, .016, .05]) {
    let vertical = R.startJump(R.newVertical());
    while (vertical.jumpTime > 0) {
      vertical = R.advanceVertical(vertical, dt, 0);
      assert(near(vertical.y, R.jumpHeight(vertical.jumpTime), 1e-9));
    }
    assert.equal(vertical.y, 0);
  }
  assert.equal(R.canJump(R.newVertical(), 0), true);
  assert.equal(R.canJump({...R.newVertical(), jumpTime: .3}, 0), false);
});

check('확정 장애물 6종만 생성되고 점프대·고가 데크는 강제 요청에도 나오지 않는다', () => {
  const expected = ['banner', 'barricade', 'bike', 'bookpile', 'cart', 'scooter'].sort();
  assert.deepEqual([...O.KIND_NAMES].sort(), expected);
  assert.equal(O.SPECIAL_DEFS.deck, undefined);
  assert.equal(O.SPECIAL_DEFS.pad, undefined);
  for (const year of [1, 2, 3, 4]) for (const seed of [1, 7, 29]) {
    const planner = R.createRowPlanner(R.createRng(seed), {features: true});
    for (const retired of ['deck', 'pad']) {
      planner.force(retired);
      const plan = planner.next(year);
      assert(![...plan, ...(plan.extras || [])].some(item => item.type === retired));
    }
    for (let i = 0; i < 180; i++) {
      const plan = planner.next(year);
      assert(plan.some(item => item.type !== 'coin'));
      assert(plan.filter(item => item.type !== 'coin').every(item => expected.includes(item.kind)));
      assert(!(plan.extras || []).some(item => item.type === 'deck' || item.type === 'pad'));
    }
  }
});

check('이동형 장애물과 위험 코인은 실제 줄 생성기에 남아 있다', () => {
  let bikes = 0, scooters = 0, carts = 0, arcs = 0, unders = 0;
  for (let year = 1; year <= 4; year++) for (let seed = 1; seed <= 25; seed++) {
    const plans = planRows(year, seed * 7 + year, 300);
    for (const plan of plans) {
      const obstacles = plan.filter(item => item.type !== 'coin');
      const coin = R.coinLaneOf(plan);
      for (const obstacle of obstacles) {
        const extras = plan.extras || [];
        if (obstacle.type === 'barrier' && extras.filter(item => item.type === 'coin' && item.lane === obstacle.lane && item.air).length >= R.RISK_ARC.length) arcs++;
        if (obstacle.type === 'gate' && extras.filter(item => item.type === 'coin' && item.lane === obstacle.lane && !item.air).length >= R.RISK_UNDER.length) unders++;
        if (!obstacle.move) continue;
        assert.equal(obstacles.length, 1);
        assert(!(plan.extras || []).some(item => item.type === 'deck' || item.type === 'pad'));
        if (obstacle.kind === 'bike' || obstacle.kind === 'scooter') {
          if (obstacle.kind === 'bike') bikes++; else scooters++;
          assert(near(Math.abs(obstacle.move.x0), R.BIKE_EDGE_X));
          if (obstacle.lane !== 0) assert.equal(Math.sign(obstacle.move.x0), -Math.sign(R.laneToX(obstacle.lane)));
          assert.equal(obstacle.move.z0, R.BIKE_MOVE_Z0);
          assert.equal(obstacle.move.z1, R.BIKE_MOVE_Z1);
        } else {
          carts++;
          assert.equal(obstacle.kind, 'cart');
          assert(year >= 2);
          const from = Math.round(obstacle.move.x0 / R.LANE_WIDTH);
          assert(Math.abs(from - obstacle.lane) === 1 && from !== coin && obstacle.lane !== coin);
          assert.equal(obstacle.move.z0, R.CART_MOVE_Z0);
          assert.equal(obstacle.move.z1, R.CART_MOVE_Z1);
        }
        const [enter] = R.contactWindowForDepth(O.KIND_HITBOX[obstacle.kind].depth);
        assert((enter - obstacle.move.z1) / R.MAX_RUN_SPEED >= .2);
      }
    }
  }
  assert(bikes > 50 && scooters > 50 && carts > 20);
  assert(arcs > 100 && unders > 50);
});

check('이동 장애물은 시작과 끝에서 멈추고 이동 거리에 맞게 바퀴가 회전한다', () => {
  const move = {x0: -4, z0: -30, z1: -12, wheelR: .4}, target = R.laneToX(1);
  assert.equal(R.moverX(move, target, -128), -4);
  assert.equal(R.moverX(move, target, -12), target);
  let previous = -4, distance = 0;
  for (let z = -30; z <= -12; z += .25) {
    const x = R.moverX(move, target, z);
    assert(x >= previous - 1e-12);
    distance += x - previous;
    previous = x;
  }
  assert(near(distance, target + 4, 1e-9));
  assert(near(R.wheelDelta(distance, move.wheelR), -distance / move.wheelR));
});

check('3차선 현수막은 슬라이딩으로만 통과한다', () => {
  const item = () => ({type: 'gate', kind: 'banner', lane: 0, occupiedLanes: [-1, 0, 1], done: false});
  const motion = {laneX0: 0, laneX1: 0, jumpTime: 0, dt: .016, y0: 0, y1: 0};
  assert.equal(R.sweepItem(item(), -2, 8, {...motion, slideTime: 0}).outcome, 'hit');
  assert.equal(R.sweepItem(item(), -2, 8, {...motion, slideTime: R.SLIDE_DURATION}).outcome, 'avoid');
  assert.equal(R.sweepItem(item(), -2, 8, {...motion, slideTime: 0, jumpTime: R.JUMP_DURATION, y1: R.JUMP_HEIGHT}).outcome, 'hit');
});

check('게임 연결에는 이동형 장애물이 있고 제거한 구조물 생성 호출은 없다', () => {
  const game = src('dist/runner.js');
  assert(game.includes('moverX(it.move'));
  assert(game.includes('wheelDelta(dx,it.move.wheelR)'));
  assert(game.includes('createRowPlanner(rowRandom,{features:false})'));
  assert(!game.includes("forceFeature('deck')") && !game.includes("forceFeature('pad')"));
});

console.log(`${checks} feature checks passed.`);
