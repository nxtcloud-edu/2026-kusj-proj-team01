import * as THREE from './vendor/three.module.js';

export const SPRING_CAMPUS = Object.freeze({
  treeScale: .85,
  treeSpacing: 12.6,
  roadHalfWidth: 4.2,
  sky: 0xbad7f5,
  fog: 0xc5d9ee,
  grass: 0x93ad76,
  sidewalk: 0xe6cbb5,
  laneLine: 0xffeee1,
  mainHeight: 17.0,
  mainZ: -120,
  lectureHeight: 9.8,
  libraryHeight: 9.0,
});

const files = {
  main: 'campus_main_building_optimized.glb',
  lecture: 'campus_lecture_hall_optimized.glb',
  library: 'campus_library_optimized.glb',
  treeA: 'cherry_tree_A_optimized.glb',
  treeB: 'cherry_tree_B_optimized.glb',
};
let campusAssets;

function loadAssets() {
  campusAssets ??= import('./vendor/loaders/GLTFLoader.js').then(async ({GLTFLoader}) => {
    const loader = new GLTFLoader();
    const entries = await Promise.all(Object.entries(files).map(async ([key, filename]) => {
      const gltf = await loader.loadAsync(new URL('./assets/campus/' + filename, import.meta.url).href);
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());
      const meshes = [];
      root.traverse(node => {
        if (node.isMesh) meshes.push({geometry: node.geometry, material: node.material, world: node.matrixWorld.clone()});
      });
      return [key, {root, meshes, height: box.max.y - box.min.y, offset: new THREE.Vector3(-center.x, -box.min.y, -center.z)}];
    }));
    return Object.fromEntries(entries);
  }).catch(error => {
    campusAssets = undefined;
    throw error;
  });
  return campusAssets;
}

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function pavementTexture() {
  const colors = ['#dbbba9', '#dfc2ae', '#d9b5a5', '#e2c6b4', '#dcbcaa', '#e1c3b6'];
  const texture = canvasTexture(128, (ctx, size) => {
    ctx.fillStyle = '#c6a796';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col < 4; col++) {
        const x = col * 32 + (row % 2) * 16;
        const y = row * 32;
        ctx.fillStyle = colors[(row * 5 + col + 6) % colors.length];
        ctx.fillRect(x + 1, y + 1, 31, 31);
        ctx.fillStyle = '#ffffff26';
        ctx.fillRect(x + 2, y + 1, 29, 1);
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 126);
  texture.anisotropy = 4;
  return texture;
}

function patchShadowTexture() {
  return canvasTexture(64, (ctx, size) => {
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996;
      const r = i === 0 ? 0 : 4 + (i % 4) * 3;
      const x = size / 2 + Math.cos(a) * r;
      const y = size / 2 + Math.sin(a) * r;
      const radius = i === 0 ? 18 : 8 + i % 5;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, 'rgba(83,59,70,0.19)');
      gradient.addColorStop(1, 'rgba(83,59,70,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    }
  });
}

function groundPlane(parent, width, depth, material, x = 0, y = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, -87);
  parent.add(mesh);
  return mesh;
}

function makeTerrain(root, config) {
  const material = (color, map) => new THREE.MeshStandardMaterial({color, map, roughness: 1});
  groundPlane(root, 90, 230, material(config.grass), 0, -.055);
  const road = groundPlane(root, config.roadHalfWidth * 2, 230, material(0xffffff, pavementTexture()), 0, -.035);
  const walkway = material(config.sidewalk);
  const line = material(config.laneLine);
  for (const side of [-1, 1]) {
    groundPlane(root, 2.9, 230, walkway, side * (config.roadHalfWidth + 1.45), -.025);
    groundPlane(root, .10, 230, line, side * config.roadHalfWidth, -.018);
    groundPlane(root, .055, 230, line, side * 1.36, -.016);
  }
  return road.material.map;
}

const matrix = new THREE.Matrix4();
const pose = new THREE.Object3D();

function place(position, object) {
  object.rotation.set(0, position.rotation, 0);
  object.scale.setScalar(position.scale);
  object.position.set(position.x, 0, position.z);
  object.updateMatrix();
}

function batch(parent, asset, placements) {
  for (const mesh of asset.meshes) {
    const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, placements.length);
    const local = new THREE.Matrix4().makeTranslation(...asset.offset).multiply(mesh.world);
    placements.forEach((position, index) => {
      place(position, pose);
      instances.setMatrixAt(index, matrix.multiplyMatrices(pose.matrix, local));
    });
    instances.computeBoundingSphere();
    parent.add(instances);
  }
}

