// 러닝(이동·점프·슬라이딩·장애물 판정·장애물 줄 구성) 전용 순수 로직.
// THREE, DOM, 게임 상태에 의존하지 않아 Node에서 바로 테스트할 수 있다.
// 1단계: game.js에 흩어져 있던 값과 계산을 동작 변경 없이 그대로 옮겼다.
// 2단계: 깊이를 반영한 연속 판정(sweepItem)과 공정한 줄 생성기(createRowPlanner)를 추가했다.
import { speed } from './core.js';
import { KIND_HITBOX, KIND_MODEL, SPECIAL_MODEL, DECK, PAD, PLAYER_VISUAL_HALF_WIDTH, PLAYER_FOOT_OFFSET, PLAYER_SLIDE_TOP, pickKind } from './obstacles.js';
export { PLAYER_VISUAL_HALF_WIDTH, PLAYER_FOOT_OFFSET, PLAYER_SLIDE_TOP, DECK, PAD };

// ---- 상수 (기존 game.js의 하드코딩 값과 동일) ----
export const LANE_WIDTH = 2.72;        // 레인 간격
export const LANE_MIN = -1;
export const LANE_MAX = 1;
export const LANE_DAMP = 14;           // laneX 보간 계수
export const JUMP_DURATION = .94;      // 점프 지속 시간(초)
export const JUMP_HEIGHT = 2.55;       // 점프 최고 높이
export const SLIDE_DURATION = .95;     // 슬라이딩 지속 시간(초)
export const PLAYER_Z = 4;             // 플레이어 z 위치
export const HIT_WINDOW_FRONT = 4.25;  // 이동 전 z가 이 값 이하여야 판정 대상
export const HIT_WINDOW_BACK = 3.65;   // 이동 후 z가 이 값 이상이면 판정
export const NEAR_DISTANCE = .85;      // 같은 레인으로 보는 X 거리
export const BARRIER_CLEAR_HEIGHT = 1.05; // 바리케이드를 넘는 최소 높이
export const GATE_SLIDE_MAX_HEIGHT = .2;  // 현수막 통과 시 허용되는 최대 높이
export const COIN_MAX_HEIGHT = 1.65;      // 코인을 먹을 수 있는 최대 높이
export const SPAWN_Z = -128;           // 장애물·코인 생성 z
export const COIN_SPACING = 3.4;       // 코인 간 z 간격
export const COIN_COUNT = 4;           // 한 줄당 코인 수
export const SECOND_OBSTACLE_MIN_YEAR = 3;
export const SECOND_OBSTACLE_CHANCE = .3;
export const REMOVE_Z = 17;            // 이 z를 넘으면 아이템 제거
export const OBSTACLE_TYPES = ['barrier', 'gate', 'books'];

// ---- 결정적 난수 생성기 (테스트용 주입) ----
// 게임은 기본값 Math.random을 그대로 쓴다. 테스트에서는 시드를 준 이 함수를 넘긴다.
export function createRng(seed = 1) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 이동 ----
export const laneToX = lane => lane * LANE_WIDTH;
export const moveLane = (lane, direction) => Math.max(LANE_MIN, Math.min(LANE_MAX, lane + direction));

// ---- 점프·슬라이딩 ----
// 점프는 지상(jumpTime===0)에서만 시작하고, 시작 시 슬라이딩은 취소된다.
export function tryJump(jumpTime, slideTime) {
  if (jumpTime !== 0) return { jumpTime, slideTime, started: false };
  return { jumpTime: JUMP_DURATION, slideTime: 0, started: true };
}
// 슬라이딩도 지상에서만 시작하며, 이미 슬라이딩 중이면 시간이 다시 채워진다.
export function trySlide(jumpTime, slideTime) {
  if (jumpTime !== 0) return { jumpTime, slideTime, started: false };
  return { jumpTime, slideTime: SLIDE_DURATION, started: true };
}
// 남은 점프 시간으로 현재 높이를 계산한다.
export const jumpHeight = jumpTime => jumpTime > 0 ? Math.sin(jumpTime / JUMP_DURATION * Math.PI) * JUMP_HEIGHT : 0;

// ---- 판정 ----
// 장애물이 플레이어 z를 통과하는 프레임인지 (이동 전 z, 이동 후 z)
export const crossesPlayerZ = (beforeZ, afterZ) => beforeZ <= HIT_WINDOW_FRONT && afterZ >= HIT_WINDOW_BACK;
export const isNearLane = (laneX, itemLane) => Math.abs(laneX - laneToX(itemLane)) < NEAR_DISTANCE;
export const canCollectCoin = (laneX, itemLane, height) => isNearLane(laneX, itemLane) && height < COIN_MAX_HEIGHT;
// 장애물을 피했으면 true. type: barrier(점프) / gate(슬라이딩) / books(다른 레인)
export function isObstacleAvoided(type, laneX, itemLane, height, slideTime) {
  return !isNearLane(laneX, itemLane)
    || (type === 'barrier' && height > BARRIER_CLEAR_HEIGHT)
    || (type === 'gate' && slideTime > 0 && height < GATE_SLIDE_MAX_HEIGHT);
}

// ---- 장애물 생성 ----
export const spawnInterval = year => year === 1 ? 1.45 : year === 2 ? 1.3 : 1.17;

