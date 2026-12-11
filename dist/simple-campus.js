import {Matrix3, Matrix4, PerspectiveCamera, Vector3} from './vendor/three.module.js';
import {LANE_WIDTH, PLAYER_Z} from './runner-rules.js';
import {staticCameraHeight} from './static-campus-scenery.js';

const FRAME = [1920, 1080];
const ART_SIZES = [FRAME, [2560, 1440], [2624, 1240], [3072, 1728], [3712, 1632]];
const ROAD_EDGE = LANE_WIDTH * 1.5 + (16 / 9 - .8) * .6;
const LINES = [-ROAD_EDGE, -LANE_WIDTH / 2, LANE_WIDTH / 2, ROAD_EDGE];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const PALETTES = [
  ['#7aaff7', '#b8d589', '#b49ab4'], ['#69b8ec', '#9bc17c', '#b7a894'],
  ['#a0b9dc', '#c6aa78', '#b7a0a0'], ['#acbee0', '#d8e2eb', '#aeb8c9'],
];
const asset = file => new URL('./assets/campus-simple/' + file, import.meta.url).href;

// On y=0 the camera matrix is a homography of (world x, world z, 1).
function groundMatrix(camera, width, height, result, matrix) {
  camera.updateMatrixWorld();
  const m = matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  return result.set(
    (m[0] + m[3]) * width / 2, (m[8] + m[11]) * width / 2, (m[12] + m[15]) * width / 2,
    (m[3] - m[1]) * height / 2, (m[11] - m[9]) * height / 2, (m[15] - m[13]) * height / 2,
    m[3], m[11], m[15],
  );
}

