import { createFlight } from "./flight.js";

const routes = [
  { id: 1, name: "New York", brief: "Endless skyline run — gets harder the longer you fly.", item: "bone", endless: true },
  { id: 2, name: "Los Angeles", brief: "Weave through palms and collect bones.", item: "bone" },
  { id: 3, name: "London", brief: "Fly past the clock towers after dark.", item: "bone" },
  { id: 4, name: "Hawaii", brief: "Follow the bone trail past volcanoes.", item: "bone" },
  { id: 5, name: "Tokyo", brief: "Thread a route through the neon skyline.", item: "bone" },
  { id: 6, name: "Alphabet City", brief: "Collect apples and letters along the way.", item: "pickup" },
];
const dogs = [
  { id: 1, name: "Scrappy Dog" },
  { id: 2, name: "Maltese" },
  { id: 3, name: "Boxer" },
  { id: 4, name: "Bulldog" },
  { id: 5, name: "German Shepherd" },
  { id: 6, name: "Golden Retriever" },
];

const FREE_ROUTE_ID = 1;
const FREE_DOG_ID = 1;
const storageKey = "scrappy-dog.redesign.v2";
const medalNames = ["", "Bronze", "Silver", "Gold"];
const byId = (id) => document.getElementById(id);
const asset = (file) => `assets/${file}`;
const cityArt = (id, part) => asset(`Level/${id}/${part}.png`);
const dogArt = (id) => asset(`DogBreeds/${id}/hero0001.png`);
const homeDogArt = (id) => id === 1 ? asset("home/scrappy-dog.png") : dogArt(id);
const number = new Intl.NumberFormat();
const home = byId("home");
const flyButton = byId("fly-button");
const practiceButton = byId("practice-button");
const flightView = byId("flight-view");
const flightOverlay = byId("flight-overlay");
const flightPrimary = byId("flight-primary");
const flightResults = byId("flight-results");
const canvas = byId("flight-canvas");
const helpDialog = byId("help-dialog");
const settingsDialog = byId("settings-dialog");
const upgradeDialog = byId("upgrade-dialog");
const hudProgress = byId("route-progress");
const removeAdsButton = byId("remove-ads-button");
const proButton = byId("pro-button");
const restorePurchasesButton = byId("restore-purchases-button");
const upgradeProButton = byId("upgrade-pro-button");
const upgradeAdsButton = byId("upgrade-ads-button");
const iapStatus = byId("iap-status");
const iapActions = byId("iap-actions");

let hostState = {
  adsRemoved: false,
  isPro: false,
  removeAdsPrice: "$4.99",
  proPrice: "$9.99",
  status: null,
};

function isProUnlocked() {
  return Boolean(hostState.isPro) || Boolean(window.__scrappyDebugUnlock);
}

function isRouteFree(id) {
  return id === FREE_ROUTE_ID || isProUnlocked();
}

function isDogFree(id) {
  return id === FREE_DOG_ID || isProUnlocked();
}

function postHost(payload) {
  try {
    if (window.webkit?.messageHandlers?.scrappy) {
      window.webkit.messageHandlers.scrappy.postMessage(payload);
      return;
    }
    if (window.ScrappyAndroid?.postMessage) {
      window.ScrappyAndroid.postMessage(JSON.stringify(payload));
    }
  } catch {
    // Browser preview has no native host bridge.
  }
}