// 한 줄에 생성할 아이템 목록 [{type,lane,z}]을 반환한다.
// 난수 호출 순서와 횟수는 기존 spawnRow와 동일하다.
export function planRow(year, rng = Math.random) {
  const plan = [];
  const obstacleLane = Math.floor(rng() * 3) - 1;
  const type = OBSTACLE_TYPES[Math.floor(rng() * 3)];
  plan.push({ type, lane: obstacleLane, z: SPAWN_Z });
  const free = [-1, 0, 1].filter(l => l !== obstacleLane);
  if (year >= SECOND_OBSTACLE_MIN_YEAR && rng() < SECOND_OBSTACLE_CHANCE) {
    const second = free.shift();
    plan.push({ type: type === 'books' ? 'barrier' : 'books', lane: second, z: SPAWN_Z });
  }
  const coinLane = free[Math.floor(rng() * free.length)];
  for (let i = 0; i < COIN_COUNT; i++) plan.push({ type: 'coin', lane: coinLane, z: SPAWN_Z - i * COIN_SPACING });
  return plan;
}

// =====================================================================
// 2단계: 연속 판정(깊이·프레임 간 보간)과 공정한 장애물 줄 생성
// =====================================================================

// ---- 깊이를 반영한 접촉 구간 ----
// 깊이는 game.js spawnItem의 지오메트리에서 가져왔다.
// barrier/gate 가로대 depth .4, books depth 1.1, coin 반지름 .29+.09
export const PLAYER_HALF_DEPTH = .25;
export const ITEM_DEPTH = { barrier: .4, gate: .4, books: 1.1, coin: .76 };
export const SAMPLE_SPACING = .1;      // 접촉 구간을 검사하는 이동 거리 간격(m)

// 아이템 중심 z가 이 구간에 있으면 플레이어와 z축으로 겹친다. [진입, 이탈]
export function contactWindow(type) {
  const half = ITEM_DEPTH[type] / 2 + PLAYER_HALF_DEPTH;
  return [PLAYER_Z - half, PLAYER_Z + half];
}

// 깊이만 알 때의 접촉 구간 (kind별 히트박스용)
export function contactWindowForDepth(depth) {
  const half = depth / 2 + PLAYER_HALF_DEPTH;
  return [PLAYER_Z - half, PLAYER_Z + half];
}

// kind별 히트박스(hb)로 장애물을 피했는지 판정한다. hb는 obstacles.js의 KIND_HITBOX 항목.
//  jump: 발 높이가 clearHeight보다 커야 함 / slide: 슬라이딩 중이고 발 높이가 slideMax 미만 / dodge: 옆 레인으로 벗어나야 함
export function isAvoidedBy(hb, laneX, itemLane, height, slideTime, occupiedLanes) {
  if (occupiedLanes?.length) {
    // Lane changes are continuous, but collision ownership is lane-based;
    // use a narrow center band so passing through the gap does not create a
    // second penalty while moving toward the safe lane.
    const inOccupiedLane = occupiedLanes.some(l => Math.abs(laneX - laneToX(l)) < .4);
    if (!inOccupiedLane) return true;
    if (hb.mode === 'jump') return height > hb.clearHeight;
    if (hb.mode === 'slide') return slideTime > 0 && height < hb.slideMax;
    return false;
  }
  const span = hb.laneSpan && !Number.isInteger(itemLane) ? hb.laneSpan : hb.halfWidth;
  const lateral = Math.abs(laneX - laneToX(itemLane));
  // Preserve the documented halfWidth boundary while allowing banner's
  // wider two-lane span between the exact boundary and its outer edge.
  if (lateral >= span) return true;
  if (hb.mode === 'jump') return height > hb.clearHeight;
  if (hb.mode === 'slide') return slideTime > 0 && height < hb.slideMax;
  return false;
}

// 프레임 시작 상태(motion)와 진행 비율 f(0~1)로 그 시점의 플레이어 상태를 구한다.
// motion: { laneX0, laneX1, jumpTime, slideTime, dt }  (타이머는 감소 전 값)
export function motionAt(motion, f) {
  const elapsed = f * motion.dt;
  const jumpTime = Math.max(0, motion.jumpTime - elapsed);
  const slideTime = Math.max(0, motion.slideTime - elapsed);
  return {
    laneX: motion.laneX0 + (motion.laneX1 - motion.laneX0) * f,
    jumpTime,
    slideTime,
    // y0/y1(프레임 시작·끝의 실제 발 높이)가 있으면 그것을 보간하고, 없으면 기존처럼 점프 시간으로 계산한다.
    height: motion.y0 !== undefined ? motion.y0 + (motion.y1 - motion.y0) * f : jumpHeight(jumpTime),
  };
}

