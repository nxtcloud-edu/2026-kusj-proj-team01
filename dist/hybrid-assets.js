const defaults = {
  depth: .6, offsetX: 0, offsetY: 0, scale: 1, minScale: .65, maxScale: 1.35,
  priority: 2, repeat: false, spacing: .055, parallax: 0, visibility: [0, Infinity],
  expectedAspectRatio: '2:3', expectedSize: [1024, 1536],
};

function slot(season, id, layer, anchor, fields = {}) {
  const entry = {asset: null, pivot: [.5, 1], ...defaults, ...fields, season, id, layer, anchor};
  return {...entry, assetStatus: entry.asset ? 'available' : 'missing'};
}

function spring(id, layer, anchor, file, fields = {}) {
  return slot('spring', id, layer, anchor, {
    asset: './assets/campus-illustrated/' + file + '.png',
    mobileAsset: './assets/campus-illustrated/' + file + '-mobile.png',
    ...fields,
  });
}

const panorama = {expectedAspectRatio: '2:1', expectedSize: [1920, 960]};
const main = {scale: .145, minScale: .75, maxScale: 1, depth: .6,
  expectedAspectRatio: '5:3', expectedSize: [1536, 922]};
const sides = {scale: 1.06, minScale: .95, maxScale: 1.16, priority: 0};
const foliage = {scale: .25, repeat: true, depth: .33, spacing: .12, parallax: 1, priority: 1};
const fixtures = {scale: .17, depth: .42, visibility: [1.25, Infinity], priority: 3};

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
// X offsets are measured outward from the rendered road edge on both sides.
export const AVENUE_LAYOUT = {
  zones: {
    road: {anchor: 0},
    sidewalk: {range: [0, 1.8], lamp: 1.22, bench: 1.58},
    wall: {range: [1.9, 2.15], anchor: 2.025},
    flowers: {range: [2.15, 2.85], anchor: 2.52, planter: 2.48},
    shrubs: {range: [2.85, 3.55], anchor: 3.18},
    trees: {range: [3.4, 6.5], anchor: 3.85},
  },
  roadTile: {worldSize: [4.8, 5.1], desktopSamples: 1024, mobileSamples: 720, depthStep: .115},
  grassSampling: {maxSamples: 640, depthStep: .22},
  shadows: {sunDirection: [3.8, 4.4], width: 7.5, depth: 7.4, opacity: .23},
};
export const AVENUE_LAMP = spring('avenue_lamp', 'fixture', 'ground', 'avenue-lamp');
export const SPRING_LAMP_BANNERS = [
  spring('avenue_banner_left', 'fixture', 'mount', 'avenue-banner-left', {pivot: [.90, .066]}),
  spring('avenue_banner_right', 'fixture', 'mount', 'avenue-banner-right', {pivot: [.067, .132]}),
];
export const AVENUE_SURFACES = [
  spring('avenue_forest', 'grove', 'horizon', 'avenue-forest', {
    scale: .44, depth: 1, offsetY: .048, expectedAspectRatio: '5:1', expectedSize: [1920, 384],
  }),
  ...[
    ['road', 'avenue-road', 'center', [3.6, 4.4]],
    ['sidewalk', 'avenue-sidewalk', 'road-right', [2.65, 3.25]],
    ['lawn', 'avenue-lawn', 'road-left', [9, 10.5]],
    ['flowered_lawn', 'avenue-flowered-lawn', 'road-left', [7, 9]],
  ].map(([id, file, anchor, tile]) => spring('avenue_' + id + '_texture', 'surface', anchor, file, {
    expectedAspectRatio: '1:1', expectedSize: [512, 512], repeat: true, tile,
  })),
];
export const SPRING_AVENUE = [-1, 1].flatMap(side => {
  const name = side < 0 ? 'left' : 'right';
  const prop = (id, asset, size, fields) => slot('spring', 'avenue_' + name + '_' + id,
    'environment', 'road-' + name, {
      asset: asset && './assets/campus-illustrated/' + asset + '.png',
      expectedSize: size, repeat: true, parallax: 1, distanceScale: [1, 1],
      sizeVariation: .11, depthVariation: 1.4, lateralVariation: 0, variants: [], ...fields,
    });
  return [
    prop('cherry', 'hybrid-cherry', [640, 611], {depth: .17, setback: AVENUE_LAYOUT.zones.trees.anchor,
      sceneryLayer: 'outer-trees', lateralVariation: .42, scale: 1.02, interval: 22,
      texturedInterval: 22 * .85, phase: side < 0 ? 0 : 9, pivot: [.50, .99]}),
    prop('bench', 'hybrid-bench', [355, 251], {depth: .2, setback: 2.25,
      sceneryLayer: 'walkside', texturedSetback: AVENUE_LAYOUT.zones.sidewalk.bench,
      scale: .16, interval: 38, phase: side < 0 ? 12 : 2, mirror: side < 0, pivot: [.50, .94]}),
    prop('planter', 'hybrid-planter', [373, 242], {depth: .23, setback: 2.9,
      sceneryLayer: 'middle', texturedSetback: AVENUE_LAYOUT.zones.flowers.planter,
      scale: .15, interval: 24, texturedInterval: 24 * .82, phase: side < 0 ? 4 : 15, pivot: [.50, .95]}),
    prop('lamp', 'avenue-lamp', [512, 1536], {depth: .18, setback: AVENUE_LAYOUT.zones.sidewalk.lamp,
      sceneryLayer: 'walkside',
      mobileAsset: AVENUE_LAMP.mobileAsset, scale: .56, interval: 25, phase: side < 0 ? 6 : 16}),
    prop('shrub', 'avenue-shrub', [768, 512], {depth: .23, setback: AVENUE_LAYOUT.zones.shrubs.anchor,
      sceneryLayer: 'middle',
      mobileAsset: './assets/campus-illustrated/avenue-shrub-mobile.png',
      scale: .14, interval: 24 * .82, phase: side < 0 ? 0 : 11, optional: true}),
    prop('grove', 'hybrid-cherry', [640, 611], {depth: .94, setback: 8.5,
      scale: 1.1, interval: 9, phase: side < 0 ? 0 : 5, parallax: .25, grove: true}),
    prop('flower_cluster', null, [768, 512], {expansion: true, sceneryLayer: 'middle',
      depth: .23, setback: AVENUE_LAYOUT.zones.flowers.anchor, scale: .10,
      interval: 16, phase: side < 0 ? 9 : 2, pivot: [.5, .95]}),
  ];
});
export const AVENUE_WALL = slot('spring', 'avenue_planter_wall', 'landscape-wall', 'planter-strip', {
  expectedSize: [1024, 256], expectedAspectRatio: '4:1', tile: [.25, 4], repeat: true,
  pivot: [.5, 1],
});
export const SPRING_BUILDINGS = {
  spring_left_scene: spring('spring_lecture_hall', 'environment', 'curb-left', 'hybrid-hall', {
    ...sides, pivot: [.70, .91], expectedAspectRatio: '35:32', expectedSize: [840, 768],
    contact: [[1536 / 1680, 701 / 1536], [907.68 / 1680, 778.88 / 1536]],
  }),
  spring_right_scene: spring('spring_library', 'environment', 'curb-right', 'hybrid-library', {
    ...sides, pivot: [.54, .91], expectedAspectRatio: '45:32', expectedSize: [1080, 768],
    contact: [[806 / 2160, 701 / 1536], [1453.28 / 2160, 785.24 / 1536]],
  }),
};
export const HYBRID_ASSETS = [
  spring('spring_sky', 'sky', 'view', 'sky', {...panorama, priority: 0}),
  spring('spring_horizon', 'far', 'horizon', 'horizon', {
    scale: .17, maxScale: 1, depth: 1, expectedAspectRatio: '5:1', expectedSize: [1920, 384],
  }),
  spring('spring_main', 'far', 'center', 'main', main),
  spring('spring_left_scene', 'environment', 'curb-left', 'static-left', {
    ...sides, pivot: [.70, .91], expectedAspectRatio: '35:32', expectedSize: [840, 768],
  }),
  spring('spring_right_scene', 'environment', 'curb-right', 'static-right', {
    ...sides, pivot: [.54, .91], expectedAspectRatio: '45:32', expectedSize: [1080, 768],
  }),
  slot('spring', 'spring_tree', 'environment', 'road-left', {
    ...foliage, asset: './assets/campus-illustrated/hybrid-cherry.png',
    scale: .40, depth: .2, offsetX: -.10, visibility: [1.95, Infinity],
    expectedAspectRatio: '640:611', expectedSize: [640, 611],
  }),
  slot('spring', 'spring_bench', 'environment', 'road-right', {
    ...fixtures, asset: './assets/campus-illustrated/hybrid-bench.png', scale: .12,
    depth: .12, repeat: true, spacing: .13, parallax: 1, visibility: [1.7, Infinity],
    expectedAspectRatio: '355:251', expectedSize: [355, 251],
  }),
  slot('spring', 'spring_planter', 'environment', 'road-left', {
    ...fixtures, asset: './assets/campus-illustrated/hybrid-planter.png', scale: .105,
    depth: .15, repeat: true, spacing: .14, parallax: .86, visibility: [1.55, Infinity],
    expectedAspectRatio: '373:242', expectedSize: [373, 242],
  }),
  slot('spring', 'spring_lamp', 'environment', 'road-left', {
    ...fixtures, expectedAspectRatio: '1:3', expectedSize: [512, 1536],
  }),
  ...SEASONS.slice(1).flatMap(season => [
    slot(season, season + '_sky', 'sky', 'view', {...panorama, priority: 0}),
    slot(season, season + '_horizon', 'far', 'horizon', {
      scale: .17, depth: 1, expectedAspectRatio: '5:1', expectedSize: [1920, 384],
    }),
    slot(season, season + '_main', 'far', 'center', main),
    ...['left', 'right'].map(side => slot(season, season + '_' + side + '_scene',
      'environment', 'curb-' + side, {
        ...sides, pivot: [side === 'left' ? .70 : .54, .91],
        expectedAspectRatio: '3:2', expectedSize: [1536, 1024],
      })),
    slot(season, season + '_tree', 'environment', 'road-left', foliage),
  ]),
  ...SEASONS.map(season => slot(season, season + '_effect', 'foreground', 'road-right', {
    ...fixtures, scale: .11, expectedAspectRatio: '1:1', expectedSize: [512, 512],
  })),
];