function applyHostState(detail = window.__scrappyHost) {
  if (detail && typeof detail === "object") {
    hostState = {
      adsRemoved: Boolean(detail.adsRemoved),
      isPro: Boolean(detail.isPro),
      removeAdsPrice: detail.removeAdsPrice || "$4.99",
      proPrice: detail.proPrice || "$9.99",
      status: detail.status ?? null,
    };
  }
  if (!iapActions) return;

  const pro = isProUnlocked();
  const adsGone = Boolean(hostState.adsRemoved) || pro;
  const removePrice = hostState.removeAdsPrice;
  const proPrice = hostState.proPrice;

  if (proButton) {
    proButton.hidden = pro;
    proButton.textContent = `Pro · Unlock all · ${proPrice}`;
    proButton.disabled = false;
  }
  if (removeAdsButton) {
    removeAdsButton.hidden = adsGone;
    removeAdsButton.textContent = `Remove Ads · ${removePrice}`;
    removeAdsButton.disabled = false;
  }
  if (restorePurchasesButton) {
    restorePurchasesButton.hidden = pro && adsGone;
    restorePurchasesButton.disabled = false;
  }
  if (upgradeProButton) upgradeProButton.textContent = `Unlock Pro · ${proPrice}`;
  if (upgradeAdsButton) {
    upgradeAdsButton.hidden = adsGone;
    upgradeAdsButton.textContent = `Remove Ads only · ${removePrice}`;
  }

  if (iapStatus) {
    if (hostState.status === "purchased" || hostState.status === "restored") {
      iapStatus.hidden = false;
      iapStatus.textContent = pro
        ? "Pro unlocked. All cities and dogs are yours."
        : adsGone
          ? "Ads removed. Thanks for supporting Scrappy Dog."
          : "No previous purchase found.";
    } else if (typeof hostState.status === "string" && hostState.status !== "cancelled" && hostState.status !== "none") {
      iapStatus.hidden = false;
      iapStatus.textContent = hostState.status;
    } else if (pro) {
      iapStatus.hidden = false;
      iapStatus.textContent = "Pro unlocked. All cities and dogs are yours.";
    } else if (adsGone) {
      iapStatus.hidden = false;
      iapStatus.textContent = "Ads removed. Thanks for supporting Scrappy Dog.";
    } else {
      iapStatus.hidden = true;
    }
  }

  ensureFreeSelection();
  renderHome();
}

function openUpgrade(reason = "content") {
  const message = byId("upgrade-message");
  if (message) {
    message.textContent = reason === "dog"
      ? "That dog is part of Pro. Unlock every dog and city for one purchase — ads stay off too."
      : reason === "city"
        ? "That city is part of Pro. Unlock every city and dog for one purchase — ads stay off too."
        : "Unlock every city and dog with Pro. Ads stay off too.";
  }
  if (upgradeProButton) upgradeProButton.textContent = `Unlock Pro · ${hostState.proPrice}`;
  if (upgradeAdsButton) {
    const adsGone = Boolean(hostState.adsRemoved) || isProUnlocked();
    upgradeAdsButton.hidden = adsGone;
    upgradeAdsButton.textContent = `Remove Ads only · ${hostState.removeAdsPrice}`;
  }
  playSound("button");
  upgradeDialog?.showModal();
}

function loadSave() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
      ?? JSON.parse(localStorage.getItem("scrappy-dog.redesign.v1"));
  } catch {
    saved = null;
  }
  const difficulty = ["easy", "normal", "hard"].includes(saved?.difficulty) ? saved.difficulty : "normal";
  return {
    routeId: routes.some(({ id }) => id === saved?.routeId) ? saved.routeId : FREE_ROUTE_ID,
    dogId: dogs.some(({ id }) => id === saved?.dogId) ? saved.dogId : FREE_DOG_ID,
    music: saved?.music !== false,
    effects: saved?.effects !== false,
    motion: saved?.motion ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    assist: saved?.assist === true,
    difficulty,
    records: saved?.records && typeof saved.records === "object" ? saved.records : {},
  };
}

const save = loadSave();
function storeSave() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save));
  } catch {
    // The current session also works with storage disabled or full.
  }
}

function ensureFreeSelection() {
  if (!isRouteFree(save.routeId)) save.routeId = FREE_ROUTE_ID;
  if (!isDogFree(save.dogId)) save.dogId = FREE_DOG_ID;
  storeSave();
}

let phase = "home";
let run = null;
let launchId = 0;
let lastLaunchButton = flyButton;
let audioEnabled = false;
let hostActive = true;
let musicFile = "";

const music = new Audio();
music.preload = "none";
music.loop = true;
music.volume = 0.35;

const effectFiles = {
  button: "button",
  start: "Start Button1",
  bone: "EatBone1",
  boneAlt: "EatBone2",
  hit: "Trough Building2",
  power: "PowerUpDog",
  finish: "info",
  crash: "Game Over",
};
const supportsVorbis = Boolean(music.canPlayType('audio/ogg; codecs="vorbis"'));
const effectBuffers = new Map();
const playingEffects = new Map();
let effectContext;
let alternateBone = false;

async function loadEffect(path) {
  const response = await fetch(asset(path));
  if (!response.ok) throw new Error(`Could not load sound: ${path}`);
  return effectContext.decodeAudioData(await response.arrayBuffer());
}