// 한 프레임 동안 아이템이 zBefore에서 zAfter로 이동할 때의 판정.
// 접촉 구간 안의 여러 시점을 보간한 플레이어 상태로 검사하므로 프레임이 커도 누락되지 않는다.
// 결과가 확정되면 item.done=true로 표시해 같은 아이템의 보상·페널티가 중복되지 않는다.
// outcome: 'none'(아직 진행 중) | 'hit' | 'avoid' | 'collect' | 'miss'
export function sweepItem(item, zBefore, zAfter, motion) {
  if (item.done) return { outcome: 'none' };
  // kind가 있으면 장애물별 히트박스(obstacles.js), 없으면 기존 type 기반 판정을 그대로 쓴다.
  const isPad = item.type === 'pad';
  const hb = !isPad && item.kind ? KIND_HITBOX[item.kind] : null;
  const [enter, exit] = isPad ? contactWindowForDepth(PAD.depth) : hb ? contactWindowForDepth(hb.depth) : contactWindow(item.type);
  if (zAfter < enter) return { outcome: 'none' };
  const isCoin = item.type === 'coin';
  const baseY = item.baseY || 0;       // 아이템이 놓인 높이(고가 데크 위 아이템, 공중 코인)
  let threatened = !!item.threatened;   // 이전 프레임에 위협 범위에 있었다면 유지(마지막 순간에 빠져나간 회피도 보상)
  const span = zAfter - zBefore;
  const lo = Math.max(zBefore, enter), hi = Math.min(zAfter, exit);
  const fractions = [];
  if (lo > hi || span <= 0) fractions.push(0);   // 접촉 구간을 이미 지난 상태로 처음 관측됨
  else {
    const n = Math.max(1, Math.ceil((hi - lo) / SAMPLE_SPACING));
    for (let i = 0; i <= n; i++) fractions.push((lo + (hi - lo) * i / n - zBefore) / span);
  }
  for (const f of fractions) {
    const m = motionAt(motion, Math.min(1, Math.max(0, f)));
    const h = m.height - baseY;
    if (isPad) {
      // 점프대: 지면에 붙어 달리는 상태로 같은 레인을 밟으면 자동 점프
      if (Math.abs(m.laneX - laneToX(item.lane)) < PAD.halfWidth && h < PAD.maxFootHeight) { item.done = true; return { outcome: 'launch' }; }
    } else if (isCoin) {
      const ok = item.air ? isNearLane(m.laneX, item.lane) && Math.abs(h) < AIR_COIN_TOLERANCE : canCollectCoin(m.laneX, item.lane, h);
      if (ok) { item.done = true; return { outcome: 'collect' }; }
    } else if (h < -BELOW_LAYER) {
      // 플레이어가 장애물이 놓인 층보다 한참 아래에 있으면(지상에서 고가 위 장애물을 지나갈 때) 충돌하지 않는다
    } else {
      // 위협 판정: 장애물 레인 근처(판정 반폭 + THREAT_MARGIN)까지 다가왔다면 "피한 것"이고, 멀리 떨어진 레인을 그냥 지나갔다면 보상 대상이 아니다
      if (Math.abs(m.laneX - laneToX(item.lane)) <= Math.max((hb ? hb.halfWidth : NEAR_DISTANCE) + THREAT_MARGIN, LANE_WIDTH * 1.05)) threatened = true;   // 옆 레인까지는 위협, 두 레인 이상 떨어지면 아님
      if (!(hb ? isAvoidedBy(hb, m.laneX, item.lane, h, m.slideTime, item.occupiedLanes) : isObstacleAvoided(item.type, m.laneX, item.lane, h, m.slideTime))) {
        item.done = true; return { outcome: 'hit' };
      }
    }
  }
  if (lo > hi || zAfter >= exit) { item.done = true; return { outcome: isPad || isCoin ? 'miss' : 'avoid', threatened }; }
  if (threatened) item.threatened = true;
  return { outcome: 'none' };
}

// ---- 속도와 줄 간격 ----
// core.js의 speed()를 그대로 사용하므로 이후 단계에서 속도 공식이 바뀌어도 자동으로 반영된다.
const baseSpeedOf = year => speed({ year, fatigue: 0, slow: 0, boost: 0 });
// 줄 간격(m): 기본 속도에서는 기존 시간 기반 간격(spawnInterval*속도)과 같다.
export const rowSpacing = year => spawnInterval(year) * baseSpeedOf(year);
// 스폰 타이머 진행량. 감속·가속 중에도 줄 사이의 '거리'가 일정하게 유지된다.
export const spawnProgress = (dt, currentSpeed, year) => dt * currentSpeed / baseSpeedOf(year);

export const ROW_SPACING_MARGIN = .9;  // 학년 전환 시 간격 오차 여유
export const LANE_STEP_TIME = .22;     // 사람이 레인을 한 칸 옮기는 데 필요하다고 가정하는 시간(초)
export const COIN_SPAN = (COIN_COUNT - 1) * COIN_SPACING;
export const MAX_RUN_SPEED = speed({ year: 4, fatigue: 0, slow: 0, boost: 1 });
export const MIN_ROW_SPACING = ROW_SPACING_MARGIN * Math.min(...[1, 2, 3, 4].map(rowSpacing));
const MAX_WINDOW_SPAN = Math.max(...OBSTACLE_TYPES.map(t => { const w = contactWindow(t); return w[1] - w[0]; }));
// 최악 조건(최소 간격, 4학년 가속 속도)에서 이웃한 두 줄 사이에 주어지는 시간
export const MIN_OBSTACLE_GAP_SECONDS = (MIN_ROW_SPACING - MAX_WINDOW_SPAN) / MAX_RUN_SPEED;
export const MIN_COIN_GAP_SECONDS = (MIN_ROW_SPACING - COIN_SPAN - MAX_WINDOW_SPAN) / MAX_RUN_SPEED;
export const laneReach = (gapSeconds, stepTime = LANE_STEP_TIME) => Math.max(0, Math.floor(gapSeconds / stepTime + 1e-9));

