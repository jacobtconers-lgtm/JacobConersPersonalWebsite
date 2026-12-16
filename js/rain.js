// ===== Weather presets =====
// Each page picks one with <body data-weather="...">. No attribute = "rain".
const WEATHER_PRESETS = {
  rain: {
    sky: ["#3d78c2", "#79a9dc", "#d3e3f1"],   // top, middle, bottom of the sky
    cloudLight: "255,255,255",                // lightest clouds (r,g,b)
    cloudDark: "255,255,255",                 // darkest clouds (same as light = all white)
    cloudShade: "120,132,150",                // underside shading color
    cloudAmount: 1,                           // multiplies the cloud counts
    dropsPerSecond: 14,                       // drops landing on the glass
    topDropsPerSecond: 0.6,                   // runs entering from above
    fallDensity: 220,                         // falling streaks in the background
    wind: 0.12,
    gust: 0.05,
  },
  storm: {
    sky: ["#262d36", "#46505c", "#c4bfb2"],
    cloudLight: "196,202,210",
    cloudDark: "38,45,55",
    cloudShade: "20,25,32",
    cloudAmount: 1.6,
    dropsPerSecond: 45,
    topDropsPerSecond: 2,
    fallDensity: 650,
    wind: 0.22,
    gust: 0.1,
  },
};
const weatherName = document.body.dataset.weather || "rain";
const weather = WEATHER_PRESETS[weatherName] || WEATHER_PRESETS.rain;

// Blend two "r,g,b" colors: t = 0 gives a, t = 1 gives b
function mixColor(a, b, t) {
  const ca = a.split(",").map(Number);
  const cb = b.split(",").map(Number);
  return ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(",");
}

// ===== Sky setup =====
const skyCanvas = document.getElementById("sky");
const sky = skyCanvas.getContext("2d");
const SKY_SCALE = 3;

