import {Box3, Group, Vector3} from './vendor/three.module.js';

const categories = [
  ['basic', 0xffda55, [
    ['star-point', '별 포인트', 'star-point.glb'],
  ]],
  ['academic', 0x8174bd, [
    ['textbook', '전공책', 'academic/textbook.glb'],
    ['exam_notes', '시험 족보', 'academic/visibility/exam_notes.glb'],
    ['certificate', '자격증', 'academic/certificate.glb'],
  ]],
  ['rest', 0x83c9f4, [
    ['pillow', '베개', 'rest/pillow.glb'],
    ['headphones', '헤드폰', 'rest/headphones.glb'],
    ['energy_drink', '에너지 드링크', 'rest/energy_drink.glb'],
  ]],
  ['social', 0xf59aaf, [
    ['alcohol_bottle', '술병', 'social/alcohol_bottle.glb'],
    ['friend_message', '친구의 메시지', 'social/friend_message.glb'],
  ]],
  ['economy', 0xa8d878, [
    ['cash_bundle', '지폐 묶음', 'economy/cash_bundle.glb'],
    ['scholarship', '장학금', 'economy/scholarship.glb'],
  ]],
  ['career', 0x58c9ad, [
    ['resume', '이력서', 'academic/visibility/resume.glb'],
    ['trophy', '트로피', 'career/trophy.glb'],
    ['briefcase', '서류가방', 'career/briefcase.glb'],
  ]],
  ['research', 0x5275b5, [
    ['research_paper', '연구논문', 'academic/visibility/research_paper.glb'],
    ['laptop', '연구용 노트북', 'research/laptop.glb'],
  ]],
];

export const COLLECTIBLE_MODELS = Object.freeze(Object.fromEntries(
  categories.flatMap(([category, color, items]) => items.map(([id, name, path]) => [
    id, Object.freeze({
      id, name, category, path, color, size: .97, rotationY: 0, height: 1.1,
    }),
  ])),
));

export const CHOICE_MODELS = Object.freeze({
  book: 'textbook', pillow: 'pillow', bottle: 'alcohol_bottle',
  cash: 'cash_bundle', trophy: 'trophy', flask: 'laptop',
});

// 분류별 임시 상대 가중치. 같은 값이면 각 모델의 등장 확률이 같다.
export const ITEM_WEIGHTS = {
  book: {textbook: 60, exam_notes: 30, certificate: 10},
  pillow: {pillow: 45, headphones: 40, energy_drink: 15},
  bottle: {alcohol_bottle: 50, friend_message: 50},
  cash: {cash_bundle: 85, scholarship: 15},
  trophy: {resume: 55, trophy: 15, briefcase: 30},
  flask: {research_paper: 30, laptop: 70},
};

export function pickCollectible(group, random = Math.random) {
  if (!group) return 'star-point';
  const weights = ITEM_WEIGHTS[group];
  let total = 0;
  for (const id in weights) total += weights[id];
  let roll = random() * total;
  for (const id in weights) {
    roll -= weights[id];
    if (roll < 0) return id;
  }
  return CHOICE_MODELS[group];
}

const entries = new Map();
let loaderPromise;

function createTemplate(scene, model) {
  const bounds = new Box3().setFromObject(scene);
  const size = bounds.getSize(new Vector3());
  const span = Math.max(size.x, size.y);
  if (!Number.isFinite(span) || span <= 0) throw new Error('Invalid collectible bounds');

  // Preserve the old star scale of .93 on its Y axis and center each asset once.
  const scale = model.id === 'star-point' ? .93 / size.y : model.size / span;
  const pivot = new Group();
  const facing = new Group();
  facing.rotation.y = model.rotationY;
  facing.position.y = model.height;
  scene.scale.multiplyScalar(scale);
  scene.position.addScaledVector(bounds.getCenter(new Vector3()), -scale);
  facing.add(scene);
  pivot.add(facing);
  pivot.userData.poolKey = model.id;
  return pivot;
}

export function loadCollectibleModel(id) {
  const cached = entries.get(id);
  if (cached) return cached.promise;
  const model = COLLECTIBLE_MODELS[id];
  if (!model) return Promise.resolve(null);

  const entry = {status: 'loading', template: null};
  entries.set(id, entry);
  loaderPromise ??= import('./vendor/loaders/GLTFLoader.js')
    .then(({GLTFLoader}) => new GLTFLoader());
  entry.promise = loaderPromise
    .then(loader => loader.loadAsync(new URL('./assets/collectibles/' + model.path, import.meta.url).href))
    .then(({scene}) => {
      entry.template = createTemplate(scene, model);
      entry.status = 'ready';
      return entry.template;
    })
    .catch(error => {
      entry.status = 'failed';
      console.warn(`수집품 모델 로딩 실패 [${id}] ${model.path}. 기존 외형을 사용합니다.`, error);
      return null;
    });
  return entry.promise;
}

export const collectibleModelStatus = id => entries.get(id)?.status ?? 'idle';
export const collectibleModelTemplate = id => entries.get(id)?.template ?? null;
