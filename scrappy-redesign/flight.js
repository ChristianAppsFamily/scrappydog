const HEIGHT = 620;
const DECK = 582;
const DOG_WIDTH = 148;
const HEARTS = 3;
const TAU = Math.PI * 2;
const imageCache = new Map();

/** Finite Pro cities (2–6). Index 0 unused; city 1 is endless NY. */
const ROUTES = [
  null,
  null,
  { speed: 232, gap: 228, centers: [304, 349, 291, 240, 306, 363, 317, 256, 306, 366, 306, 245, 305], interval: 3.45, flyerEvery: 2, flyerStart: 1 },
  { speed: 248, gap: 214, centers: [306, 255, 286, 359, 312, 241, 281, 355, 328, 258, 302, 363, 309], interval: 3.3, flyerEvery: 2, flyerStart: 1 },
  { speed: 262, gap: 202, centers: [314, 364, 313, 250, 291, 357, 308, 239, 283, 359, 330, 259, 313], interval: 3.15, flyerEvery: 1, flyerStart: 1 },
  { speed: 278, gap: 188, centers: [300, 245, 320, 360, 311, 247, 323, 373, 300, 228, 293, 360, 300], interval: 2.95, flyerEvery: 1, flyerStart: 0 },
  { speed: 255, gap: 196, centers: [299, 344, 298, 253, 310, 347, 301, 254, 305, 343, 291, 256, 318, 248], interval: 3.05, flyerEvery: 2, flyerStart: 0 },
];

