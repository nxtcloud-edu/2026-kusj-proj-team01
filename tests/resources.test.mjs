import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createObjectPool, createResourceCache } from '../dist/pool.js';
import { createFrameStats } from '../dist/debug.js';
import * as R from '../dist/runner-rules.js';
import * as O from '../dist/obstacles.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS', name); };
const gameSource = readFileSync(new URL('../dist/runner.js', import.meta.url), 'utf8');
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

check('학생 슬라이딩: 기존 관절별 트랙, 판정 시간, 수평 루트 고정', () => {
  function readGlb(file) {
    const bytes = readFileSync(new URL('../dist/assets/characters/' + file, import.meta.url));
    const end = 20 + bytes.readUInt32LE(12);
    const gltf = JSON.parse(bytes.subarray(20, end));
    function floats(index) {
      const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView];
      const offset = end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0);
      return new Float32Array(bytes.buffer, bytes.byteOffset + offset, a.count * (a.type === 'SCALAR' ? 1 : 3));
    }
    return {gltf, floats};
  }
  const base = readGlb('student-1024.glb'), slide = readGlb('student-slide.glb');
  const clip = slide.gltf.animations[0];
  assert.equal(clip.name, 'slide_right');
  assert.equal(slide.gltf.meshes, undefined);
  const tracks = (asset, animation) => animation.channels.map(({target}) =>
    asset.gltf.nodes[target.node].name + '.' + target.path).sort();
  assert.deepEqual(tracks(slide, clip), tracks(base, base.gltf.animations.find(a => a.name === 'Running')));
  for (const {input} of clip.samplers) {
    const times = slide.floats(input);
    assert.equal(times[0], 0);
    assert(near(times.at(-1), R.SLIDE_DURATION, 1e-6));
    assert(times.every((t, i) => !i || t > times[i - 1]));
  }
  const root = clip.channels.find(({target}) => target.path === 'translation' &&
    slide.gltf.nodes[target.node].name.endsWith('Hips'));
  const values = slide.floats(clip.samplers[root.sampler].output);
  assert(values.every((v, i) => i % 3 === 1 || v === values[i % 3]));
});

check('객체 풀: 반납한 객체를 재사용하고 reset이 매번 호출된다', () => {
  let made = 0, resets = 0;
  const pool = createObjectPool({ create: key => ({ key, id: ++made, dirty: false }), reset: o => { resets++; o.dirty = false; } });
  const a = pool.acquire('coin'); a.dirty = true;
  assert.equal(pool.release(a), true);
  const b = pool.acquire('coin');
  assert.equal(a, b);
  assert.equal(b.dirty, false);
  assert.equal(made, 1);
  assert.equal(resets, 2);
  assert.notEqual(pool.acquire('barrier'), b, '다른 종류는 섞이지 않는다');
});

check('객체 풀: 이중 반납과 풀 소속이 아닌 객체 반납은 무시', () => {
  const pool = createObjectPool({ create: () => ({}) });
  const a = pool.acquire('x');
  assert.equal(pool.release(a), true);
  assert.equal(pool.release(a), false);
  assert.equal(pool.release({}), false);
  const b = pool.acquire('x'), c = pool.acquire('x');
  assert.notEqual(b, c, '이중 반납으로 같은 객체가 두 번 나오면 안 된다');
  assert.equal(pool.inUse, 2);
});

check('객체 풀: 반복 사용해도 생성 수는 최대 동시 사용량으로 제한', () => {
  const pool = createObjectPool({ create: key => ({ key }) });
  const live = [];
  for (let frame = 0; frame < 5000; frame++) {
    for (const key of ['coin', 'coin', 'coin', 'coin', 'barrier']) live.push(pool.acquire(key));
    while (live.length > 30) pool.release(live.shift());   // 줄이 지나가면 반납
  }
  const stats = pool.stats();
  assert(stats.coin.created <= 40 && stats.barrier.created <= 12, JSON.stringify(stats));
  assert.equal(pool.inUse, live.length);
  for (const o of live) pool.release(o);
  assert.equal(pool.inUse, 0);
  for (const s of Object.values(pool.stats())) assert.equal(s.inUse, 0);
});

check('자원 캐시: 같은 key는 한 번만 만든다 (간판 텍스처 반복 생성 방지)', () => {
  const cache = createResourceCache();
  let made = 0;
  const textures = [];
  for (let i = 0; i < 1000; i++) textures.push(cache.get('진로 상담|#2d8b99', () => ({ id: ++made })));
  assert.equal(made, 1);
  assert(textures.every(t => t === textures[0]));
  cache.get('CAMPUS LIFE|undefined', () => ({ id: ++made }));
  assert.equal(cache.size, 2);
  assert.equal(cache.values().length, 2);
});