// ---- 회피 가능성 검증 ----
// 장애물이 없는 레인만 따라가는 경로가 시간 안에 존재하는지 확인한다.
// 점프·슬라이딩은 경로에 포함하지 않으므로(보수적) 조작이 서툰 플레이어도 통과할 수 있다.
export function verifyRowSequence(plans, { gapSeconds = MIN_OBSTACLE_GAP_SECONDS, stepTime = LANE_STEP_TIME } = {}) {
  const reach = laneReach(gapSeconds, stepTime);
  let reachable = null;
  for (let i = 0; i < plans.length; i++) {
    const blocked = new Set([...plans[i].filter(p => p.type !== 'coin').map(p => p.lane), ...(plans[i].blocked || [])]);   // blocked: 고가 구조물이 차지한 레인
    const next = [-1, 0, 1].filter(l => !blocked.has(l) && (reachable === null || [...reachable].some(p => Math.abs(p - l) <= reach)));
    if (!next.length) return { ok: false, failedRow: i };
    reachable = new Set(next);
  }
  return { ok: true, failedRow: -1 };
}

export const coinLaneOf = plan => plan.find(p => p.type === 'coin').lane;
// 코인 레인이 장애물과 겹치지 않고, 이웃한 줄의 코인 레인이 시간 안에 이어지는지 확인한다.
export function verifyCoinChain(plans, { gapSeconds = MIN_COIN_GAP_SECONDS, stepTime = LANE_STEP_TIME } = {}) {
  const reach = laneReach(gapSeconds, stepTime);
  for (let i = 0; i < plans.length; i++) {
    const coin = coinLaneOf(plans[i]);
    if (plans[i].some(p => p.type !== 'coin' && p.lane === coin) || (plans[i].blocked || []).includes(coin)) return { ok: false, failedRow: i };
    if (i > 0 && Math.abs(coin - coinLaneOf(plans[i - 1])) > reach) return { ok: false, failedRow: i };
  }
  return { ok: true, failedRow: -1 };
}

// ---- 줄 생성기 (기존 planRow 후보를 검증·필터링) ----
export const planSignature = plan => plan.filter(p => p.type !== 'coin').map(p => `${p.type}@${p.lane}`).sort().join('|');