async function playSound(name) {
  if (!effectContext || !save.effects || !effectFiles[name]) return;
  if (name === "bone") {
    alternateBone = !alternateBone;
    name = alternateBone ? "bone" : "boneAlt";
  }
  if (!effectBuffers.has(name)) {
    const file = effectFiles[name];
    const wavPath = `ios-audio/${file}.wav`;
    const pending = supportsVorbis
      ? loadEffect(`common/${file}.ogg`).catch(() => loadEffect(wavPath))
      : loadEffect(wavPath);
    effectBuffers.set(name, pending);
  }
  let buffer;
  try {
    buffer = await effectBuffers.get(name);
  } catch {
    effectBuffers.delete(name);
    return;
  }
  if (!save.effects || !hostActive || document.hidden || effectContext.state !== "running") return;
  const source = effectContext.createBufferSource();
  const volume = effectContext.createGain();
  source.buffer = buffer;
  volume.gain.value = name === "button" ? 0.42 : 0.56;
  source.connect(volume).connect(effectContext.destination);
  source.onended = () => {
    source.disconnect();
    volume.disconnect();
    if (playingEffects.get(name) === source) playingEffects.delete(name);
  };
  playingEffects.get(name)?.stop();
  playingEffects.set(name, source);
  source.start();
}

function stopEffects() {
  for (const source of playingEffects.values()) source.stop();
  playingEffects.clear();
}

function syncMusic() {
  if (!audioEnabled || !save.music || !hostActive || document.hidden || !["home", "running"].includes(phase)) {
    music.pause();
    return;
  }
  const file = phase === "home" ? "common/SplashMusic.mp3" : `Level/${run.route.id}/MainMusic.mp3`;
  if (file !== musicFile) {
    music.src = asset(file);
    musicFile = file;
  }
  music.play().catch(() => {});
}

function unlockAudio() {
  if (!effectContext) {
    const AudioEngine = window.AudioContext ?? window.webkitAudioContext;
    if (AudioEngine) effectContext = new AudioEngine();
  }
  if (effectContext && effectContext.state !== "running") {
    effectContext.resume().catch(() => {});
  }
  if (!audioEnabled) {
    audioEnabled = true;
    syncMusic();
  }
}

function image(src, className = "") {
  const img = new Image();
  img.src = src;
  img.alt = "";
  img.className = className;
  img.draggable = false;
  return img;
}

const routeButtons = new Map();
const dogButtons = new Map();

for (const route of routes) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "route-card";
  const label = document.createElement("span");
  label.textContent = route.name;
  const medal = document.createElement("span");
  medal.className = "medal";
  medal.setAttribute("aria-hidden", "true");
  medal.hidden = true;
  button.append(image(cityArt(route.id, "background"), "card-sky"), image(cityArt(route.id, "midground"), "card-city"), label, medal);
  button.addEventListener("click", () => {
    if (!isRouteFree(route.id)) {
      openUpgrade("city");
      return;
    }
    save.routeId = route.id;
    renderHome();
    playSound("button");
    storeSave();
  });
  routeButtons.set(route.id, { button, medal });
  byId("route-grid").append(button);
}

for (const dog of dogs) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dog-card";
  const label = document.createElement("span");
  label.textContent = dog.name;
  button.append(image(homeDogArt(dog.id)), label);
  button.addEventListener("click", () => {
    if (!isDogFree(dog.id)) {
      openUpgrade("dog");
      return;
    }
    save.dogId = dog.id;
    renderHome();
    playSound("button");
    storeSave();
  });
  dogButtons.set(dog.id, button);
  byId("dog-grid").append(button);
}