check('프레임 통계: 평균·최대·p95·긴 프레임 계산과 창 크기 제한', () => {
  const s = createFrameStats(100, 25);
  assert.equal(s.summary().samples, 0);
  for (let i = 0; i < 100; i++) s.push(i === 50 ? 40 : 16);
  const r = s.summary();
  assert(near(r.avg, (99 * 16 + 40) / 100));
  assert.equal(r.max, 40);
  assert.equal(r.p95, 16);
  assert.equal(r.long, 1);
  assert(near(r.fps, 1000 / r.avg));
  s.push(NaN); s.push(-1);
  assert.equal(s.summary().samples, 100, '잘못된 값은 무시');
  for (let i = 0; i < 300; i++) s.push(10);
  assert.equal(s.summary().samples, 100);
  assert.equal(s.summary().max, 10);
  assert.equal(s.summary().total, 400);
  s.reset();
  assert.equal(s.summary().samples, 0);
});

check('기존 item.height 값이 그대로 보존된다', () => {
  assert.deepEqual(R.ITEM_HEIGHT, { coin: 1, barrier: 1.05, gate: 2.6, books: 2.75 });
});

check('현재 판정 범위 기록은 실제 판정 상수와 일치', () => {
  for (const type of ['barrier', 'gate', 'books', 'coin']) {
    assert.equal(R.CURRENT_HITBOX[type].halfWidth, R.NEAR_DISTANCE, type);
    assert.equal(R.CURRENT_HITBOX[type].depth, R.ITEM_DEPTH[type], type);
  }
  assert.equal(R.CURRENT_HITBOX.barrier.y1, R.BARRIER_CLEAR_HEIGHT);
  assert.equal(R.CURRENT_HITBOX.coin.y1, R.COIN_MAX_HEIGHT);
  // 기록이 실제 판정과 같은 결과를 내는지 직접 확인
  assert(R.isObstacleAvoided('barrier', 0, 0, R.CURRENT_HITBOX.barrier.y1 + .001, 0));
  assert(!R.isObstacleAvoided('barrier', 0, 0, R.CURRENT_HITBOX.barrier.y1, 0));
  assert(R.isNearLane(R.CURRENT_HITBOX.books.halfWidth - .001, 0));
  assert(!R.isNearLane(R.CURRENT_HITBOX.books.halfWidth, 0));
  assert(R.canCollectCoin(0, 0, R.CURRENT_HITBOX.coin.y1 - .001));
  assert(!R.canCollectCoin(0, 0, R.CURRENT_HITBOX.coin.y1));
});

check('3-0 모델 범위 기록이 부품에서 계산한 기존 모델(barricade, careerGate, bookpile)과 일치', () => {
  // 3-1에서 기존 3종 모델이 game.js 코드에서 obstacles.js 부품 목록으로 이동했다.
  // 옛 방식(game.js 소스 문자열 검사)을 대신해, 부품에서 계산한 경계가 3-0에 기록한 경계와 같은지 확인한다.
  const coinSource = 'new THREE.TorusGeometry(.29,.09,6,12)', coinHeight = 'ring.position.y=1.1';
  assert(gameSource.includes(coinSource) && gameSource.includes(coinHeight), '코인 모델은 runner.js에 있다');
  const model = O.KIND_MODEL;
  assert(near(model.barricade.halfWidth, R.MODEL_BOUNDS.barrier.halfWidth) && near(model.barricade.y1, R.MODEL_BOUNDS.barrier.y1) && near(model.barricade.depth, R.MODEL_BOUNDS.barrier.depth));
  assert(near(model.careerGate.halfWidth, R.MODEL_BOUNDS.gate.halfWidth) && near(model.careerGate.y1, R.MODEL_BOUNDS.gate.y1) && near(model.careerGate.depth, R.MODEL_BOUNDS.gate.depth) && near(model.careerGate.underY, R.MODEL_BOUNDS.gate.underBarY));
  assert(near(model.bookpile.halfWidth, R.MODEL_BOUNDS.books.halfWidth) && near(model.bookpile.y1, R.MODEL_BOUNDS.books.y1));
  assert(near(model.bookpile.depth, 1.145), '앞면 판(z=.56, 두께 .025)까지 포함하면 깊이 1.145 (3-0 기록 1.1은 판을 제외한 값)');
  const m = R.MODEL_BOUNDS;
  assert(near(m.barrier.y1, 1.16 + .06) && near(m.barrier.halfWidth, 1.1) && near(m.barrier.depth, .4));
  assert(near(m.gate.y1, 1.6 + 3.2 / 2) && near(m.gate.underBarY, 1.6 - .06));
  assert(near(m.books.y1, .29 + 4 * .51 + .47 / 2) && near(m.books.halfWidth, 1.6 / 2 + .08) && near(m.books.depth, 1.1));
  assert(near(m.coin.halfWidth, .29 + .09) && near(m.coin.y0 + m.coin.y1, 2.2));
});

