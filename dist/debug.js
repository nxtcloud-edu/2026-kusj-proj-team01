// 개발용 성능 측정과 히트박스 표시. URL에 ?debug=1이 있을 때만 game.js가 동적으로 불러온다.
// 일반 실행에서는 이 파일이 로드되지 않는다.
import * as THREE from './vendor/three.module.js';
import { hitboxBoxes, PLAYER_Z, PLAYER_FOOT_OFFSET } from './runner-rules.js';
import { KIND_DEFS, defOf, DECK } from './obstacles.js';

// 최근 capacity개 프레임 시간(ms)으로 FPS·평균·최대·95퍼센타일을 계산한다. (순수 함수, 테스트 대상)
export function createFrameStats(capacity = 120, longMs = 25) {
  let samples = [], long = 0, total = 0;
  return {
    push(ms) {
      if (!(ms >= 0) || !Number.isFinite(ms)) return;
      samples.push(ms); if (samples.length > capacity) samples.shift();
      total++; if (ms > longMs) long++;
    },
    summary() {
      if (!samples.length) return { fps: 0, avg: 0, max: 0, p95: 0, long, total, samples: 0 };
      const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
      const sorted = [...samples].sort((a, b) => a - b);
      return { fps: 1000 / avg, avg, max: sorted[sorted.length - 1], p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * .95))], long, total, samples: samples.length };
    },
    reset() { samples = []; long = 0; total = 0; },
  };
}