const DIFFICULTY = {
  easy: { startSpeed: 188, maxSpeed: 188, startGap: 268, minGap: 268, startInterval: 4.1, minInterval: 4.1, ramp: false, flyerChance: 0, label: "easy" },
  normal: { startSpeed: 210, maxSpeed: 310, startGap: 258, minGap: 168, startInterval: 3.9, minInterval: 2.35, ramp: true, flyerChance: 1, label: "normal" },
  hard: { startSpeed: 235, maxSpeed: 345, startGap: 236, minGap: 152, startInterval: 3.45, minInterval: 2.05, ramp: true, flyerChance: 1.35, label: "hard" },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const sequence = (count) => Array.from({ length: count }, (_, index) => index + 1);

function loadImage(path) {
  if (imageCache.has(path)) return imageCache.get(path);
  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${path}`));
    image.src = new URL(`./assets/${path}`, import.meta.url).href;
  });
  imageCache.set(path, promise);
  promise.catch(() => imageCache.delete(path));
  return promise;
}

function hitMask(image) {
  const sample = document.createElement("canvas");
  sample.width = sample.height = 32;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, 32, 32);
  try {
    return ctx.getImageData(0, 0, 32, 32).data;
  } catch (error) {
    if (error.name !== "SecurityError") throw error;
    return null;
  }
}

async function loadArt(city, dog) {
  const local = (name) => loadImage(`Level/${city}/${name}.png`);
  const [background, midground, foreground, frames, bones, blocks, jets, apples, letters, cloud, bubble, burst] = await Promise.all([
    local("background"), local("midground"), local("frontground"),
    Promise.all(sequence(6).map((i) => loadImage(`DogBreeds/${dog}/hero000${i}.png`))),
    Promise.all(sequence(7).map((i) => loadImage(`Bones/Bone_${i}.png`))),
    city === 6
      ? Promise.all(sequence(10).map((i) => local(`numbers${String(i).padStart(4, "0")}`)))
      : Promise.all(sequence(7).flatMap((i) => [local(`building_img${i}`), local(`building_img${i}${i}`)])),
    city === 6 ? [] : Promise.all([1, 2].map((side) => Promise.all(sequence(4).map((i) => local(`JetPlane${side}${i}`))))),
    city === 6 ? Promise.all(sequence(4).map((i) => local(`apple_${i}`))) : [],
    city === 6 ? Promise.all(sequence(25).map((i) => local(`alphabets${String(i).padStart(4, "0")}`))) : [],
    city === 6 ? local("cloud") : null,
    loadImage("common/powerup.png"),
    Promise.all([1, 8, 15, 22, 29, 36, 43, 50, 57].map((i) => loadImage(`common/explode${String(i).padStart(4, "0")}.png`))),
  ]);
  const masks = new Map([...blocks, ...jets.flat()].filter(Boolean).map((image) => [image, hitMask(image)]));
  return { background, midground, foreground, frames, bones, blocks, jets, apples, letters, cloud, bubble, burst, masks };
}

function distanceAt(time, speed, surge) {
  const accelerated = Math.max(0, time - surge);
  const easing = Math.min(3, accelerated);
  return time * speed + 6.5 * easing * easing + 39 * Math.max(0, accelerated - easing);
}

function block(image, x, y, height, widthLimit) {
  return { image, x, y, height, width: clamp(height * image.naturalWidth / image.naturalHeight, 62, widthLimit) };
}

function pickBuildingPair(art, city, gapTop, gap, index) {
  if (city === 6) {
    return {
      topImage: art.blocks[(index * 2 + 1) % art.blocks.length],
      bottomImage: art.blocks[(index * 2) % art.blocks.length],
    };
  }
  const desiredRatio = gapTop / (DECK - gap);
  const pairs = sequence(7).map((id) => {
    const top = art.blocks[(id - 1) * 2];
    const bottom = art.blocks[(id - 1) * 2 + 1];
    const actualRatio = top.naturalHeight / (top.naturalHeight + bottom.naturalHeight);
    return { top, bottom, difference: Math.abs(desiredRatio - actualRatio) };
  });
  pairs.sort((a, b) => a.difference - b.difference);
  const pair = pairs[index % 3 === 2 ? 1 : 0];
  return { topImage: pair.top, bottomImage: pair.bottom };
}

function addPickupAt(pickups, art, city, x, y, index, power = false) {
  const isLetter = city === 6 && index % 3 === 2 && !power;
  const image = city === 6
    ? isLetter ? art.letters[(index + city * 4) % art.letters.length] : art.apples[index % art.apples.length]
    : art.bones[power ? 6 : index % 6];
  pickups.push({ x, y, image, power, isLetter, collected: false });
}

function makeFiniteRoute(city, practice, art, difficultyKey) {
  const route = ROUTES[city];
  const diff = DIFFICULTY[difficultyKey] || DIFFICULTY.normal;
  const speedMul = (difficultyKey === "easy" ? 0.9 : difficultyKey === "hard" ? 1.08 : 1) * (practice ? 0.88 : 1);
  const gapBonus = (difficultyKey === "easy" ? 28 : difficultyKey === "hard" ? -14 : 0) + (practice ? 36 : 0);
  const interval = route.interval * (difficultyKey === "easy" ? 1.08 : difficultyKey === "hard" ? 0.92 : 1);
  const duration = 7 + (route.centers.length - 1) * interval;
  const surge = duration * 0.5;
  const speed = route.speed * speedMul;
  const distance = (time) => distanceAt(time, speed, surge);
  const gates = [];
  const pickups = [];
  const flyers = [];

  [302, 303, 286].forEach((y, index) => addPickupAt(pickups, art, city, distance(1.1 + index * 0.47), y, index));

  route.centers.forEach((y, index) => {
    const time = 4.4 + index * interval;
    const gap = Math.max(140, route.gap - 2.6 * index + gapBonus);
    const gapTop = y - gap * 0.5;
    const gapBottom = y + gap * 0.5;
    const x = distance(time);
    const { topImage, bottomImage } = pickBuildingPair(art, city, gapTop, gap, index);
    const top = block(topImage, x, 0, gapTop, 158);
    const bottom = block(bottomImage, x, gapBottom, DECK - gapBottom + 14, 158);
    gates.push({ x, top, bottom, passed: false });

    const previousY = route.centers[index - 1] ?? 292;
    addPickupAt(pickups, art, city, distance(time - 0.91), y * 0.68 + previousY * 0.32, index * 3 + 3);
    addPickupAt(pickups, art, city, distance(time - 0.47), y - 6, index * 3 + 4);
    addPickupAt(pickups, art, city, distance(time - 0.02), y, index * 3 + 5, index === 4 || index === 9);

    const flyerReady = index >= route.flyerStart && index < route.centers.length - 1 && (index - route.flyerStart) % route.flyerEvery === 0;
    if (flyerReady) {
      const frames = city === 6 ? [art.cloud] : art.jets[(index / Math.max(1, route.flyerEvery)) % art.jets.length];
      const decorative = city === 6 && difficultyKey === "easy";
      flyers.push({
        x: distance(time + 1.5),
        y: y > 300 ? 150 : 466,
        frames,
        decorative: city === 6 ? decorative : false,
      });
    }
  });

  return { endless: false, duration, surge, distance, gates, pickups, flyers, baseSpeed: speed };
}

function makeEndlessRoute(practice, art, difficultyKey) {
  const profile = DIFFICULTY[difficultyKey] || DIFFICULTY.normal;
  const practiceMul = practice ? 0.88 : 1;
  const startSpeed = profile.startSpeed * practiceMul;
  const maxSpeed = profile.maxSpeed * practiceMul;
  const startGap = profile.startGap + (practice ? 36 : 0);
  const minGap = profile.minGap + (practice ? 24 : 0);
  const startInterval = profile.startInterval * (practice ? 1.1 : 1);
  const minInterval = profile.minInterval * (practice ? 1.08 : 1);
  const ramp = profile.ramp && !practice;

  let traveled = 0;
  let currentSpeed = startSpeed;
  const gates = [];
  const pickups = [];
  const flyers = [];
  let gateIndex = 0;
  let nextGateAt = 3.2;
  let lastCenter = 300;
  let wave = 1;

  const distance = () => traveled;

  function difficultyAt(time) {
    if (!ramp) {
      return { speed: startSpeed, gap: startGap, interval: startInterval, wave: 1, flyer: false };
    }
    const t = Math.max(0, time - 12);
    const progress = 1 - Math.exp(-t / 42);
    const speed = startSpeed + (maxSpeed - startSpeed) * progress;
    const gap = startGap + (minGap - startGap) * progress;
    const interval = startInterval + (minInterval - startInterval) * progress;
    const waveNumber = 1 + Math.floor(time / 18);
    const flyer = time > 16 && Math.random() < 0.35 * profile.flyerChance + progress * 0.45;
    return { speed, gap, interval, wave: waveNumber, flyer };
  }

  function spawnGate(time) {
    const level = difficultyAt(time);
    currentSpeed = level.speed;
    wave = level.wave;
    const swing = 55 + Math.min(70, time * 1.1);
    const y = clamp(lastCenter + (Math.random() * 2 - 1) * swing, 210, 410);
    lastCenter = y;
    const gap = level.gap;
    const gapTop = y - gap * 0.5;
    const gapBottom = y + gap * 0.5;
    // Place gate ahead of current travel using current speed estimate
    const x = traveled + Math.max(420, level.speed * level.interval * 0.92);
    const { topImage, bottomImage } = pickBuildingPair(art, 1, gapTop, gap, gateIndex);
    const top = block(topImage, x, 0, gapTop, 158);
    const bottom = block(bottomImage, x, gapBottom, DECK - gapBottom + 14, 158);
    gates.push({ x, top, bottom, passed: false });

    addPickupAt(pickups, art, 1, x - level.speed * 0.85, y * 0.7 + 90, gateIndex * 3);
    addPickupAt(pickups, art, 1, x - level.speed * 0.42, y - 8, gateIndex * 3 + 1);
    addPickupAt(pickups, art, 1, x - 12, y, gateIndex * 3 + 2, gateIndex > 0 && gateIndex % 5 === 0);

    if (level.flyer && art.jets.length) {
      flyers.push({
        x: x + level.speed * 1.2,
        y: y > 300 ? 145 : 470,
        frames: art.jets[gateIndex % art.jets.length],
        decorative: false,
      });
    }

    gateIndex += 1;
    nextGateAt = time + level.interval;
  }

  // Seed a few easy opening pickups and first gates
  addPickupAt(pickups, art, 1, 280, 302, 0);
  addPickupAt(pickups, art, 1, 420, 290, 1);
  spawnGate(3.2);
  spawnGate(3.2 + startInterval);
  spawnGate(3.2 + startInterval * 2);

  return {
    endless: true,
    duration: Infinity,
    surge: Infinity,
    distance: () => traveled,
    gates,
    pickups,
    flyers,
    baseSpeed: startSpeed,
    get currentSpeed() { return currentSpeed; },
    get wave() { return wave; },
    advance(dt, time) {
      const level = difficultyAt(time);
      currentSpeed = level.speed;
      wave = level.wave;
      traveled += currentSpeed * dt;
      while (time >= nextGateAt) spawnGate(time);
      // Cull far-behind entities to keep arrays bounded
      const keepBehind = traveled - 900;
      while (gates.length && gates[0].x < keepBehind) gates.shift();
      while (pickups.length && pickups[0].x < keepBehind) pickups.shift();
      while (flyers.length && flyers[0].x < keepBehind) flyers.shift();
    },
  };
}

function makeRoute(city, practice, art, difficultyKey = "normal") {
  if (city === 1) return makeEndlessRoute(practice, art, difficultyKey);
  return makeFiniteRoute(city, practice, art, difficultyKey);
}

function drawLayer(ctx, image, width, offset) {
  const tileWidth = image.naturalWidth * HEIGHT / image.naturalHeight;
  const first = -((offset % tileWidth + tileWidth) % tileWidth);
  for (let x = first; x < width; x += tileWidth) {
    ctx.drawImage(image, Math.round(x), 0, Math.ceil(tileWidth) + 1, HEIGHT);
  }
}

function spriteRect(sprite, camera) {
  return { ...sprite, x: sprite.x - camera - sprite.width / 2 };
}

function showSprite(ctx, { image, x, y, width, height }) {
  ctx.drawImage(image, x, y, width, height);
}

function dogHitSize() {
  return { hw: DOG_WIDTH * 0.42, hh: DOG_WIDTH * 0.28 };
}

function collides(art, rect, x, y) {
  const { hw, hh } = dogHitSize();
  if (rect.x > x + hw || rect.x + rect.width < x - hw || rect.y > y + hh || rect.y + rect.height < y - hh) return false;
  const mask = art.masks.get(rect.image);
  const points = [
    [0, 0],
    [-hw * 0.95, 0], [hw * 0.95, 0],
    [-hw * 0.55, -hh * 0.85], [hw * 0.55, -hh * 0.85],
    [-hw * 0.55, hh * 0.85], [hw * 0.55, hh * 0.85],
    [-hw * 0.25, -hh * 0.4], [hw * 0.25, hh * 0.4],
    [0, -hh], [0, hh],
  ];
  return points.some(([dx, dy]) => {
    const col = Math.floor(32 * (x + dx - rect.x) / rect.width);
    const row = Math.floor(32 * (y + dy - rect.y) / rect.height);
    return col >= 0 && col < 32 && row >= 0 && row < 32 && (!mask || mask[(row * 32 + col) * 4 + 3] > 160);
  });
}

function flyerRect(flyer, camera, time, reducedMotion) {
  const image = flyer.frames[Math.floor(time * 12) % flyer.frames.length];
  const scale = flyer.decorative ? 0.48 : 0.61;
  const y = flyer.y + (reducedMotion ? 0 : Math.sin(time * 2 + flyer.x) * 24);
  return spriteRect({ image, x: flyer.x, y, width: image.naturalWidth * scale, height: image.naturalHeight * scale }, camera);
}

export function createFlight(canvas, { onUpdate, onFinish, onSound } = {}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let viewport = { width: 1102, scale: 1, top: 0, left: 0 };
  let state;
  let phase = "idle";
  let generation = 0;
  let raf = 0;
  let lastFrame = null;

  const playerX = () => clamp(viewport.width * 0.23, 137, 255);
  const cameraX = () => state.route.distance(state.time) - playerX();
  const gateHitRange = () => DOG_WIDTH * 1.05;

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssScale = Math.min(width / 670, height / HEIGHT);
    const worldWidth = Math.min(2350, width / cssScale);
    const pixelWidth = Math.round(width * density);
    const pixelHeight = Math.round(height * density);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    viewport = {
      width: worldWidth,
      scale: cssScale * density,
      top: (height - HEIGHT * cssScale) * density / 2,
      left: (width - worldWidth * cssScale) * density / 2,
    };
    render();
  }

  function report() {
    const { time, route, practice, assist, health, pickups, score, shield, city } = state;
    const progress = route.endless
      ? Math.min(0.99, (route.wave - 1) / 12)
      : Math.min(1, time / route.duration);
    onUpdate?.({
      bones: pickups,
      score,
      progress,
      hearts: practice || assist ? null : health,
      shield: Math.max(0, shield - time),
      speedUp: route.endless ? route.wave > 1 && (DIFFICULTY[state.difficulty]?.ramp ?? true) : time >= route.surge && time < route.surge + 2,
      distance: route.endless ? Math.floor(route.distance()) : null,
      wave: route.endless ? route.wave : null,
      endless: Boolean(route.endless),
      city,
    });
  }

  function finish(completed) {
    if (phase !== "running") return;
    phase = "finished";
    if (completed && !state.route.endless) state.score += 500;
    report();
    onSound?.(completed ? "finish" : "crash");
    onFinish?.({
      completed,
      bones: state.pickups,
      score: state.score,
      duration: state.time,
      hearts: state.practice || state.assist ? null : state.health,
      hits: state.hits,
      distance: state.route.endless ? Math.floor(state.route.distance()) : null,
      endless: Boolean(state.route.endless),
      wave: state.route.endless ? state.route.wave : null,
    });
  }

  function takeHit() {
    if (state.practice || state.assist || state.time < Math.max(state.invulnerable, state.shield)) return;
    state.health -= 1;
    state.hits += 1;
    state.invulnerable = state.time + 1.65;
    state.burstAt = state.time;
    if (state.health === 0) finish(false);
    else onSound?.("hit");
  }

  function update(delta) {
    const run = state;
    if (run.route.endless) {
      run.time += delta;
      run.route.advance(delta, run.time);
    } else {
      run.time = Math.min(run.route.duration, run.time + delta);
    }
    run.velocity = Math.min(390, run.velocity + (run.practice ? 357 : 530) * delta);
    run.y += run.velocity * delta;
    if (run.y < 55) {
      run.y = 55;
      run.velocity = Math.max(35, run.velocity);
    }
    if (run.y > DECK - 18) {
      run.y = DECK - 18;
      run.velocity = run.practice ? -246 : -236;
      takeHit();
      if (phase !== "running") return;
    }

    const worldX = run.route.distance(run.time);
    for (const pickup of run.route.pickups) {
      if (pickup.collected || Math.abs(pickup.x - worldX) > 56 || Math.abs(pickup.y - run.y) > 40) continue;
      pickup.collected = true;
      run.pickups += 1;
      run.bonus += pickup.power ? 100 : pickup.isLetter ? 40 : 25;
      if (pickup.power) run.shield = Math.max(run.time + 6, run.shield);
      run.sparkAt = run.time;
      onSound?.(pickup.power ? "power" : "bone");
    }

    const camera = cameraX();
    const x = playerX();
    const hitRange = gateHitRange();
    for (const gate of run.route.gates) {
      if (Math.abs(gate.x - worldX) <= hitRange && (collides(run.art, spriteRect(gate.top, camera), x, run.y) || collides(run.art, spriteRect(gate.bottom, camera), x, run.y))) {
        takeHit();
        if (phase !== "running") return;
      }
      if (!gate.passed && worldX >= gate.x + Math.max(gate.top.width, gate.bottom.width) / 2 + 28) {
        gate.passed = true;
        run.bonus += 40;
      }
    }
    for (const flyer of run.route.flyers) {
      if (!flyer.decorative && Math.abs(flyer.x - worldX) < DOG_WIDTH && collides(run.art, flyerRect(flyer, camera, run.time, run.reducedMotion), x, run.y)) {
        takeHit();
        if (phase !== "running") return;
      }
    }

    const speedScore = run.route.endless ? Math.floor(run.route.distance() * 0.045) : Math.floor(run.time * 18);
    run.score = speedScore + run.bonus;
    if (!run.route.endless && run.time >= run.route.duration) finish(true);
    else if (run.time - run.reportedAt >= 0.09) {
      run.reportedAt = run.time;
      report();
    }
  }

  function drawPickup(run, pickup, x) {
    const bob = run.reducedMotion ? 0 : Math.sin(run.time * 4 + pickup.x) * 4;
    const y = pickup.y + bob;
    const width = run.city === 6 ? 33 : 46;
    const height = width * pickup.image.naturalHeight / pickup.image.naturalWidth;
    if (pickup.power) {
      ctx.beginPath();
      ctx.ellipse(x, y, width / 2 + 10, height / 2 + 9, 0, 0, TAU);
      ctx.fillStyle = "#ffd36940";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff0a9";
      ctx.stroke();
    }
    showSprite(ctx, { image: pickup.image, x: x - width / 2, y: y - height / 2, width, height });
  }

  function drawDog(run) {
    const x = playerX();
    const frame = run.art.frames[Math.floor(run.time * 12) % run.art.frames.length];
    const height = DOG_WIDTH * frame.naturalHeight / frame.naturalWidth;
    const bubbleW = DOG_WIDTH * 1.07;
    const bubbleH = height * 1.55;
    if (run.time < run.shield) {
      ctx.globalAlpha = 0.8;
      ctx.drawImage(run.art.bubble, x - bubbleW / 2, run.y - bubbleH / 2, bubbleW, bubbleH);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(x, run.y);
    if (!run.reducedMotion) ctx.rotate(clamp(run.velocity / 1450, -0.21, 0.24));
    if (!run.reducedMotion && phase !== "finished" && run.time < run.invulnerable && run.hits && Math.floor(run.time * 12) % 2) ctx.globalAlpha = 0.5;
    ctx.drawImage(frame, -DOG_WIDTH / 2, -height / 2, DOG_WIDTH, height);
    ctx.restore();
    const sinceHit = run.time - run.burstAt;
    if (!run.reducedMotion && sinceHit < 0.48) {
      const burst = run.art.burst[Math.min(run.art.burst.length - 1, Math.floor(sinceHit * 19))];
      ctx.drawImage(burst, x - 90, run.y - 90, 180, 180);
    }
    const sinceSpark = run.time - run.sparkAt;
    if (!run.reducedMotion && sinceSpark < 0.4) {
      ctx.save();
      ctx.globalAlpha = 1 - sinceSpark / 0.4;
      ctx.fillStyle = "#ffe09a";
      for (let dot = 0; dot < 6; dot += 1) {
        const angle = dot * TAU / 6;
        const radius = 22 + sinceSpark * 104;
        const px = x + Math.cos(angle) * radius;
        const py = run.y + Math.sin(angle) * radius;
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
      ctx.restore();
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#09182d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!state) return;
    const { width, scale, left, top } = viewport;
    const run = state;
    const { art } = run;
    const camera = cameraX();
    const traveled = run.route.distance(run.time);
    ctx.setTransform(scale, 0, 0, scale, left, top);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, HEIGHT);
    ctx.clip();
    const skyWidth = Math.max(width, art.background.naturalWidth * HEIGHT / art.background.naturalHeight);
    ctx.drawImage(art.background, (width - skyWidth) / 2, 0, skyWidth, HEIGHT);
    drawLayer(ctx, art.midground, width, run.reducedMotion ? 0 : traveled * 0.22);

    for (const gate of run.route.gates) {
      const x = gate.x - camera;
      if (x < -100 || x > width + 100) continue;
      showSprite(ctx, spriteRect(gate.top, camera));
      showSprite(ctx, spriteRect(gate.bottom, camera));
    }
    for (const flyer of run.route.flyers) {
      const x = flyer.x - camera;
      if (x >= -100 && x <= width + 100) showSprite(ctx, flyerRect(flyer, camera, run.time, run.reducedMotion));
    }
    drawLayer(ctx, art.foreground, width, run.reducedMotion ? 0 : traveled * 0.9);
    for (const pickup of run.route.pickups) {
      const x = pickup.x - camera;
      if (!pickup.collected && x >= -55 && x <= width + 55) drawPickup(run, pickup, x);
    }
    drawDog(run);
    ctx.restore();
  }

  function tick(timestamp) {
    raf = 0;
    if (phase !== "running") return;
    if (lastFrame !== null) {
      const frameSeconds = Math.min(0.045, (timestamp - lastFrame) / 1000);
      update(frameSeconds / 2);
      if (phase === "running") update(frameSeconds / 2);
    }
    lastFrame = timestamp;
    render();
    if (phase === "running") raf = requestAnimationFrame(tick);
  }

  function stop() {
    generation += 1;
    cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = null;
    phase = "idle";
    state = null;
  }

  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    async prepare({ city, dog, practice = false, assist = false, reducedMotion = false, difficulty = "normal" }) {
      stop();
      const session = generation;
      const art = await loadArt(city, dog);
      if (session !== generation) return false;
      const difficultyKey = DIFFICULTY[difficulty] ? difficulty : "normal";
      state = {
        art,
        city,
        practice,
        assist,
        reducedMotion,
        difficulty: difficultyKey,
        route: makeRoute(city, practice, art, difficultyKey),
        time: 0,
        velocity: 0,
        y: 298,
        health: HEARTS,
        hits: 0,
        pickups: 0,
        bonus: 0,
        score: 0,
        invulnerable: 1.4,
        shield: dog === 1 || practice || assist ? 0 : 5,
        burstAt: -1,
        sparkAt: -1,
        flappedAt: -1,
        reportedAt: 0,
      };
      phase = "ready";
      resize();
      report();
      return true;
    },
    play() {
      if (phase !== "ready" && phase !== "paused") return;
      phase = "running";
      lastFrame = null;
      raf = requestAnimationFrame(tick);
    },
    pause() {
      if (phase !== "running") return;
      phase = "paused";
      cancelAnimationFrame(raf);
      raf = 0;
      lastFrame = null;
    },
    flap() {
      if (phase !== "running" || state.time - state.flappedAt < 0.115) return;
      state.flappedAt = state.time;
      state.velocity = state.practice ? -248 : -278;
      onSound?.("flap");
    },
    stop,
  };
}
