// 장애물 종류(kind)별 모델 부품, 판정 범위, 학년별 등장 가중치. THREE·DOM에 의존하지 않는 순수 데이터 모듈이다.
//
// 구조
//  - type: 기존 판정 분류. barrier(점프) / gate(슬라이딩) / books(좌우 이동). core·runner·planner가 쓰는 값이라 그대로 유지한다.
//  - kind: 실제 장애물 종류(외형과 히트박스). 같은 type 안에서 학년 가중치로 고른다.
//  - 모델 경계(KIND_MODEL)는 부품 목록(parts)에서 계산하고, 히트박스(KIND_HITBOX)는 모델 경계에서 계산한다.
//    그래서 모델을 바꾸면 판정 범위가 자동으로 따라가며, 둘이 어긋나는지 테스트로 검증한다.
//
// 좌표: 아이템 그룹 원점 = 레인 중앙 바닥. x 좌우, y 위, z 깊이(+z가 카메라 쪽 면).

// ---- 플레이어 모델 기준값 (game.js character()에서 계산) ----
export const PLAYER_VISUAL_HALF_WIDTH = .54;       // 팔 x=±.43 폭 .22
export const PLAYER_FOOT_OFFSET = .05;             // 신발 바닥 높이
export const PLAYER_SLIDE_TOP = 2.65 * .48;        // 슬라이딩 자세의 머리 위치 근사

// ---- 판정 관대함 (아케이드 느낌) ----
export const LATERAL_TOLERANCE = .35;              // 몸이 모델과 이만큼까지 겹쳐 보여도 회피로 인정
export const JUMP_FOOT_TOLERANCE = .08;            // 발이 윗면과 이만큼까지 겹쳐도 회피로 인정
export const SLIDE_MAX_HEIGHT = .25;               // 슬라이딩으로 인정하는 최대 발 높이

export const MECHANIC_OF_TYPE = { barrier: 'jump', gate: 'slide', books: 'dodge' };
export const LEGACY_KIND = { barrier: 'barricade', gate: 'banner', books: 'bookpile' };

// ---- 부품 정의 도우미 ----
const PI = Math.PI;
const part = (shape, p, s, c, o = {}) => ({ shape, p, s, c, r: o.r || [0, 0, 0], glow: !!o.glow, over: !!o.over, tr: o.tr });
const box = (x, y, z, w, h, d, c, o) => part('box', [x, y, z], [w, h, d], c, o);
const cyl = (x, y, z, r, h, c, o) => part('cylinder', [x, y, z], [r, h, r], c, o);
const cone = (x, y, z, r, h, c, o) => part('cone', [x, y, z], [r, h, r], c, o);
const sph = (x, y, z, rx, ry, rz, c, o) => part('sphere', [x, y, z], [rx, ry, rz], c, o);
// 쐐기(경사로): 기본 방향은 낮은 쪽이 +z(플레이어가 먼저 닿는 쪽), 높은 쪽이 -z
const wedge = (x, y, z, w, h, d, c, o) => part('wedge', [x, y, z], [w, h, d], c, o);
const torus = (x, y, z, R, tr, c, o) => part('torus', [x, y, z], [R, R, R], c, { ...o, tr });
// (x1,y1)에서 (x2,y2)로 이어지는 막대(자전거 프레임, 팔다리 등). 앞뒤 두께는 t.
const tube = (x1, y1, x2, y2, z, t, c, o) => box((x1 + x2) / 2, (y1 + y2) / 2, z, Math.hypot(x2 - x1, y2 - y1), t, t, c, { ...o, r: [0, 0, Math.atan2(y2 - y1, x2 - x1)] });
const range = n => Array.from({ length: n }, (_, i) => i);

// ---- 모델: 공사 펜스 (점프) ----
function fenceParts() {
  const out = [];
  for (const x of [-.95, .95]) {
    out.push(box(x, .05, 0, .14, .1, .5, 0x3a4750));                    // 발판
    out.push(box(x, .68, 0, .1, 1.3, .1, 0x3a4750));                    // 기둥
    out.push(cyl(x, 1.37, 0, .1, .08, 0x37474f));                       // 경고등 받침
    out.push(cyl(x, 1.45, 0, .085, .1, 0xff9f1c, { glow: true }));      // 깜빡이는 경고등
  }
  out.push(box(0, .3, .03, 2.0, .26, .07, 0xff7a1a), box(0, .62, .03, 2.0, .26, .07, 0xf8f4ea), box(0, .94, .03, 2.0, .26, .07, 0xff7a1a));
  out.push(box(0, 1.24, .03, 2.0, .2, .07, 0xffd23a));                  // 노란 경고 판
  for (const i of range(7)) if (i % 2 === 0) out.push(box(-.9 + i * .3, 1.24, .075, .12, .24, .02, 0x222222, { r: [0, 0, .6] })); // 검은 사선 줄무늬
  for (const x of [-.55, .55]) {                                         // 안전 콘
    out.push(box(x, .03, .28, .4, .06, .4, 0x37474f));
    out.push(cone(x, .31, .28, .16, .5, 0xff6a00));
    out.push(cyl(x, .27, .28, .1, .07, 0xffffff));
  }
  return out;
}

// ---- 모델: 밀린 과제 더미 (점프) ----
function homeworkParts() {
  return [
    box(0, .19, 0, 1.5, .38, .95, 0xf6f1e4, { r: [0, .05, 0] }),          // 인쇄 용지 뭉치
    box(0, .45, 0, 1.35, .14, .92, 0x2f6fd0, { r: [0, -.07, 0] }),        // 파일철 (파랑, 빨강, 초록)
    box(0, .59, 0, 1.3, .14, .9, 0xe2453c, { r: [0, .09, 0] }),
    box(0, .73, 0, 1.38, .14, .92, 0x2faa6b, { r: [0, -.04, 0] }),
    box(0, .9, 0, 1.15, .2, .8, 0x7a4cc2, { r: [0, .12, 0] }),            // 전공책
    box(0, 1.1, 0, 1.05, .2, .78, 0x2aa3a3, { r: [0, -.1, 0] }),
    box(0, 1.23, 0, .95, .03, .7, 0xffffff, { r: [0, .15, .06] }),        // 맨 위 과제 용지
    box(.35, 1.15, .4, .26, .26, .03, 0xffe14a, { r: [0, 0, .1] }),       // 포스트잇
    cyl(-.2, 1.3, .05, .045, .9, 0xffc21a, { r: [0, 0, PI / 2] }),        // 연필
    box(.27, 1.3, .05, .09, .09, .09, 0xff8aa8),                           // 지우개
    box(-.8, .03, .3, .4, .02, .3, 0xffffff, { r: [0, .5, 0] }),          // 흩어진 용지
    box(.8, .02, -.25, .4, .02, .3, 0xffffff, { r: [0, -.4, 0] }),
  ];
}

