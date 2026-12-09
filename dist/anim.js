// 캐릭터 자세 계산. THREE에 의존하지 않는 순수 함수라 Node에서 테스트할 수 있다.
// 회전 방향 규칙(캐릭터는 -z 방향을 본다): 팔·다리의 rotation.x가 +이면 앞(위)으로, -이면 뒤로 움직인다.
// 몸통 g.rotation.x가 -이면 앞으로 숙이고, +이면 뒤로 눕는다. 팔 rotation.z는 왼팔(-x쪽)이 -, 오른팔이 +일 때 바깥으로 벌어진다.

export const SLIDE_SCALE = .48;          // 슬라이딩 자세의 세로 비율. 장애물 통로 판정(PLAYER_SLIDE_TOP)이 이 값을 전제로 한다.
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// 발 구르는 속도(rad/s). 위상은 속도로 적분해서 쓰므로 속도가 바뀌어도 자세가 튀지 않는다.
export const cadence = speed => 11 + speed * .22;
export const advancePhase = (phase, dt, speed) => phase + cadence(speed) * dt;

// 좌우 이동 속도(m/s)에서 몸의 기울기를 계산
export function leanFromVelocity(vx) {
  return { roll: clamp(-vx * .035, -.32, .32), yaw: clamp(-vx * .03, -.25, .25) };
}

// 지금 어떤 동작인지
export function poseState({ jumpTime = 0, jumpDur = .94, jumpPeak = 2.55, fallV = 0, slideTime = 0, y = 0, support = 0 }) {
  if (jumpTime > 0) { const rising = jumpTime > jumpDur / 2; return jumpPeak > 3 ? (rising ? 'superRise' : 'superFall') : (rising ? 'rise' : 'fall'); }
  if (fallV > 0 || y - support > .3) return 'drop';
  if (slideTime > 0) return 'slide';
  return 'run';
}

// 동작별 목표 자세. sr: 기준 속도 대비 현재 속도 비율
export function playerPose(state, phase, sr = 1) {
  const s = Math.sin(phase), c = Math.cos(phase), amp = clamp(sr, .7, 1.3);
  switch (state) {
    case 'rise': return { armX: [2.6, 2.6], armZ: [-.25, .25], legX: [1.0, -.5], bob: 0, pitch: -.12, scaleX: 1, scaleY: 1 };
    case 'fall': return { armX: [1.3, 1.3], armZ: [-.6, .6], legX: [.6, .6], bob: 0, pitch: -.05, scaleX: 1, scaleY: 1 };
    case 'superRise': return { armX: [1.5, 1.5], armZ: [-1.3, 1.3], legX: [.35, -.35], bob: 0, pitch: -.32, scaleX: 1, scaleY: 1 };
    case 'superFall': return { armX: [1.2, 1.2], armZ: [-1.0, 1.0], legX: [.5, .1], bob: 0, pitch: -.18, scaleX: 1, scaleY: 1 };
    case 'drop': return { armX: [2.1 + s * .7, 2.1 - s * .7], armZ: [-.5, .5], legX: [.8 + s * .5, .8 - s * .5], bob: 0, pitch: -.05, scaleX: 1, scaleY: 1 };
    case 'slide': return { armX: [-.9, -.9], armZ: [-.2, .2], legX: [1.35, 1.2], bob: 0, pitch: .8, scaleX: 1, scaleY: SLIDE_SCALE };
    default: return { armX: [s * .85 * amp, -s * .85 * amp], armZ: [0, 0], legX: [-s * .95 * amp, s * .95 * amp], bob: Math.abs(c) * .07 * amp, pitch: -(.08 + .07 * (amp - 1)), scaleX: 1, scaleY: 1 };
  }
}

// 교수님 자세: closeness(0 멀다~1 바로 뒤), reach(0~1 손을 뻗는 정도), lunge(0~1 충돌 직후 덮치는 정도)
export function chasePose(phase, closeness, reach, lunge = 0) {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 1 + closeness * .25, r = clamp(reach + lunge * .6, 0, 1);
  return {
    armX: [s * .85 * amp * (1 - r) + 1.55 * r + s * .12 * r, -s * .85 * amp * (1 - r) + 1.55 * r - s * .12 * r],   // 가까워질수록 두 팔을 앞으로 쭉 뻗는다
    armZ: [0, 0],
    legX: [-s * .95 * amp, s * .95 * amp],
    bob: Math.abs(c) * (.07 + closeness * .05),
    pitch: -(.1 + closeness * .12 + lunge * .12),     // 몸을 앞으로 숙인다
    scaleX: 1, scaleY: 1,
  };
}

// 착지 충격: t는 1에서 0으로 줄어드는 값
export function landingSquash(t) { return { scaleX: 1 + .1 * t, scaleY: 1 - .2 * t }; }

// 자세를 캐릭터 객체(g, hips, arms[2], legs[2])에 적용한다. lean은 { roll, yaw }, wobble은 달릴 때 좌우 흔들림.
export function applyPose(c, pose, lean = { roll: 0, yaw: 0 }, wobble = 0, squash = null) {
  for (let i = 0; i < 2; i++) { c.arms[i].rotation.x = pose.armX[i]; c.arms[i].rotation.z = pose.armZ[i]; c.legs[i].rotation.x = pose.legX[i]; }
  c.hips.position.y = pose.bob;
  c.g.rotation.x = pose.pitch;
  c.g.rotation.z = lean.roll + wobble;
  c.g.rotation.y = lean.yaw;
  c.g.scale.x = squash ? squash.scaleX : pose.scaleX;
  c.g.scale.y = squash && pose.scaleY === 1 ? squash.scaleY : pose.scaleY;
}
