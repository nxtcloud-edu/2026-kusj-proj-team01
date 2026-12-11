import * as THREE from './vendor/three.module.js';

export const STATIC_SCENERY_FILES = ['static-left', 'static-right'];

const FIT = {
  artworkHeight: 1.28,
  artworkBottom: 1.04,
  curbFitY: 0.89,
  curbOverlap: 0.035,
  roadClearance: 0.004,
  leftCropX: 0,
  rightCropX: 96,
  // Curb endpoints in original artwork coordinates, with y measured down.
  leftCurb: [[1070, 637], [630, 1024]],
  rightCurb: [[118, 602], [925, 1024]],
};

export function staticComposition(query) {
  if (query.get('campus') !== '2.5d' || query.get('campusSides') !== 'static-refined') return null;
  const percent = (key, values, fallback) => {
    const value = Number(query.get(key));
    return (values.includes(value) ? value : fallback) / 100;
  };
  return {
    artworkHeight: percent('staticHeight', [100, 105, 110, 128], 110),
    mainScale: percent('staticMain', [120, 130], 120),
    roadScale: percent('staticRoad', [100, 120, 125, 130], 125),
    lowCamera: query.get('staticCamera') === 'low',
  };
}

export function staticCameraHeight(aspect, low) {
  if (aspect < .8) return low ? 6.4 : 7.9;
  return low ? 5.3 : 6.6;
}

export function staticRoadScale(aspect, composition) {
  return composition && aspect >= .8 ? composition.roadScale : 1;
}

export function createStaticScenery(root, textures, roadHalfWidth, composition) {
  const fitSettings = composition ? {
    ...FIT, artworkHeight: composition.artworkHeight, curbFitY: .85, curbOverlap: .075,
  } : FIT;
  const viewport = new THREE.Vector3();
  const roadEdges = new THREE.Vector4();
  const leftBounds = new THREE.Vector4();
  const rightBounds = new THREE.Vector4();
  const reference = new THREE.PerspectiveCamera(59, 1, .1, 240);
  const projected = new THREE.Vector3();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      viewport: {value: viewport},
      roadEdges: {value: roadEdges},
      leftBounds: {value: leftBounds},
      rightBounds: {value: rightBounds},
      leftArtwork: {value: textures['static-left']},
      rightArtwork: {value: textures['static-right']},
    },
    depthTest: false,
    depthWrite: false,
    // Blend in the opaque pass after the terrain and before the play objects.
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0.99, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 screenUV;
      uniform vec3 viewport;
      uniform vec4 roadEdges, leftBounds, rightBounds;
      uniform sampler2D leftArtwork, rightArtwork;
      void main() {
        vec2 p = vec2(screenUV.x * viewport.x, 1.0 - screenUV.y);
        float maskY = max(p.y, viewport.z);
        float roadLeft = roadEdges.x + roadEdges.y * maskY;
        float roadRight = roadEdges.z + roadEdges.w * maskY;
        bool left = p.x < viewport.x * 0.5;
        float skyOpening = max(viewport.z - p.y, 0.0);
        float margin = (left ? roadLeft - p.x : p.x - roadRight) - 0.26 * skyOpening;
        if (margin <= 0.0) discard;
        vec4 bounds = left ? leftBounds : rightBounds;
        vec2 uv = (p - bounds.xy) / bounds.zw;
        if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) discard;
        uv.y = 1.0 - uv.y;
        gl_FragColor = left ? texture2D(leftArtwork, uv) : texture2D(rightArtwork, uv);
        gl_FragColor.a *= smoothstep(0.0, viewport.y + min(skyOpening * .28, .045), margin);
        if (gl_FragColor.a < 0.014) discard;
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.name = 'Fixed campus side scenery';
  mesh.frustumCulled = false;
  mesh.renderOrder = -800;
  root.add(mesh);

  let width, height;
  function fit() {
    width = innerWidth;
    height = innerHeight;
    const aspect = width / height;
    reference.aspect = aspect;
    reference.position.set(0, staticCameraHeight(aspect, composition?.lowCamera), aspect < .8 ? 16 : 14.4);
    reference.lookAt(0, -.6, -14);
    reference.updateMatrixWorld();
    reference.updateProjectionMatrix();

    const screen = (x, z) => {
      projected.set(x, -.035, z).project(reference);
      return [(projected.x + 1) * aspect / 2, (1 - projected.y) / 2];
    };
    const halfWidth = roadHalfWidth * staticRoadScale(aspect, composition);
    const [farX, farY] = screen(halfWidth, -100);
    viewport.set(aspect, 2 / height, farY);
    const [nearX, nearY] = screen(halfWidth, 5);
    const slope = (nearX - farX) / (nearY - farY);
    const right = farX - slope * farY + FIT.roadClearance;
    // Keep the clock tower and play corridor clear above the road's vanishing point too.
    const opening = composition ? .057 : .075;
    const safeRight = Math.max(right, aspect / 2 + opening - slope * farY);
    roadEdges.set(aspect - safeRight, -slope, safeRight, slope);

    const displayHeight = fitSettings.artworkHeight;
    const top = fitSettings.artworkBottom - displayHeight;
    const sourceY = (fitSettings.curbFitY - top) * 1024 / displayHeight;
    for (const [side, curb, bounds] of [[-1, FIT.leftCurb, leftBounds], [1, FIT.rightCurb, rightBounds]]) {
      const [[x1, y1], [x2, y2]] = curb;
      const sourceX = x1 + (x2 - x1) * (sourceY - y1) / (y2 - y1);
      const texture = textures[side < 0 ? 'static-left' : 'static-right'];
      const displayWidth = displayHeight * texture.image.width / texture.image.height;
      const edge = safeRight + slope * fitSettings.curbFitY;
      const anchor = side < 0 ? aspect - edge + fitSettings.curbOverlap : edge - fitSettings.curbOverlap;
      const cropX = side < 0 ? FIT.leftCropX : FIT.rightCropX;
      bounds.set(anchor - (sourceX - cropX) / 1024 * displayHeight, top, displayWidth, displayHeight);
    }
  }

  fit();
  return {
    update(onPath) {
      mesh.visible = !onPath;
      if (width !== innerWidth || height !== innerHeight) fit();
    },
    visible: () => mesh.visible,
  };
}