// ---- 모델: 책 운반 카트 (좌우 이동) ----
function cartParts() {
  const out = [box(0, .5, 0, 1.9, .1, .8, 0x4a76b8)];                    // 바닥판
  for (const x of [-.75, .75]) for (const z of [-.32, .32]) {
    out.push(box(x, .38, z, .06, .2, .06, 0x7c8794));                    // 바퀴 지지대 (바퀴는 cartWheelParts로 분리)
  }
  for (const x of [-.9, .9]) for (const z of [-.36, .36]) out.push(box(x, .85, z, .05, .65, .05, 0x7c8794)); // 모서리 기둥
  for (const z of [-.36, .36]) out.push(box(0, 1.15, z, 1.85, .04, .04, 0x7c8794));
  for (const x of [-.9, .9]) out.push(box(x, 1.15, 0, .04, .04, .72, 0x7c8794));
  for (const z of [-.3, .3]) out.push(box(-1.0, 1.0, z, .06, 1.1, .06, 0x7c8794)); // 손잡이 기둥
  out.push(cyl(-1.0, 1.55, 0, .06, .72, 0xe53935, { r: [PI / 2, 0, 0] })); // 손잡이 그립
  const colors = [0xd9423a, 0xf2b632, 0x2f9d8f, 0x6b4fc9, 0xe8742a, 0x2a66c9, 0xd9423a, 0x2f9d8f, 0xf2b632];
  colors.forEach((c, i) => out.push(box(-.4 + (i % 2 ? .04 : -.03), .55 + .125 + i * .25, 0, .8 + (i % 3) * .05, .24, .62 + (i % 2) * .06, c, { r: [0, (i % 3 - 1) * .05, 0] }))); // 전공책 높은 더미(꼭대기 2.8)
  colors.slice(0, 7).reverse().forEach((c, i) => out.push(box(.5 + (i % 2 ? -.03 : .04), .55 + .125 + i * .25, 0, .78 + (i % 2) * .06, .24, .6, c, { r: [0, (i % 3 - 1) * -.05, 0] })));
  out.push(box(.5, 2.45, 0, .7, .2, .55, 0xf2b632, { r: [0, .2, .35] })); // 비스듬히 얹힌 책
  return out;
}

// ---- 모델: 캠퍼스 자전거 + 동아리 깃발 학생 (좌우 이동) ----
function bikeParts() {
  const out = [];
  const RH = [-.7, .4], BB = [-.05, .34], ST = [-.28, .98], HT = [.42, .95], HB = [.5, .62], FH = [.7, .4];
  // 바퀴는 따로 회전시키므로 bikeWheelParts()로 분리하고 wheelCenters 위치에 붙인다.
  const frame = 0x16c1c9;
  out.push(tube(...RH, ...BB, 0, .06, frame), tube(...BB, ...HB, 0, .07, frame), tube(...BB, ...ST, 0, .06, frame), tube(...ST, ...HT, 0, .06, frame), tube(...RH, ...ST, 0, .05, frame), tube(...HB, ...FH, 0, .05, frame));
  out.push(tube(.42, .98, .46, 1.12, 0, .05, 0x333a40));                 // 스템
  out.push(box(.48, 1.14, 0, .06, .06, .54, 0x333a40), box(.48, 1.14, -.3, .1, .07, .07, 0xe53935), box(.48, 1.14, .3, .1, .07, .07, 0xe53935)); // 핸들
  out.push(box(-.3, 1.03, 0, .34, .08, .18, 0x222222));                  // 안장
  out.push(box(-.05, .34, .12, .04, .04, .14, 0x333a40));                // 페달
  for (const z of [-.12, .12]) {                                          // 다리
    out.push(tube(-.25, 1.1, .12, .82, z, .15, 0x2f4a8a), tube(.12, .82, -.02, .38, z, .13, 0x2f4a8a));
    out.push(box(-.02, .33, z, .3, .09, .15, 0xf5f5f5));                  // 운동화
  }
  out.push(box(-.2, 1.52, 0, .34, .62, .38, 0xff6f3c, { r: [0, 0, -.18] })); // 후드 티
  for (const z of [-.19, .19]) out.push(tube(-.05, 1.7, .48, 1.15, z, .12, 0xff6f3c)); // 팔
  out.push(sph(-.02, 2.05, 0, .19, .2, .19, 0xf1be91), sph(-.02, 2.12, 0, .215, .15, .215, 0xffd23a)); // 머리, 헬멧
  out.push(box(-.45, 1.55, 0, .3, .55, .46, 0x2d8cff));                  // 배낭
  out.push(cyl(-.45, 2.35, 0, .025, 1.0, 0xdddddd));                     // 동아리 홍보 깃대 (꼭대기 2.85)
  out.push(box(-.18, 2.65, 0, .5, .3, .03, 0xe8408a));                   // 깃발
  out.push(box(-.18, 2.65, .02, .3, .08, .02, 0xfff1c9));
  return out;
}

// 자전거 바퀴 하나(원점 기준): 타이어, 허브, 바퀴살. 반지름은 타이어 중심선 .36 (+관 두께)
const bikeWheelParts = () => [
  torus(0, 0, 0, .36, .11, 0x1c1f24),
  cyl(0, 0, 0, .04, .08, 0xcfd8dc, { r: [PI / 2, 0, 0] }),
  ...[0, PI / 4, PI / 2, 3 * PI / 4].map(a => box(0, 0, 0, .68, .015, .015, 0xcfd8dc, { r: [0, 0, a] })),
];
// 카트 바퀴 하나(원점 기준)
const cartWheelParts = () => [cyl(0, 0, 0, .2, .1, 0x20262c, { r: [PI / 2, 0, 0] }), cyl(0, 0, 0, .08, .13, 0xb8c2cc, { r: [PI / 2, 0, 0] })];

