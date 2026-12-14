// 장애물 모델 생성. obstacles.js의 부품 목록을 종류별로 하나의 지오메트리(꼭짓점 색)로 합쳐서 만든다.
//  - 종류당 지오메트리는 한 번만 만들고 모든 인스턴스가 공유한다. (장애물 하나 = 메시 1~4개)
//  - 재질과 데칼(글씨) 텍스처도 한 번만 만들어 공유한다. 아이템을 치울 때 dispose하지 않는다.
//  - 외부 에셋 없이 Three.js 내장 지오메트리만 사용한다.
import * as THREE from './vendor/three.module.js';
import { createResourceCache } from './pool.js';
import { makeTransform, defOf } from './obstacles.js';

// 단위 쐐기: x ±.5, 낮은 쪽 z=+.5(y=-.5), 높은 쪽 z=-.5(y=+.5). 면마다 정점을 따로 둬 평평한 음영을 낸다.
function wedgeGeometry() {
  const a = [-.5, -.5, .5], b = [-.5, -.5, -.5], c = [-.5, .5, -.5], a2 = [.5, -.5, .5], b2 = [.5, -.5, -.5], c2 = [.5, .5, -.5];
  const triangles = [[a, c, b], [a2, b2, c2], [a, b, b2], [a, b2, a2], [b, c, c2], [b, c2, b2], [a, a2, c2], [a, c2, c]]; // 왼쪽, 오른쪽, 바닥, 뒤쪽 벽, 경사면
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

const unitGeometries = {
  wedge: wedgeGeometry(),
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 12).toNonIndexed(),
  cone: new THREE.ConeGeometry(1, 1, 8).toNonIndexed(),
  sphere: new THREE.SphereGeometry(1, 8, 6).toNonIndexed(),
};
const torusGeometries = createResourceCache();
const unitGeometry = part => part.shape === 'torus'
  ? torusGeometries.get(String(part.tr), () => new THREE.TorusGeometry(1, part.tr, 6, 18).toNonIndexed())
  : unitGeometries[part.shape];

// 부품들을 변환해 하나의 BufferGeometry로 합친다. 색은 선형 색공간 값을 꼭짓점에 넣는다(재질 색과 같은 변환).
function bake(parts) {
  const positions = [], normals = [], colors = [];
  for (const part of parts) {
    const geometry = unitGeometry(part), t = makeTransform(part), color = new THREE.Color(part.c);
    const pos = geometry.attributes.position, nor = geometry.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      positions.push(...t.point([pos.getX(i), pos.getY(i), pos.getZ(i)]));
      normals.push(...t.normal([nor.getX(i), nor.getY(i), nor.getZ(i)]));
      colors.push(color.r, color.g, color.b);
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.computeBoundingBox(); merged.computeBoundingSphere();
  return merged;
}

const bakedKinds = createResourceCache();
// 종류별 합친 지오메트리. solid는 일반 재질, glow는 깜빡이는 경고등처럼 조명을 받지 않는 부품, wheel은 회전시키는 바퀴 하나(원점 기준)다.
export function bakeKind(kind) {
  const def = defOf(kind);
  if (!def) throw new Error(`알 수 없는 장애물 종류: ${kind}`);
  return bakedKinds.get(kind, () => {
    const glowParts = def.parts.filter(p => p.glow), solidParts = def.parts.filter(p => !p.glow);
    return { solid: solidParts.length ? bake(solidParts) : null, glow: glowParts.length ? bake(glowParts) : null, wheel: def.wheelParts ? bake(def.wheelParts) : null };
  });
}

export const solidMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
export const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });

// ---- 데칼(현수막 글씨 등): 문구별로 텍스처·재질을 한 번만 만든다 ----
const decalMaterials = createResourceCache(), decalGeometries = createResourceCache();
function decalMaterial(d) {
  return decalMaterials.get(`${d.text}|${d.bg}|${d.fg}|${d.w}x${d.h}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = Math.max(64, Math.round(512 * d.h / d.w));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = d.bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
    let size = Math.floor(canvas.height * .62);
    ctx.font = `bold ${size}px "Malgun Gothic", sans-serif`;
    const width = ctx.measureText ? ctx.measureText(d.text).width : 0;
    if (width > canvas.width * .9) { size = Math.floor(size * canvas.width * .9 / width); ctx.font = `bold ${size}px "Malgun Gothic", sans-serif`; }
    ctx.fillStyle = d.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.text, canvas.width / 2, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: texture });
  });
}
const decalGeometry = d => decalGeometries.get(`${d.w}x${d.h}`, () => new THREE.PlaneGeometry(d.w, d.h));

// 장애물 그룹 하나를 만든다. 지오메트리·재질은 공유하고 Mesh 객체만 새로 만든다.
export function buildProp(kind) {
  const def = defOf(kind), baked = bakeKind(kind);
  const g = new THREE.Group();
  g.userData.poolKey = kind;
  g.userData.fallback = true;
  if (baked.solid) g.add(new THREE.Mesh(baked.solid, solidMaterial));
  if (baked.glow) g.add(new THREE.Mesh(baked.glow, glowMaterial));
  if (baked.wheel) {                       // 바퀴는 따로 회전하므로 별도 메시로 붙인다(지오메트리는 공유)
    g.userData.wheels = def.wheelCenters.map(c => { const w = new THREE.Mesh(baked.wheel, solidMaterial); w.position.set(...c); g.add(w); return w; });
    g.userData.wheelRadius = def.wheelRadius;
  }
  for (const d of def.decals || []) {
    const m = new THREE.Mesh(decalGeometry(d), decalMaterial(d));
    m.position.set(...d.p);
    g.add(m);
  }
  return g;
}

// 경고등 깜빡임: 공유 재질의 밝기만 바꾸므로 장애물 수와 상관없이 비용이 일정하다.
export function updateProps(time) {
  glowMaterial.color.setScalar(.72 + .28 * Math.sin(time * .011));
}

// 개발·테스트용: 공유 자원 현황
export function propStats() {
  return { bakedKinds: bakedKinds.size, decalMaterials: decalMaterials.size, decalGeometries: decalGeometries.size, torusGeometries: torusGeometries.size };
}