// ===== Cloud settings =====
const CLOUD_COUNT = Math.round(13 * weather.cloudAmount);
const FAR_CLOUD_COUNT = Math.round(10 * weather.cloudAmount);
const TOP_CLOUD_COUNT = Math.round(8 * weather.cloudAmount);
const CLOUD_SPEED = 1;

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function makeCloudImage(width, tone = 1) {
  const color = mixColor(weather.cloudDark, weather.cloudLight, tone);
  const ridge = mixColor(weather.cloudDark, weather.cloudLight, Math.min(1, tone + 0.25));
  // 1. Pick a "personality" for this cloud
  const type = Math.random();
  let aspect, towerCount, stretch;
  if (type < 0.35) {          // tall, heaped cumulus
    aspect = rand(0.7, 0.95); towerCount = Math.floor(rand(1, 3)); stretch = [1, 1.15];
  } else if (type < 0.75) {   // wide, lumpy cumulus
    aspect = rand(0.4, 0.6);  towerCount = Math.floor(rand(2, 5)); stretch = [1, 1.3];
  } else {                    // low, flat, streaky
    aspect = rand(0.22, 0.35); towerCount = Math.floor(rand(3, 6)); stretch = [1.3, 1.9];
  }

  const height = width * aspect;
  const c = document.createElement("canvas");
  c.width = Math.ceil(width);
  c.height = Math.ceil(height);
  const g = c.getContext("2d");
  const baseY = height * 0.88;

  const towers = [];
  for (let i = 0; i < towerCount; i++) {
    towers.push({
      cx: rand(0.15, 0.85) * width,
      peak: rand(0.35, 1) * height * 0.8,
      spread: rand(0.1, 0.28) * width,
    });
  }
  function topAt(x) {
    let best = 0;
    for (const t of towers) {
      const d = (x - t.cx) / t.spread;
      best = Math.max(best, t.peak * Math.exp(-d * d));
    }
    return best;
  }

  const puffCount = Math.floor(rand(30, 45));
  for (let i = 0; i < puffCount; i++) {
    let px = rand(0.06, 0.94) * width;
    const top = topAt(px);
    if (top < height * 0.06) continue;
    const r = Math.max(width * 0.025, Math.min(top * rand(0.3, 0.55), height * 0.26, width * 0.13));
    const sx = rand(stretch[0], stretch[1]);
    px = Math.min(Math.max(px, r * sx), width - r * sx);
    const lo = baseY - top + r;
    const hi = baseY - r * 0.2;
    const py = lo < hi ? rand(lo, hi) : hi;

    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, `rgba(${color},0.95)`);
    grad.addColorStop(0.55, `rgba(${color},0.8)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.save();
    g.translate(px, py);
    g.scale(sx, 1);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // detail puffs along the outline
  const detailCount = Math.floor(rand(18, 30));
  for (let i = 0; i < detailCount; i++) {
    const px = rand(0.06, 0.94) * width;
    const top = topAt(px);
    if (top < height * 0.06) continue;
    const r = Math.min(width * rand(0.025, 0.06), top * 0.5);
    const py = baseY - top + r * rand(1.0, 1.8);
    const grad = g.createRadialGradient(px, py, 0, px, py, r);
    grad.addColorStop(0, `rgba(${ridge},0.7)`);
    grad.addColorStop(0.5, `rgba(${ridge},0.45)`);
    grad.addColorStop(1, `rgba(${ridge},0)`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }

  g.globalCompositeOperation = "source-atop";
  const shade = g.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(255,255,255,0)");
  shade.addColorStop(rand(0.35, 0.55), "rgba(255,255,255,0)");
  shade.addColorStop(1, `rgba(${weather.cloudShade},${rand(0.5, 0.8).toFixed(2)})`);
  g.fillStyle = shade;
  g.fillRect(0, 0, c.width, c.height);

  g.globalCompositeOperation = "destination-out";
  const cutTop = baseY - height * 0.06;
  const cut = g.createLinearGradient(0, cutTop, 0, baseY + height * 0.04);
  cut.addColorStop(0, "rgba(0,0,0,0)");
  cut.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = cut;
  g.fillRect(0, cutTop, c.width, c.height);
  return c;
}

let clouds = [];

function makeCloud(far) {
  const w = skyCanvas.width;
  const h = skyCanvas.height;
  if (far) {
    return {
      img: makeCloudImage(rand(0.1, 0.18) * w, rand(0.45, 0.95)),
      x: rand(-0.2, 1.0) * w,
      y: rand(0.15, 0.45) * h,
      alpha: rand(0.45, 0.65),
      speed: rand(0.3, 0.7),
    };
  }
  const yFraction = rand(-0.1, 0.3);
  const highness = 1 - (yFraction + 0.1) / 0.4;
  const size = (0.18 + 0.22 * highness) * w * rand(0.85, 1.15);
  return {
    img: makeCloudImage(size, rand(0.1, 0.7)),
    x: rand(-0.2, 1.0) * w,
    y: yFraction * h,
    alpha: rand(0.85, 1),
    speed: rand(0.8, 1.6),
  };
}

function makeTopCloud(i) {
  const w = skyCanvas.width;
  const img = makeCloudImage(rand(0.3, 0.5) * w, rand(0, 0.35));
  const slot = (i / TOP_CLOUD_COUNT) * 1.3 - 0.3;
  return {
    img: img,
    x: (slot + rand(-0.05, 0.05)) * w,
    y: -img.height * rand(0.3, 0.65),
    alpha: rand(0.9, 1),
    speed: rand(1.2, 2.0),
  };
}

function createClouds() {
  clouds = [];
  for (let i = 0; i < FAR_CLOUD_COUNT; i++) clouds.push(makeCloud(true));
  for (let i = 0; i < CLOUD_COUNT; i++) clouds.push(makeCloud(false));
  for (let i = 0; i < TOP_CLOUD_COUNT; i++) clouds.push(makeTopCloud(i));
}

function resizeSky() {
  skyCanvas.width = Math.ceil(window.innerWidth / SKY_SCALE);
  skyCanvas.height = Math.ceil(window.innerHeight / SKY_SCALE);
  createClouds();
}

function drawSky() {
  const w = skyCanvas.width;
  const h = skyCanvas.height;
  const gradient = sky.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, weather.sky[0]);
  gradient.addColorStop(0.5, weather.sky[1]);
  gradient.addColorStop(1, weather.sky[2]);
  sky.globalAlpha = 1;
  sky.fillStyle = gradient;
  sky.fillRect(0, 0, w, h);
  for (const cloud of clouds) {
    sky.globalAlpha = cloud.alpha;
    sky.drawImage(cloud.img, cloud.x, cloud.y);
  }
  sky.globalAlpha = 1;
}

function updateClouds(dt) {
  const w = skyCanvas.width;
  for (const cloud of clouds) {
    cloud.x += cloud.speed * CLOUD_SPEED * dt;
    if (cloud.x > w) cloud.x = -cloud.img.width;
  }
}

// ===== NEW: the animation loop =====
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  updateClouds(dt);
  drawSky();
  updateRefraction();
  updateFalling(dt);
  drawFalling();
  spawnRain(dt);
  updateDrops(dt);
  updateWipe(dt);
  refillMist(dt);
  drawRain();
  drawWipe();

  requestAnimationFrame(frame);
}

// ===== Step 4: the rain canvas =====
const rainCanvas = document.getElementById("rain");
const ctx = rainCanvas.getContext("2d");
let W = 0;
let H = 0;

function resizeRain() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  rainCanvas.width = Math.round(W * dpr);
  rainCanvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  mistCanvas.width = W;
  mistCanvas.height = H;
  fillMist(W * H * MIST_DENSITY);
}

function makeDropSprite() {
  const S = 64;
  const R = S / 2;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  g.beginPath();
  g.arc(R, R, R, 0, Math.PI * 2);
  g.clip();
  let grad = g.createRadialGradient(R, R * 0.85, 0, R, R, R);
  grad.addColorStop(0, "rgba(255,255,255,0.10)");
  grad.addColorStop(0.6, "rgba(255,255,255,0)");
  grad.addColorStop(0.85, "rgba(20,25,30,0.22)");
  grad.addColorStop(1, "rgba(20,25,30,0.55)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  grad = g.createRadialGradient(R, S * 0.82, 0, R, S * 0.82, R * 0.55);
  grad.addColorStop(0, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  grad = g.createRadialGradient(S * 0.36, S * 0.3, 0, S * 0.36, S * 0.3, R * 0.32);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return c;
}

const dropSprite = makeDropSprite();
const REFRACTION = 5;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// ===== Drawing a drop =====
// Trace a drop's outline around (0, 0) on canvas context g.
// Returns the bounding box so refraction + shading can fill it exactly.
function dropPath(g, d, r, s) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  const p = d.shape.map(pt => {
    const blend = 1 - 0.75 * s;
    let x = pt.cx + (pt.x - pt.cx) * blend;
    let y = pt.cy + (pt.y - pt.cy) * blend;
    if (y < 0) {
      x *= 1 - 0.85 * s * Math.min(1, -y);
      y *= 1 + 1.4 * s;
    }
    x *= 1 - 0.12 * s;
    x *= r;
    y *= r;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    return { x, y };
  });

  const n = p.length;
  g.beginPath();
  g.moveTo((p[n - 1].x + p[0].x) / 2, (p[n - 1].y + p[0].y) / 2);
  for (let i = 0; i < n; i++) {
    const a = p[i];
    const b = p[(i + 1) % n];
    g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  g.closePath();

  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function drawDrop(d) {
  const r = d.r;

  // Small drops: stamp a pre-drawn irregular sprite (fast)
  if (r <= DETAIL_RADIUS) {
    const sprite = smallDropSprites[d.variant];
    const w = r * SMALL_SPRITE_SCALE * d.aspect;
    const h = r * SMALL_SPRITE_SCALE / d.aspect;
    ctx.drawImage(sprite, d.x - w / 2, d.y - h / 2, w, h);
    return;
  }

  // Big drops: full shape + live refraction
  const s = d.stretch || 0;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.tilt || 0);

  const box = dropPath(ctx, d, r, s);
  ctx.save();
  ctx.clip();

  const view = r * REFRACTION;
  const sw = Math.min((view * 2) / SKY_SCALE, skyCanvas.width);
  const sh = Math.min((view * 2) / SKY_SCALE, skyCanvas.height);
  const sx = clamp((d.x - view) / SKY_SCALE, 0, skyCanvas.width - sw);
  const sy = clamp((d.y - view) / SKY_SCALE, 0, skyCanvas.height - sh);
  ctx.save();
  ctx.scale(1, -1);
  ctx.drawImage(refrCanvas, sx, sy, sw, sh, box.x, -(box.y + box.h), box.w, box.h);
  ctx.restore();

  ctx.drawImage(dropSprite, box.x, box.y, box.w, box.h);
  ctx.restore();

  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.strokeStyle = `rgba(20,25,30,${(0.12 + 0.2 * s).toFixed(2)})`;
  ctx.stroke();

  ctx.restore();
}

// ===== Rain: drops that stay until merged or swept away =====
const DROPS_PER_SECOND = weather.dropsPerSecond;    // new drops per second, per megapixel of screen
const MAX_DROPS = 2500;         // safety cap: past this, new rain merges into existing drops
const MIN_RADIUS = 0.9;
const MAX_RADIUS = 7;
const MAX_MERGED_RADIUS = 11;
const SLIDE_RADIUS = 5.5;
const DETAIL_RADIUS = 3.5;      // drops this size or smaller use the fast sprite
const TOP_DROPS_PER_SECOND = weather.topDropsPerSecond;   // runs entering from above, per 1000px of width

let drops = [];
let spawnTimer = 0;
let topTimer = 0;

// Each drop gets its own irregular outline
const SHAPE_POINTS = 24;

function makeShape(irregular = 1.3) {
  const a2 = rand(0.03, 0.12) * irregular, p2 = rand(0, Math.PI * 2);
  const a3 = rand(0, 0.07) * irregular,    p3 = rand(0, Math.PI * 2);
  const a4 = rand(0, 0.13) * irregular,    p4 = rand(0, Math.PI * 2);
  const a5 = rand(0, 0.04) * irregular,    p5 = rand(0, Math.PI * 2);
  const sag = rand(0.02, 0.08);
  const pts = [];
  for (let i = 0; i < SHAPE_POINTS; i++) {
    const t = (i / SHAPE_POINTS) * Math.PI * 2;
    const k = 1
      + a2 * Math.cos(2 * t + p2)
      + a3 * Math.cos(3 * t + p3)
      + a4 * Math.cos(4 * t + p4)
      + a5 * Math.cos(5 * t + p5)
      + sag * Math.sin(t);
    pts.push({
      x: Math.cos(t) * k,  y: Math.sin(t) * k,
      cx: Math.cos(t),     cy: Math.sin(t),
    });
  }
  return pts;
}

// Pre-drawn irregular sprites for small drops
const SMALL_SPRITE_COUNT = 40;
const SMALL_SPRITE_SIZE = 40;
const SMALL_SPRITE_R = 11;
const SMALL_SPRITE_SCALE = SMALL_SPRITE_SIZE / SMALL_SPRITE_R;

function makeSmallDropSprites() {
  const list = [];
  for (let i = 0; i < SMALL_SPRITE_COUNT; i++) {
    const c = document.createElement("canvas");
    c.width = SMALL_SPRITE_SIZE;
    c.height = SMALL_SPRITE_SIZE;
    const g = c.getContext("2d");
    g.translate(SMALL_SPRITE_SIZE / 2, SMALL_SPRITE_SIZE / 2);

    const box = dropPath(g, { shape: makeShape(1.7) }, SMALL_SPRITE_R, 0);
    g.save();
    g.clip();
    g.fillStyle = `rgba(215,228,242,${rand(0.2, 0.45).toFixed(2)})`;
    g.fill();
    g.drawImage(dropSprite, box.x, box.y, box.w, box.h);
    g.restore();
    g.lineWidth = 1.2;
    g.strokeStyle = "rgba(20,25,30,0.15)";
    g.stroke();

    list.push(c);
  }
  return list;
}

const smallDropSprites = makeSmallDropSprites();

function makeDrop(x, y, r, parent = null) {
  return {
    x: x,
    y: y,
    r: r,
    dead: false,
    sliding: false,
    vy: 0,
    trailDist: 0,
    seed: Math.random() * 1000,
    parent: parent,
    stretch: 0,
    tilt: 0,
    shape: makeShape(),
    variant: Math.floor(Math.random() * SMALL_SPRITE_COUNT),
    speedFactor: 1,
    aspect: rand(0.75, 1.3),
  };
}

function mergeInto(target, x, y, r) {
  const a1 = target.r * target.r;
  const a2 = r * r;
  target.x = (target.x * a1 + x * a2) / (a1 + a2);
  target.y = (target.y * a1 + y * a2) / (a1 + a2);
  target.r = Math.min(Math.sqrt(a1 + a2), MAX_MERGED_RADIUS);
  target.parent = null;
  target.shape = makeShape();
}

function spawnDrop() {
  const t = Math.random();
  const r = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * t * t;
  const x = rand(0, W);
  const y = rand(0, H);
  clearMist(x, y, r * 1.3);

  let nearest = null;
  let nearestDist = Infinity;
  for (const other of drops) {
    if (other.sliding) continue;
    const dx = other.x - x;
    const dy = other.y - y;
    const dist2 = dx * dx + dy * dy;
    const touchDist = other.r + r;
    if (dist2 < touchDist * touchDist) {
      mergeInto(other, x, y, r);
      return;
    }
    if (dist2 < nearestDist) {
      nearestDist = dist2;
      nearest = other;
    }
  }

  if (drops.length >= MAX_DROPS && nearest) {
    mergeInto(nearest, x, y, r);
    return;
  }
  drops.push(makeDrop(x, y, r));
}

function maxSpeedFor(d) {
  return Math.max(20, 60 + (d.r - SLIDE_RADIUS) * 70) * d.speedFactor;
}

function spawnFromAbove() {
  const r = rand(SLIDE_RADIUS, MAX_MERGED_RADIUS);
  const d = makeDrop(rand(0, W), -r * 2, r);
  d.sliding = true;
  d.speedFactor = rand(0.6, 1.5);
  d.vy = rand(0.3, 1) * maxSpeedFor(d);
  d.stretch = Math.min(d.vy / 150, 1);
  drops.push(d);
}

function spawnRain(dt) {
  const megapixels = (W * H) / 1000000;
  spawnTimer += DROPS_PER_SECOND * megapixels * dt;
  while (spawnTimer >= 1) {
    spawnDrop();
    spawnTimer -= 1;
  }

  topTimer += TOP_DROPS_PER_SECOND * (W / 1000) * dt;
  while (topTimer >= 1) {
    spawnFromAbove();
    topTimer -= 1;
  }
}

function updateSlider(d, dt, newDrops) {
  const maxSpeed = maxSpeedFor(d);
  const accel = 60 + d.r * 30;
  if (d.vy < maxSpeed) {
    d.vy = Math.min(d.vy + accel * dt, maxSpeed);
  } else {
    d.vy += (maxSpeed - d.vy) * Math.min(1, dt * 2);
  }
  if (Math.random() < (2.2 - d.r * 0.12) * dt) d.vy *= rand(0.05, 0.4);
  if (Math.random() < 0.8 * dt) d.vy = Math.min(d.vy * rand(1.5, 2.5) + 30, maxSpeed * 1.3);

  const moved = d.vy * dt;
  d.y += moved;

  const sideways = Math.cos(d.y * 0.04 + d.seed) * moved * 0.25;
  d.x += sideways;

  const targetStretch = Math.min(d.vy / 150, 1);
  d.stretch += (targetStretch - d.stretch) * Math.min(1, dt * 8);
  const targetTilt = moved > 0 ? -Math.atan2(sideways, moved) : 0;
  d.tilt += (targetTilt - d.tilt) * Math.min(1, dt * 8);

  clearMist(d.x, d.y, d.r * 1.1);

  d.trailDist += moved;
  if (d.trailDist > d.r * 1.4) {
    d.trailDist = 0;
    if (Math.random() < 0.8) {
      const beadR = d.r * rand(0.15, 0.32);
      newDrops.push(makeDrop(
        d.x + rand(-0.2, 0.2) * d.r,
        d.y - d.r * rand(0.9, 1.3),
        beadR,
        d
      ));
      d.r = Math.sqrt(Math.max(d.r * d.r - beadR * beadR * 0.6, 1));
    }
  }

  for (const other of drops) {
    if (other === d || other.dead || other.parent === d) continue;
    const dx = other.x - d.x;
    const dy = other.y - d.y;
    const reach = d.r + other.r * 0.6;
    if (dx * dx + dy * dy < reach * reach) {
      if (other.sliding && other.r > d.r) {
        mergeInto(other, d.x, d.y, d.r);
        d.dead = true;
        return;
      }
      mergeInto(d, other.x, other.y, other.r);
      other.dead = true;
    }
  }

  if (d.r < SLIDE_RADIUS * 0.55) d.sliding = false;
  if (d.y - d.r > H) d.dead = true;
}

function updateDrops(dt) {
  const newDrops = [];

  for (const d of drops) {
    if (d.dead) continue;

    if (d.sliding) {
      updateSlider(d, dt, newDrops);
      continue;
    }

    d.stretch += (0 - d.stretch) * Math.min(1, dt * 8);
    d.tilt += (0 - d.tilt) * Math.min(1, dt * 8);

    if (d.y + d.r < 0) {
      d.dead = true;
      continue;
    }

    if (d.r > SLIDE_RADIUS && Math.random() < 0.6 * dt) {
      d.sliding = true;
      d.vy = 0;
      d.speedFactor = rand(0.6, 1.5);
    }
  }

  if (newDrops.length) drops.push(...newDrops);
  drops = drops.filter(d => !d.dead);
}

function drawRain() {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(mistCanvas, 0, 0, W, H);
  for (const d of drops) drawDrop(d);
}

// ===== Step 8: mist =====
const MIST_DENSITY = 1 / 220;
const MIST_REFILL = 400;
const mistCanvas = document.createElement("canvas");
const mist = mistCanvas.getContext("2d");
let mistTimer = 0;

function fillMist(n) {
  for (let i = 0; i < n; i++) {
    const r = rand(0.4, 1.6);
    mist.globalAlpha = rand(0.15, 0.4);
    mist.drawImage(dropSprite, rand(0, W) - r, rand(0, H) - r, r * 2, r * 2);
  }
  mist.globalAlpha = 1;
}

function clearMist(x, y, r) {
  mist.globalCompositeOperation = "destination-out";
  mist.beginPath();
  mist.arc(x, y, r, 0, Math.PI * 2);
  mist.fill();
  mist.globalCompositeOperation = "source-over";
}

function refillMist(dt) {
  const megapixels = (W * H) / 1000000;
  mistTimer += MIST_REFILL * megapixels * dt;
  if (mistTimer >= 1) {
    fillMist(Math.floor(mistTimer));
    mistTimer %= 1;
  }
}

// ===== Landmark (refraction only) =====
// The landmark itself is an <img> placed with CSS. Drops need to "see" it too,
// so each frame we combine sky + landmark into one hidden canvas that drops refract.
const landmarkImg = document.getElementById("landmark");   // null on pages without one
const refrCanvas = document.createElement("canvas");
const refr = refrCanvas.getContext("2d");

function updateRefraction() {
  if (refrCanvas.width !== skyCanvas.width || refrCanvas.height !== skyCanvas.height) {
    refrCanvas.width = skyCanvas.width;
    refrCanvas.height = skyCanvas.height;
  }
  refr.drawImage(skyCanvas, 0, 0);

  if (landmarkImg && landmarkImg.complete && landmarkImg.naturalWidth > 0) {
    const rect = landmarkImg.getBoundingClientRect();   // where CSS put it on screen
    refr.drawImage(
      landmarkImg,
      rect.left / SKY_SCALE,
      rect.top / SKY_SCALE,
      rect.width / SKY_SCALE,
      rect.height / SKY_SCALE
    );
  }
}

// ===== Falling rain in the background =====
const fallCanvas = document.getElementById("falling");
const fall = fallCanvas.getContext("2d");

const FALL_DENSITY = weather.fallDensity;   // streaks per megapixel of screen
const WIND = weather.wind;          // sideways slant (0 = straight down)
const GUST = weather.gust;          // how much the wind sways over time
const STREAK_SCALE = 0.6;   // size of the background rain: 1 = original, 0.6 = 40% smaller
const STREAK_ALPHA = 0.6;   // visibility: 1 = original, 0.6 = 40% fainter

// Two depths: far streaks are short, slow, faint; near ones long, fast, brighter
const FALL_LAYERS = [
    { share: 0.6, speed: [700, 1000],  length: [14 * STREAK_SCALE, 28 * STREAK_SCALE], width: 1 * STREAK_SCALE,   alpha: 0.35 * STREAK_ALPHA },  // far
  { share: 0.4, speed: [1100, 1600], length: [30 * STREAK_SCALE, 60 * STREAK_SCALE], width: 1.6 * STREAK_SCALE, alpha: 0.55 * STREAK_ALPHA },  // near
];

let streakLayers = [];   // one array of streaks per layer
let windTime = 0;
let wind = WIND;

function makeStreak(layer, anywhere) {
  const s = {
    x: 0,
    y: 0,
    speed: rand(layer.speed[0], layer.speed[1]),
    len: rand(layer.length[0], layer.length[1]),
  };
  placeStreak(s, anywhere);
  return s;
}

function placeStreak(s, anywhere) {
  s.y = anywhere ? rand(-s.len, H) : -s.len - rand(0, 200);
  s.x = rand(-WIND * H - 50, W + 50);
}

function resizeFalling() {
  fallCanvas.width = W;
  fallCanvas.height = H;
  const total = FALL_DENSITY * (W * H) / 1000000;
  streakLayers = FALL_LAYERS.map(layer => {
    const list = [];
    const n = Math.round(total * layer.share);
    for (let i = 0; i < n; i++) list.push(makeStreak(layer, true));
    return list;
  });
}

function updateFalling(dt) {
  windTime += dt;
  wind = WIND + Math.sin(windTime * 0.4) * GUST;
  for (const list of streakLayers) {
    for (const s of list) {
      s.y += s.speed * dt;
      s.x += s.speed * wind * dt;
      if (s.y - s.len > H || s.x - s.len > W + 50) placeStreak(s, false);
    }
  }
}

function drawFalling() {
  fall.clearRect(0, 0, W, H);
  fall.lineCap = "round";
  FALL_LAYERS.forEach((layer, i) => {
    fall.strokeStyle = `rgba(240,245,252,${layer.alpha})`;
    fall.lineWidth = layer.width;
    fall.beginPath();
    for (const s of streakLayers[i]) {
      fall.moveTo(s.x, s.y);
      fall.lineTo(s.x - wind * s.len, s.y - s.len);
    }
    fall.stroke();
  });
}

// ===== Start =====
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

resizeSky();
resizeRain();
resizeFalling();

// Start with a light sprinkle; the glass fills up over time.
// (reduced-motion users see a still frame, so give them a full window)
const startDrops = reduceMotion ? 1500 : 60;
for (let i = 0; i < startDrops; i++) {
  spawnDrop();
}

if (reduceMotion) {
  function drawStill() {
    drawSky();
    updateRefraction();
    drawFalling();
    drawRain();
  }
  drawStill();
  if (landmarkImg) landmarkImg.addEventListener("load", drawStill);
  window.addEventListener("resize", () => {
    resizeSky();
    resizeRain();
    resizeFalling();
    drawStill();
  });
} else {
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeSky();
      resizeRain();
      resizeFalling();
    }, 150);
  });
  requestAnimationFrame(frame);
}

// ===== Squeegee: wipe the glass clean =====
let wipeX = null;   // where the blade is; null = not wiping

function startWipe() {
  if (wipeX === null) wipeX = 0;
}

function updateWipe(dt) {
  if (wipeX === null) return;
  wipeX += W * 1.6 * dt;
  drops = drops.filter(d => d.x - d.r > wipeX);
  mist.clearRect(0, 0, wipeX, H);
  if (wipeX > W + 40) wipeX = null;
}

function drawWipe() {
  if (wipeX === null) return;
  const sheen = ctx.createLinearGradient(wipeX - 120, 0, wipeX, 0);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(255,255,255,0.18)");
  ctx.fillStyle = sheen;
  ctx.fillRect(wipeX - 120, 0, 120, H);
  ctx.fillStyle = "rgba(25,32,45,0.75)";
  ctx.fillRect(wipeX - 3, 0, 6, H);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(wipeX - 3, 0, 1, H);
}

const wipeButton = document.getElementById("wipe-btn");
if (wipeButton) {
  wipeButton.addEventListener("click", () => {
    if (reduceMotion) {
      drops = [];
      mist.clearRect(0, 0, W, H);
      drawRain();
    } else {
      startWipe();
    }
  });
}