// ---- 모델: 대학 축제 현수막 (슬라이딩) ----
function bannerParts() {
  const out = [];
  const postX = 2.7, postHeight = 2.85, clothBottom = 1.38, clothHeight = 1.35;
  for (const x of [-1.1, 1.1]) {
    out.push(box(x, .08, 0, .36, .16, .36, 0x37474f));                    // 받침
    out.push(cyl(x, 1.85, 0, .07, 3.7, 0x2a6f85));                       // 기둥
    out.push(sph(x, 3.8, 0, .13, .13, .13, 0xffc83d));                    // 금색 장식
    out.push(cyl(x, 3.95, 0, .01, .3, 0xeeeeee));                         // 풍선 끈
  }
  out.push(box(0, 3.5, 0, 2.4, .1, .12, 0xffc83d, { over: true }));       // 윗 가로대
  out.push(box(0, 2.75, .05, 2.1, 1.35, .05, 0xe8408a, { over: true }));  // 현수막 천
  out.push(box(0, 3.4, .08, 2.1, .06, .02, 0xfff1c9), box(0, 2.1, .08, 2.1, .06, .02, 0xfff1c9));
  for (const i of range(14)) out.push(box(-1.0 + i * .154, 1.82, .05, .08, .5, .04, i % 2 ? 0xffc83d : 0xff7a1a, { over: true })); // 아래로 늘어진 술 (아랫면 1.57)
  const colors = [0xe53935, 0xffc83d, 0x16c1c9, 0x7a4cc2, 0xff7a1a];
  for (const i of range(9)) {                                              // 삼각 깃발 줄
    const x = -1.0 + i * .25;
    out.push(cone(x, 3.62 - .08 * Math.sin(i / 8 * PI), 0, .1, .26, colors[i % 5], { r: [0, 0, PI] }));
  }
  const balloons = [[1.05, 4.2, 0xe53935], [-1.05, 4.2, 0x2a66c9], [.9, 4.45, 0xffc83d], [-.9, 4.45, 0x2faa6b]];
  for (const [x, y, c] of balloons) out.push(sph(x, y, 0, .19, .23, .19, c));
  return out;
}

// ---- 모델: 졸업 논문 더미 (좌우 이동) ----
function thesisParts() {
  const out = [];
  const layers = [[1.7, .95, 0x1f3a68, 0], [1.5, .9, 0x8c2f39, .06], [1.65, .95, 0x1f3a68, -.05], [1.45, .88, 0x1f6b4f, .08], [1.6, .92, 0x1f3a68, -.04], [1.5, .9, 0x8c2f39, .05], [1.55, .9, 0x1f3a68, -.07], [1.4, .85, 0x1f6b4f, .06]];
  layers.forEach(([w, d, c, ry], i) => {
    out.push(box(0, .15 + i * .3, 0, w, .3, d, c, { r: [0, ry, 0] }));
    out.push(box(0, .15 + i * .3, d / 2 + .015, 1.0, .07, .02, 0xf2c14e));    // 금박 제목 줄
  });
  out.push(cyl(0, 2.52, 0, .34, .24, 0x1b1b22));                            // 학사모 머리 부분
  out.push(box(0, 2.68, 0, .9, .07, .9, 0x1b1b22, { r: [0, PI / 4, 0] }));   // 학사모 판 (대각선 모서리 때문에 판정 깊이가 커지지 않게 .9)
  out.push(sph(0, 2.74, 0, .06, .06, .06, 0xf2c14e));                        // 단추
  out.push(cyl(.7, 2.45, 0, .02, .45, 0xf2c14e), box(.7, 2.2, 0, .08, .2, .08, 0xf2c14e)); // 술
  out.push(cyl(-.1, 2.82, -.1, .09, .95, 0xfff3d6, { r: [0, 0, PI / 2] }));  // 졸업장
  out.push(cyl(-.1, 2.82, -.1, .1, .1, 0xd32f2f, { r: [0, 0, PI / 2] }));    // 졸업장 리본
  return out;
}

// ---- 기존 모델 (3-0까지의 외형을 부품 목록으로 옮긴 것) ----
function barricadeParts() {
  const out = [];
  for (const x of [-.8, .8]) out.push(box(x, .55, 0, .13, 1.1, .28, 0x334c50));
  out.push(box(0, .8, 0, 2.1, .65, .27, 0xf1773e));
  for (const i of range(4)) out.push(box(-.76 + i * .5, .81, .15, .17, .67, .025, 0xffe9b2, { r: [0, 0, -.4] }));
  out.push(box(0, 1.16, 0, 2.2, .12, .4, 0xffd46b));
  return out;
}
function careerGateParts() {
  const out = [];
  for (const x of [-1, 1]) out.push(box(x, 1.6, 0, .15, 3.2, .3, 0x304f56));
  out.push(box(0, 2.18, 0, 2.2, 1.1, .32, 0x2d8b99, { over: true }));
  out.push(box(0, 1.6, 0, 2.2, .12, .4, 0xffd36a, { over: true }));
  return out;
}
function bookpileParts() {
  const colors = [0xb85549, 0xf2c264, 0x3f8d92, 0xd8784c, 0x687698], out = [];
  for (const i of range(5)) {
    out.push(box((i % 2 ? 1 : -1) * .08, .29 + i * .51, 0, 1.6, .47, 1.1, colors[i]));
    out.push(box(0, .30 + i * .51, .56, 1.38, .31, .025, 0xf0e1b9));
  }
  return out;
}