// 상태를 가진 생성기. next(year)는 planRow와 같은 형식의 계획을 반환한다.
// 후보는 planRow(year, rng)에서 뽑으므로 학년별 장애물 구성 확률은 기존과 같다.
export function createRowPlanner(rng = Math.random, { maxAttempts = 8, coinGapSeconds = MIN_COIN_GAP_SECONDS, features = false } = {}) {
  // Raised decks and jump pads were retired from the production obstacle set.
  // Keep the option for old callers, but never emit those feature rows.
  features = false;
  let history = [];
  let recentKinds = [];
  // features=true일 때만 사용하는 상태: 고가 데크·점프대 구간, 위험 코인, 이동 장애물 (기본값 false는 3-1과 완전히 같다)
  let special = null, cooldown = 0, forced = null;
  let prevCoin = null;
  const reach = laneReach(coinGapSeconds);
  const accept = plan => {
    const coin = coinLaneOf(plan);
    if (prevCoin !== null && Math.abs(coin - prevCoin) > reach) return false;      // 코인 경로 단절 방지
    const last = history[history.length - 1];
    if (last && planSignature(last) === planSignature(plan)) return false;         // 같은 줄 연속 반복 금지
    const [a, b] = history.slice(-2);
    if (a && b && a[0].type === b[0].type && b[0].type === plan[0].type) return false;   // 같은 종류 3연속 금지
    if (a && b && a[0].lane === b[0].lane && b[0].lane === plan[0].lane) return false;  // 같은 레인 3연속 금지
    return true;
  };
  const fallback = () => {
    const coin = prevCoin === null ? 0 : prevCoin;
    const recent = history.slice(-6);
    const counts = OBSTACLE_TYPES.map(t => recent.filter(p => p[0].type === t).length);
    const type = OBSTACLE_TYPES[counts.indexOf(Math.min(...counts))];
    const lanes = [-1, 0, 1].filter(l => l !== coin);
    const plan = [{ type, lane: lanes[Math.floor(rng() * lanes.length)], z: SPAWN_Z }];
    for (let i = 0; i < COIN_COUNT; i++) plan.push({ type: 'coin', lane: coin, z: SPAWN_Z - i * COIN_SPACING });
    return plan;
  };
  // ---- 특수 구간(데크/점프대)과 장식 ----
  // 데크: 줄 i, i+1은 가장자리 레인 L을 데크가 차지(지상 장애물은 1개, L 제외, 코인도 L 제외), 줄 i+2는 출구 여유(L에 장애물 금지)
  // 점프대: 줄 i는 장애물 1개 + 점프대 레인 P는 나머지 빈 레인, 줄 i+1은 P가 비어 있어야 공중 경로가 안전
  const beginRow = year => {
    if (special) { special.age++; if (special.age >= special.rows) { special = null; cooldown = FEATURE_COOLDOWN; } }
    if (!special) {
      if (cooldown > 0 && !forced) cooldown--;
      else {
        const chance = FEATURE_CHANCE[Math.min(3, Math.max(0, year - 1))];
        let pick = forced; forced = null;
        if (!pick) { const r = rng(); pick = r < chance.deck ? 'deck' : r < chance.deck + chance.pad ? 'pad' : null; }
        if (pick) special = { type: pick, age: 0, rows: pick === 'deck' ? 3 : 2, lane: pick === 'deck' ? (rng() < .5 ? -1 : 1) : null };
      }
    }
    let constraint = null;
    if (special?.type === 'deck') constraint = special.age < 2 ? { noLane: special.lane, coinNot: special.lane, single: true } : { noLane: special.lane };
    if (special?.type === 'pad') constraint = special.age === 0 ? { single: true } : { noLane: special.lane };
    return { constraint, special };
  };
  const fits = (plan, k) => {
    if (!k) return true;
    const obstacles = plan.filter(p => p.type !== 'coin');
    if (k.single && obstacles.length !== 1) return false;
    if (k.noLane !== undefined && obstacles.some(o => o.lane === k.noLane)) return false;
    if (k.coinNot !== undefined && coinLaneOf(plan) === k.coinNot) return false;
    return true;
  };
  const constrainedFallback = k => {
    const obstacleLanes = [-1, 0, 1].filter(l => l !== k.noLane);
    const lane = obstacleLanes[Math.floor(rng() * obstacleLanes.length)];
    const coinLanes = [-1, 0, 1].filter(l => l !== lane && l !== k.coinNot);
    const coin = prevCoin === null ? coinLanes[Math.floor(rng() * coinLanes.length)] : coinLanes.reduce((best, l) => Math.abs(l - prevCoin) < Math.abs(best - prevCoin) ? l : best, coinLanes[0]);
    const type = OBSTACLE_TYPES[Math.floor(rng() * 3)];
    const plan = [{ type, lane, z: SPAWN_Z }];
    for (let i = 0; i < COIN_COUNT; i++) plan.push({ type: 'coin', lane: coin, z: SPAWN_Z - i * COIN_SPACING });
    return plan;
  };
  const decorate = (plan, ctx, year) => {
    const sp = ctx.special, obstacles = plan.filter(p => p.type !== 'coin'), coin = coinLaneOf(plan);
    plan.extras = []; plan.blocked = [];
    if (sp?.type === 'deck' && sp.age < 2) plan.blocked.push(sp.lane);
    if (sp?.type === 'pad' && sp.age === 0) sp.lane = [-1, 0, 1].find(l => l !== obstacles[0].lane && l !== coin);
    if (sp?.age === 0 && sp.type === 'deck') {
      plan.extras.push({ type: 'deck', kind: 'deck', lane: sp.lane, z: SPAWN_Z - DECK.length / 2 });
      const obstacleS = rng() < DECK_OBSTACLE_CHANCE ? DECK_OBSTACLE_S : null;     // 데크에는 점프로 넘는 장애물 최대 1개 (점프 사이 거리 확보)
      for (let i = 0; i < DECK_COIN_COUNT; i++) {
        const s = DECK_COIN_START + i * COIN_SPACING;
        if (obstacleS !== null && Math.abs(s - obstacleS) < DECK_ARC_CLEAR) continue;
        plan.extras.push({ type: 'coin', lane: sp.lane, z: SPAWN_Z - s, baseY: DECK.height, air: true });
      }
      if (obstacleS !== null) {
        plan.extras.push({ type: 'barrier', kind: pickKind('barrier', year, rng, []), lane: sp.lane, z: SPAWN_Z - obstacleS, baseY: DECK.height });
        for (const [dz, by] of RISK_ARC) plan.extras.push({ type: 'coin', lane: sp.lane, z: SPAWN_Z - obstacleS + dz, baseY: DECK.height + by, air: true });   // 점프를 유도하는 코인 호
      }
    }
    if (sp?.age === 0 && sp.type === 'pad') {
      plan.extras.push({ type: 'pad', kind: 'pad', lane: sp.lane, z: SPAWN_Z });
      for (let i = 0; i < PAD_COIN_COUNT; i++) {
        const s = PAD_COIN_START + i * PAD_COIN_STEP;
        plan.extras.push({ type: 'coin', lane: sp.lane, z: SPAWN_Z - s, baseY: +(PAD.peak * Math.sin(Math.PI * s / PAD.arcLength)).toFixed(3), air: true });
      }
    }
    for (const o of obstacles) {                     // 위험·보상 코인: 점프/슬라이딩 장애물의 레인에 놓아 코인만 따라가는 플레이를 줄인다
      if (rng() >= RISK_COIN_CHANCE) continue;
      if (o.type === 'barrier') for (const [dz, by] of RISK_ARC) plan.extras.push({ type: 'coin', lane: o.lane, z: o.z + dz, baseY: by, air: true });
      if (o.type === 'gate') for (const dz of RISK_UNDER) plan.extras.push({ type: 'coin', lane: o.lane, z: o.z + dz });
    }
    if (!sp && obstacles.length === 1) {             // 이동 장애물은 특수 구간이 아닌 단일 장애물 줄에서만
      const o = obstacles[0];
      if ((o.kind === 'bike' || o.kind === 'scooter') && rng() < BIKE_MOVE_CHANCE) {
        const xb = laneToX(o.lane), side = xb > 0 ? -1 : xb < 0 ? 1 : (rng() < .5 ? -1 : 1);
        o.move = { x0: side * BIKE_EDGE_X, z0: BIKE_MOVE_Z0, z1: BIKE_MOVE_Z1, wheelR: o.kind === 'bike' ? .4 : .3 };
      } else if (o.kind === 'cart' && year >= 2 && rng() < CART_MOVE_CHANCE) {
        const from = [-1, 0, 1].find(l => l !== o.lane && l !== coin);
        if (Math.abs(from - o.lane) === 1) o.move = { x0: laneToX(from), z0: CART_MOVE_Z0, z1: CART_MOVE_Z1, wheelR: .2 };
      }
    }
  };

  return {
    force(name) { forced = name; },
    next(year, path = 'road') {
      const ctx = features ? beginRow(year) : null;
      const constraint = ctx ? ctx.constraint : null;
      let plan = null;
      for (let i = 0; i < maxAttempts && !plan; i++) { const c = planRow(year, rng); if (accept(c) && fits(c, constraint)) plan = c; }
      if (!plan) plan = constraint ? constrainedFallback(constraint) : fallback();
      // 장애물 type은 그대로 두고, 같은 type 안에서 학년 가중치로 외형(kind)을 고른다. 최근 나온 종류는 확률을 낮춘다.
      for (const p of plan) {
        if (p.type === 'coin') continue;
        p.kind = pickKind(p.type, year, rng, recentKinds.slice(-4), path);
        // Feature sections reserve their lanes for jump-pad/deck traversal;
        // keep a full-width banner out of those non-sliding sequences.
        if (p.kind === 'banner') {
          p.occupiedLanes = [-1, 0, 1];
          p.visualLane = 0;
        }
        recentKinds.push(p.kind);
      }
      if (recentKinds.length > 8) recentKinds = recentKinds.slice(-8);
      // Keep risk coins and vehicle/cart movement, without re-enabling the
      // retired pad/deck feature sections.
      decorate(plan, { special: null }, year);
      if (path !== 'road') for (const e of plan.extras || []) if (e.type === 'barrier') e.kind = pickKind('barrier', year, rng, [], path);   // 데크 위 장애물도 경로에 맞는 종류로
      history.push(plan); if (history.length > 6) history.shift();
      prevCoin = coinLaneOf(plan);
      return plan;
    },
    reset() { history = []; prevCoin = null; recentKinds = []; special = null; cooldown = 0; forced = null; },
  };
}