export function createSimpleCampus(container, camera, query) {
  const layer = document.createElement('div');
  layer.dataset.hybrid = 'background';
  layer.dataset.campus = 'simple';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
  const road = document.createElement('div');
  const art = document.createElement('div');
  const markings = LINES.slice(1, -1).map(() => document.createElement('div'));
  road.style.cssText = 'position:absolute;inset:0';
  for (const marking of markings) {
    marking.style.cssText = 'position:absolute;inset:0;background:#fff4e9';
    road.append(marking);
  }
  art.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0';
  layer.append(road, art);
  container.prepend(layer);

  const debug = query.get('debug') === '1';
  const useSpringPreview = query.get('simpleBackground') === 'preview';
  const useExpandedSpring = query.get('simpleBackground') === 'expanded';
  const useBloomSpring = query.get('simpleBackground') === 'bloom';
  const useCompositeSpring = query.get('simpleBackground') === 'composite';
  const useClocktowerSpring = query.get('simpleBackground') === 'clocktower';
  const useForestSpring = query.get('simpleBackground') === 'forest';
  const useLampsSpring = query.get('simpleBackground') === 'lamps';
  const backgroundPreview = query.get('simpleBackground');
  const useSingleBannerSpring = !backgroundPreview || backgroundPreview === 'single-banner';
  const useDistantSummer = query.get('simpleBackground') === 'summer-far';
  const useLayeredSummer = query.get('simpleBackground') === 'summer-layered';
  const useSharedSummer = query.get('simpleBackground') === 'summer-shared';
  const useAutumnPreview = query.get('simpleBackground') === 'autumn';
  const useSummerPreview = useDistantSummer || useLayeredSummer || useSharedSummer || query.get('simpleBackground') === 'summer';
  const guideMode = debug ? query.get('simpleGuide') : null;
  const guides = guideMode ? document.createElement('canvas') : null;
  if (guides) {
    guides.dataset.simple = 'guides';
    guides.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none';
    container.append(guides);
  }
  const entries = new Map();
  const matrix = new Matrix4();
  const ground = new Matrix3();
  const groundInverse = new Matrix3();
  const transform = new Matrix3();
  const inverse = new Matrix3();
  const point = new Vector3();
  const reference = new PerspectiveCamera(59, FRAME[0] / FRAME[1], .1, 240);
  reference.position.set(0, staticCameraHeight(reference.aspect, false), 14.4);
  reference.lookAt(0, -.6, -14);
  const referenceGround = groundMatrix(reference, ...FRAME, new Matrix3(), matrix);
  const referenceInverse = referenceGround.clone().invert();
  let width, height, year, distance = 0, shown, shownMargin, lastTransform, projection;

  function loadImage(entry, file, fallback) {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      const [w, h] = [image.naturalWidth, image.naturalHeight];
      const temporaryPreview = file === 'spring-preview.jpg' && w === 2560 && h === 1080;
      const calibratedSpring = file === 'spring-background.png' && w === 1920 && h === 1296;
      const bloomSource = file === 'spring-background-bloom.png' && w === 1891 && h === 832;
      if (!temporaryPreview && !calibratedSpring && !bloomSource &&
          !ART_SIZES.some(([width, height]) => w === width && h === height)) {
        fallback();
        return;
      }
      const scale = bloomSource ? 3712 / w : 1;
      // The delivered Bloom artwork's vanishing point was fitted from both painted lane lines.
      const left = bloomSource ? 960 - 942.2611 * scale : (FRAME[0] - w) / 2;
      const top = bloomSource ? 298.02758 - 282.75352 * scale : (FRAME[1] - h) / 2;
      image.alt = '';
      image.style.cssText = 'position:absolute;max-width:none;width:' + w * scale + 'px;height:' + h * scale +
        'px;left:' + left + 'px;top:' + top + 'px';
      Object.assign(entry, {image, file, calibratedSpring, readyMs: performance.now() - entry.started, state: 'ready'});
    };
    image.onerror = fallback;
    image.src = asset(file);
  }

  function getEntry(season) {
    if (!entries.has(season)) {
      const entry = {started: performance.now(), state: 'loading'};
      entries.set(season, entry);
      const unavailable = () => Object.assign(entry, {state: 'fallback', readyMs: performance.now() - entry.started});
      if (season === 'spring' && useSpringPreview) {
        loadImage(entry, 'spring-preview.jpg', unavailable);
        return entry;
      }
      if (season === 'spring' && useExpandedSpring) {
        loadImage(entry, 'spring-background-expanded.png', unavailable);
        return entry;
      }
      if (season === 'spring' && useBloomSpring) {
        loadImage(entry, 'spring-background-bloom.png', unavailable);
        return entry;
      }
      if (season === 'spring' && useCompositeSpring) {
        loadImage(entry, 'spring_campus_composite_2624x1240.png', unavailable);
        return entry;
      }
      if (season === 'spring' && useClocktowerSpring) {
        loadImage(entry, 'spring-campus-clocktower.png', unavailable);
        return entry;
      }
      if (season === 'spring' && useForestSpring) {
        loadImage(entry, 'spring-campus-forest.png', unavailable);
        return entry;
      }
      if (season === 'spring' && useLampsSpring) {
        loadImage(entry, 'spring-campus-lamps-final.png', unavailable);
        return entry;
      }
      if (season === 'spring' && useSingleBannerSpring) {
        loadImage(entry, 'spring-campus-single-banner.png',
          () => loadImage(entry, 'spring-preview.jpg', unavailable));
        return entry;
      }
      const summerFile = useSharedSummer ? 'summer-campus-shared.png' :
        useLayeredSummer ? 'summer-campus-layered.png' :
        (useDistantSummer ? 'summer-campus-far.png' : useSummerPreview ? 'summer-campus-final.png' : 'summer-campus-shared.png');
      const file = season === 'autumn' ? 'autumn-campus-final.png' :
        (season === 'summer' ? summerFile : season + '-background.png');
      loadImage(entry, file, () => {
        if (season === 'spring') loadImage(entry, 'spring-preview.jpg', unavailable);
        else unavailable();
      });
    }
    return entries.get(season);
  }

  function springMargin() {
    const key = 'spring-margin';
    if (!entries.has(key)) {
      const entry = {started: performance.now()};
      entries.set(key, entry);
      loadImage(entry, 'spring-preview.jpg', () => {});
    }
    return entries.get(key).image;
  }

  function projected(transform, x, z, w = 1) {
    point.set(x, z, w).applyMatrix3(transform);
    return [point.x / point.z, point.y / point.z];
  }

  function lineAt(line, y, vp, groundProjection) {
    const sample = projected(groundProjection, line, PLAYER_Z);
    return vp[0] + (sample[0] - vp[0]) * (y - vp[1]) / (sample[1] - vp[1]);
  }

  function drawGuide(vp, contact, segments, horizon) {
    if (guides.width !== width || guides.height !== height) {
      guides.width = width;
      guides.height = height;
    }
    const ctx = guides.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.font = 'bold 14px system-ui';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#81d9ff';
    ctx.beginPath();
    ctx.moveTo(0, horizon[0]); ctx.lineTo(width, horizon[1]); ctx.stroke();
    segments.forEach(([a, b], i) => {
      ctx.strokeStyle = i === 0 || i === 3 ? '#ffcd62' : '#f9fafa';
      ctx.beginPath();
      ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    });
    for (const [label, xy] of [['VP', vp], ...contact.map((xy, i) => ['Ground ' + (i - 1), xy])]) {
      ctx.fillStyle = '#11304a';
      ctx.fillRect(xy[0] - 4, xy[1] - 4, 8, 8);
      ctx.strokeStyle = '#86eaff';
      ctx.strokeRect(xy[0] - 4, xy[1] - 4, 8, 8);
      ctx.fillStyle = '#f6fbff';
      ctx.fillText(label, xy[0] + 8, xy[1] - 8);
    }
  }

  return {
    avenueFor: () => true,
    reset() { distance = 0; },
    render(delta, route, gameYear) {
      distance += delta;
      const nextYear = useAutumnPreview ? 3 : useSummerPreview ? 2 : Math.max(1, Math.min(gameYear, 4));
      const entry = getEntry(SEASONS[nextYear - 1]);
      if (year !== nextYear) {
        year = nextYear;
        if (!useAutumnPreview && !useSummerPreview && year < SEASONS.length) getEntry(SEASONS[year]);
        const [sky, lawn, stone] = PALETTES[year - 1];
        const showCoverage = year === 1 && (useExpandedSpring || useBloomSpring) && guideMode !== 'road';
        layer.style.background = showCoverage ?
          'repeating-linear-gradient(135deg,#334155 0 9px,#455468 9px 18px)' :
          'linear-gradient(' + sky + ', ' + sky + ' 26%, ' + lawn + ' 36%)';
        road.hidden = showCoverage;
        road.style.backgroundColor = stone;
      }
      const image = guideMode === 'road' ? null : entry.image;
      width = container.clientWidth;
      height = container.clientHeight;
      if (!width || !height) return;
      const margin = image && entry.calibratedSpring && width / height > 1.8 ? springMargin() : null;
      if (image !== shown || margin !== shownMargin) {
        if (image) image.style.maskImage = margin ?
          'linear-gradient(to right, transparent, black 30px, black calc(100% - 30px), transparent)' : '';
        art.replaceChildren(...[margin, image].filter(Boolean));
        shown = image;
        shownMargin = margin;
      }
      groundMatrix(camera, width, height, ground, matrix);
      const values = transform.multiplyMatrices(ground, referenceInverse).elements;
      const css = 'matrix3d(' + [
        values[0], values[1], 0, values[2], values[3], values[4], 0, values[5],
        0, 0, 1, 0, values[6], values[7], 0, values[8],
      ].map(value => value.toFixed(9)).join(',') + ')';
      const cameraChanged = css !== lastTransform;
      if (cameraChanged) {
        art.style.transform = css;
        lastTransform = css;
      }
      if (!cameraChanged && !debug) return;
      const vp = projected(ground, 0, -1, 0);
      const foot = LINES.map(x => lineAt(x, height, vp, ground));
      const end = projected(ground, 0, -135);
      const segments = LINES.map((x, i) => [[lineAt(x, end[1], vp, ground), end[1]], [foot[i], height]]);
      if (cameraChanged) {
        const polygon = (left, right) => 'polygon(' + [
          [lineAt(left, end[1], vp, ground), end[1]], [lineAt(right, end[1], vp, ground), end[1]],
          [lineAt(right, height, vp, ground), height], [lineAt(left, height, vp, ground), height],
        ].map(([x, y]) => x.toFixed(2) + 'px ' + y.toFixed(2) + 'px').join(',') + ')';
        road.style.clipPath = polygon(LINES[0], LINES[3]);
        markings.forEach((marking, i) => {
          const line = LINES[i + 1];
          marking.style.clipPath = polygon(line - .023, line + .023);
        });
      }
      if (debug) {
        const contact = [-LANE_WIDTH, 0, LANE_WIDTH].map(x => projected(ground, x, PLAYER_Z));
        const horizonLine = groundInverse.copy(ground).invert().elements;
        const horizon = [-horizonLine[8] / horizonLine[5],
          -(horizonLine[2] * width + horizonLine[8]) / horizonLine[5]];
        inverse.copy(transform).invert();
        const crop = [[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => projected(inverse, x, y));
        projection = {viewport: [width, height], camera: camera.position.toArray(), fov: camera.fov,
          vp, horizon, lines: segments, contact, crop, route};
        if (guides) drawGuide(vp, contact, segments, horizon);
      }
    },
    snapshot() {
      const entry = entries.get(SEASONS[year - 1]);
      return {active: true, mode: 'simple', season: SEASONS[year - 1], distance,
        status: entry?.state ?? 'loading', loaded: entry?.image ? 1 : 0, readyMs: entry?.readyMs,
        background: entry?.file ?? null, ...(debug ? {projection} : {})};
    },
  };
}