// 학년별 가중치 [1학년, 2학년, 3학년, 4학년]. 같은 type 안에서만 비교하므로 type 분포(난이도)는 바뀌지 않는다.
// +Z가 플레이어 방향이다. 정면 모델의 핸들 폭과 앞뒤 바퀴로 판정 범위도 계산한다.
function scooterParts() {
  const mint = 0x12bda7, dark = 0x202936, metal = 0xb5d4dc;
  const jacket = 0xef692f, jeans = 0x344968, skin = 0xffbf91, ivory = 0xfff4db;
  const across = {r: [0, 0, PI / 2]};
  const parts = [
    box(0, .195, 0, .245, .08, 1.22, mint),
    box(0, .24, 0, .215, .018, 1.01, dark),
    cyl(0, .85, .525, .046, 1.45, mint, {r: [-.13, 0, 0]}),
    cyl(0, 1.57, .43, .033, 1.2, metal, across),
    box(0, 1.57, .46, .19, .125, .13, dark),
    cyl(0, 1.57, .533, .052, .025, 0xffed9d, {r: [PI / 2, 0, 0], glow: true}),
    // 등가방과 살짝 앞으로 숙인 상체
    sph(0, 1.78, -.235, .262, .357, .145, dark),
    sph(0, 1.39, -.1, .214, .166, .153, jeans),
    sph(0, 1.69, -.042, .247, .39, .167, jacket, {r: [.19, 0, 0]}),
    sph(0, 1.94, .008, .307, .16, .174, jacket),
    cyl(0, 1.465, -.08, .212, .085, 0xb54327),
    box(0, 1.782, .131, .026, .52, .025, ivory, {r: [.19, 0, 0]}),
    cyl(0, 2.112, .052, .092, .235, skin),
    sph(0, 2.177, .115, .125, .109, .121, skin),
    sph(0, 2.315, .087, .181, .224, .187, skin),
    sph(0, 2.367, .022, .202, .213, .184, 0x322538),
    sph(0, 2.479, .072, .226, .178, .231, mint),
    sph(0, 2.425, .17, .229, .034, .202, dark),
    box(0, 2.555, .26, .05, .084, .018, ivory, {r: [-.55, 0, 0]}),
    sph(0, 2.277, .27, .027, .033, .031, 0xe59a79),
    box(0, 2.208, .236, .068, .012, .015, 0x8e483d),
  ];

  // 원기둥의 길이 축을 두 관절 사이에 정렬한다.
  function limb([x, y, z], [endX, endY, endZ], radius, color) {
    const dx = endX - x, dy = endY - y, dz = endZ - z;
    const length = Math.hypot(dx, dy, dz);
    const r = [Math.atan2(dz, dy), 0, -Math.asin(dx / length)];
    parts.push(cyl(x + dx / 2, y + dy / 2, z + dz / 2, radius, length, color, {r}));
  }

  for (const side of [-1, 1]) {
    const wheelZ = side * .62;
    const footZ = side * .245;
    const knee = [side * .124, .852, footZ + .065];
    const elbow = [side * .394, 1.604, .14];
    const grip = [side * .458, 1.576, .426];
    parts.push(
      cyl(0, .16, wheelZ, .16, .097, dark, across),
      cyl(0, .16, wheelZ, .083, .111, metal, across),
      cyl(side * .49, 1.57, .43, .046, .23, dark, across),
      sph(side * .062, .321, footZ, .088, .077, .178, ivory),
      box(side * .062, .266, footZ, .165, .035, .329, dark),
      sph(...knee, .097, .105, .099, jeans),
      sph(side * .266, 1.926, .006, .114, .126, .126, jacket),
      sph(...elbow, .088, .09, .088, jacket),
      sph(...grip, .082, .077, .077, skin),
      sph(side * .173, 2.298, .085, .035, .063, .045, skin),
      sph(side * .071, 2.322, .259, .019, .028, .015, dark),
      box(side * .072, 2.366, .251, .067, .014, .02, dark, {r: [0, side * .32, side * .1]}),
    );
    limb([side * .108, 1.392, -.1], knee, .106, jeans);
    limb(knee, [side * .061, .34, footZ - .054], .081, jeans);
    limb([side * .27, 1.93, .003], elbow, .096, jacket);
    limb(elbow, grip, .076, jacket);
    limb([side * .196, 2.031, .116], [side * .161, 1.714, .094], .031, dark);
  }
  return parts;
}

export const KIND_DEFS = {
  scooter: { type: 'books', label: '킥보드 탄 학생', weights: [1.4, 1.6, 1.6, 1.4], parts: scooterParts() },
  fence: { type: 'barrier', label: '공사 펜스', weights: [4, 2.5, 2, 2], parts: fenceParts() },
  homework: { type: 'barrier', label: '밀린 과제 더미', weights: [.7, 3, 2, 2], parts: homeworkParts(),
    decals: [{ text: '과제 D-1', bg: '#e2453c', fg: '#ffffff', w: .8, h: .2, p: [0, .59, .47] }] },
  barricade: { type: 'barrier', label: '바리케이드(기존)', weights: [1, .5, 1, .5], parts: barricadeParts() },
  banner: { type: 'gate', label: '대학 축제 현수막', weights: [4, 3, 2, 2], parts: bannerParts(),
    decals: [{ text: '대학 축제', bg: '#e8408a', fg: '#fff4cf', w: 1.9, h: .95, p: [0, 2.76, .085] }] },
  careerGate: { type: 'gate', label: '진로 상담 게이트(기존)', weights: [0, 1, 2, 2.5], parts: careerGateParts(),
    decals: [{ text: '진로 상담', bg: '#2d8b99', fg: '#fff4cf', w: 2, h: .63, p: [0, 2.18, .18] }] },
  bike: { type: 'books', label: '캠퍼스 자전거', weights: [4, 1.5, 2, 1.5], parts: bikeParts(),
    wheelParts: bikeWheelParts(), wheelCenters: [[-.7, .4, 0], [.7, .4, 0]], wheelRadius: .4 },
  cart: { type: 'books', label: '책 운반 카트', weights: [.7, 3.5, 2, 2], parts: cartParts(),
    wheelParts: cartWheelParts(), wheelCenters: [[-.75, .2, -.32], [-.75, .2, .32], [.75, .2, -.32], [.75, .2, .32]], wheelRadius: .2 },
  bookpile: { type: 'books', label: '책 더미(기존)', weights: [0, 1, 1.5, 1], parts: bookpileParts() },
  thesis: { type: 'books', label: '졸업 논문 더미', weights: [0, .5, 1.5, 4], parts: thesisParts(),
    decals: [{ text: '졸업 논문', bg: '#1f3a68', fg: '#f2c14e', w: 1.1, h: .26, p: [0, .76, .5] }] },
};
// Final gameplay set: legacy fence/homework/thesis/career gate variants are
// folded into the six production obstacle kinds above.
for (const obsolete of ['fence', 'homework', 'careerGate', 'thesis']) delete KIND_DEFS[obsolete];
Object.assign(KIND_DEFS.bike, { modelBounds: { minX: -.47784, maxX: .47784, y0: 0, y1: 2.31, minZ: -1.23288, maxZ: 1.23288 } });
Object.assign(KIND_DEFS.scooter, { modelBounds: { minX: -.39204, maxX: .39204, y0: 0, y1: 2.442, minZ: -.9438, maxZ: .9438 } });
Object.assign(KIND_DEFS.cart, { modelBounds: { minX: -.431, maxX: .431, y0: 0, y1: 1.20, minZ: -.199, maxZ: .199 } });
export const KIND_NAMES = Object.keys(KIND_DEFS);
export const KINDS_BY_TYPE = { barrier: [], gate: [], books: [] };
for (const [kind, def] of Object.entries(KIND_DEFS)) KINDS_BY_TYPE[def.type].push(kind);

