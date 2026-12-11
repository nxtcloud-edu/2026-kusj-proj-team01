import {Matrix4, Vector3} from './vendor/three.module.js';
import {LANE_WIDTH, PLAYER_Z} from './runner-rules.js';
import {AVENUE_LAYOUT, AVENUE_SURFACES, AVENUE_WALL, HYBRID_ASSETS, SEASONS, SPRING_AVENUE, SPRING_BUILDINGS,
  SPRING_LAMP_BANNERS} from './hybrid-assets.js';

const COLORS = [
  ['#a7cff7', '#c4d7a4', '#c3abba', '#ceb8c5', '#b89eae'],
  ['#a2d3ee', '#a4c188', '#c0b4a0', '#d6c8b0', '#afa28e'],
  ['#b8cfec', '#d1bd97', '#c4adb5', '#dac4c6', '#b5a1ac'],
  ['#cbdcf1', '#e0e8f1', '#b6bfce', '#ccd5df', '#a4afc0'],
];
const FAR = -135;
const TILE = 1.8;
const LANE_EDGES = [-LANE_WIDTH / 2, LANE_WIDTH / 2];
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function hybridComparisonRandom(query) {
  const seed = query.get('seed');
  if (query.get('debug') !== '1' || !/^\d+$/.test(seed ?? '')) return Math.random;
  let state = Number(seed) >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function campusComparisonLink(label, mode) {
  const link = document.createElement('a');
  const destination = new URL(location.href);
  destination.searchParams.set('campus', mode);
  link.href = destination.href;
  link.textContent = label;
  link.style.color = '#b9e5ff';
  return link;
}

export function createHybridCampus(container, camera, query) {
  const canvas = document.createElement('canvas');
  canvas.dataset.hybrid = 'background';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  container.prepend(canvas);
  const ctx = canvas.getContext('2d', {alpha: false});
  const debug = query.get('debug') === '1';
  const buildings = query.get('hybridBuildings');
  const texturedGround = query.get('hybridGround') !== 'plain';
  const finishedAvenue = texturedGround && query.get('hybridGround') !== 'textured';
  const refinedAvenue = finishedAvenue && query.get('hybridVisual') !== 'original';
  const expandedAvenue = refinedAvenue && query.get('hybridLandscaping') !== 'original';
  const profile = debug && query.get('hybridProfile') === '1' ? {} : null;
  const avenueFor = gameYear => (debugYear || gameYear) === 1 && buildings !== 'classic' && buildings !== 'new';
  const debugYear = debug && SEASONS.includes(query.get('season')) ? SEASONS.indexOf(query.get('season')) + 1 : 0;
  const projection = new Matrix4();
  const point = new Vector3();
  const images = new Map();
  const surfacePatterns = new Map();
  const shadowMasks = new WeakMap();
  const lampComposites = new WeakMap();
  const contactMask = document.createElement('canvas');
  contactMask.width = contactMask.height = 32;
  const maskContext = contactMask.getContext('2d');
  const contact = maskContext.createRadialGradient(16, 16, 0, 16, 16, 16);
  contact.addColorStop(0, refinedAvenue ? 'rgba(57,45,72,.39)' : 'rgba(60,46,67,.31)');
  if (refinedAvenue) contact.addColorStop(.42, 'rgba(57,45,72,.23)');
  contact.addColorStop(1, 'rgba(60,46,67,0)');
  maskContext.fillStyle = contact;
  maskContext.fillRect(0, 0, 32, 32);
  const surfaceCanvas = document.createElement('canvas');
  const surfaceContext = surfaceCanvas.getContext('2d');
  const roadCanvas = document.createElement('canvas');
  const roadContext = roadCanvas.getContext('2d');
  const grassContext = document.createElement('canvas').getContext('2d');
  const drawn = [];
  let width, height, ratio, dpr, year = 1, mobile, flow = 0, readyMs, loading = 0;
  let sceneSlots = [], foregroundCanvas, path = null;
  const started = performance.now();

  function loadSeason(next) {
    const generation = ++loading;
    sceneSlots = HYBRID_ASSETS.filter(slot => slot.season === SEASONS[next - 1])
      .filter(slot => !avenueFor(next) || ['sky', 'far'].includes(slot.layer) && slot.id !== 'spring_horizon')
      .map(slot => buildings !== 'new' ? slot : SPRING_BUILDINGS[slot.id] ?? slot)
      .sort((a, b) => a.priority - b.priority || b.depth - a.depth);
    if (avenueFor(next)) {
      sceneSlots.push(...SPRING_AVENUE.filter(slot => slot.expansion ? expandedAvenue :
        finishedAvenue ? !slot.grove : !isNewProp(slot)),
        ...AVENUE_SURFACES.filter(slot => slot.layer === 'grove' ? finishedAvenue : texturedGround)
          .map(slot => refinedAvenue && slot.layer === 'grove' ? {
            ...slot, asset: slot.asset.replace('.png', '-clean.png'),
            mobileAsset: slot.mobileAsset.replace('-mobile.png', '-clean-mobile.png'),
            offsetY: slot.offsetY + .006,
          } : slot));
      if (finishedAvenue) sceneSlots.push(...SPRING_LAMP_BANNERS);
      if (expandedAvenue) sceneSlots.push(AVENUE_WALL);
    }
    const pending = sceneSlots.filter(slot => ratio >= slot.visibility[0] && ratio <= slot.visibility[1])
      .flatMap(slot => slot.variants?.length ? [slot, ...slot.variants] : [slot])
      .filter(slot => slot.asset);
    if (!pending.length || !readyMs) readyMs = undefined;
    Promise.all(pending.map(slot => {
      const asset = mobile ? slot.mobileAsset ?? slot.asset : slot.asset;
      if (!images.has(asset)) {
        const image = new Image();
        image.decoding = 'async';
        image.src = new URL(asset, import.meta.url).href;
        const entry = {image, state: 'loading'};
        entry.ready = image.decode().then(() => { entry.state = 'ready'; },
          () => { entry.state = 'failed'; });
        images.set(asset, entry);
      }
      return images.get(asset).ready;
    })).then(() => {
      if (generation === loading) readyMs = performance.now() - started;
    });
  }

  function isNewProp(slot) {
    return slot.id.endsWith('_lamp') || slot.id.endsWith('_shrub');
  }

  function readyImage(slot) {
    const entry = images.get(mobile ? slot.mobileAsset ?? slot.asset : slot.asset);
    return entry?.state === 'ready' ? entry.image : null;
  }

  function spriteVariant(slot, row, side) {
    if (!expandedAvenue || !slot.variants.length) return slot;
    // Stable per repeat index, including when a row leaves and reenters the viewport.
    const total = (slot.baseWeight ?? 1) + slot.variants.reduce((sum, variant) => sum + variant.weight, 0);
    let pick = ((Math.imul(row ^ (side < 0 ? 251 : 917), 2654435761) >>> 0) / 4294967296) * total;
    for (const variant of slot.variants) {
      pick -= variant.weight;
      if (pick < 0) return readyImage(variant) ? {...slot, ...variant} : slot;
    }
    return slot;
  }

  function lampSprite(lamp) {
    if (lampComposites.has(lamp)) return lampComposites.get(lamp);
    const banners = SPRING_LAMP_BANNERS.map(readyImage);
    if (banners.some(image => !image)) return lamp;
    const sprite = document.createElement('canvas');
    const h = lamp.naturalHeight;
    sprite.width = Math.ceil(h * .48);
    sprite.height = h;
    const draw = sprite.getContext('2d');
    for (const [i, banner] of banners.entries()) {
      const [px, py] = SPRING_LAMP_BANNERS[i].pivot;
      const bh = h * .34, bw = bh * banner.naturalWidth / banner.naturalHeight;
      draw.drawImage(banner, sprite.width / 2 - px * bw, h * .30 - py * bh, bw, bh);
    }
    draw.drawImage(lamp, (sprite.width - lamp.naturalWidth) / 2, 0);
    lampComposites.set(lamp, sprite);
    return sprite;
  }

  function project(x, z, y = 0) {
    point.set(x, y, z).applyMatrix4(projection);
    return [(point.x + 1) * width / 2, (1 - point.y) * height / 2];
  }

  function edge(x, y, near) {
    const a = project(x, FAR);
    const b = project(x, near);
    return a[0] + (b[0] - a[0]) * (y - a[1]) / Math.max(1, b[1] - a[1]);
  }

  function quad(x1, x2, z1, z2, target = ctx) {
    const [a, b, c, d] = [project(x1, z1), project(x2, z1), project(x2, z2), project(x1, z2)];
    target.moveTo(...a);
    target.lineTo(...b);
    target.lineTo(...c);
    target.lineTo(...d);
    target.closePath();
  }

  function rectangle(x1, x2, z1, z2, color) {
    ctx.beginPath();
    quad(x1, x2, z1, z2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function paintRoad(halfWidth, near, colors, avenue) {
    if (!avenue) rectangle(-halfWidth - 1.1, halfWidth + 1.1, FAR, near, colors[4]);
    rectangle(-halfWidth, halfWidth, FAR, near, colors[2]);
    if (!avenue || !texturedGround || !paintSurface('avenue_road_texture', [[-halfWidth, halfWidth]], near, 1)) {
      paintRoadBlocks(halfWidth, near, colors[3]);
    }
    if (!avenue || !expandedAvenue) paintLaneLines(halfWidth, near);
  }

  function paintLaneLines(halfWidth, near) {
    for (const x of [-halfWidth, ...LANE_EDGES, halfWidth]) {
      const halfLine = Math.abs(x) === halfWidth ? .043 : .023;
      rectangle(x - halfLine, x + halfLine, FAR, near, '#fff4e9');
    }
  }

  function paintRoadBlocks(halfWidth, near, color) {
    const columns = ratio < .8 ? 8 : 10;
    const tileWidth = halfWidth * 2 / columns;
    ctx.beginPath();
    for (let row = 0, z = near + TILE * 2 - flow % (TILE * 2); z > FAR; row++, z -= TILE) {
      if (z - TILE * .90 >= near) continue;
      const shift = row % 2 * tileWidth * .5;
      for (let col = -1; col < columns; col++) {
        if ((col + row) % 3 === 0) continue;
        const left = -halfWidth + col * tileWidth + shift;
        const right = Math.min(halfWidth, left + tileWidth * .94);
        if (right > -halfWidth) quad(Math.max(left, -halfWidth), right,
          Math.max(FAR, z - TILE * .94), Math.min(z, near));
      }
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  function paintWalks(halfWidth, near) {
    const walkWidth = AVENUE_LAYOUT.zones.sidewalk.range[1];
    const ranges = [[-halfWidth - walkWidth, -halfWidth], [halfWidth, halfWidth + walkWidth]];
    for (const [left, right] of ranges) rectangle(left, right, FAR, near, '#d7bdc9');
    const painted = texturedGround && paintSurface('avenue_sidewalk_texture', ranges, near, 1);
    for (const side of [-1, 1]) {
      const edge = side * halfWidth;
      const outer = edge + side * walkWidth;
      if (!painted) {
        ctx.beginPath();
        for (let z = near + TILE - flow % TILE; z > FAR; z -= TILE) {
          if (z - .04 >= near) continue;
          quad(Math.min(edge, outer), Math.max(edge, outer), Math.max(FAR, z - .04), Math.min(z, near));
        }
        ctx.fillStyle = '#bba5ba';
        ctx.fill();
      }
      rectangle(outer - .045, outer + .045, FAR, near, '#eee0e4');
      if (refinedAvenue) {
        // Width and height here are visual only. All lanes remain at ground level.
        const lip = edge + side * .12;
        ctx.beginPath();
        ctx.moveTo(...project(lip, FAR));
        ctx.lineTo(...project(lip, near));
        ctx.lineTo(...project(lip, near, .065));
        ctx.lineTo(...project(lip, FAR, .065));
        ctx.closePath();
        ctx.fillStyle = side < 0 ? '#ad8e9f' : '#bb9dac';
        ctx.fill();
        const outerLip = lip + side * .17;
        ctx.beginPath();
        ctx.moveTo(...project(lip, FAR, .065));
        ctx.lineTo(...project(lip, near, .065));
        ctx.lineTo(...project(outerLip, near, .065));
        ctx.lineTo(...project(outerLip, FAR, .065));
        ctx.closePath();
        ctx.fillStyle = '#f1dce0';
        ctx.fill();
      } else if (texturedGround) {
        const curb = edge + side * .11;
        rectangle(curb - .05, curb + .05, FAR, near, '#ddc6ce');
      }
    }
  }

  function paintSurface(id, ranges, near, opacity) {
    const slot = AVENUE_SURFACES.find(item => item.id === id);
    const entry = images.get(mobile ? slot.mobileAsset ?? slot.asset : slot.asset);
    if (entry?.state !== 'ready') return false;
    const road = refinedAvenue && id === 'avenue_road_texture';
    const grass = refinedAvenue && id.includes('lawn');
    const grassSampling = expandedAvenue && grass ? AVENUE_LAYOUT.grassSampling : null;
    const started = profile && performance.now();
    const roadTile = expandedAvenue && road ? AVENUE_LAYOUT.roadTile : null;
    const tile = roadTile?.worldSize ?? slot.tile;
    // Keep each sampling resolution in a persistent buffer to avoid resizing between passes.
    const raster = road ? roadContext : grassSampling ? grassContext : surfaceContext;
    const buffer = raster.canvas;
    if (!surfacePatterns.has(entry.image)) {
      const pattern = raster.createPattern(entry.image, 'repeat');
      if (!pattern) return false;
      pattern.setTransform(new DOMMatrix().scaleSelf(tile[0] * (grass ? .81 : 1) / entry.image.naturalWidth,
        tile[1] / entry.image.naturalHeight));
      surfacePatterns.set(entry.image, pattern);
    }
    const phase = flow % tile[1];
    const roadSamples = roadTile ? (mobile ? roadTile.mobileSamples : roadTile.desktopSamples) : 900;
    const maxSamples = road ? roadSamples : grassSampling?.maxSamples ?? 720;
    const resolution = finishedAvenue ? Math.min(road ? .85 : .68, maxSamples / width) :
      Math.min(.78, 780 / width);
    const rasterTop = finishedAvenue ? clamp(Math.floor((project(0, -88)[1] - 2) / 64) * 64, 0, height - 1) : 0;
    const rasterWidth = Math.round(width * resolution);
    const rasterHeight = Math.max(1, Math.round((height - rasterTop) * resolution));
    if (buffer.width !== rasterWidth || buffer.height !== rasterHeight) {
      buffer.width = rasterWidth;
      buffer.height = rasterHeight;
    }
    raster.resetTransform();
    raster.clearRect(0, 0, rasterWidth, rasterHeight);
    const sx = rasterWidth / width, sy = rasterHeight / (height - rasterTop);
    raster.save();
    raster.setTransform(sx, 0, 0, sy, 0, -rasterTop * sy);
    raster.beginPath();
    for (const [left, right] of ranges) quad(left, right, FAR, near, raster);
    raster.clip();
    raster.fillStyle = surfacePatterns.get(entry.image);
    const step = finishedAvenue ? (road ? roadTile?.depthStep ?? .115 :
      grassSampling?.depthStep ?? (mobile ? .18 : .15)) : (mobile ? .135 : .105);
    // Each short depth band gets its own world-to-screen affine transform.
    for (let z = -88; z < near;) {
      const distance = camera.position.z - z;
      const next = Math.min(near, z + Math.max(.24, distance * step));
      const start = project(0, z);
      const end = project(0, next);
      const center = project(0, (z + next) / 2);
      const across = project(1, (z + next) / 2);
      const ux = across[0] - center[0], uy = across[1] - center[1];
      const vx = (start[0] - end[0]) / (next - z), vy = (start[1] - end[1]) / (next - z);
      const v = phase - z;
      raster.globalAlpha = opacity * clamp((z + 88) / 52, 0, 1);
      raster.setTransform(sx * ux, sy * uy, sx * vx, sy * vy,
        sx * (start[0] - vx * v), sy * (start[1] - vy * v - rasterTop));
      const bleed = raster.globalAlpha >= .98 ?
        (road ? .88 / Math.max(1, Math.hypot(vx, vy) * sy) : .64 / Math.max(1, Math.hypot(vx, vy))) : 0;
      for (const [left, right] of ranges) raster.fillRect(left - 3, phase - next - bleed, right - left + 6, next - z + bleed);
      z = next;
    }
    raster.restore();
    ctx.drawImage(buffer, 0, rasterTop, width, height - rasterTop);
    if (profile) profile[id] = performance.now() - started;
    return true;
  }

  function canopyMask(image) {
    if (!shadowMasks.has(image)) {
      const mask = document.createElement('canvas');
      mask.width = mask.height = 88;
      const g = mask.getContext('2d');
      g.filter = 'blur(1.7px)';
      g.drawImage(image, 4, 4, 80, 80);
      g.filter = 'none';
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#4a405e';
      g.fillRect(0, 0, 88, 88);
      shadowMasks.set(image, mask);
    }
    return shadowMasks.get(image);
  }

  function paintGroundShadow(image, x, z, alpha, scale) {
    const {sunDirection, width: span, depth, opacity} = AVENUE_LAYOUT.shadows;
    const center = x + sunDirection[0] * scale;
    const back = z - (sunDirection[1] + depth / 2) * scale;
    const left = center - span * scale / 2;
    const a = project(left, back);
    const b = project(left + span * scale, back);
    const c = project(x - span * scale / 2, z);
    ctx.save();
    ctx.transform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]);
    ctx.globalAlpha = alpha * opacity;
    ctx.drawImage(canopyMask(image), 0, 0, 1, 1);
    ctx.restore();
  }

  function paintPlanterWall(halfWidth, near) {
    const image = readyImage(AVENUE_WALL);
    if (!image) return;
    const {anchor} = AVENUE_LAYOUT.zones.wall;
    const length = AVENUE_WALL.tile[1], wallHeight = AVENUE_WALL.tile[0];
    const phase = flow % length;
    for (const side of [-1, 1]) {
      const x = side * (halfWidth + anchor);
      for (let z = FAR + phase - length; z < near; z += length) {
        const end = Math.min(near, z + length);
        if (end <= FAR) continue;
        const start = Math.max(FAR, z);
        const a = project(x, start, wallHeight);
        const b = project(x, end, wallHeight);
        const c = project(x, (z + end) / 2);
        const top = project(x, (z + end) / 2, wallHeight);
        const fraction = (end - start) / length;
        ctx.save();
        ctx.transform(b[0] - a[0], b[1] - a[1], c[0] - top[0], c[1] - top[1], a[0], a[1]);
        ctx.drawImage(image, image.width * ((start - z) / length), 0,
          image.width * fraction, image.height, 0, 0, 1, 1);
        ctx.restore();
      }
    }
  }

  function paintAvenue(halfWidth, near) {
    const started = profile && performance.now();
    const sprites = [];
    for (const slot of sceneSlots) {
      if (!slot.id.startsWith('avenue_') || slot.layer !== 'environment') continue;
      if (slot.optional && ratio < 1.25) continue;
      const lamp = slot.id.endsWith('_lamp');
      const source = readyImage(slot);
      const image = lamp && source ? lampSprite(source) : source;
      if (!image && !slot.variants.some(readyImage) && !debug) continue;
      const side = slot.anchor.endsWith('left') ? -1 : 1;
      const far = slot.grove ? -147 : FAR;
      const front = slot.grove ? -103 : camera.position.z - 2.7;
      const initial = -25 - slot.depth * 135;
      const track = initial + slot.phase + flow * slot.parallax;
      const tree = slot.sceneryLayer === 'outer-trees';
      const interval = (texturedGround ? slot.texturedInterval : null) ?? slot.interval;
      let row = Math.floor((front - track) / interval);
      for (let base = track + row * interval; base >= far; base -= interval, row--) {
        const variation = texturedGround && !slot.grove ? Math.sin(row * 2.41 + side * 1.6 + slot.phase) : 0;
        const z = base + variation * slot.depthVariation;
        const setback = (texturedGround ? slot.texturedSetback : null) ?? slot.setback;
        const x = side * (halfWidth + setback + variation * slot.lateralVariation);
        const selected = spriteVariant(slot, row, side);
        const sprite = selected === slot ? image : readyImage(selected);
        const progress = clamp((z - far) / (front - far), 0, 1);
        const [distant, close] = slot.distanceScale;
        const scale = selected.scale * (1 + variation * slot.sizeVariation) * (distant + (close - distant) * progress);
        const anchor = project(x, z, slot.lift ?? 0);
        const top = project(x, z, (slot.lift ?? 0) + scale * 8);
        const h = anchor[1] - top[1];
        const ar = sprite ? sprite.width / sprite.height : slot.expectedSize[0] / slot.expectedSize[1];
        const w = h * ar;
        const bounds = {x: anchor[0] - w * selected.pivot[0], y: anchor[1] - h * selected.pivot[1], w, h, anchor};
        if (h <= 0 || bounds.x >= width || bounds.x + w <= 0 || bounds.y >= height || bounds.y + h <= 0) continue;
        const alpha = clamp((z - far) / 12, 0, 1) * clamp((front - z) / 5, 0, 1);
        sprites.push({slot: selected, tree, x, z, scale, image: sprite, bounds, alpha});
      }
    }
    sprites.sort((a, b) => a.z - b.z);
    if (profile) profile.sceneryPlacement = performance.now() - started;
    const shadowsStarted = profile && performance.now();
    for (const {slot, tree, image, bounds, alpha, x: worldX, z, scale} of sprites) {
      if (!image || slot.lift || slot.grove) continue;
      if (texturedGround) {
        const [x, y] = bounds.anchor;
        if (tree && expandedAvenue) {
          paintGroundShadow(image, worldX, z, alpha, scale);
        } else if (tree) {
          ctx.save();
          ctx.translate(x, y);
          ctx.transform(1, -.035, refinedAvenue ? -.94 : -.75, 1, 0, 0);
          ctx.globalAlpha = alpha * (refinedAvenue ? .20 : .16);
          ctx.drawImage(canopyMask(image), -bounds.w * (refinedAvenue ? .23 : .36),
            -bounds.w * .28, bounds.w * .76, bounds.w * .30);
          ctx.restore();
        }
        const w = Math.max(1, bounds.w * (tree ? .22 : slot.id.endsWith('_lamp') ? .12 : .48));
        const h = w * .19;
        if (finishedAvenue) {
          ctx.globalAlpha = alpha;
          const offset = refinedAvenue ? w * .09 : 0;
          if (refinedAvenue && slot.id.endsWith('_bench')) {
            ctx.drawImage(contactMask, x - w * 1.15, y - h, w, h * 2);
            ctx.drawImage(contactMask, x + w * .13, y - h, w, h * 2);
          } else {
            ctx.drawImage(contactMask, x - w + offset, y - h, w * 2, h * 2);
          }
          ctx.globalAlpha = 1;
          continue;
        }
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(w, h);
        const contact = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        contact.addColorStop(0, 'rgba(60,46,67,.31)');
        contact.addColorStop(1, 'rgba(60,46,67,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = contact;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
        continue;
      }
      ctx.fillStyle = 'rgba(87,74,100,' + (.14 * alpha) + ')';
      ctx.beginPath();
      ctx.ellipse(bounds.anchor[0], bounds.anchor[1], bounds.w * .29, bounds.w * .055, -.09, 0, Math.PI * 2);
      ctx.fill();
    }
    if (profile) profile.sceneryShadows = performance.now() - shadowsStarted;
    if (expandedAvenue) paintPlanterWall(halfWidth, near);
    const spritesStarted = profile && performance.now();
    for (const {slot, image, bounds, alpha} of sprites) {
      const {x, y, w, h, anchor} = bounds;
      if (image) {
        ctx.save();
        ctx.globalAlpha = alpha;
        if (slot.mirror) { ctx.translate(2 * x + w, 0);ctx.scale(-1, 1); }
        ctx.drawImage(image, x, y, w, h);
        ctx.restore();
      }
      if (debug && !image && alpha > .35) drawn.push({
        ...bounds, id: slot.id, status: images.get(slot.asset)?.state ?? slot.assetStatus,
        visible: false, pivot: slot.pivot, expectedSize: slot.expectedSize,
      });
    }
    if (profile) profile.scenerySprites = performance.now() - spritesStarted;
  }

  function layout(slot, image, halfWidth, near, index) {
    const side = slot.anchor.endsWith('left') ? -1 : 1;
    const factor = clamp(.92 + (ratio - 1) * .10, slot.minScale, slot.maxScale);
    let z = -25 - slot.depth * 135;
    if (slot.repeat) {
      const period = Math.max(28, slot.spacing * 260);
      const spacing = period * 3;
      const shift = ((flow * slot.parallax - index * period) % spacing + spacing) % spacing;
      z += shift - spacing + period;
    }
    let anchor = project(0, z);
    let h = height * slot.scale * factor;
    if (slot.anchor === 'horizon') anchor = project(0, FAR);
    if (slot.anchor.startsWith('curb-')) {
      const y = height * .93;
      anchor = [edge(side * (halfWidth + .48), y, near) - side * height * .09, y];
    }
    if (slot.anchor.startsWith('road-')) {
      const outer = slot.spacing * 6 + 1.45;
      const x = side * (halfWidth + outer);
      anchor = project(x, z);
      h = Math.max(1, anchor[1] - project(x, z, slot.scale * factor * 8)[1]);
    }
    const ar = image ? image.naturalWidth / image.naturalHeight : slot.expectedSize[0] / slot.expectedSize[1];
    if (slot.anchor.startsWith('curb-')) {
      const extent = side < 0 ? anchor[0] / slot.pivot[0] : (width - anchor[0]) / (1 - slot.pivot[0]);
      h = Math.max(h, Math.min(height * 1.30, (extent + 4) / ar));
    }
    if (slot.anchor === 'horizon') h = Math.max(h, width * (slot.layer === 'grove' ? 1.07 : .94) / ar);
    if (slot.anchor === 'view') {
      h = Math.max(height, width / ar);
      return {x: (width - h * ar) / 2, y: (height - h) / 2, w: h * ar, h, anchor: [width / 2, height / 2]};
    }
    anchor[0] += slot.offsetX * height;
    anchor[1] += slot.offsetY * height;
    const w = h * ar;
    return {x: anchor[0] - w * slot.pivot[0], y: anchor[1] - h * slot.pivot[1], w, h, anchor};
  }

  function paintLayer(layer, halfWidth, near, onPath, target = ctx) {
    const placed = [];
    for (const slot of sceneSlots) {
      if (slot.layer !== layer || (onPath && layer !== 'sky')) continue;
      const asset = mobile ? slot.mobileAsset ?? slot.asset : slot.asset;
      const entry = images.get(asset);
      const image = entry?.state === 'ready' ? entry.image : null;
      const within = ratio >= slot.visibility[0] && ratio <= slot.visibility[1];
      const count = slot.repeat ? (ratio >= 1.45 ? 3 : ratio >= .8 ? 2 : 1) : 1;
      if (!image && !debug) continue;
      for (let i = count - 1; i >= 0; i--) {
        const bounds = layout(slot, image, halfWidth, near, i);
        const conflict = slot.anchor.startsWith('road-') && placed.some(other =>
          Math.abs(other.anchor[0] - bounds.anchor[0]) < Math.max(other.w, bounds.w) * .46 &&
          Math.abs(other.anchor[1] - bounds.anchor[1]) < height * slot.spacing);
        const visible = Boolean(!conflict && image && within && bounds.x < width && bounds.y < height &&
          bounds.x + bounds.w > 0 && bounds.y + bounds.h > 0);
        if (visible) {
          if (slot.anchor.startsWith('road-')) placed.push(bounds);
          if (slot.anchor.startsWith('curb-')) {
            const side = slot.anchor.endsWith('left') ? -1 : 1;
            const outer = side < 0 ? 0 : width;
            const [center, farY] = project(0, FAR);
            const upper = center + side * height * .14;
            const middle = center + side * height * .093;
            const atBottom = edge(side * halfWidth, height, near);
            target.save();
            target.beginPath();
            target.moveTo(outer, 0);
            target.lineTo(upper, 0);
            target.lineTo(middle, farY);
            target.lineTo(atBottom, height);
            target.lineTo(outer, height);
            target.closePath();
            target.clip();
          }
          target.drawImage(image, bounds.x, bounds.y, bounds.w, bounds.h);
          if (slot.anchor.startsWith('curb-')) target.restore();
        }
        if (debug && (i === 0 || visible)) drawn.push({
          ...bounds, id: slot.id, status: entry?.state ?? slot.assetStatus, visible,
          pivot: slot.pivot, expectedSize: slot.expectedSize, contact: slot.contact,
          side: slot.anchor === 'curb-left' ? -1 : 1,
        });
      }
    }
  }

  let overlay, panel;
  if (debug) {
    overlay = document.createElement('canvas');
    overlay.dataset.hybrid = 'guides';
    overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
    container.append(overlay);
    panel = document.createElement('nav');
    panel.style.cssText = 'position:fixed;z-index:7;bottom:84px;right:12px;background:#102837;color:white;padding:7px;font:12px monospace';
    panel.append(campusComparisonLink('Full 3D ↗', '3d'), ' · ');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = 'Hybrid guides';
    toggle.onclick = () => { overlay.hidden = !overlay.hidden; };
    panel.append(toggle);
    document.body.append(panel);
  }

  function paintGuides(halfWidth, near, characters) {
    const guides = overlay.getContext('2d');
    guides.setTransform(dpr, 0, 0, dpr, 0, 0);
    guides.clearRect(0, 0, width, height);
    if (overlay.hidden) return;
    guides.font = '11px monospace';
    guides.lineWidth = 1;
    guides.strokeStyle = '#00e7ff';
    for (const x of [-halfWidth, -LANE_WIDTH, 0, LANE_WIDTH, halfWidth]) {
      guides.beginPath();
      guides.moveTo(...project(x, FAR));
      guides.lineTo(...project(x, near));
      guides.stroke();
    }
    if (expandedAvenue && avenueFor(year) && !path) {
      const zoneColors = {sidewalk: '#f9d9ea', wall: '#f7ab72', flowers: '#ff80c6', shrubs: '#b2e972', trees: '#68e7be'};
      const labelDepth = [-48, -30, -22, -26, -38];
      Object.entries(zoneColors).forEach(([key, color], index) => {
        const range = AVENUE_LAYOUT.zones[key].range;
        guides.strokeStyle = guides.fillStyle = color;
        for (const side of [-1, 1]) {
          guides.beginPath();
          quad(side * (halfWidth + range[0]), side * (halfWidth + range[1]), FAR, near, guides);
          guides.globalAlpha = .12;
          guides.fill();
          guides.globalAlpha = .75;
          guides.stroke();
          guides.globalAlpha = 1;
          const x = side * (halfWidth + (range[0] + range[1]) / 2);
          const [px, py] = project(x, labelDepth[index]);
          guides.fillText(key, px - guides.measureText(key).width / 2, py);
        }
      });
    }
    const [vx, vy] = project(camera.position.x, -5000, camera.position.y);
    guides.fillStyle = '#00e7ff';
    guides.fillRect(vx - 3, vy - 3, 7, 7);
    guides.fillText('VP ' + vx.toFixed(1) + ', ' + vy.toFixed(1), vx + 10, vy - 8);
    guides.fillText(Math.round(width) + '×' + Math.round(height) + ' · ' + ratio.toFixed(2), 12, 145);
    for (const p of characters) {
      const [x, y] = project(p.x, p.z, p.y);
      guides.fillStyle = '#78ff8b';
      guides.fillRect(x - 3, y - 3, 7, 7);
    }
    for (const item of drawn) {
      guides.fillStyle = guides.strokeStyle = item.visible ? '#00e7ff' : '#ffcf63';
      guides.strokeRect(item.x, item.y, item.w, item.h);
      guides.fillRect(item.anchor[0] - 3, item.anchor[1] - 3, 7, 7);
      if (item.visible && item.contact) {
        const point = ([u, v]) => [item.x + u * item.w, item.y + v * item.h];
        guides.strokeStyle = '#ffc36c';
        guides.setLineDash([7, 5]);
        guides.beginPath();
        guides.moveTo(...project(item.side * (halfWidth + 1.45), FAR));
        guides.lineTo(...project(item.side * (halfWidth + 1.45), near));
        guides.stroke();
        guides.setLineDash([]);
        guides.strokeStyle = '#ff77d3';
        guides.beginPath();
        guides.moveTo(...point(item.contact[0]));
        guides.lineTo(...point(item.contact[1]));
        guides.stroke();
        guides.fillStyle = '#fface5';
        guides.fillText('Painted contact', ...point(item.contact[1]));
        guides.fillText('Anchor / pivot ' + item.pivot.join(', '), item.anchor[0] + 6, item.anchor[1] + 12);
      }
      guides.fillText(item.id + ' · ' + item.status + ' · ' + item.expectedSize.join('×'),
        clamp(item.anchor[0] - 70, 3, Math.max(3, width - 230)), clamp(item.anchor[1] - 7, 15, height - 18));
    }
  }

  return {
    avenueFor,
    reset() { flow = 0; },
    render(delta, route, gameYear, characters = []) {
      path = route;
      const nextWidth = container.clientWidth || innerWidth;
      const nextHeight = container.clientHeight || innerHeight;
      const nextMobile = Math.min(nextWidth, nextHeight) <= 600;
      const nextYear = debugYear || clamp(gameYear, 1, 4);
      const viewportChanged = width !== nextWidth || height !== nextHeight;
      if (viewportChanged) {
        width = nextWidth;
        height = nextHeight;
        ratio = width / height;
        dpr = Math.min(devicePixelRatio, 1.35);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (overlay) {
          overlay.width = canvas.width;
          overlay.height = canvas.height;
        }
      }
      if (year !== nextYear || mobile !== nextMobile || viewportChanged) {
        year = nextYear;
        mobile = nextMobile;
        loadSeason(year);
      }
      flow += delta;
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const near = Math.max(PLAYER_Z + 3, camera.position.z - 3.5);
      const halfWidth = LANE_WIDTH * 1.5 + clamp((ratio - .8) * .6, .08, .83);
      const colors = COLORS[year - 1];
      const onPath = Boolean(route);
      const avenue = avenueFor(year) && !onPath;
      if (canvas.hasAttribute('data-hybrid-refined') !== (avenue && refinedAvenue)) {
        canvas.toggleAttribute('data-hybrid-refined', avenue && refinedAvenue);
      }
      drawn.length = 0;
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, width, height);
      paintLayer('sky', halfWidth, near, onPath);
      const horizon = clamp(project(0, -240)[1], 0, height);
      const groundStart = avenue ? Math.max(0, horizon - height * .02) : horizon;
      const ground = ctx.createLinearGradient(0, groundStart, 0, height + 1);
      ground.addColorStop(0, avenue ? '#d4ddc400' : onPath ? '#b8c4d2' : year === 1 ? '#d4ddc4' : colors[0]);
      if (avenue) ground.addColorStop(.075, '#d4ddc4');
      ground.addColorStop(.26, onPath ? '#aebdcc' : colors[1]);
      ctx.fillStyle = ground;
      ctx.fillRect(0, groundStart, width, height - groundStart);
      if (avenue) {
        if (texturedGround) {
          const outer = halfWidth + AVENUE_LAYOUT.zones.sidewalk.range[1];
          paintSurface('avenue_lawn_texture', [[-78, -outer], [outer, 78]], near, .70);
          paintSurface('avenue_flowered_lawn_texture',
            [[-outer - 2.1, -outer], [outer, outer + 2.1]], near, .52);
        }
        paintLayer('grove', halfWidth, near, onPath);
        paintWalks(halfWidth, near);
        if (expandedAvenue) paintRoad(halfWidth, near, colors, avenue);
        paintAvenue(halfWidth, near);
      }
      paintLayer('far', halfWidth, near, onPath);
      paintLayer('ground', halfWidth, near, onPath);
      if (!avenue) paintLayer('environment', halfWidth, near, onPath);
      if (avenue && expandedAvenue) paintLaneLines(halfWidth, near);
      else paintRoad(halfWidth, near, colors, avenue);
      if (sceneSlots.some(slot => slot.layer === 'foreground' && slot.asset)) {
        if (!foregroundCanvas) {
          foregroundCanvas = document.createElement('canvas');
          foregroundCanvas.setAttribute('aria-hidden', 'true');
          foregroundCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
          container.append(foregroundCanvas);
        }
        foregroundCanvas.hidden = false;
        if (foregroundCanvas.width !== canvas.width || foregroundCanvas.height !== canvas.height) {
          foregroundCanvas.width = canvas.width;
          foregroundCanvas.height = canvas.height;
        }
        const target = foregroundCanvas.getContext('2d');
        target.setTransform(dpr, 0, 0, dpr, 0, 0);
        target.clearRect(0, 0, width, height);
        paintLayer('foreground', halfWidth, near, onPath, target);
      } else if (foregroundCanvas) foregroundCanvas.hidden = true;
      if (overlay) paintGuides(halfWidth, near, characters);
    },
    snapshot: () => ({
      status: 'ready', active: true, mode: 'hybrid', season: SEASONS[year - 1], distance: flow, readyMs,
      width, height, mobile, path, loaded: [...images.values()].filter(entry => entry.state === 'ready').length,
      assetSlots: sceneSlots.length, ...(debug ? {placements: drawn} : {}), ...(profile ? {profile: {...profile}} : {}),
    }),
  };
}
