// 갈림길(골목 / 강의동 복도 / 직진) 진행 규칙. THREE·DOM에 의존하지 않는 순수 함수라 Node에서 테스트한다.
// 흐름: idle → (표지 생성) approach → (표지가 결정선에 도달) path(경로 구간) → exit(환경 구간이 모두 지나갈 때까지) → idle
//  - approach 동안에는 장애물과 특수 구간을 만들지 않아 갈림길 직전에 피할 수 없는 장애물이 없다.
//  - 결정은 기존 레인 위치로 한다: 왼쪽 레인 = 골목, 가운데 = 직진, 오른쪽 레인 = 강의동.
//  - 경로 구간이 시작되면 앞쪽의 남은 코인만 치우므로 입구 앞 도로에는 장애물이 없다.
import { SEGMENT_LENGTH } from './obstacles.js';
import { SPAWN_Z, LANE_WIDTH, PLAYER_Z, COIN_SPACING } from './runner-rules.js';
import { eventTimes } from './core.js';

export const FORK = {
  firstAt: 8,                  // 첫 갈림길 표지가 나오는 시간(state.elapsed, 초)
  afterPath: 6,                // 골목·강의동을 지나 도로로 복귀한 뒤 다음 표지까지 간격(초)
  afterRoad: 14,               // 직진을 고른 뒤 다음 표지까지 간격(초). 직진만 골라도 한 판에 5번을 넘기지 않는다
  maxForks: 5,                 // 한 판 최대 갈림길 수. 경로를 고르면 한 번에 약 25초가 걸려 보통 3~5번 나온다
  warnSeconds: 3,              // 결정선 도달 약 3초 전에 방향·선택 방법을 안내한다
  approachMargin: 1.5,         // 표지부터 결정선까지 걸리는 시간에 더하는 여유(초): 선택 이벤트와 겹치지 않게 한다
  decisionZ: 4,                // 표지가 이 z에 닿으면 선택 확정(플레이어 위치)
  chooseX: LANE_WIDTH / 2,     // |laneX|가 이 값을 넘으면 옆길(레인 이동 중간 지점)
  segments: 8,                 // 경로 구간 개수(1개 60m). 약 11초 동안 경로 안에서 장애물이 나온다
  initialSegments: 4,          // 선택 직후 한꺼번에 깔아 두는 구간 수(입구 앞 14m부터 SPAWN_Z 너머까지)
  frontZ: 14,                  // 첫 구간의 앞쪽 끝(카메라 뒤)
  entryCoinSeconds: .6,        // 경로 진입 직후 첫 코인(또는 활성 아이템)이 플레이어에게 닿는 시간(초)
  entrySafeSeconds: 1.6,       // 진입 직후 장애물이 없는 안전 구간(초). 첫 경로 줄은 이보다 멀리 놓는다
  entryCoinClear: .6,          // 진입 코인 줄은 첫 경로 줄보다 이 시간(초)만큼 앞에서 끝난다(첫 장애물을 피할 여유)
  entryMaxCoins: 10,
  minDeckGap: 3.4,             // 데크 생성 후 표지를 내기까지 필요한 시간(초). 표지가 데크와 겹치지 않게 한다
};
export const PATH_OF_LANE = { '-1': 'alley', '0': 'road', '1': 'hall' };

export const chooseBranch = laneX => laneX < -FORK.chooseX ? 'alley' : laneX > FORK.chooseX ? 'hall' : 'road';

export const newBranch = () => ({ phase: 'idle', path: 'road', forkAt: FORK.firstAt, sign: null, segsSpawned: 0, lastSeg: null, lastDeckAt: -99, yaw: 0, fade: 0, tint: 0, count: 0, warned: false, choices: { alley: 0, hall: 0, road: 0 } });

// 표지를 지금 내보내도 되는가. clear: 선택 이벤트·학년 전환과 겹치지 않는지(forkWindowClear). lastDeckAt은 고가 데크·점프대가 나온 시간이다.
export const canSpawnSign = (b, elapsed, clear = true) => b.phase === 'idle' && b.count < FORK.maxForks && clear && elapsed >= b.forkAt && elapsed - b.lastDeckAt >= FORK.minDeckGap;