// ---- 부품 변환(회전은 three.js의 Euler 'XYZ'와 같은 공식) ----
export function makeTransform(part) {
  const [x, y, z] = part.r;
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  const R = [[c * e, -c * f, d], [af + be * d, ae - bf * d, -b * c], [bf - ae * d, be + af * d, a * c]];
  const [sx, sy, sz] = part.s, [px, py, pz] = part.p;
  return {
    point([vx, vy, vz]) {
      const X = vx * sx, Y = vy * sy, Z = vz * sz;
      return [R[0][0] * X + R[0][1] * Y + R[0][2] * Z + px, R[1][0] * X + R[1][1] * Y + R[1][2] * Z + py, R[2][0] * X + R[2][1] * Y + R[2][2] * Z + pz];
    },
    normal([nx, ny, nz]) {
      const X = nx / sx, Y = ny / sy, Z = nz / sz;
      const out = [R[0][0] * X + R[0][1] * Y + R[0][2] * Z, R[1][0] * X + R[1][1] * Y + R[1][2] * Z, R[2][0] * X + R[2][1] * Y + R[2][2] * Z];
      const len = Math.hypot(...out) || 1;
      return [out[0] / len, out[1] / len, out[2] / len];
    },
  };
}

// 단위 도형이 차지하는 범위. 박스 ±.5, 원기둥·원뿔 반지름 1 높이 1, 구 반지름 1, 토러스 반지름 1+관 두께
function unitExtent(part) {
  switch (part.shape) {
    case 'box': case 'wedge': return [.5, .5, .5];
    case 'cylinder': case 'cone': return [1, .5, 1];
    case 'sphere': return [1, 1, 1];
    case 'torus': return [1 + part.tr, 1 + part.tr, part.tr];
    default: throw new Error(`알 수 없는 도형: ${part.shape}`);
  }
}

export function partBounds(part) {
  const t = makeTransform(part), [ex, ey, ez] = unitExtent(part);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const p = t.point([sx * ex, sy * ey, sz * ez]);
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]); }
  }
  return { min, max };
}

export function boundsOf(parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) { const b = partBounds(p); for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); } }
  return { min, max };
}

// 바퀴처럼 따로 붙이는 부품까지 펼친 전체 부품 (모델 경계 계산용)
export function expandedParts(def) {
  if (!def.wheelParts) return def.parts;
  const out = [...def.parts];
  for (const c of def.wheelCenters) for (const p of def.wheelParts) out.push({ ...p, p: [p.p[0] + c[0], p.p[1] + c[1], p.p[2] + c[2]] });
  return out;
}

// ---- 모델 경계와 히트박스 계산 ----
function deriveModel(def) {
  if (def.modelBounds) {
    const b = def.modelBounds;
    return { ...b, halfWidth: Math.max(Math.abs(b.minX), Math.abs(b.maxX)), depth: b.maxZ - b.minZ };
  }
  const { min, max } = boundsOf(expandedParts(def));
  const over = def.parts.filter(p => p.over);
  const model = {
    minX: min[0], maxX: max[0], y0: min[1], y1: max[1], minZ: min[2], maxZ: max[2],
    halfWidth: Math.max(Math.abs(min[0]), Math.abs(max[0])),
    depth: 2 * Math.max(Math.abs(min[2]), Math.abs(max[2])),
  };
  if (over.length) model.underY = Math.min(...over.map(p => partBounds(p).min[1]));  // 슬라이딩으로 지나가는 통로의 천장
  return model;
}

// 모델 경계에서 판정 범위를 계산한다.
//  halfWidth: 모델 반폭 + 플레이어 몸 반폭 - LATERAL_TOLERANCE (몸이 이만큼까지는 겹쳐 보여도 회피)
//  depth: 모델 깊이 (접촉 구간은 여기에 플레이어 깊이를 더해 계산)
//  clearHeight: 점프 장애물 윗면 - 신발 바닥 높이 - JUMP_FOOT_TOLERANCE. 발 높이가 이보다 커야 회피
//  slideMax: 슬라이딩 장애물을 슬라이딩으로 통과할 때 허용하는 최대 발 높이
function deriveHitbox(def, model) {
  const halfWidth = model.halfWidth + PLAYER_VISUAL_HALF_WIDTH - LATERAL_TOLERANCE;
  const hit = { mode: MECHANIC_OF_TYPE[def.type], halfWidth, depth: model.depth };
  if (hit.mode === 'jump') hit.clearHeight = model.y1 - PLAYER_FOOT_OFFSET - JUMP_FOOT_TOLERANCE;
  if (hit.mode === 'slide') { hit.slideMax = SLIDE_MAX_HEIGHT; hit.underY = model.underY; }
  return hit;
}

