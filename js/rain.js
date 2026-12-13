// ===== Sky setup =====
const skyCanvas = document.getElementById("sky");
const sky = skyCanvas.getContext("2d");
const SKY_SCALE = 3;   // CHANGED from 6: sharper sky so clouds keep their shape

// ===== Cloud settings =====
const CLOUD_COUNT = 13;        // big, close clouds
const FAR_CLOUD_COUNT = 10;    // smaller, faded clouds further away
const CLOUD_SPEED = 1;        // try 20 to test movement, then set back to 1
const TOP_CLOUD_COUNT = 8;    // NEW: huge clouds hanging in from above the screen

// Helper: random number between a and b
function rand(a, b) {
  return a + Math.random() * (b - a);
}

// Build ONE cloud as its own small picture, with a random shape.
// Drawn once when the cloud is created, then reused every frame (fast).
function makeCloudImage(width) {
  // 1. Pick a "personality" for this cloud
  const type = Math.random();
  let aspect, towerCount, stretch;
  if (type < 0.35) {           // tall, heaped cumulus
    aspect = rand(0.7, 0.95);
    towerCount = Math.floor(rand(1, 3));
    stretch = [1, 1.15];
  } else if (type < 0.75) {    // wide, lumpy cumulus
    aspect = rand(0.4, 0.6);
    towerCount = Math.floor(rand(2, 5));
    stretch = [1, 1.3];
  } else {                     // low, flat, streaky
    aspect = rand(0.22, 0.35);
    towerCount = Math.floor(rand(3, 6));
    stretch = [1.3, 1.9];      // puffs get squashed sideways
  }

  const height = width * aspect;
  const c = document.createElement("canvas");
  c.width = Math.ceil(width);
  c.height = Math.ceil(height);
  const g = c.getContext("2d");
  const baseY = height * 0.88;   // where the cloud's flat bottom sits

  // 2. Towers: random bumps that together make the cloud's outline
  const towers = [];
  for (let i = 0; i < towerCount; i++) {
    towers.push({
      cx: rand(0.15, 0.85) * width,           // where the bump is
      peak: rand(0.35, 1) * height * 0.8,     // how tall it is
      spread: rand(0.1, 0.28) * width,        // how wide it is
    });
  }

  // How tall is the cloud at horizontal position x?
  // (each tower is a smooth bell-curve bump; take the tallest one at x)
  function topAt(x) {
    let best = 0;
    for (const t of towers) {
      const d = (x - t.cx) / t.spread;
      best = Math.max(best, t.peak * Math.exp(-d * d));
    }
    return best;
  }

  // 3. Body puffs: fill in the shape under the outline
  const puffCount = Math.floor(rand(30, 45));
  for (let i = 0; i < puffCount; i++) {
    let px = rand(0.06, 0.94) * width;
    const top = topAt(px);
    if (top < height * 0.06) continue;   // no cloud here: skip (makes gaps)

    // size: follows the outline, but capped so no single puff dominates
    const r = Math.max(width * 0.025, Math.min(top * rand(0.3, 0.55), height * 0.26, width * 0.13));
    const sx = rand(stretch[0], stretch[1]);
    px = Math.min(Math.max(px, r * sx), width - r * sx);   // keep inside the canvas

    // vertical spot: anywhere between the outline and the base
    const lo = baseY - top + r;
    const hi = baseY - r * 0.2;
    const py = lo < hi ? rand(lo, hi) : hi;

    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.8)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.save();
    g.translate(px, py);
    g.scale(sx, 1);            // stretch sideways for flatter clouds
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // 4. Detail puffs: small, faint bumps along the outline (cauliflower edge)
  const detailCount = Math.floor(rand(18, 30));
  for (let i = 0; i < detailCount; i++) {
    const px = rand(0.06, 0.94) * width;
    const top = topAt(px);
    if (top < height * 0.06) continue;
    const r = Math.min(width * rand(0.025, 0.06), top * 0.5);
    const py = baseY - top + r * rand(1.0, 1.8);
    const grad = g.createRadialGradient(px, py, 0, px, py, r);
    grad.addColorStop(0, "rgba(255,255,255,0.7)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }

  // 5. Shade the underside grey (each cloud a slightly different darkness)
  g.globalCompositeOperation = "source-atop";
  const shade = g.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(255,255,255,0)");
  shade.addColorStop(rand(0.35, 0.55), "rgba(255,255,255,0)");
  shade.addColorStop(1, `rgba(120,132,150,${rand(0.5, 0.8).toFixed(2)})`);
  g.fillStyle = shade;
  g.fillRect(0, 0, c.width, c.height);

  // 6. Flatten the bottom: softly erase below the base line
  g.globalCompositeOperation = "destination-out";
  const cutTop = baseY - height * 0.06;
  const cut = g.createLinearGradient(0, cutTop, 0, baseY + height * 0.04);
  cut.addColorStop(0, "rgba(0,0,0,0)");
  cut.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = cut;
  g.fillRect(0, cutTop, c.width, c.height);

  return c;
}

// ===== List of clouds =====
let clouds = [];

// far = small, faded, lower, slower (gives depth)
function makeCloud(far) {
  const w = skyCanvas.width;
  const h = skyCanvas.height;

  if (far) {
    return {
      img: makeCloudImage(rand(0.1, 0.18) * w),
      x: rand(-0.2, 1.0) * w,
      y: rand(0.15, 0.45) * h,
      alpha: rand(0.45, 0.65),
      speed: rand(0.3, 0.7),
    };
  }

  // Pick the height FIRST, then size the cloud based on it
  const yFraction = rand(-0.1, 0.3);              // -0.1 = poking above the screen, 0.3 = lowest
  const highness = 1 - (yFraction + 0.1) / 0.4;   // 1 at the very top, 0 at the lowest spot
  const size = (0.18 + 0.22 * highness) * w * rand(0.85, 1.15);

  return {
    img: makeCloudImage(size),
    x: rand(-0.2, 1.0) * w,
    y: yFraction * h,
    alpha: rand(0.85, 1),
    speed: rand(0.8, 1.6),
  };
}

// Overhead clouds, mostly ABOVE the screen with just their bottoms showing
function makeTopCloud(i) {
  const w = skyCanvas.width;
  const img = makeCloudImage(rand(0.3, 0.5) * w);   // the biggest clouds

  const slot = (i / TOP_CLOUD_COUNT) * 1.3 - 0.3;
  return {
    img: img,
    x: (slot + rand(-0.05, 0.05)) * w,
    y: -img.height * rand(0.3, 0.65),   // CHANGED: uses the cloud's real height
    alpha: rand(0.9, 1),
    speed: rand(1.2, 2.0),
  };
}

function createClouds() {
  clouds = [];
  // back to front: far, then near, then overhead
  for (let i = 0; i < FAR_CLOUD_COUNT; i++) clouds.push(makeCloud(true));
  for (let i = 0; i < CLOUD_COUNT; i++) clouds.push(makeCloud(false));
  for (let i = 0; i < TOP_CLOUD_COUNT; i++) clouds.push(makeTopCloud(i));   // NEW
}

function resizeSky() {
  skyCanvas.width = Math.ceil(window.innerWidth / SKY_SCALE);
  skyCanvas.height = Math.ceil(window.innerHeight / SKY_SCALE);
  createClouds();
}

// ===== Draw: blue gradient, then clouds =====
function drawSky() {
  const w = skyCanvas.width;
  const h = skyCanvas.height;

  // Deep blue overhead, pale near the horizon
  const gradient = sky.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "#3d78c2");
  gradient.addColorStop(0.5, "#79a9dc");
  gradient.addColorStop(1, "#d3e3f1");
  sky.globalAlpha = 1;
  sky.fillStyle = gradient;
  sky.fillRect(0, 0, w, h);

  for (const cloud of clouds) {
    sky.globalAlpha = cloud.alpha;
    sky.drawImage(cloud.img, cloud.x, cloud.y);
  }
  sky.globalAlpha = 1;
}

// ===== Move clouds =====
function updateClouds(dt) {
  const w = skyCanvas.width;
  for (const cloud of clouds) {
    cloud.x += cloud.speed * CLOUD_SPEED * dt;
    if (cloud.x > w) {
      cloud.x = -cloud.img.width;   // off the right edge: come back from the left
    }
  }
}
// ===== NEW: the animation loop =====
// requestAnimationFrame calls frame() about 60 times per second.
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);  // cap: avoids jumps after switching tabs
  lastTime = now;

  updateClouds(dt);
  drawSky();
  spawnRain(dt);     // NEW
  updateDrops(dt);   // NEW
  refillMist(dt);
  drawRain();

  requestAnimationFrame(frame);   // schedule the next frame
}
// ===== Step 4: the rain canvas =====
const rainCanvas = document.getElementById("rain");
const ctx = rainCanvas.getContext("2d");
let W = 0;   // screen width in CSS pixels
let H = 0;   // screen height in CSS pixels