// 표지가 나와 결정선에 닿을 때까지(+여유) 선택 이벤트와 학년 전환(26)이 없어야 한다.
// 이벤트 시각은 고정값이 아니라 core.js의 eventTimes(state)를 따른다(1학년은 4번, 수업 결석 학년은 1번 더).
// times를 생략하면 기본 학년(이벤트 3번) 시각을 쓴다. 게임에서는 항상 현재 state의 시각을 넘긴다.
export const YEAR_END = 26;
export const approachSeconds = runSpeed => (FORK.decisionZ - SPAWN_Z) / runSpeed + FORK.approachMargin;
export function forkWindowClear(yearTime, eventIndex, runSpeed, times = eventTimes({ year: 0, skipClassYear: -1 })) {
  const end = yearTime + approachSeconds(runSpeed);
  if (end >= YEAR_END) return false;
  for (let i = eventIndex; i < times.length; i++) if (times[i] <= end) return false;
  return true;
}
// 결정선까지 남은 시간(초)과 안내 시점
export const secondsToDecision = (signZ, runSpeed) => (FORK.decisionZ - signZ) / runSpeed;
export const shouldWarn = (b, signZ, runSpeed) => b.phase === 'approach' && !b.warned && secondsToDecision(signZ, runSpeed) <= FORK.warnSeconds;
// 도로 복귀 후 다음 표지 시간
export const nextForkAt = (elapsed, pickedPath) => elapsed + (pickedPath === 'road' ? FORK.afterRoad : FORK.afterPath);

// approach 동안에는 코인만 허용한다(장애물·점프대·데크는 만들지 않는다)
export const filterApproachPlan = plan => { const keep = plan.filter(p => p.type === 'coin'); keep.extras = []; keep.blocked = []; return keep; };

// 경로 진입 직후 배치. 진입하면 앞쪽 코인을 치우고 줄을 SPAWN_Z에서 새로 만들기 때문에, 그대로 두면 첫 줄이 닿기까지 (PLAYER_Z-SPAWN_Z)/속도(약 4~5초) 동안 빈 길이 된다.
//  coins: 현재 레인에 바로 깔 코인 z(가까운 것부터). 첫 코인은 entryCoinSeconds 뒤에 닿는다.
//  rows : 경로 줄의 z(가까운 것부터). 첫 줄은 안전 구간(entrySafeSeconds) 너머, 이후 평소 줄 간격(spacing), 마지막은 SPAWN_Z라 이후 스폰과 간격이 이어진다.
export function entryLayout(runSpeed, spacing) {
  const k = Math.max(0, Math.floor((PLAYER_Z - FORK.entrySafeSeconds * runSpeed - SPAWN_Z) / spacing));
  const rows = []; for (let j = k; j >= 0; j--) rows.push(SPAWN_Z + j * spacing);
  const coinStart = PLAYER_Z - FORK.entryCoinSeconds * runSpeed, coinEnd = rows[0] + FORK.entryCoinClear * runSpeed;
  const coins = []; for (let z = coinStart; z >= coinEnd - 1e-9 && coins.length < FORK.entryMaxCoins; z -= COIN_SPACING) coins.push(z);
  return { coins, rows };
}

// 표지가 결정선에 도달했는지
export const reachedDecision = signZ => signZ >= FORK.decisionZ;

// 구간 z 중심 목록: 앞쪽 끝이 frontZ에서 시작해 뒤(-z)로 이어 붙인다
export const initialSegmentZ = () => Array.from({ length: FORK.initialSegments }, (_, i) => FORK.frontZ - SEGMENT_LENGTH / 2 - i * SEGMENT_LENGTH);

// 마지막 구간이 한 구간 길이만큼 다가오면 다음 구간을 이어 붙인다. 더 붙일 구간이 없으면 null.
export const nextSegmentZ = (b, lastZ) => b.segsSpawned < FORK.segments && lastZ >= initialSegmentZ()[FORK.initialSegments - 1] + SEGMENT_LENGTH ? lastZ - SEGMENT_LENGTH : null;

// 마지막 구간의 먼 쪽 끝이 줄 생성 위치를 지나 가까워지면 경로 줄 생성을 끝내고 도로 줄로 돌아간다
export const pathRowsEnded = (b, lastZ) => b.segsSpawned >= FORK.segments && lastZ - SEGMENT_LENGTH / 2 >= SPAWN_Z;

// 카메라 시점 흔들림: yaw는 -1(왼쪽)~1(오른쪽)에서 0으로 돌아오는 값. 월드를 회전시키지 않고 시선만 옮겨 꺾어 들어가는 느낌을 준다.
export const cameraSwing = yaw => ({ lookX: yaw * 7, posX: yaw * 1.2, roll: -yaw * .045 });