function renderHome() {
  ensureFreeSelection();
  const route = routes.find(({ id }) => id === save.routeId);
  const dog = dogs.find(({ id }) => id === save.dogId);
  const record = save.records[route.id];
  byId("sky").src = cityArt(route.id, "background");
  byId("sky").dataset.route = route.id;
  byId("skyline").src = cityArt(route.id, "midground");
  byId("foreground").src = cityArt(route.id, "frontground");
  byId("featured-dog").src = homeDogArt(dog.id);
  byId("pilot-name").textContent = dog.name;
  byId("route-name").textContent = route.name;
  byId("route-stats").textContent = record?.score
    ? `Best score ${number.format(record.score)}${record.medal ? ` · ${medalNames[record.medal]}` : ""}${record.distance ? ` · ${number.format(record.distance)} m` : ""}`
    : route.brief;
  flyButton.setAttribute("aria-label", `Fly now in ${route.name}`);
  practiceButton.setAttribute("aria-label", `Practice in ${route.name}`);
  for (const { id, name } of routes) {
    const { button, medal } = routeButtons.get(id);
    const level = save.records[id]?.medal ?? 0;
    const locked = !isRouteFree(id);
    button.classList.toggle("locked", locked);
    button.setAttribute("aria-pressed", String(id === save.routeId));
    button.setAttribute("aria-label", locked ? `${name}, locked — Pro` : level ? `${name}, ${medalNames[level]} medal` : name);
    medal.hidden = level === 0 || locked;
    medal.dataset.level = level;
  }
  for (const [id, button] of dogButtons) {
    const locked = !isDogFree(id);
    button.classList.toggle("locked", locked);
    button.setAttribute("aria-pressed", String(id === save.dogId));
    button.setAttribute("aria-label", locked ? `${dogs.find((d) => d.id === id).name}, locked — Pro` : dogs.find((d) => d.id === id).name);
  }
  const clears = routes.filter(({ id }) => save.records[id]?.medal > 0).length;
  byId("route-count").textContent = `${clears} of ${routes.length} cleared`;
}

function itemCount(count) {
  const item = run.route.item;
  return `${number.format(count)} ${item}${count === 1 ? "" : "s"}`;
}

function updateHud({ bones, score, progress, hearts, shield = 0, speedUp = false, distance = null, wave = null, endless = false }) {
  if (!run) return;
  byId("hud-score").textContent = number.format(score);
  byId("hud-bones").textContent = itemCount(bones);
  if (endless) {
    const waveProgress = Math.min(99, Math.round((wave || 1) * 8));
    byId("progress-fill").style.setProperty("--progress", `${waveProgress}%`);
    hudProgress.setAttribute("aria-valuenow", String(waveProgress));
    hudProgress.setAttribute("aria-label", distance != null ? `Distance ${number.format(distance)}` : "Endless run");
    byId("hud-surge").hidden = !speedUp;
    byId("hud-surge").textContent = wave && wave > 1 ? `Wave ${wave}` : "Speeding up";
  } else {
    byId("progress-fill").style.setProperty("--progress", `${Math.round(progress * 100)}%`);
    hudProgress.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
    hudProgress.setAttribute("aria-label", "Route progress");
    byId("hud-surge").hidden = !speedUp;
    byId("hud-surge").textContent = "Speeding up";
  }
  byId("hud-hearts").textContent = hearts === null ? "" : "♥".repeat(Math.max(0, hearts));
  byId("hud-hearts").setAttribute("aria-label", hearts === null ? "Damage off" : `${hearts} hearts`);
  byId("hud-shield").hidden = shield <= 0;
}

function setOverlay(title, message, primary, stats = []) {
  byId("flight-title").textContent = title;
  byId("flight-message").textContent = message;
  flightPrimary.textContent = primary;
  flightPrimary.hidden = !primary;
  flightPrimary.disabled = false;
  flightResults.hidden = !stats.length;
  flightResults.replaceChildren();
  for (const [label, value] of stats) {
    const cell = document.createElement("div");
    const key = document.createElement("dt");
    const data = document.createElement("dd");
    key.textContent = label;
    data.textContent = value;
    cell.append(key, data);
    flightResults.append(cell);
  }
  flightOverlay.hidden = false;
  byId("pause-button").hidden = true;
  (primary ? flightPrimary : byId("home-button")).focus({ preventScroll: true });
}

function endlessMedal(distance) {
  if (distance >= 18000) return 3;
  if (distance >= 9000) return 2;
  if (distance >= 3500) return 1;
  return 0;
}

