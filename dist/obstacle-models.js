import {Box3, Group, Vector3, TextureLoader, SRGBColorSpace, DoubleSide, MeshBasicMaterial} from './vendor/three.module.js';

const MODELS = Object.freeze({
  bookpile: {id: 'bookpile', path: 'overdue-homework.glb', targetWidth: 1.8},
  banner: {id: 'banner', path: 'seasonal-banner.glb', targetWidth: 9.32},
  bike: {id: 'bike', path: 'bicycle-student-compact.glb', targetHeight: 2.31},
  scooter: {id: 'scooter', path: 'scooter-student-compact.glb', targetHeight: 2.442},
  cart: {id: 'cart', path: 'book-cart-scaled.glb', targetHeight: 1.20},
});
const entries = new Map();
let loaderPromise;
const seasonTextures = new Map();
const seasonNames = ['spring','summer','autumn','winter'];

function template(scene, model) {
  if (model.rotationX) scene.rotation.x = model.rotationX;
  if (model.rotationY) scene.rotation.y = model.rotationY;
  const bounds = new Box3().setFromObject(scene);
  const size = bounds.getSize(new Vector3());
  if (!size.x || !size.y || !size.z) throw new Error('Invalid obstacle bounds');
  const scale = model.targetHeight ? model.targetHeight / size.y : model.targetWidth / size.x;
  scene.scale.multiplyScalar(scale);
  scene.position.x -= (bounds.min.x + size.x / 2) * scale;
  scene.position.y -= bounds.min.y * scale;
  scene.position.z -= (bounds.min.z + size.z / 2) * scale;
  if (model.id === 'bookpile') scene.traverse(o => {
    if (!o.isMesh || !o.material?.name) return;
    const colors = {blue: 0x3f8fe8, pink: 0xe84f8d, mint: 0x35c99a, paper: 0xf6f0df, ivory: 0xfff7df, red: 0xe23d4f, yellow: 0xf3c928};
    const color = colors[o.material.name.toLowerCase()];
    if (!color) return;
    const material = (Array.isArray(o.material) ? o.material[0] : o.material).clone();
    material.color.set(color); material.needsUpdate = true; o.material = material;
  });
  const pivot = new Group(); pivot.add(scene); pivot.userData.poolKey = model.id;
  return pivot;
}

export function loadObstacleModel(id) {
  const model = MODELS[id];
  if (!model) return Promise.resolve(null);
  const cached = entries.get(id); if (cached) return cached.promise;
  const entry = {status: 'loading', template: null}; entries.set(id, entry);
  loaderPromise ??= import('./vendor/loaders/GLTFLoader.js').then(({GLTFLoader}) => new GLTFLoader());
  entry.promise = loaderPromise.then(loader => loader.loadAsync(new URL('./assets/obstacles/' + model.path, import.meta.url).href))
    .then(({scene}) => { entry.template = template(scene, model); entry.status = 'ready'; return entry.template; })
    .catch(error => { entry.status = 'failed'; console.warn(`Obstacle model failed: ${id}; using procedural fallback`, error); return null; });
  return entry.promise;
}
export const obstacleModelTemplate = id => entries.get(id)?.template ?? null;
export const obstacleModelStatus = id => entries.get(id)?.status ?? 'idle';
export async function loadBannerTextures() {
  if (seasonTextures.size === 4) return seasonTextures;
  const loader = new TextureLoader();
  await Promise.all(seasonNames.map(async name => { const t=await loader.loadAsync(new URL('./assets/obstacles/banners/'+name+'.png', import.meta.url).href); t.colorSpace=SRGBColorSpace; t.flipY=false; seasonTextures.set(name,t); }));
  return seasonTextures;
}
export function applyObstacleSeason(group, year=1) {
  if (!group) return;
  if (group.userData.bannerSeason === year) return;
  const tex=seasonTextures.get(seasonNames[Math.max(0,Math.min(3,year-1))]); if (!tex) return;
  group.userData.bannerSeason = year;
  group.traverse(o => {
    if (!o.isMesh) return;
    const isCloth = /banner[_-]?cloth|seasonal_banner_cloth/i.test(o.name || '');
    if (!isCloth && !o.material?.map) return;
    if (isCloth) {
      o.material = new MeshBasicMaterial({
        map: tex, color: 0xffffff, side: DoubleSide,
        transparent: false, opacity: 1, alphaTest: 0, toneMapped: false,
      });
    } else {
      const material = (Array.isArray(o.material) ? o.material[0] : o.material).clone();
      material.map = tex;
      material.transparent = false;
      material.opacity = 1;
      material.alphaTest = 0;
      material.needsUpdate = true;
      o.material = material;
    }
  });
}