// getStats: game.js가 넘기는 { items, mode, pool, signTextures, signGeometries }
export function createDebugTools({ renderer, scene, player, spawnItem, clearItems, forceFeature = () => {}, hooks = {}, getItems, getStats }) {
  const frames = createFrameStats();
  let hitboxOn = true, last = 0, lastPanel = 0;

  const panel = document.createElement('pre');
  panel.id = 'debugPanel';
  Object.assign(panel.style, {
    position: 'fixed', right: '8px', top: '96px', margin: '0', padding: '6px 8px', zIndex: '9999', pointerEvents: 'none',
    font: '11px/1.35 Consolas, monospace', color: '#9fffa8', background: 'rgba(0,0,0,.62)', borderRadius: '4px', whiteSpace: 'pre',
  });
  document.body.appendChild(panel);

  // 선 재질·지오메트리는 모두 공유한다. 아이템 제거 시에도 dispose하지 않는다.
  const hitMaterial = type => lineMaterials[type === 'coin' ? 'pickup' : 'hit'];
  const lineMaterials = {
    hit: new THREE.LineBasicMaterial({ color: 0xff3b3b, depthTest: false, transparent: true }),
    pickup: new THREE.LineBasicMaterial({ color: 0x3bff7a, depthTest: false, transparent: true }),
    model: new THREE.LineBasicMaterial({ color: 0x39d5ff, depthTest: false, transparent: true }),
    player: new THREE.LineBasicMaterial({ color: 0xffe14a, depthTest: false, transparent: true }),
  };
  const edgeCache = new Map();
  const edges = (w, h, d) => {
    const key = [w, h, d].map(n => n.toFixed(3)).join('x');
    if (!edgeCache.has(key)) edgeCache.set(key, new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)));
    return edgeCache.get(key);
  };
  const line = (geometry, material, y, x = 0, z = 0) => { const l = new THREE.LineSegments(geometry, material); l.position.set(x, y, z); l.renderOrder = 999; return l; };

  function attachHitbox(item) {
    if (item.g.userData.debugBox || item.type === 'deck' || item.type === 'mover' || item.noJudge) return;   // 데크는 지지 높이로 동작하고, 팀의 mover는 자체 판정(|x차이|<1.2)이라 상자를 그리지 않는다
    const { hit, model } = hitboxBoxes(item.type, item.kind);
    const group = new THREE.Group();
    group.add(line(edges(hit.w, hit.h, hit.d), hitMaterial(item.type), hit.cy, hit.cx, hit.cz));   // 현재 판정 범위
    group.add(line(edges(model.w, model.h, model.d), lineMaterials.model, model.cy, model.cx, model.cz)); // 실제 모델 범위(부품에서 계산)
    item.g.add(group);
    item.g.userData.debugBox = group;
  }

  // 플레이어 발 위치 표시: 세로 판정 기준은 발 높이뿐이다.
  const marker = line(edges(.3, .06, .5), lineMaterials.player, 0);
  scene.add(marker);

  const onKey = e => { if (e.code === 'KeyH' && !e.repeat) hitboxOn = !hitboxOn; };
  document.addEventListener('keydown', onKey);

  function metrics() {
    const info = renderer.info, extra = getStats();
    const s = frames.summary();
    return {
      fps: s.fps, frameAvgMs: s.avg, frameMaxMs: s.max, frameP95Ms: s.p95, longFrames: s.long, frames: s.total,
      drawCalls: info.render.calls, triangles: info.render.triangles, points: info.render.points, lines: info.render.lines,
      geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs ? info.programs.length : 0,
      heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
      ...extra,
    };
  }

  function drawPanel() {
    const m = metrics();
    const pool = Object.entries(m.pool || {}).map(([k, v]) => `${k} ${v.inUse}/${v.created}`).join('  ');
    panel.textContent = [
      `DEBUG  H: 히트박스 ${hitboxOn ? 'ON' : 'OFF'}`,
      `FPS ${m.fps.toFixed(1)}  평균 ${m.frameAvgMs.toFixed(1)}ms  p95 ${m.frameP95Ms.toFixed(1)}ms  최대 ${m.frameMaxMs.toFixed(1)}ms`,
      `25ms 초과 프레임 ${m.longFrames}/${m.frames}`,
      `draw calls ${m.drawCalls}  triangles ${m.triangles}`,
      `geometries ${m.geometries}  textures ${m.textures}  programs ${m.programs}`,
      `items ${m.items}  mode ${m.mode}`,
      `pool(사용/생성) ${pool || '-'}`,
      `sign 캐시 텍스처 ${m.signTextures}  지오메트리 ${m.signGeometries}`,
      m.heapMB === null ? 'JS heap: 지원 안 됨' : `JS heap ${m.heapMB.toFixed(1)} MB`,
      '청록: 모델 범위 / 빨강·초록: 현재 판정 / 노랑: 플레이어 발',
    ].join('\n');
  }

  // 모델 확인용: 시작 화면(아이템이 움직이지 않는 상태)에서 장애물을 한 줄에 3개씩 늘어놓는다.
  // kinds를 생략하면 모든 종류를 3줄로 배치한다. z0는 첫 줄 위치, step은 줄 간격.
  function showcase(kinds = Object.keys(KIND_DEFS), z0 = -8, step = 9) {
    clearItems();
    kinds.forEach((kind, i) => {
      const z = z0 - Math.floor(i / 3) * step;
      spawnItem(defOf(kind).type, (i % 3) - 1, kind === 'deck' ? z - DECK.length / 2 : z, kind);   // 데크는 앞쪽 끝이 z에 오도록 중심을 뒤로 민다
    });
  }

  // force('deck' | 'pad'): 다음 줄부터 고가 데크나 점프대 구간을 시작한다 (실제 플레이 중 확인용)
  window.campusRunDebug = { metrics, showcase, force: forceFeature, hooks, toggleHitbox: () => (hitboxOn = !hitboxOn), resetFrames: () => frames.reset() };

  return {
    // 렌더 직후 매 프레임 호출. renderer.info는 마지막 render 기준이다.
    frame(time) {
      if (last) frames.push(time - last);
      last = time;
      for (const item of getItems()) { attachHitbox(item); const box = item.g.userData.debugBox; if (box) box.visible = hitboxOn; }
      marker.visible = hitboxOn;
      marker.position.set(player.g.position.x, player.g.position.y + PLAYER_FOOT_OFFSET, PLAYER_Z);
      if (time - lastPanel > 500) { lastPanel = time; drawPanel(); }
    },
  };
}