function showResult({ completed, bones, score, distance = null, endless = false }) {
  if (phase !== "running") return;
  phase = "results";
  syncMusic();
  const scored = !run.practice && !run.assist;
  const medal = endless
    ? endlessMedal(distance ?? 0)
    : completed ? (bones >= 24 ? 3 : bones >= 12 ? 2 : 1) : 0;
  const id = run.route.id;
  const previous = save.records[id] ?? {};
  const personalBest = scored && score > (previous.score ?? 0);
  if (scored) {
    save.records[id] = {
      score: Math.max(score, previous.score ?? 0),
      medal: Math.max(medal, previous.medal ?? 0),
      distance: Math.max(distance ?? 0, previous.distance ?? 0),
    };
    storeSave();
  }
  const mode = run.practice ? "Practice" : "Baby Mode";
  const title = endless
    ? "Flight ended"
    : completed ? "Route cleared!" : "Flight ended";
  const message = scored
    ? personalBest ? `New personal best in ${run.route.name}.` : run.route.name
    : `${mode} · Scores are local to this flight.`;
  const stats = [["Score", number.format(score)], [run.route.item === "bone" ? "Bones" : "Pickups", number.format(bones)]];
  if (endless && distance != null) stats.push(["Distance", `${number.format(distance)} m`]);
  if (scored && medal) stats.push(["Medal", medalNames[medal]]);
  setOverlay(title, message, "Fly again", stats);
  postHost({ type: "flightEnded", practice: Boolean(run.practice) });
}

const flight = createFlight(canvas, { onUpdate: updateHud, onFinish: showResult, onSound: playSound });

async function launch(practice, { autoStart = false } = {}) {
  if (!isRouteFree(save.routeId) || !isDogFree(save.dogId)) {
    openUpgrade(!isRouteFree(save.routeId) ? "city" : "dog");
    return;
  }
  const attempt = ++launchId;
  const route = routes.find(({ id }) => id === save.routeId);
  run = { route, dog: save.dogId, practice, assist: save.assist && !practice };
  phase = "loading";
  syncMusic();
  playSound("button");
  home.hidden = true;
  flightView.hidden = false;
  postHost({ type: "phase", value: "flight" });
  window.scrollTo(0, 0);
  const difficultyLabel = save.difficulty === "easy" ? " · Easy" : save.difficulty === "hard" ? " · Hard" : "";
  byId("hud-route").textContent = run.practice
    ? `${route.name} · Practice`
    : run.assist
      ? `${route.name} · Baby Mode`
      : `${route.name}${difficultyLabel}`;
  updateHud({ bones: 0, score: 0, progress: 0, hearts: practice || run.assist ? null : 3, endless: Boolean(route.endless) });
  setOverlay("Getting ready…", route.name, null);
  try {
    await flight.prepare({
      city: route.id,
      dog: run.dog,
      practice,
      assist: run.assist,
      reducedMotion: save.motion,
      difficulty: save.difficulty,
    });
    if (attempt !== launchId) return;
    phase = "ready";
    if (autoStart && hostActive && !document.hidden) {
      playFlight();
      return;
    }
    const controls = "Tap, click, or press Space to flap.";
    const endlessHint = route.endless ? " Endless run — survive as long as you can." : "";
    setOverlay(
      "Ready to fly?",
      practice ? `Slow flight with no damage. ${controls}` : `${controls}${endlessHint}`,
      "Take off"
    );
  } catch (error) {
    if (attempt !== launchId) return;
    console.error(error);
    phase = "error";
    setOverlay("Couldn’t load this route", "Try loading the flight again.", "Try again");
  }
}

function playFlight() {
  const resume = phase === "paused";
  phase = "running";
  flightOverlay.hidden = true;
  byId("pause-button").hidden = false;
  canvas.focus({ preventScroll: true });
  flight.play();
  if (!resume) playSound("start");
  syncMusic();
}

function pauseFlight() {
  if (phase !== "running") return;
  phase = "paused";
  flight.pause();
  syncMusic();
  setOverlay("Paused", run.route.name, "Resume");
}

function goHome() {
  ++launchId;
  flight.stop();
  phase = "home";
  run = null;
  flightView.hidden = true;
  home.hidden = false;
  postHost({ type: "phase", value: "home" });
  renderHome();
  syncMusic();
  lastLaunchButton.focus({ preventScroll: true });
}

function requestPurchase(type) {
  if (proButton) proButton.disabled = true;
  if (removeAdsButton) removeAdsButton.disabled = true;
  if (restorePurchasesButton) restorePurchasesButton.disabled = true;
  if (upgradeProButton) upgradeProButton.disabled = true;
  if (upgradeAdsButton) upgradeAdsButton.disabled = true;
  postHost({ type });
}