function groundShadows(parent, placements, geometry, material) {
  const shadows = new THREE.InstancedMesh(geometry, material, placements.length);
  placements.forEach((p, i) => {
    pose.position.set(p.x + 1.35, -.012, p.z - .9);
    pose.rotation.set(-Math.PI / 2, 0, -.43);
    pose.scale.set(p.shadowWidth ?? p.scale * 7.6, p.shadowDepth ?? p.scale * 6.2, 1);
    pose.updateMatrix();
    shadows.setMatrixAt(i, pose.matrix);
  });
  shadows.computeBoundingSphere();
  parent.add(shadows);
}

function layout(index, config, assets) {
  const span = config.treeSpacing * 2;
  const variant = index % 3;
  const placements = {treeA: [], treeB: [], lecture: [], library: []};
  // Use the 85% / 1.5x settings already validated in the independent preview.
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      const sequence = index * 2 + row;
      const offset = side === -1 ? [.5, -.4, -.9][sequence % 3] : [-3.2, -2.5, -3.6][sequence % 3];
      const type = (sequence + (side > 0 ? 1 : 0)) % 3 === 1 ? 'treeB' : 'treeA';
      const variation = [.94, 1.08, 1.09, .90, .92, 1.06][(sequence * 2 + (side > 0 ? 1 : 0)) % 6];
      placements[type].push({
        x: side * (8.55 + .22 * Math.sin(sequence * 1.9 + side)),
        z: offset - row * config.treeSpacing,
        scale: config.treeScale * variation,
        rotation: type === 'treeB' ? (side < 0 ? 0 : Math.PI) + .23 * Math.sin(sequence + side) : sequence * 1.29 + side * .62,
      });
    }
    const type = (variant + (side === 1 ? 1 : 0)) % 2 ? 'library' : 'lecture';
    const scale = (type === 'library' ? config.libraryHeight : config.lectureHeight) / assets[type].height;
    placements[type].push({
      x: side * (15.4 + .65 * Math.cos(index + side)), z: -span * .39 + side * 1.8,
      scale, rotation: side < 0 ? Math.PI / 2 - .23 : -Math.PI / 2 + .23,
      shadowWidth: 11, shadowDepth: 9,
    });
  }
  return placements;
}

export function createSpringCampus(scene, config = SPRING_CAMPUS) {
  const root = new THREE.Group();
  root.name = 'Spring campus';
  root.visible = false;
  scene.add(root);
  const sideScenery = new THREE.Group();
  const landmark = new THREE.Group();
  root.add(sideScenery, landmark);
  const chunks = [];
  const span = config.treeSpacing * 2;
  const chunkCount = 7;
  const cycle = span * chunkCount;
  let distance = 0;
  let pavement;
  let status = 'loading';
  let readyMs;
  const requested = performance.now();

  loadAssets().then(assets => {
    const main = assets.main.root.clone(true);
    const scale = config.mainHeight / assets.main.height;
    main.scale.setScalar(scale);
    main.position.copy(assets.main.offset).multiplyScalar(scale);
    main.position.z += config.mainZ;
    landmark.add(main);
    pavement = makeTerrain(root, config);
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    const shade = new THREE.MeshBasicMaterial({map: patchShadowTexture(), transparent: true, depthWrite: false});
    for (let i = 0; i < chunkCount; i++) {
      const chunk = new THREE.Group();
      const placements = layout(i, config, assets);
      for (const [key, positions] of Object.entries(placements)) if (positions.length) batch(chunk, assets[key], positions);
      groundShadows(chunk, Object.values(placements).flat(), shadowGeo, shade);
      chunks.push(chunk);
      sideScenery.add(chunk);
    }
    status = 'ready';
    readyMs = performance.now() - requested;
  }).catch(error => {
    status = 'fallback';
    console.warn('Spring campus assets unavailable:', error);
  });

  function update(delta, onPath) {
    if (!root.visible) return;
    distance = (distance + delta) % cycle;
    pavement.offset.y = (distance / 230 * pavement.repeat.y) % 1;
    chunks.forEach((chunk, i) => {
      const z = distance - i * span;
      chunk.position.z = z > 30 ? z - cycle : z;
      chunk.visible = chunk.position.z > -138;
    });
    sideScenery.visible = !onPath;
    landmark.visible = !onPath;
  }

  return {
    activate(active) { root.visible = active && status === 'ready'; },
    update,
    atmosphere() {
      scene.background.setHex(config.sky);
      scene.fog.color.setHex(config.fog);
      scene.fog.near = 53;
      scene.fog.far = 178;
    },
    reset() { distance = 0; },
    ready: () => status === 'ready',
    snapshot: () => ({status, readyMs, distance, landmarkZ: config.mainZ, active: root.visible, visibleChunks: chunks.filter(c => c.visible).length}),
  };
}