export const KIND_MODEL = {}, KIND_HITBOX = {};
for (const [kind, def] of Object.entries(KIND_DEFS)) { KIND_MODEL[kind] = deriveModel(def); KIND_HITBOX[kind] = deriveHitbox(def, KIND_MODEL[kind]); }
// The seasonal banner spans two adjacent lanes; keep its slide rule but widen only this kind.
KIND_HITBOX.banner.laneSpan = 1.6;
KIND_HITBOX.banner.occupiedLanes = true;

// ---- 점프대와 고가 데크 (장애물이 아닌 특수 구조물) ----
// 데크: 플레이어가 먼저 닿는 쪽(+z)부터 오르막 → 평평한 데크 → 내리막. 길이는 줄 간격(약 36m)의 2배보다 짧아야
// 줄 생성기가 겹치는 줄 수를 3줄 이하로 관리할 수 있다.
export const DECK = { length: 70, rampUp: 14, rampDown: 14, height: 2.2, halfWidth: 1.15 };
// 점프대: 밟으면 거리 기준(arcLength m)으로 높고 긴 자동 점프. 공중 코인은 이 포물선을 따라 놓는다.
export const PAD = { halfWidth: .95, depth: 2.4, height: .45, maxFootHeight: .45, arcLength: 30, peak: 3.3, minDuration: .65, maxDuration: 1.8 };

function padParts() {
  const a = Math.atan2(PAD.height, PAD.depth), out = [wedge(0, PAD.height / 2, 0, 1.9, PAD.height, PAD.depth, 0xffc83d)];
  for (const s of [-1, 1]) {
    out.push(wedge(s * .97, PAD.height / 2, 0, .1, PAD.height, PAD.depth, 0xff6a00));                  // 옆 보호대
    out.push(cyl(s * .78, PAD.height + .03, -PAD.depth / 2 + .18, .08, .08, 0xfff1a8, { glow: true })); // 깜빡이는 등
  }
  [.15, .38, .61, .84].forEach((t, i) => out.push(box(0, t * PAD.height + .025, PAD.depth / 2 - t * PAD.depth, 1.7, .04, .28, i % 2 ? 0xffffff : 0xff6a00, { r: [a, 0, 0] }))); // 경사면 줄무늬
  return out;
}

function deckParts() {
  const { length: L, rampUp: Ru, rampDown: Rd, height: H, halfWidth: hw } = DECK, w = hw * 2, deckLen = L - Ru - Rd, a = Math.atan2(H, Ru), out = [];
  out.push(wedge(0, H / 2, L / 2 - Ru / 2, w, H, Ru, 0xffb703));                       // 오르막
  out.push(wedge(0, H / 2, -L / 2 + Rd / 2, w, H, Rd, 0xffb703, { r: [0, PI, 0] }));    // 내리막 (높은 쪽이 +z)
  out.push(box(0, H - .2, 0, w, .4, deckLen, 0xd9a066));                                // 데크 윗판
  for (const s of [-1, 1]) {
    out.push(box(s * (hw - .02), H - .55, 0, .1, .5, deckLen, 0x16a3a8));               // 옆면 띠
    out.push(box(s * (hw + .02), H + .12, 0, .1, .26, deckLen, 0xff7a1a));              // 가장자리 연석
    for (const z of [-15, -5, 5, 15]) out.push(cyl(s * (hw - .2), (H - .4) / 2, z, .12, H - .4, 0x37474f)); // 기둥
    for (const z of [-21, -7, 7, 21]) out.push(cyl(s * (hw + .02), H + .32, z, .08, .12, 0xfff1a8, { glow: true })); // 깜빡이는 등
  }
  for (const i of range(10)) out.push(box(0, H + .02, -18 + i * 4, .14, .03, 1.6, 0xffffff)); // 중앙 점선
  [.2, .4, .6, .8].forEach((t, i) => {                                                  // 경사 줄무늬
    const color = i % 2 ? 0x2b2b30 : 0xffffff;
    out.push(box(0, t * H + .03, L / 2 - t * Ru, w * .8, .04, .5, color, { r: [a, 0, 0] }));
    out.push(box(0, H - t * H + .03, -L / 2 + Rd - t * Rd, w * .8, .04, .5, color, { r: [-a, 0, 0] }));
  });
  return out;
}