// =====================================================================
// 3-0: 현재 판정 범위와 실제 모델 크기 기록 (판정 수치는 변경하지 않음)
// =====================================================================
// 개발용 히트박스 표시(?debug=1)와 불일치 분석에 쓰는 데이터다.
// 판정 수치를 바꾸는 작업은 3-1에서 수행한다.

// 기존 item.height로 저장되던 값 (판정에는 쓰이지 않음)
export const ITEM_HEIGHT = { coin: 1, barrier: 1.05, gate: 2.6, books: 2.75 };

// 현재 판정이 실제로 사용하는 범위. 플레이어는 가로로는 점, 세로로는 발 높이(vy)만 쓴다.
// halfWidth: isNearLane의 NEAR_DISTANCE, depth: ITEM_DEPTH, y1: 판정에 쓰이는 높이 기준
export const CURRENT_HITBOX = {
  barrier: { halfWidth: NEAR_DISTANCE, y0: 0, y1: BARRIER_CLEAR_HEIGHT, depth: ITEM_DEPTH.barrier, rule: '같은 레인에서 발 높이가 1.05 이하이면 충돌' },
  gate: { halfWidth: NEAR_DISTANCE, y0: 0, y1: ITEM_HEIGHT.gate, depth: ITEM_DEPTH.gate, rule: '같은 레인에서 슬라이딩 중이고 높이 .2 미만이어야 통과' },
  books: { halfWidth: NEAR_DISTANCE, y0: 0, y1: ITEM_HEIGHT.books, depth: ITEM_DEPTH.books, rule: '같은 레인이면 항상 충돌 (높이 무관)' },
  coin: { halfWidth: NEAR_DISTANCE, y0: 0, y1: COIN_MAX_HEIGHT, depth: ITEM_DEPTH.coin, rule: '같은 레인에서 발 높이가 1.65 미만이면 획득' },
};

// game.js buildItemGroup()의 지오메트리에서 계산한 실제 모델 범위 (아이템 그룹 기준 좌표).
// 모델을 바꾸면 이 표와 docs/runner-changelog.md도 함께 갱신해야 한다.
//  barrier: 윗 가로대 box(0,1.16,0, 2.2x.12x.4) → 윗면 1.22
//  gate: 기둥 box(±1, 1.6, 0, .15x3.2x.3), 아래 가로대 box(0,1.6,0, 2.2x.12x.4) → 통과 가능 높이 1.54
//  books: box 5단, 최대 폭 1.6 (+-.08 어긋남), 윗면 .29+4*.51+.235
//  coin: Torus(.29,.09) 중심 y=1.1
export const MODEL_BOUNDS = {
  barrier: { halfWidth: 1.1, y0: 0, y1: 1.22, depth: .4 },
  gate: { halfWidth: 1.1, y0: 0, y1: 3.2, depth: .4, underBarY: 1.54 },
  books: { halfWidth: .88, y0: 0, y1: 2.565, depth: 1.1 },
  coin: { halfWidth: .38, y0: 1.1 - .38, y1: 1.1 + .38, depth: .76 },
};

// 플레이어 모델 기준값(PLAYER_VISUAL_HALF_WIDTH, PLAYER_FOOT_OFFSET, PLAYER_SLIDE_TOP)은 obstacles.js에 정의하고 위에서 다시 내보낸다.

// 모델과 판정의 차이. 양수는 "시각적으로는 겹치는데 판정에서는 맞지 않는" 정도(m)다.
export function hitboxMismatch(type) {
  const hit = CURRENT_HITBOX[type], model = MODEL_BOUNDS[type];
  const result = {
    // 모델 반폭이 판정 반폭보다 큰 만큼. 음수면 판정이 모델보다 넓다(관대함 아님, 오히려 엄격).
    lateralGap: model.halfWidth - hit.halfWidth,
    // 플레이어 몸 폭까지 고려해, 판정 경계를 넘어서도 몸이 모델과 겹쳐 보이는 거리
    bodyOverlapReach: model.halfWidth + PLAYER_VISUAL_HALF_WIDTH - hit.halfWidth,
  };
  if (type === 'barrier') result.verticalGap = model.y1 - (hit.y1 + PLAYER_FOOT_OFFSET); // 판정 통과선에서 발이 가로대와 겹치는 높이
  if (type === 'gate') result.slideClearance = model.underBarY - PLAYER_SLIDE_TOP;        // 슬라이딩 자세 머리 위 여유
  if (type === 'coin') result.pickupExcess = hit.halfWidth - model.halfWidth;             // 모델보다 넓게 먹히는 거리
  return result;
}

