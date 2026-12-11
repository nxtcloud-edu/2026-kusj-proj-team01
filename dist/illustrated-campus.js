import * as THREE from './vendor/three.module.js';
import {SPRING_CAMPUS} from './spring-campus.js';
import {createStaticScenery, STATIC_SCENERY_FILES, staticComposition, staticRoadScale} from './static-campus-scenery.js';

// Mirror the current spring road so the visual comparisons share the same ground.
function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function pavementTexture(composition) {
  const colors = composition
    ? ['#b4a7bc', '#bdafc1', '#b9a9b8', '#c2b3c4', '#b7a9be', '#c1b0bf']
    : ['#dbbba9', '#dfc2ae', '#d9b5a5', '#e2c6b4', '#dcbcaa', '#e1c3b6'];
  const texture = canvasTexture(128, (ctx, size) => {
    ctx.fillStyle = composition ? '#9e90a6' : '#c6a796';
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

function groundPlane(parent, width, depth, material, x = 0, y = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, -87);
  parent.add(mesh);
  return mesh;
}

function grassTexture() {
  const texture = canvasTexture(256, (ctx, size) => {
    let seed = 291;
    const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    ctx.fillStyle = '#f3f2dc';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const x = random() * size;
      const y = random() * size;
      const radius = 7 + random() * 25;
      const color = i % 2 ? '255,253,208' : '96,131,92';
      // Wrap brush strokes across the tile edges.
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        const brush = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radius);
        brush.addColorStop(0, 'rgba(' + color + ',0.13)');
        brush.addColorStop(1, 'rgba(' + color + ',0)');
        ctx.fillStyle = brush;
        ctx.fillRect(x + dx - radius, y + dy - radius, radius * 2, radius * 2);
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(11, 12);
  texture.anisotropy = 4;
  return texture;
}

function makeTerrain(root, config, refined, fixed, composition) {
  const firstMesh = root.children.length;
  const material = (color, map) => new THREE.MeshStandardMaterial({color, map, roughness: 1});
  const grass = refined ? grassTexture() : null;
  groundPlane(root, 210, 230, material(config.grass, grass), 0, -.055);
  const road = groundPlane(root, config.roadHalfWidth * 2, 230, material(0xffffff, pavementTexture(composition)), 0, -.035);
  const corridor = [road];
  const walkway = material(composition ? 0xb3a2b7 : config.sidewalk);
  const line = material(composition ? 0xfff6e6 : config.laneLine);
  const edges = [];
  for (const side of [-1, 1]) {
    const pavementEdge = groundPlane(root, 2.9, 230, walkway, side * (config.roadHalfWidth + 1.45), -.025);
    const marking = groundPlane(root, .10, 230, line, side * config.roadHalfWidth, -.018);
    edges.push({side, pavementEdge, marking});
    corridor.push(
      marking,
      groundPlane(root, .055, 230, line, side * 1.36, -.016),
    );
  }
  if (fixed) {
    for (const mesh of root.children.slice(firstMesh)) mesh.renderOrder = -900;
    for (const mesh of corridor) mesh.renderOrder = -790;
  }
  return {
    pavement: road.material.map, grass,
    fitRoad: composition ? aspect => {
      const scale = staticRoadScale(aspect, composition);
      if (road.scale.x === scale) return;
      road.scale.x = scale;
      road.material.map.repeat.x = 5 * scale;
      for (const {side, pavementEdge, marking} of edges) {
        marking.position.x = side * config.roadHalfWidth * scale;
        pavementEdge.position.x = marking.position.x + side * 1.45;
      }
    } : null,
  };
}


const DISTANT_LAYERS = ['sky', 'horizon', 'main'];
const SIDE_BUILDINGS = {
  'lecture-left': {side: -1, row: 0, height: 8.2},
  'lecture-right': {side: 1, row: 1, height: 8.2},
  'library-left': {side: -1, row: 1, height: 7.9},
  'library-right': {side: 1, row: 0, height: 7.9},
};
const SIDE_LAYOUT = {
  spacing: 33,
  rowsPerSide: 8,
  firstLeftZ: -15,
  rightOffsetZ: -13,
  verge: 0.85,
  yaw: THREE.MathUtils.degToRad(8),
  groundY: 0,
  recycleZ: 28,
  fogLimitZ: -181,
};
const REFINED_LAYOUT = {
  ...SIDE_LAYOUT,
  spacing: 48,
  rowsPerSide: 6,
  firstLeftZ: -20,
  rightOffsetZ: -19,
  verge: 0.18,
  yaw: THREE.MathUtils.degToRad(20),
  scale: 0.88,
};
const LEFT_DEPTH_OFFSETS = [0, 5, -6, 7, 1, -4];
const RIGHT_DEPTH_OFFSETS = [0, -4, 4, -5, 6, -1];

function sideLayout(query) {
  if (query.get('campusSides') !== 'refined') return SIDE_LAYOUT;
  const angle = Number(query.get('sideAngle'));
  const spacing = Number(query.get('sideSpacing'));
  const scale = Number(query.get('sideScale'));
  return {
    ...REFINED_LAYOUT,
    yaw: [8, 20, 30, 35].includes(angle) ? THREE.MathUtils.degToRad(angle) : REFINED_LAYOUT.yaw,
    spacing: [45, 48, 50].includes(spacing) ? spacing : REFINED_LAYOUT.spacing,
    scale: [0.85, 0.88, 0.90, 1].includes(scale) ? scale : REFINED_LAYOUT.scale,
  };
}
const cache = new Map();

async function loadIllustrations(mobile, sides) {
  const files = [...DISTANT_LAYERS, ...sides];
  const loader = new THREE.TextureLoader();
  return Object.fromEntries(await Promise.all(files.map(async key => {
      const file = key + (mobile ? '-mobile' : '') + '.png';
      if (!cache.has(file)) {
        cache.set(file, loader.loadAsync(new URL('./assets/campus-illustrated/' + file, import.meta.url).href)
          .then(texture => {
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
          }).catch(error => {
            cache.delete(file);
            throw error;
          }));
      }
      return [key, await cache.get(file)];
  })));
}

function contactShadows(group, geometry, count) {
  const map = canvasTexture(64, (ctx, size) => {
    const center = size / 2;
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, 'rgba(55,66,46,.37)');
    gradient.addColorStop(.52, 'rgba(55,66,46,.23)');
    gradient.addColorStop(1, 'rgba(55,66,46,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
  const material = new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = 'Building contact shadows';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}

function makeSideBuildings(root, textures, layout, refined, camera) {
  const group = new THREE.Group();
  group.name = 'Illustrated side buildings';
  root.add(group);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const transform = new THREE.Object3D();
  const slots = layout.rowsPerSide / 2;
  const cycle = layout.spacing * layout.rowsPerSide;
  const shadows = refined ? contactShadows(group, geometry, slots * 4) : null;
  const placement = shadows ? new THREE.Object3D() : null;
  const frustum = refined ? new THREE.Frustum() : null;
  const viewProjection = refined ? new THREE.Matrix4() : null;
  const bounds = refined ? new THREE.Sphere() : null;
  const batches = Object.entries(SIDE_BUILDINGS).map(([key, {side, row, height: baseHeight}]) => {
    const map = textures[key];
    const {width: pixelsWide, height: pixelsHigh} = map.image;
    const height = baseHeight * (layout.scale ?? 1);
    const width = height * pixelsWide / pixelsHigh;
    const material = new THREE.MeshBasicMaterial({map, alphaTest: 0.42});
    if (refined) {
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
          #ifdef USE_FOG
            float campusHaze = 0.40 * smoothstep(23.0, 130.0, vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, campusHaze);
          #endif
          #include <fog_fragment>
        `);
      };
    }
    const mesh = new THREE.InstancedMesh(geometry, material, slots);
    mesh.name = key;
    // Instances move through the whole corridor. Filter by its visible depth
    // before drawing instead of using the first frame's batch bounds.
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    const halfWidth = width * (refined ? Math.cos(layout.yaw) : 1) / 2;
    const x = side * (SPRING_CAMPUS.roadHalfWidth + 2.9 + layout.verge + halfWidth);
    const y = layout.groundY + height * (0.5 - 4 / (pixelsHigh * 1536 / pixelsWide));
    const firstZ = layout.firstLeftZ + (side === 1 ? layout.rightOffsetZ : 0);
    return {mesh, side, row, width, height, x, y, firstZ};
  });
  return {
    update(distance, onPath) {
      group.visible = !onPath;
      if (onPath) return;
      if (frustum) frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let shadowCount = 0;
      for (const {mesh, side, row, width, height, x, y, firstZ} of batches) {
        transform.scale.set(width, height, 1);
        const yaw = -side * layout.yaw;
        transform.rotation.y = yaw;
        const offsets = side === -1 ? LEFT_DEPTH_OFFSETS : RIGHT_DEPTH_OFFSETS;
        let count = 0;
        for (let i = 0; i < slots; i++) {
          const index = row + i * 2;
          const z = firstZ + distance - index * layout.spacing + (refined ? offsets[index] : 0);
          const wrappedZ = layout.recycleZ - THREE.MathUtils.euclideanModulo(layout.recycleZ - z, cycle);
          if (wrappedZ < layout.fogLimitZ) continue;
          const setback = refined ? (index % 3) * 0.42 : 0;
          transform.position.set(x + side * setback, y, wrappedZ);
          if (frustum) {
            bounds.center.copy(transform.position);
            bounds.radius = Math.hypot(width, height) / 2 + 1.5;
            if (!frustum.intersectsSphere(bounds)) continue;
          }
          transform.updateMatrix();
          mesh.setMatrixAt(count++, transform.matrix);
          if (shadows) {
            placement.position.set(transform.position.x + side * .4, -.046, wrappedZ - .25);
            placement.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
            placement.scale.set(width * 1.08, 2.7, 1);
            placement.updateMatrix();
            shadows.setMatrixAt(shadowCount++, placement.matrix);
          }
        }
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (shadows) {
        shadows.count = shadowCount;
        shadows.instanceMatrix.needsUpdate = true;
      }
    },
    count: () => group.visible ? batches.reduce((sum, {mesh}) => sum + mesh.count, 0) : 0,
  };
}

export const ILLUSTRATED_CAMPUS = Object.freeze({
  mainX: 0,
  mainZ: -106,
  mainGroundY: .01,
  mainHeight: 13.5,
  mainAnchorX: .5,
  mainAnchorY: 920 / 925,
  horizonZ: -145,
  horizonWidth: 119,
  horizonBaseY: -.13,
  horizonParallax: .14,
  skyColor: 0xbad7f5,
});

function plane(root, texture, width, height, cutoff) {
  const material = new THREE.MeshBasicMaterial({map:texture,alphaTest:cutoff});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height), material);
  root.add(mesh);
  return mesh;
}

function background(root, texture) {
  const scale = new THREE.Vector2(1,1);
  const material = new THREE.ShaderMaterial({
    uniforms: {sky: {value:texture}, imageScale: {value:scale}},
    depthTest:false,
    depthWrite:false,
    vertexShader: `
      varying vec2 skyUV;
      void main() {
        skyUV = uv;
        gl_Position = vec4(position.xy, 0.99, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D sky;
      uniform vec2 imageScale;
      varying vec2 skyUV;
      void main() {
        vec2 uv = (skyUV - vec2(0.5)) * imageScale + vec2(0.5,0.5 + 0.08 * (1.0-imageScale.y));
        uv = clamp(uv, vec2(0.001), vec2(0.999));
        gl_FragColor = texture2D(sky, uv);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2,2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  root.add(mesh);
  const ratio = texture.image.width / texture.image.height;
  return aspect => {
    // Uniform scaling for cover; anchor the crop near the clouds.
    if(aspect >= ratio) scale.set(1,ratio/aspect);
    else scale.set(aspect/ratio,1);
  };
}

export function createIllustratedCampus(scene, camera, config = ILLUSTRATED_CAMPUS) {
  const root = new THREE.Group();
  root.name = 'Illustrated campus';
  root.visible = false;
  scene.add(root);
  const mobile = Math.min(innerWidth,innerHeight) <= 600;
  const query = new URLSearchParams(location.search);
  const sideMode = query.get('campusSides');
  const composition = staticComposition(query);
  const fixed = sideMode === 'static' || Boolean(composition);
  const moving = !fixed && sideMode !== 'off';
  const sides = fixed ? STATIC_SCENERY_FILES : moving ? Object.keys(SIDE_BUILDINGS) : [];
  const refined = query.get('campusSides') === 'refined';
  const layout = sideLayout(query);
  const sideCycle = layout.spacing * layout.rowsPerSide;
  let status='loading', readyMs, textureBytes, pavement, grass, horizon, main, fitSky, distance=0;
  let buildings, scenery, fitRoad, buildingDistance=0;
  const started = performance.now();
  loadIllustrations(mobile, sides).then(textures => {
    fitSky = background(root,textures.sky);
    ({pavement, grass, fitRoad} = makeTerrain(root,SPRING_CAMPUS,refined,fixed,composition));
    fitRoad?.(camera.aspect);
    const horizonHeight = config.horizonWidth * textures.horizon.image.height / textures.horizon.image.width;
    horizon = plane(root,textures.horizon,config.horizonWidth,horizonHeight,.015);
    horizon.material.transparent=true;
    if (fixed) {
      horizon.material.transparent = false;
      horizon.material.blending = THREE.CustomBlending;
      horizon.material.blendSrc = THREE.SrcAlphaFactor;
      horizon.material.blendDst = THREE.OneMinusSrcAlphaFactor;
      horizon.renderOrder = -850;
    }
    horizon.material.depthWrite=false;
    horizon.material.fog=false;
    horizon.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.a *= smoothstep(0.0, 0.09, vMapUv.x)
          * smoothstep(0.0, 0.09, 1.0 - vMapUv.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.57, 0.68, 0.79), 0.36);
      `);
    };
    horizon.position.set(0,config.horizonBaseY+horizonHeight/2,config.horizonZ);
    const mainHeight = config.mainHeight * (composition?.mainScale ?? 1);
    const mainWidth = mainHeight * textures.main.image.width / textures.main.image.height;
    main = plane(root,textures.main,mainWidth,mainHeight,.32);
    main.position.set(config.mainX+(0.5-config.mainAnchorX)*mainWidth,
      config.mainGroundY+(config.mainAnchorY-0.5)*mainHeight,config.mainZ);
    if (fixed) scenery = createStaticScenery(root, textures, SPRING_CAMPUS.roadHalfWidth, composition);
    if (moving) {
      buildings = makeSideBuildings(root, textures, layout, refined, camera);
      buildings.update(buildingDistance, false);
    }
    textureBytes = Object.values(textures).reduce((sum,t)=>sum+t.image.width*t.image.height*4*4/3,0);
    if (refined) textureBytes += (256 ** 2 + 64 ** 2) * 4 * 4 / 3;
    status='ready';
    readyMs=performance.now()-started;
  }).catch(error => {
    status='fallback';
    console.warn('Illustrated campus images unavailable:',error);
  });
  return {
    ready:()=>status==='ready',
    activate(active) {root.visible=active&&status==='ready';},
    reset() {
      distance=buildingDistance=0;
      buildings?.update(0, false);
      scenery?.update(false);
    },
    update(delta,onPath) {
      if(!root.visible)return;
      distance=(distance+delta)%230;
      if (buildings) {
        buildingDistance=(buildingDistance+delta)%sideCycle;
        buildings.update(buildingDistance,onPath);
      }
      scenery?.update(onPath);
      fitRoad?.(camera.aspect);
      pavement.offset.y=(distance/230*pavement.repeat.y)%1;
      if (grass) grass.offset.y=(distance/230*grass.repeat.y)%1;
      horizon.position.x=-camera.position.x*config.horizonParallax;
      horizon.visible=main.visible=!onPath;
      fitSky(camera.aspect);
    },
    atmosphere(){
      scene.background.setHex(config.skyColor);
      scene.fog.color.setHex(SPRING_CAMPUS.fog);
      scene.fog.near=53;
      scene.fog.far=178;
    },
    snapshot:()=>({status,mode:'2.5d',active:root.visible,readyMs,textureBytes,mobile,distance,mainX:config.mainX,landmarkZ:config.mainZ,landmarkVisible:main?.visible,
      sideBuildings:buildings?.count() ?? 0, buildingDistance, refined, staticScenery:scenery?.visible() ?? false, composition}),
  };
}