// ---- 갈림길: 안내 표지와 골목·강의동 복도 구간 (판정이 없는 배경 구조물) ----
// 구간(segment) 하나가 길이 SEGMENT_LENGTH m이고, 이어 붙여서 길을 만든다. 벽 안쪽 면은 x=±WALL_X라서 레인(±2.72)과 장애물, 도로 가장자리 자전거(x=4)가 모두 들어간다.
export const SEGMENT_LENGTH = 60, WALL_X = 5.1;
function forkSignParts() {
  const out = [], lanes = [[-2.72, 0xff9f1c], [0, 0xf4f7fb], [2.72, 0x4aa8ff]];
  for (const x of [-4.5, 4.5]) out.push(box(x, 4, 0, .4, 8, .4, 0x3a4252));
  out.push(box(0, 7.6, 0, 9.4, .55, .5, 0x3a4252));
  for (const [x, c] of lanes) { out.push(box(x, 7.6, .34, 2.5, 1.1, .1, c, { glow: true }));
    for (const z of [4, 8, 12, 16, 20]) for (const s of [-1, 1]) out.push(box(x + s * .42, .09, z, 1.25, .04, .3, c, { glow: true, r: [0, -s * .7, 0] })); }   // 바닥 화살표(^)
  return out;
}
function alleyParts() {
  const out = [box(0, .03, 0, 2 * WALL_X, .06, SEGMENT_LENGTH, 0x383c47)];
  const bricks = [0x9a5b4a, 0x7d4f45, 0xa8685a, 0x6f4a44], heights = [9, 12, 10, 13];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -22.5 + 15 * i, h = heights[(i + (s > 0 ? 2 : 0)) % 4];
      out.push(box(s * (WALL_X + .8), h / 2, z, 1.6, h, 14.6, bricks[(i + (s > 0 ? 1 : 0)) % 4]));
      for (const dz of [-3.6, 3.6]) for (const y of [3.4, 6.2, 9]) if (y < h - .8) { const lit = (i + Math.round(y) + (dz > 0 ? 1 : 0)) % 2 === 1; out.push(box(s * (WALL_X - .02), y, z + dz, .06, 1.2, 1.5, lit ? 0xffd98a : 0x4a5a70, { glow: lit })); }
      out.push(box(s * (WALL_X - .25), 3.0, z + 5.5, .5, .6, .9, 0xb8bcc4));                       // 에어컨 실외기
      out.push(cyl(s * (WALL_X - .15), h / 2, z - 6, .13, h, 0x7b828c));                            // 배수관
    }
    out.push(box(s * (WALL_X - .1), 1.1, -12, .08, 2.2, 1.2, 0x44505a));                              // 철문
    out.push(box(s * (WALL_X - .75), .7, 14, 1.2, 1.4, 2.2, 0x2f6b4f));                               // 쓰레기통
    out.push(box(s * (WALL_X - .55), .45, -2, .9, .9, .9, 0xb98b4a), box(s * (WALL_X - .55), 1.25, -2, .7, .7, .7, 0xc99a58));   // 상자 더미
    out.push(cyl(s * (WALL_X - .2), 3.2, 26, .06, 6.4, 0x2b2f36), box(s * (WALL_X - .45), 6.3, 26, .8, .12, .3, 0xfff1b0, { glow: true }));   // 가로등
  }
  return out;
}
function hallParts() {
  const out = [box(0, .03, 0, 2 * WALL_X, .06, SEGMENT_LENGTH, 0xd9d2c0)];
  for (let z = -28; z <= 28; z += 4) out.push(box(0, .065, z, 2 * WALL_X, .012, .08, 0xb4ab94));    // 바닥 타일 줄눈
  for (const s of [-1, 1]) {
    out.push(box(s * (WALL_X + .6), 4.5, 0, 1.2, 9, SEGMENT_LENGTH, 0xe8e4d8));
    out.push(box(s * (WALL_X - .03), .9, 0, .06, 1.8, SEGMENT_LENGTH, 0x3f6e8c));                    // 아래쪽 벽 띠
    for (const z of [-22.5, -7.5, 7.5, 22.5]) {
      out.push(box(s * (WALL_X - .05), 1.3, z, .1, 2.6, 1.5, 0x7a5638), box(s * (WALL_X - .1), 2.0, z, .06, .8, .8, 0xcfe9ff, { glow: true }));   // 문과 문 창
      out.push(box(s * (WALL_X - .02), 5.4, z + 3.75, .04, 1.9, 3.2, 0xbfe3ff, { glow: true }));       // 큰 창
    }
    for (const z0 of [-18, 12]) for (let k = 0; k < 6; k++) { const z = z0 + k * 1.05; out.push(box(s * (WALL_X - .4), 1.0, z, .75, 2.0, .98, k % 2 ? 0x3d7ea6 : 0x2f6a8e), box(s * (WALL_X - .02), 1.5, z, .02, .03, .7, 0x1c3a4d)); }   // 사물함
    for (const z of [-26, -11, 4, 19]) out.push(box(s * (WALL_X - .5), 6.2, z, .5, .12, 2.4, 0xfff6d0, { glow: true }));   // 벽 조명
    out.push(box(s * (WALL_X - .45), .4, -3, .8, .8, 3, 0x8a6a4a));                                   // 벤치
  }
  return out;
}

export const SPECIAL_DEFS = {
  pad: { type: 'pad', label: '점프대', parts: padParts() },
  deck: { type: 'deck', label: '고가 데크', parts: deckParts() },
  fork: { type: 'fork', label: '갈림길 표지', parts: forkSignParts(),
    decals: [{ text: '◀ 골목', bg: '#ff9f1c', fg: '#2b1b00', w: 2.4, h: 1.0, p: [-2.72, 7.6, .4] }, { text: '직진', bg: '#f4f7fb', fg: '#1d2a3a', w: 2.4, h: 1.0, p: [0, 7.6, .4] }, { text: '강의동 ▶', bg: '#4aa8ff', fg: '#06223d', w: 2.4, h: 1.0, p: [2.72, 7.6, .4] }] },
  alley: { type: 'env', label: '캠퍼스 뒷골목', parts: alleyParts() },
  hall: { type: 'env', label: '강의동 복도', parts: hallParts() },
};
// Jump pads and raised decks are retired from gameplay; keep only campus
// environment helpers in the special registry.
delete SPECIAL_DEFS.pad;
delete SPECIAL_DEFS.deck;
// 열린 노트북: 은색 본체 + 어두운 키보드 + 뒤로 젖혀진 화면. 화면은 발광 부품이라 멀리서도 밝게 보이고, 코드 줄과 막대 그래프 무늬가 있다.
function laptopParts() {
  const a = -.22, ca = Math.cos(a), sa = Math.sin(a), hinge = [0, .82, -.22], lidH = .6;
  const lid = [0, hinge[1] + lidH / 2 * ca, hinge[2] + lidH / 2 * sa];                    // 경첩에서 위로 세운 뒤 뒤로 젖힌 화면 중심
  const onScreen = (lx, ly, lz) => [lid[0] + lx, lid[1] + ly * ca - lz * sa, lid[2] + ly * sa + lz * ca];   // 화면 기준 좌표 → 월드(그룹) 좌표
  const out = [
    box(0, .78, .06, .92, .07, .62, 0xc9ced8),                                              // 본체
    box(0, .82, .1, .8, .015, .4, 0x232733),                                                // 키보드 판
    box(0, .75, .06, .96, .03, .66, 0x8d94a3),                                              // 바닥 테두리
    box(0, .83, .27, .3, .012, .13, 0x9aa2b3),                                              // 터치패드
    box(0, lid[1], lid[2], .94, lidH, .05, 0xc9ced8, { r: [a, 0, 0] }),                     // 화면 뚜껑
  ];
  for (let i = 0; i < 4; i++) out.push(box(0, .832, -.04 + i * .085, .72, .012, .05, 0x59627a));   // 키 줄
  const sc = (lx, ly, w, h, c) => { const p = onScreen(lx, ly, .028); out.push(box(p[0], p[1], p[2], w, h, .01, c, { glow: true, r: [a, 0, 0] })); };
  sc(0, 0, .84, .52, 0x0b1d33);                                                              // 화면 바탕
  const lines = [[-.14, .17, .42, 0x4df2ff], [-.08, .1, .56, 0x7dff9a], [-.02, .03, .34, 0xffc857], [-.1, -.04, .5, 0x4df2ff], [-.17, -.11, .28, 0x7dff9a], [-.05, -.18, .46, 0xff7aa8]];
  for (const [lx, ly, w, c] of lines) sc(lx, ly, w, .035, c);                                // 코드 줄
  for (const [i, h] of [.12, .2, .15, .27].entries()) sc(.2 + i * .06, -.2 + h / 2 - .02, .04, h, 0x7dff9a);   // 데이터 막대 그래프
  return out;
}