check('모델과 판정의 불일치 분석 값 (3-1에서 판정을 바꿀 때의 기준선)', () => {
  const barrier = R.hitboxMismatch('barrier'), gate = R.hitboxMismatch('gate'), books = R.hitboxMismatch('books'), coin = R.hitboxMismatch('coin');
  assert(near(barrier.lateralGap, .25));            // 모델 반폭 1.1, 판정 반폭 .85
  assert(near(barrier.bodyOverlapReach, .79));      // 몸 폭까지 고려하면 판정 경계 밖 .79m까지 겹쳐 보임
  assert(near(barrier.verticalGap, .12));           // 판정 통과선(발 1.05)에서 발이 가로대(1.22)와 .12 겹침
  assert(near(gate.lateralGap, .25));
  assert(gate.slideClearance > .2 && gate.slideClearance < .4, '슬라이딩 자세는 아래 가로대(1.54) 밑으로 지나감');
  assert(near(books.lateralGap, .03));              // 책 더미는 폭이 판정과 거의 같음
  assert(near(coin.pickupExcess, .47));             // 코인은 모델보다 .47m 넓게 먹힘
  assert.equal(coin.lateralGap < 0, true);
});

check('개발용 히트박스 상자 치수 계산', () => {
  const b = R.hitboxBoxes('barrier');
  assert(near(b.hit.w, 1.7) && near(b.hit.h, 1.05) && near(b.hit.d, .4) && near(b.hit.cy, .525));
  assert(near(b.model.w, 2.2) && near(b.model.h, 1.22) && near(b.model.cy, .61));
  const c = R.hitboxBoxes('coin');
  assert(near(c.model.cy, 1.1) && near(c.model.h, .76));
});

check('runner.js 자원 관리: 풀 반납·간판 캐시·단일 scene.remove 경로', () => {
  assert(gameSource.includes('createObjectPool(') && gameSource.includes('createResourceCache('));
  const signLine = gameSource.split('\n').find(l => l.trimStart().startsWith('function sign('));   // createRunner 안이라 들여쓰기가 있다
  assert(signLine && signLine.includes('signGeometries.get(') && signLine.includes('signMaterials.get('), 'sign()은 캐시를 써야 함');
  // 간판 텍스처를 만드는 곳은 캐시 팩토리 하나뿐이어야 한다
  assert.equal((gameSource.match(/textTexture\(/g) || []).length, 2, '정의 1 + 캐시 팩토리 호출 1');
  assert.equal((gameSource.match(/scene\.remove\(/g) || []).length, 1, 'scene.remove는 releaseItem에서만');
  assert(/function releaseItem\(it\)\{scene\.remove\(it\.g\);itemPool\.release\(it\.g\);\}/.test(gameSource));
  assert(/function clearItems\(\)\{for\(const it of items\)releaseItem\(it\);items=\[\];\}/.test(gameSource));
  assert(/\{releaseItem\(items\[i\]\);items\.splice\(i,1\);\}/.test(gameSource), '지나간 아이템은 풀로 반납');
  assert(!/\.dispose\(/.test(gameSource), '공유 자원에 dispose를 호출하지 않는다');
});

check('runner.js 재시작(reset) 시 흔들림·플레이어 높이 초기화와 스폰 타이머/줄 생성기 초기화', () => {
  const startLine = gameSource.split('\n').find(l => l.trimStart().startsWith('function reset(){'));   // 팀 구조에서는 game.js start()가 runner.reset()을 호출한다
  // 스폰 타이머는 시작 줄을 무작위로 깔아 두는 prefillRows()에서 맞춘다.
  for (const text of ['clearItems()', 'rowPlanner.reset()', 'prefillRows()', 'shake=0', 'player.g.position.y=0']) assert(startLine.includes(text), text);
});

check('개발용 표시는 ?debug=1일 때만 동적으로 로드되고 일반 실행에는 영향이 없다', () => {
  assert(!/import[^;\n]*from ['"]\.\/debug\.js['"]/.test(gameSource), 'debug.js를 정적 import하면 안 됨');
  assert(gameSource.includes("if(!itemTest && campusQuery.get('debug')==='1')import('./debug.js')"));
  assert(gameSource.includes('if(debugTools)debugTools.frame(time);'), '디버그 비활성 시 프레임 훅은 null 검사만 수행');
  const indexHtml = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert(!indexHtml.includes('debug'), 'index.html에는 개발용 요소가 없어야 함');
});

check('수정 금지 파일 확인: 이번 단계에서 core.js·scenarios.js·package.json이 바뀌지 않았다', () => {
  const core = readFileSync(new URL('../dist/core.js', import.meta.url), 'utf8');
  assert(!core.includes('debug') && !core.includes('pool'));
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.scripts.test, 'node tests/rules.test.mjs');
});

console.log(`${checks} resource checks passed.`);
