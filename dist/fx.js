// 달리기 시각 효과: 먼지·불꽃 파티클(Points 2개), 속도선(LineSegments 1개), 가속 잔상(단순 실루엣 3개).
// 파티클은 고정 크기 링 버퍼를 재사용하므로 할당·dispose가 없고 draw call은 최대 4개다.
import * as THREE from './vendor/three.module.js';

export const DUST_MAX = 150, SPARK_MAX = 120, STREAK_COUNT = 36, GHOST_DELAYS = [3, 6, 9];
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const rgb = hex => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

function makeSystem(max, { blending, size, opacity, gravity, drag, fade }) {
  const geometry = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -100;               // 처음에는 모두 화면 밖
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, depthWrite: false, blending, sizeAttenuation: true }));
  points.frustumCulled = false;
  return { points, geometry, pos, col, col0: new Float32Array(max * 3), vel: new Float32Array(max * 3), life: new Float32Array(max), life0: new Float32Array(max).fill(1), next: 0, max, gravity, drag, fade, alive: 0 };
}
function emit(s, x, y, z, vx, vy, vz, life, color) {
  const i = s.next; s.next = (s.next + 1) % s.max;
  s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z;
  s.vel[i * 3] = vx; s.vel[i * 3 + 1] = vy; s.vel[i * 3 + 2] = vz;
  s.life[i] = life; s.life0[i] = life;
  const [r, g, b] = rgb(color); s.col0[i * 3] = r; s.col0[i * 3 + 1] = g; s.col0[i * 3 + 2] = b;
  s.col[i * 3] = r; s.col[i * 3 + 1] = g; s.col[i * 3 + 2] = b;
}
function step(s, dt) {
  let alive = 0;
  for (let i = 0; i < s.max; i++) {
    if (s.life[i] <= 0) continue;
    s.life[i] -= dt;
    if (s.life[i] <= 0) { s.pos[i * 3 + 1] = -100; continue; }
    alive++;
    const k = 1 - s.drag * dt, t = s.life[i] / s.life0[i];
    s.vel[i * 3] *= k; s.vel[i * 3 + 2] *= k; s.vel[i * 3 + 1] = s.vel[i * 3 + 1] * k + s.gravity * dt;
    s.pos[i * 3] += s.vel[i * 3] * dt; s.pos[i * 3 + 1] = Math.max(.03, s.pos[i * 3 + 1] + s.vel[i * 3 + 1] * dt); s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
    for (let c = 0; c < 3; c++) s.col[i * 3 + c] = s.fade[c] + (s.col0[i * 3 + c] - s.fade[c]) * t;   // 시간이 지나면 배경색(먼지) 또는 검정(불꽃)으로 사라진다
  }
  s.alive = alive;
  s.geometry.attributes.position.needsUpdate = true; s.geometry.attributes.color.needsUpdate = true;
}