// 개발용 표시용: 판정 상자와 모델 상자의 크기·중심 높이
// kind가 있으면 3-1의 장애물별 히트박스와 부품에서 계산한 모델 경계를, 없으면 3-0 기록(CURRENT_HITBOX, MODEL_BOUNDS)을 쓴다.
export function hitboxBoxes(type, kind) {
  if (kind && SPECIAL_MODEL[kind]) {          // 점프대·데크: 판정 상자는 점프대만 표시(데크는 지지 높이로 동작)
    const m = SPECIAL_MODEL[kind];
    const hit = kind === 'pad' ? { w: 2 * PAD.halfWidth, h: PAD.maxFootHeight, d: PAD.depth, cy: PAD.maxFootHeight / 2, cx: 0, cz: 0 } : { w: 0, h: 0, d: 0, cy: 0, cx: 0, cz: 0 };
    return { hit, model: { w: m.maxX - m.minX, h: m.y1 - m.y0, d: m.maxZ - m.minZ, cy: (m.y0 + m.y1) / 2, cx: (m.minX + m.maxX) / 2, cz: (m.minZ + m.maxZ) / 2 } };
  }
  if (kind && KIND_HITBOX[kind]) {
    const hit = KIND_HITBOX[kind], model = KIND_MODEL[kind];
    // 판정 상자의 높이: 점프 장애물은 발이 닿으면 안 되는 구간(0~clearHeight), 나머지는 모델 높이
    const hitTop = hit.mode === 'jump' ? hit.clearHeight : model.y1;
    return {
      hit: { w: 2 * hit.halfWidth, h: hitTop, d: hit.depth, cy: hitTop / 2, cx: 0, cz: 0 },
      model: { w: model.maxX - model.minX, h: model.y1 - model.y0, d: model.maxZ - model.minZ, cy: (model.y0 + model.y1) / 2, cx: (model.minX + model.maxX) / 2, cz: (model.minZ + model.maxZ) / 2 },
    };
  }
  const dims = box => ({ w: 2 * box.halfWidth, h: box.y1 - box.y0, d: box.depth, cy: (box.y0 + box.y1) / 2, cx: 0, cz: 0 });
  return { hit: dims(CURRENT_HITBOX[type]), model: dims(MODEL_BOUNDS[type]) };
}

// =====================================================================
// 4단계: 점프대·공중 코인, 고가 데크 경로, 이동 장애물, 위험 코인
// =====================================================================

// ---- 공통 ----
export const AIR_COIN_BONUS = 60;        // 공중·데크·점프대 코인은 점수 +60 (위험을 감수한 플레이 보상, 추격 거리 보상은 일반 코인과 같음)
export const THREAT_MARGIN = .9;         // 장애물 판정 반폭 밖 이 거리 안까지 다가와야 "피했다"로 보상 (옆 레인을 그냥 지나가면 보상 없음)
export const AIR_COIN_TOLERANCE = 1.3;   // 공중 코인: 발 높이 차이가 이 값 미만이면 획득
export const BELOW_LAYER = .6;           // 플레이어가 장애물 층보다 이만큼 이상 아래면 충돌하지 않음

// ---- 수직 이동 (지면 높이를 따라가는 점프·낙하) ----
export const GRAVITY = 40;               // 가장자리에서 떨어질 때 중력(m/s²)
export const SNAP_DOWN = .45;            // 이 높이 이하의 내리막은 바닥에 붙어 내려간다 (경사로)
export const STEP_UP = .6;               // 이 이상 높은 지면 쪽으로는 레인 이동을 막는다 (데크 옆면)

// 데크 표면 높이: s는 플레이어가 데크 앞쪽 끝에서 들어간 거리(m)
export function deckSurface(s, d = DECK) {
  if (s <= 0 || s >= d.length) return 0;
  if (s < d.rampUp) return d.height * s / d.rampUp;
  if (s > d.length - d.rampDown) return d.height * (d.length - s) / d.rampDown;
  return d.height;
}
// structures: [{ lane, z }] (z는 데크 중심). 플레이어 x, z 아래의 지면 높이
export function supportHeight(x, z, structures) {
  let h = 0;
  for (const st of structures) {
    if (Math.abs(x - laneToX(st.lane)) >= DECK.halfWidth) continue;
    h = Math.max(h, deckSurface(st.z + DECK.length / 2 - z, DECK));
  }
  return h;
}
// 데크 옆면(수직 벽)으로는 올라갈 수 없다. 경사로 구간이나 충분히 높이 있을 때만 진입 가능
export const canEnterLane = (targetLane, y, z, structures) => supportHeight(laneToX(targetLane), z, structures) - y <= STEP_UP;