function resizeRain() {
  W = window.innerWidth;
  H = window.innerHeight;

  // Sharp drops on high-res screens: make the canvas bigger
  // internally, then scale drawing to match (capped at 2x for speed)
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  rainCanvas.width = Math.round(W * dpr);
  rainCanvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // NEW: size the mist to match and fog it up
  mistCanvas.width = W;
  mistCanvas.height = H;
  fillMist(W * H * MIST_DENSITY);
}

// The "drop sprite": shading that makes a circle read as water.
// Drawn once, then stamped at any size.
function makeDropSprite() {
  const S = 64;
  const R = S / 2;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");

  // Only paint inside the circle
  g.beginPath();
  g.arc(R, R, R, 0, Math.PI * 2);
  g.clip();

  // Layer 1: dark rim, heavier at the bottom edge
  let grad = g.createRadialGradient(R, R * 0.85, 0, R, R, R);
  grad.addColorStop(0, "rgba(255,255,255,0.10)");
  grad.addColorStop(0.6, "rgba(255,255,255,0)");
  grad.addColorStop(0.85, "rgba(20,25,30,0.22)");
  grad.addColorStop(1, "rgba(20,25,30,0.55)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  // Layer 2: light gathered at the bottom (a drop acts like a lens)
  grad = g.createRadialGradient(R, S * 0.82, 0, R, S * 0.82, R * 0.55);
  grad.addColorStop(0, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  // Layer 3: shiny highlight, top-left
  grad = g.createRadialGradient(S * 0.36, S * 0.3, 0, S * 0.36, S * 0.3, R * 0.32);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  return c;
}

const dropSprite = makeDropSprite();
// How "wide-angle" the view through a drop is.
// 5 = the drop shows a patch of sky 5x wider than itself.
const REFRACTION = 5;

// Helper: keep a value between lo and hi
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// CHANGED: trace this drop's own outline around (0, 0).
// Returns the bounding box so refraction + shading can fill it exactly.
function dropPath(d, r, s) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  const p = d.shape.map(pt => {
    // 1. Smooth out the wobbles as the drop speeds up
    const blend = 1 - 0.75 * s;
    let x = pt.cx + (pt.x - pt.cx) * blend;
    let y = pt.cy + (pt.y - pt.cy) * blend;

    // 2. Teardrop: stretch the top half up into a tail and pinch it inward
    if (y < 0) {
      x *= 1 - 0.85 * s * Math.min(1, -y);
      y *= 1 + 1.4 * s;
    }
    x *= 1 - 0.12 * s;    // fast drops get a little narrower

    // 3. Scale to real size and track the bounding box
    x *= r;
    y *= r;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    return { x, y };
  });

  // 4. Draw a smooth closed curve through the points
  //    (curve to the midpoint between each pair = no sharp corners)
  const n = p.length;
  ctx.beginPath();
  ctx.moveTo((p[n - 1].x + p[0].x) / 2, (p[n - 1].y + p[0].y) / 2);
  for (let i = 0; i < n; i++) {
    const a = p[i];
    const b = p[(i + 1) % n];
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  ctx.closePath();

  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function drawDrop(d) {
  const r = d.r;
  const s = d.stretch || 0;

  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.tilt || 0);

  if (r > 2) {
    const box = dropPath(d, r, s);
    ctx.save();
    ctx.clip();

    // Refraction: flipped sky patch, filling this drop's exact box
    const view = r * REFRACTION;
    const sw = Math.min((view * 2) / SKY_SCALE, skyCanvas.width);
    const sh = Math.min((view * 2) / SKY_SCALE, skyCanvas.height);
    const sx = clamp((d.x - view) / SKY_SCALE, 0, skyCanvas.width - sw);
    const sy = clamp((d.y - view) / SKY_SCALE, 0, skyCanvas.height - sh);
    ctx.save();
    ctx.scale(1, -1);
    ctx.drawImage(skyCanvas, sx, sy, sw, sh, box.x, -(box.y + box.h), box.w, box.h);
    ctx.restore();

    // Shading stretched to the drop's shape
    ctx.drawImage(dropSprite, box.x, box.y, box.w, box.h);
    ctx.restore();   // remove clip

    // Faint edge on every drop, stronger when stretched
    ctx.lineWidth = Math.max(0.6, r * 0.08);
    ctx.strokeStyle = `rgba(20,25,30,${(0.12 + 0.2 * s).toFixed(2)})`;
    ctx.stroke();
  } else {
    ctx.drawImage(dropSprite, -r, -r, r * 2, r * 2);
  }

  ctx.restore();
}

// ===== Step 6 + 7: rain over time, sliding drops =====
const DROPS_PER_SECOND = 14;    // new drops per second, per megapixel of screen
const MAX_DROPS = 360;          // performance cap
const MIN_RADIUS = 1.2;
const MAX_RADIUS = 11;
const MAX_MERGED_RADIUS = 16;   // merged drops never grow past this
const SLIDE_RADIUS = 7.5;       // NEW: drops bigger than this can start sliding

let drops = [];
let spawnTimer = 0;
// NEW: give each drop its own irregular outline.
// Stored at "unit size" (radius 1) once, then scaled when drawn.
const SHAPE_POINTS = 24;

function makeShape() {
  // Random strength + rotation for each "wobble" wave
  const a2 = rand(0.03, 0.12), p2 = rand(0, Math.PI * 2); // oval  (never 0 = never a perfect circle)
  const a3 = rand(0, 0.07),    p3 = rand(0, Math.PI * 2); // triangular lumps
  const a4 = rand(0, 0.13),    p4 = rand(0, Math.PI * 2); // squareness
  const a5 = rand(0, 0.04),    p5 = rand(0, Math.PI * 2); // small bumps
  const sag = rand(0.02, 0.08);                            // heavier at the bottom

  const pts = [];
  for (let i = 0; i < SHAPE_POINTS; i++) {
    const t = (i / SHAPE_POINTS) * Math.PI * 2;   // angle around the drop
    const k = 1
      + a2 * Math.cos(2 * t + p2)
      + a3 * Math.cos(3 * t + p3)
      + a4 * Math.cos(4 * t + p4)
      + a5 * Math.cos(5 * t + p5)
      + sag * Math.sin(t);                        // sin(t) > 0 at the bottom
    pts.push({
      x: Math.cos(t) * k,  y: Math.sin(t) * k,    // the wobbly point
      cx: Math.cos(t),     cy: Math.sin(t),       // the perfect-circle point (for smoothing)
    });
  }
  return pts;
}
// CHANGED: drops now also track sliding info
function makeDrop(x, y, r, life = rand(25, 70), parent = null) {
  return {
    x: x,
    y: y,
    r: r,
    life: life,             // seconds until it evaporates
    dead: false,
    sliding: false,         // NEW: is it running down the glass?
    vy: 0,                  // NEW: downward speed (px per second)
    trailDist: 0,           // NEW: distance since it last left a bead
    seed: Math.random() * 1000, // NEW: makes each drop's wobble different
    parent: parent,         // NEW: which slider left this bead (so it doesn't eat its own trail)
    stretch: 0,   // NEW: 0 = round, 1 = full teardrop
    tilt: 0,      // NEW: lean angle (radians)
    shape: makeShape(),   // NEW: this drop's unique outline
  };
}

// Combine a drop (x, y, r) into target. Area is kept: r = sqrt(r1² + r2²)
function mergeInto(target, x, y, r) {
  const a1 = target.r * target.r;
  const a2 = r * r;
  target.x = (target.x * a1 + x * a2) / (a1 + a2);
  target.y = (target.y * a1 + y * a2) / (a1 + a2);
  target.r = Math.min(Math.sqrt(a1 + a2), MAX_MERGED_RADIUS);
  target.life = Math.max(target.life, rand(25, 70));
  target.parent = null;     // NEW: once merged, it's not a trail bead anymore
  target.shape = makeShape();   // NEW: merged drop gets a fresh blobby shape
}

function spawnDrop() {
  const t = Math.random();
  const r = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * t * t;
  const x = rand(0, W);
  const y = rand(0, H);
  clearMist(x, y, r * 1.3);   // NEW: landing drop clears a spot

  for (const other of drops) {
    if (other.sliding) continue;   // NEW: sliders handle their own collisions
    const dx = other.x - x;
    const dy = other.y - y;
    const touchDist = other.r + r;
    if (dx * dx + dy * dy < touchDist * touchDist) {
      mergeInto(other, x, y, r);
      return;
    }
  }
  drops.push(makeDrop(x, y, r));
}

function spawnRain(dt) {
  const megapixels = (W * H) / 1000000;
  spawnTimer += DROPS_PER_SECOND * megapixels * dt;
  while (spawnTimer >= 1) {
    spawnDrop();
    spawnTimer -= 1;
  }
}

// NEW: move one sliding drop
function updateSlider(d, dt, newDrops) {
  // Speed: accelerate toward a max speed (bigger drops = faster)
  const maxSpeed = 40 + (d.r - SLIDE_RADIUS) * 25;
  d.vy = Math.min(d.vy + 120 * dt, maxSpeed);

  // Stick & stutter: sometimes it catches on the glass and nearly stops
  if (Math.random() < 1.5 * dt) d.vy *= 0.2;

  const moved = d.vy * dt;
  d.y += moved;

  // Wobble: drift left/right in a wavy path as it moves down
    const sideways = Math.cos(d.y * 0.04 + d.seed) * moved * 0.25;
  d.x += sideways;

  // NEW: shape follows speed (faster = longer teardrop), eased so it changes smoothly
  const targetStretch = Math.min(d.vy / 150, 1);
  d.stretch += (targetStretch - d.stretch) * Math.min(1, dt * 8);

  // NEW: lean in the direction it's moving, so the tail trails behind
  const targetTilt = moved > 0 ? -Math.atan2(sideways, moved) : 0;
  d.tilt += (targetTilt - d.tilt) * Math.min(1, dt * 8);
    clearMist(d.x, d.y, d.r * 1.1);   // NEW: wipe a clean path

  // Trail: every so often, leave a tiny bead behind and shrink a bit
  d.trailDist += moved;
  if (d.trailDist > d.r * 1.4) {
    d.trailDist = 0;
    if (Math.random() < 0.8) {
      const beadR = d.r * rand(0.15, 0.32);
      newDrops.push(makeDrop(
        d.x + rand(-0.2, 0.2) * d.r,   // roughly where it was
        d.y - d.r * rand(0.9, 1.3),    // just above it
        beadR,
        rand(4, 14),                   // beads dry up fast
        d                              // remember who left it
      ));
      // lose a little water to the bead
      d.r = Math.sqrt(Math.max(d.r * d.r - beadR * beadR * 0.6, 1));
    }
  }

  // Swallow any drops in the way
  for (const other of drops) {
    if (other === d || other.dead || other.parent === d) continue;
    const dx = other.x - d.x;
    const dy = other.y - d.y;
    const reach = d.r + other.r * 0.6;
    if (dx * dx + dy * dy < reach * reach) {
      // two sliders collide: the bigger one wins
      if (other.sliding && other.r > d.r) {
        mergeInto(other, d.x, d.y, d.r);
        d.dead = true;
        return;
      }
      mergeInto(d, other.x, other.y, other.r);
      other.dead = true;
    }
  }

  // Too small to keep going? Stop and become a normal drop again
  if (d.r < SLIDE_RADIUS * 0.55) {
    d.sliding = false;
    d.life = rand(5, 20);
  }

  // Slid off the bottom of the screen
  if (d.y - d.r > H) d.dead = true;
}

// CHANGED: handles both still drops and sliding drops
function updateDrops(dt) {
  const newDrops = [];   // trail beads get collected here, added after the loop

  for (const d of drops) {
    if (d.dead) continue;

    if (d.sliding) {
      updateSlider(d, dt, newDrops);
      continue;
    }

    // Still drop: evaporate slowly
    // NEW: a drop that stopped sliding relaxes back to round
    d.stretch += (0 - d.stretch) * Math.min(1, dt * 8);
    d.tilt += (0 - d.tilt) * Math.min(1, dt * 8);
    d.life -= dt;
    if (d.life <= 0) {
      d.dead = true;
      continue;
    }

    // Heavy enough? Random chance each second to start sliding
    if (d.r > SLIDE_RADIUS && d.life > 3 && Math.random() < 0.6 * dt) {
      d.sliding = true;
      d.vy = 0;
    }
  }

  drops.push(...newDrops);
  drops = drops.filter(d => !d.dead);

  // Too many? Fade out the oldest STILL drops (never cut off a slider)
  let excess = drops.length - MAX_DROPS;
  for (let i = 0; i < drops.length && excess > 0; i++) {
    if (!drops[i].sliding) {
      drops[i].life = Math.min(drops[i].life, 1.5);
      excess--;
    }
  }
}

function drawRain() {
  ctx.clearRect(0, 0, W, H);
    ctx.drawImage(mistCanvas, 0, 0, W, H);   // NEW: mist goes under the drops
  for (const d of drops) {
    // CHANGED: only still drops fade out
    ctx.globalAlpha = (!d.sliding && d.life < 1.5) ? d.life / 1.5 : 1;
    drawDrop(d);
  }
  ctx.globalAlpha = 1;
}
// ===== Step 8: mist (micro-droplets on the glass) =====
const MIST_DENSITY = 1 / 220;   // specks per square pixel at start
const MIST_REFILL = 400;        // new specks per second, per megapixel

// An offscreen canvas: never shown directly, but copied onto the rain canvas each frame
const mistCanvas = document.createElement("canvas");
const mist = mistCanvas.getContext("2d");
let mistTimer = 0;

// Sprinkle n tiny specks (reusing the drop sprite at 1-3px)
function fillMist(n) {
  for (let i = 0; i < n; i++) {
    const r = rand(0.4, 1.6);
    mist.globalAlpha = rand(0.15, 0.4);
    mist.drawImage(dropSprite, rand(0, W) - r, rand(0, H) - r, r * 2, r * 2);
  }
  mist.globalAlpha = 1;
}

// Erase mist in a circle ("destination-out" = draw with an eraser)
function clearMist(x, y, r) {
  mist.globalCompositeOperation = "destination-out";
  mist.beginPath();
  mist.arc(x, y, r, 0, Math.PI * 2);
  mist.fill();
  mist.globalCompositeOperation = "source-over";   // back to normal drawing
}

// Slowly fog the glass back up
function refillMist(dt) {
  const megapixels = (W * H) / 1000000;
  mistTimer += MIST_REFILL * megapixels * dt;
  if (mistTimer >= 1) {
    fillMist(Math.floor(mistTimer));
    mistTimer %= 1;
  }
}
// ===== Start =====
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

resizeSky();
resizeRain();

// Start with drops already on the glass
for (let i = 0; i < MAX_DROPS * 0.7; i++) {
  spawnDrop();
}

if (reduceMotion) {
  // Draw ONE still frame and never animate
  for (const d of drops) d.life = Infinity;   // nothing fades
  drawSky();
  drawRain();
  window.addEventListener("resize", () => {
    resizeSky();
    resizeRain();
    drawSky();
    drawRain();
  });
} else {
  // Wait until the user stops resizing before rebuilding
  // (rebuilding the mist on every pixel of a drag is slow)
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeSky();
      resizeRain();
    }, 150);
  });
  requestAnimationFrame(frame);
}