export function createFx(scene) {
  const dust = makeSystem(DUST_MAX, { blending: THREE.NormalBlending, size: .5, opacity: .85, gravity: -.4, drag: 1.4, fade: [.34, .42, .47] });
  const spark = makeSystem(SPARK_MAX, { blending: THREE.AdditiveBlending, size: .3, opacity: 1, gravity: -7, drag: .5, fade: [0, 0, 0] });
  scene.add(dust.points, spark.points);

  // 속도선: 카메라 쪽으로 흘러오는 긴 선. 평소에는 투명해서 그리지 않는다.
  const streakPos = new Float32Array(STREAK_COUNT * 6), streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3).setUsage(THREE.DynamicDrawUsage));
  const streakMat = new THREE.LineBasicMaterial({ color: 0xd9f3ff, transparent: true, opacity: 0, depthWrite: false });
  const streaks = new THREE.LineSegments(streakGeo, streakMat); streaks.frustumCulled = false; streaks.visible = false; scene.add(streaks);
  const sx = [], sy = [], sz = [], sl = [];
  const respawn = (i, far) => { const side = Math.random() < .5 ? -1 : 1; sx[i] = side * rand(1.9, 7); sy[i] = rand(.3, 6.5); sz[i] = far ? rand(-95, -20) : rand(-95, -80); sl[i] = rand(3, 8); };
  for (let i = 0; i < STREAK_COUNT; i++) respawn(i, true);

  // 가속 잔상: 단순한 반투명 실루엣을 플레이어의 지난 위치에 늘어놓는다.
  const ghostBox = new THREE.BoxGeometry(1, 1, 1), ghostSphere = new THREE.SphereGeometry(1, 8, 6);
  const ghosts = GHOST_DELAYS.map((delay, k) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0x59e1ff, transparent: true, opacity: 0, depthWrite: false });
    const g = new THREE.Group(), add = (geo, x, y, z, w, h, d) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(w, h, d); g.add(m); };
    add(ghostBox, 0, 1.5, 0, .65, .85, .38); add(ghostSphere, 0, 2.25, 0, .3, .34, .28); add(ghostBox, -.19, .55, 0, .24, 1.0, .27); add(ghostBox, .19, .55, 0, .24, 1.0, .27);
    g.visible = false; scene.add(g);
    return { g, mat, delay, base: [.34, .22, .12][k] };
  });
  const history = [];

  return {
    // 달리는 중 발밑 먼지. flow는 도로가 흘러오는 속도(m/s)라서 먼지가 뒤로 밀려난다.
    runDust(x, y, z, flow, ratio, dt, state) {
      state.acc = (state.acc || 0) + dt * 9 * clamp(ratio, .6, 1.6);
      while (state.acc >= 1) { state.acc -= 1; emit(dust, x + rand(-.25, .25), y + .08, z + .25, rand(-.5, .5), rand(.3, 1.0), flow * rand(.7, .95), rand(.35, .6), 0xcdbf9f); }
    },
    landBurst(x, y, z, flow, power = 1) {
      const n = Math.round(10 * power);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rand(-.2, .2), v = rand(1.5, 3.2) * power; emit(dust, x, y + .1, z, Math.cos(a) * v, rand(.4, 1.2), Math.sin(a) * v + flow * .5, rand(.4, .7), 0xe6d9b8); }
    },
    slideSparks(x, y, z, flow, dt, state) {
      state.sacc = (state.sacc || 0) + dt * 40;
      while (state.sacc >= 1) { state.sacc -= 1; emit(spark, x + rand(-.3, .3), y + .08, z + rand(-.1, .5), rand(-1.4, 1.4), rand(.8, 2.4), flow * rand(.5, .9), rand(.18, .38), Math.random() < .5 ? 0xffd45a : 0xff8a2a); }
    },
    itemBurst(x, y, z, flow, color, n = 14) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = rand(-.3, 1), v = rand(2, 4.2); emit(spark, x, y, z, Math.cos(a) * v, e * v + 1, Math.sin(a) * v + flow * .3, rand(.35, .65), color); }
    },
    hitBurst(x, y, z, flow) {
      for (let i = 0; i < 20; i++) { const a = Math.random() * Math.PI * 2, v = rand(2, 5); emit(spark, x, y + 1.2, z, Math.cos(a) * v, rand(.5, 4), Math.sin(a) * v + flow * .4, rand(.3, .6), Math.random() < .5 ? 0xff5a2a : 0xffc04a); }
    },
    // 매 프레임: 파티클 진행, 속도선, 잔상. ratio는 기준 속도 대비 현재 속도, flow는 도로 속도, player는 플레이어 그룹
    update(dt, { flow, ratio, boost, player, show = true }) {
      step(dust, dt); step(spark, dt);
      const alpha = show ? clamp((ratio - 1.04) * 2.2, 0, .6) : 0;
      streakMat.opacity = alpha; streaks.visible = alpha > .02;
      if (streaks.visible) {
        for (let i = 0; i < STREAK_COUNT; i++) {
          sz[i] += flow * dt * 1.15;
          if (sz[i] - sl[i] > 16) respawn(i, false);
          const len = sl[i] * clamp(ratio, 1, 1.5);
          streakPos.set([sx[i], sy[i], sz[i], sx[i], sy[i], sz[i] - len], i * 6);
        }
        streakGeo.attributes.position.needsUpdate = true;
      }
      history.push({ x: player.position.x, y: player.position.y, z: player.position.z });
      if (history.length > 12) history.shift();
      const factor = show && boost ? 1 : 0;
      for (const gh of ghosts) {
        const h = history[Math.max(0, history.length - 1 - gh.delay)];
        gh.mat.opacity += (gh.base * factor - gh.mat.opacity) * clamp(dt * 10, 0, 1);
        gh.g.visible = gh.mat.opacity > .015 && !!h;
        if (gh.g.visible) gh.g.position.set(h.x, h.y, h.z + gh.delay * .12);   // 지난 위치에서 살짝 뒤(카메라 쪽)에 남겨 몸과 겹치지 않게 한다
      }
    },
    reset() {
      for (const s of [dust, spark]) { s.life.fill(0); for (let i = 0; i < s.max; i++) s.pos[i * 3 + 1] = -100; s.alive = 0; s.geometry.attributes.position.needsUpdate = true; }
      history.length = 0; for (const gh of ghosts) { gh.mat.opacity = 0; gh.g.visible = false; }
    },
    stats() { return { dust: dust.alive, spark: spark.alive, streaksVisible: streaks.visible, ghostsVisible: ghosts.filter(g => g.g.visible).length, drawCalls: 4 }; },
  };
}