export const newVertical = () => ({ jumpTime: 0, jumpDur: JUMP_DURATION, jumpPeak: JUMP_HEIGHT, takeoff: 0, base: 0, fallV: 0, y: 0, landed: false });
export const canJump = (v, support) => v.jumpTime === 0 && v.fallV === 0 && v.base - support < .05;
export const startJump = (v, peak = JUMP_HEIGHT, dur = JUMP_DURATION) => ({ ...v, jumpTime: dur, jumpDur: dur, jumpPeak: peak, takeoff: v.base, fallV: 0 });
// 점프대: 현재 속도에서 arcLength만큼 날아가도록 체공 시간을 정한다 (속도가 달라도 공중 코인 위치가 맞는다)
export const padDuration = currentSpeed => Math.min(PAD.maxDuration, Math.max(PAD.minDuration, PAD.arcLength / currentSpeed));
export const padJump = (v, currentSpeed) => startJump(v, PAD.peak, padDuration(currentSpeed));

// 한 프레임 진행. support는 지금 플레이어 아래 지면 높이. 점프 중에는 포물선 y = takeoff + peak*sin, 내려오다 지면에 닿으면 착지한다.
// 점프가 끝났을 때 지면이 더 낮으면(데크 옆으로 벗어남) 중력으로 낙하하고, 완만한 내리막(경사로)은 바닥에 붙어 내려간다.
export function advanceVertical(v, dt, support) {
  const out = { ...v, landed: false };
  if (v.jumpTime > 0) {
    out.jumpTime = Math.max(0, v.jumpTime - dt);
    const yAir = out.takeoff + out.jumpPeak * Math.sin(out.jumpTime / out.jumpDur * Math.PI);
    if (out.jumpTime > 0) {
      if (out.jumpTime < out.jumpDur / 2 && yAir <= support + 1e-9) { out.jumpTime = 0; out.base = support; out.fallV = 0; out.y = support; out.landed = true; return out; }
      out.y = Math.max(yAir, support);
      return out;
    }
    out.base = out.takeoff;
    out.fallV = out.jumpPeak * Math.PI / out.jumpDur;   // 포물선이 끝나는 순간의 하강 속도를 낙하로 이어 받는다 (데크 끝을 넘어 점프했을 때 공중에서 멈추지 않게)
  }
  if (support >= out.base || out.base - support <= SNAP_DOWN) { out.base = support; out.fallV = 0; }
  else {
    out.fallV += GRAVITY * dt;
    out.base = Math.max(support, out.base - out.fallV * dt);
    if (out.base === support) { out.fallV = 0; out.landed = true; }
  }
  out.y = out.base;
  return out;
}

// ---- 이동 장애물 ----
// move: { x0, z0, z1, wheelR } (z는 아이템 중심 z). 최종 레인 x1은 lane의 중심이다.
// 판정에는 최종 레인(item.lane)만 쓰며, 이동은 접촉 구간(z≈4)보다 한참 앞에서 끝나므로 피할 시간이 있다.
export function moverX(move, x1, z) {
  const p = (z - move.z0) / (move.z1 - move.z0);
  if (p <= 0) return move.x0;
  if (p >= 1) return x1;          // 끝점은 정확히 최종 레인 중심
  return move.x0 + (x1 - move.x0) * p * p * (3 - 2 * p);
}
// 가로로 dx만큼 굴러간 바퀴의 회전각(로컬 z축). 모델이 -x쪽으로 갈 때는 그룹을 y로 뒤집으므로 항상 같은 부호다.
export const wheelDelta = (dx, radius) => -Math.abs(dx) / radius;

// ---- 줄 생성기 설정 (features=true에서만 사용) ----
export const FEATURE_CHANCE = [{ deck: .12, pad: .12 }, { deck: .14, pad: .12 }, { deck: .16, pad: .10 }, { deck: .16, pad: .10 }];
export const FEATURE_COOLDOWN = 4;               // 특수 구간이 끝난 뒤 쉬는 줄 수
export const DECK_OBSTACLE_CHANCE = .6, DECK_OBSTACLE_S = 38;   // 데크 위 점프 장애물 (앞쪽 끝에서 38m)
export const DECK_COIN_COUNT = 11, DECK_COIN_START = 17;
export const PAD_COIN_COUNT = 8, PAD_COIN_START = 4, PAD_COIN_STEP = (PAD.arcLength - 2 * PAD_COIN_START) / (PAD_COIN_COUNT - 1);
export const RISK_COIN_CHANCE = .7;
// 점프 장애물 위 코인 호: [장애물 기준 z 차이, baseY]. 실제 점프(최고 2.55, ±4m에서 약 2.3, ±8m에서 약 1.5)를 따라 올라갔다 내려오고,
// 앞쪽 첫 코인(.9)만 지상에서도 먹을 수 있어 점프로 이어지게 유도한다.
export const RISK_ARC = [[8, .9], [4, 1.6], [0, 2.0], [-4, 1.6], [-8, .9]];
export const DECK_ARC_CLEAR = 9.5;               // 데크 장애물 주변에는 평지 코인 대신 호 코인을 놓는다
export const RISK_UNDER = [3, 0, -3, -6];                                    // 슬라이딩 장애물 아래 코인 줄
// Vehicle cross-lane motion spans 22.5m instead of 18m: 80% lateral speed
// while preserving the midpoint and the existing spawn cadence.
export const BIKE_MOVE_CHANCE = .6, BIKE_EDGE_X = 4.0, BIKE_MOVE_Z0 = -32.25, BIKE_MOVE_Z1 = -9.75;
export const CART_MOVE_CHANCE = .55, CART_MOVE_Z0 = -44, CART_MOVE_Z1 = -24;