flyButton.addEventListener("click", () => {
  lastLaunchButton = flyButton;
  launch(false);
});
practiceButton.addEventListener("click", () => {
  lastLaunchButton = practiceButton;
  launch(true);
});
byId("pause-button").addEventListener("click", pauseFlight);
byId("home-button").addEventListener("click", goHome);
flightPrimary.addEventListener("click", () => {
  if (phase === "ready" || phase === "paused") playFlight();
  else if (phase === "results") launch(run.practice, { autoStart: true });
  else if (phase === "error") launch(run.practice);
});
canvas.tabIndex = -1;
canvas.addEventListener("pointerdown", (event) => {
  if (phase === "running" && event.isPrimary && event.button === 0) {
    event.preventDefault();
    flight.flap();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && phase === "running") {
    event.preventDefault();
    pauseFlight();
  }
  if (phase === "running" && [" ", "ArrowUp"].includes(event.key) && !event.target.closest?.("button")) {
    event.preventDefault();
    if (!event.repeat) flight.flap();
  }
});
document.addEventListener("click", unlockAudio, { capture: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pauseFlight();
    stopEffects();
  }
  syncMusic();
});
function pauseApp() {
  hostActive = false;
  pauseFlight();
  music.pause();
  stopEffects();
}
function resumeApp() {
  hostActive = true;
  syncMusic();
}
window.addEventListener("pagehide", pauseApp);
window.addEventListener("pageshow", resumeApp);
window.addEventListener("scrappy:pause", pauseApp);
window.addEventListener("scrappy:resume", resumeApp);
window.scrappyBack = () => {
  if (settingsDialog.open || helpDialog.open || upgradeDialog?.open) {
    (settingsDialog.open ? settingsDialog : helpDialog.open ? helpDialog : upgradeDialog).close();
    return true;
  }
  if (phase === "home") return false;
  if (phase === "running") pauseFlight();
  else goHome();
  return true;
};
window.scrappyFlap = () => {
  if (phase === "running") {
    flight.flap();
    return true;
  }
  return false;
};
window.scrappySelect = () => {
  if (settingsDialog.open || helpDialog.open || upgradeDialog?.open) return false;
  if (phase === "running") {
    flight.flap();
    return true;
  }
  if (phase === "ready" || phase === "paused") {
    playFlight();
    return true;
  }
  if (phase === "results") {
    launch(run.practice, { autoStart: true });
    return true;
  }
  if (phase === "home") {
    flyButton?.click();
    return true;
  }
  return false;
};
window.scrappySetPlatform = (platform) => {
  document.body.classList.toggle("platform-tv", platform === "tv");
  document.body.classList.toggle("platform-android", platform === "android");
  document.body.classList.toggle("platform-ios", platform === "ios" || platform === "ipad");
  if (platform === "tv") {
    document.querySelectorAll("button, .route-card, .dog-card").forEach((node) => {
      if (!node.hasAttribute("tabindex")) node.tabIndex = 0;
    });
  }
};

byId("help-button").addEventListener("click", () => {
  playSound("button");
  helpDialog.showModal();
});
byId("settings-button").addEventListener("click", () => {
  playSound("button");
  applyHostState();
  settingsDialog.showModal();
});
proButton?.addEventListener("click", () => {
  playSound("button");
  requestPurchase("purchasePro");
});
removeAdsButton?.addEventListener("click", () => {
  playSound("button");
  requestPurchase("purchaseRemoveAds");
});
restorePurchasesButton?.addEventListener("click", () => {
  playSound("button");
  requestPurchase("restorePurchases");
});
upgradeProButton?.addEventListener("click", () => {
  playSound("button");
  upgradeDialog?.close();
  requestPurchase("purchasePro");
});
upgradeAdsButton?.addEventListener("click", () => {
  playSound("button");
  upgradeDialog?.close();
  requestPurchase("purchaseRemoveAds");
});
window.addEventListener("scrappy:host", (event) => applyHostState(event.detail));
postHost({ type: "ready" });
applyHostState();
for (const key of ["music", "effects", "motion", "assist"]) {
  const setting = byId(`${key}-setting`);
  setting.checked = save[key];
  setting.addEventListener("change", () => {
    save[key] = setting.checked;
    document.body.classList.toggle("reduce-motion", Boolean(save.motion));
    if (key === "music") syncMusic();
    if (key === "effects" && !save.effects) stopEffects();
    storeSave();
  });
}
const difficultySetting = byId("difficulty-setting");
if (difficultySetting) {
  difficultySetting.value = save.difficulty;
  difficultySetting.addEventListener("change", () => {
    save.difficulty = difficultySetting.value;
    storeSave();
  });
}
document.body.classList.toggle("reduce-motion", Boolean(save.motion));
renderHome();