// ---- 선택 연동 특수 아이템 모델 (코인 자리에 놓이며 판정은 코인과 같다). 중심 높이는 코인과 같은 y≈1.1 ----
const ITEM_PARTS = {
  bottle: () => [cyl(0, .92, 0, .17, .56, 0x2e8b57), cyl(0, 1.34, 0, .075, .3, 0x2e8b57), cyl(0, 1.52, 0, .09, .07, 0xf2c14e), box(0, .92, .165, .21, .27, .02, 0xfff4cf), box(0, .92, .18, .12, .06, .01, 0xe2453c)],
  book: () => [box(0, 1.1, 0, .56, .74, .17, 0x2d5fa8), box(.03, 1.1, 0, .5, .68, .2, 0xf4efe0), box(-.28, 1.1, 0, .07, .76, .2, 0x1f4a85), box(.03, 1.3, .105, .36, .13, .01, 0xf2c14e), box(.03, 1.0, .105, .3, .04, .01, 0xe8e0c8)],
  pillow: () => [sph(0, 1.1, 0, .44, .27, .32, 0xf5f0ff), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => sph(a * .38, 1.1, b * .27, .1, .1, .1, 0xd9cdf5)), box(0, 1.1, .3, .5, .05, .02, 0x9d8fe0)],
  cash: () => [box(0, 1.1, 0, .82, .4, .04, 0x5fbf6a), box(0, 1.1, .025, .68, .3, .01, 0x8fe08f), sph(0, 1.1, .04, .13, .13, .02, 0xf6e27a), box(.06, 1.14, -.05, .82, .4, .04, 0x4ea85a, { r: [0, 0, .18] })],
  trophy: () => [cyl(0, .82, 0, .22, .08, 0x7a5a1f), cyl(0, .98, 0, .07, .26, 0xf2c14e), cyl(0, 1.3, 0, .25, .34, 0xffd23f), torus(-.27, 1.3, 0, .12, .03, 0xf2c14e), torus(.27, 1.3, 0, .12, .03, 0xf2c14e), sph(0, 1.62, 0, .09, .09, .09, 0xfff2a8, { glow: true })],
  flask: laptopParts,   // 내부 id는 연구 선택 매핑 때문에 flask 그대로 두고, 모양과 표시 이름만 노트북이다
};
export const ITEM_IDS = Object.keys(ITEM_PARTS);
const itemDefs = Object.fromEntries(ITEM_IDS.map(id => [`item_${id}`, { type: 'item', label: `선택 아이템: ${id}`, parts: ITEM_PARTS[id]() }]));

Object.assign(SPECIAL_DEFS, itemDefs);
const NO_JUDGE = { mode: 'none' };
export const SPECIAL_MODEL = {}, SPECIAL_HITBOX = { pad: { mode: 'launch', halfWidth: PAD.halfWidth, depth: PAD.depth, maxFootHeight: PAD.maxFootHeight }, deck: { mode: 'deck' }, fork: NO_JUDGE, alley: NO_JUDGE, hall: NO_JUDGE, ...Object.fromEntries(Object.keys(itemDefs).map(k => [k, NO_JUDGE])) };
for (const [kind, def] of Object.entries(SPECIAL_DEFS)) SPECIAL_MODEL[kind] = deriveModel(def);
export const defOf = kind => KIND_DEFS[kind] || SPECIAL_DEFS[kind];

// ---- 학년별 가중치 선택 ----
export const RECENT_PENALTY = .3;   // 최근에 나온 종류는 가중치를 이 비율로 낮춰 연속 반복을 줄인다
// 갈림길 경로별 가중치 배수. 골목: 공사·자전거·카트. 강의동: 과제·책·카트·현수막(자전거와 공사 펜스는 나오지 않는다). 킥보드는 실외에만 등장한다.
export const PATH_MULT = {
  road: {},
  alley: { fence: 3, barricade: 2, bike: 3, cart: 3, homework: .3, bookpile: .3, thesis: .3, careerGate: .3 },
  hall: { scooter: 0, fence: 0, barricade: 0, bike: 0, homework: 3, banner: 2.5, careerGate: 2, cart: 2.5, bookpile: 3, thesis: 1.5 },
};
export function kindWeight(kind, year, recent = [], path = 'road') {
  const m = (PATH_MULT[path] || {})[kind];
  const w = KIND_DEFS[kind].weights[Math.max(0, Math.min(3, year - 1))] * (m === undefined ? 1 : m);
  return recent.includes(kind) ? w * RECENT_PENALTY : w;
}
// type(barrier/gate/books) 안에서 학년 가중치로 kind를 고른다. rng() 한 번 사용. path가 있으면 경로별 배수를 적용한다.
export function pickKind(type, year, rng = Math.random, recent = [], path = 'road') {
  const kinds = KINDS_BY_TYPE[type];
  const weights = kinds.map(k => kindWeight(k, year, recent, path));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < kinds.length; i++) { if (weights[i] > 0 && r < weights[i]) return kinds[i]; r -= weights[i]; }
  return kinds[weights.map((w, i) => w > 0 ? i : -1).filter(i => i >= 0).pop()];   // 부동소수 오차 보정: 가중치가 있는 마지막 종류
}
