import { createFlight } from "./flight.js";

const routes = [
  { id: 1, name: "New York", brief: "Collect bones along the skyline.", item: "bone" },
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

const storageKey = "scrappy-dog.redesign.v1";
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
const hudProgress = byId("route-progress");
const removeAdsButton = byId("remove-ads-button");
const restorePurchasesButton = byId("restore-purchases-button");
const iapStatus = byId("iap-status");
const iapActions = byId("iap-actions");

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
  if (!detail || !iapActions) return;
  const removed = Boolean(detail.adsRemoved);
  const price = detail.removeAdsPrice || "$2.99";
  removeAdsButton.hidden = removed;
  restorePurchasesButton.hidden = removed;
  iapStatus.hidden = !removed;
  if (!removed) {
    removeAdsButton.textContent = `Remove Ads · ${price}`;
    removeAdsButton.disabled = false;
    restorePurchasesButton.disabled = false;
  }
  if (detail.status === "purchased" || detail.status === "restored") {
    iapStatus.hidden = false;
    iapStatus.textContent = removed
      ? "Ads removed. Thanks for supporting Scrappy Dog."
      : "No previous purchase found.";
  } else if (typeof detail.status === "string" && detail.status !== "cancelled" && detail.status !== "none") {
    iapStatus.hidden = false;
    iapStatus.textContent = detail.status;
  }
}

function loadSave() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    saved = null;
  }
  return {
    routeId: routes.some(({ id }) => id === saved?.routeId) ? saved.routeId : 1,
    dogId: dogs.some(({ id }) => id === saved?.dogId) ? saved.dogId : 1,
    music: saved?.music !== false,
    effects: saved?.effects !== false,
    motion: saved?.motion ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    assist: saved?.assist === true,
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
    save.dogId = dog.id;
    renderHome();
    playSound("button");
    storeSave();
  });
  dogButtons.set(dog.id, button);
  byId("dog-grid").append(button);
}

function renderHome() {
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
    ? `Best score ${number.format(record.score)}${record.medal ? ` · ${medalNames[record.medal]}` : ""}`
    : route.brief;
  flyButton.setAttribute("aria-label", `Fly now in ${route.name}`);
  practiceButton.setAttribute("aria-label", `Practice in ${route.name}`);
  for (const { id, name } of routes) {
    const { button, medal } = routeButtons.get(id);
    const level = save.records[id]?.medal ?? 0;
    button.setAttribute("aria-pressed", String(id === save.routeId));
    button.setAttribute("aria-label", level ? `${name}, ${medalNames[level]} medal` : name);
    medal.hidden = level === 0;
    medal.dataset.level = level;
  }
  for (const [id, button] of dogButtons) {
    button.setAttribute("aria-pressed", String(id === save.dogId));
  }
  const clears = routes.filter(({ id }) => save.records[id]?.medal > 0).length;
  byId("route-count").textContent = `${clears} of ${routes.length} cleared`;
}

function itemCount(count) {
  const item = run.route.item;
  return `${number.format(count)} ${item}${count === 1 ? "" : "s"}`;
}

function updateHud({ bones, score, progress, hearts, shield = 0, speedUp = false }) {
  if (!run) return;
  byId("hud-score").textContent = number.format(score);
  byId("hud-bones").textContent = itemCount(bones);
  byId("progress-fill").style.setProperty("--progress", `${Math.round(progress * 100)}%`);
  hudProgress.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
  byId("hud-hearts").textContent = hearts === null ? "" : "♥".repeat(Math.max(0, hearts));
  byId("hud-hearts").setAttribute("aria-label", hearts === null ? "Damage off" : `${hearts} hearts`);
  byId("hud-shield").hidden = shield <= 0;
  byId("hud-surge").hidden = !speedUp;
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

function showResult({ completed, bones, score }) {
  if (phase !== "running") return;
  phase = "results";
  syncMusic();
  const scored = !run.practice && !run.assist;
  const medal = completed ? (bones >= 24 ? 3 : bones >= 12 ? 2 : 1) : 0;
  const id = run.route.id;
  const previous = save.records[id] ?? {};
  const personalBest = scored && score > (previous.score ?? 0);
  if (scored) {
    save.records[id] = { score: Math.max(score, previous.score ?? 0), medal: Math.max(medal, previous.medal ?? 0) };
    storeSave();
  }
  const mode = run.practice ? "Practice" : "Baby Mode";
  const title = completed ? "Route cleared!" : "Flight ended";
  const message = scored
    ? personalBest ? `New personal best in ${run.route.name}.` : run.route.name
    : `${mode} · Scores are local to this flight.`;
  const stats = [["Score", number.format(score)], [run.route.item === "bone" ? "Bones" : "Pickups", number.format(bones)]];
  if (scored && medal) stats.push(["Medal", medalNames[medal]]);
  setOverlay(title, message, "Fly again", stats);
  postHost({ type: "flightEnded", practice: Boolean(run.practice) });
}

const flight = createFlight(canvas, { onUpdate: updateHud, onFinish: showResult, onSound: playSound });

async function launch(practice, { autoStart = false } = {}) {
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
  byId("hud-route").textContent = run.practice ? `${route.name} · Practice` : run.assist ? `${route.name} · Baby Mode` : route.name;
  updateHud({ bones: 0, score: 0, progress: 0, hearts: practice || run.assist ? null : 3 });
  setOverlay("Getting ready…", route.name, null);
  try {
    await flight.prepare({ city: route.id, dog: run.dog, practice, assist: run.assist, reducedMotion: save.motion });
    if (attempt !== launchId) return;
    phase = "ready";
    if (autoStart && hostActive && !document.hidden) {
      playFlight();
      return;
    }
    const controls = "Tap, click, or press Space to flap.";
    setOverlay("Ready to fly?", practice ? `Slow flight with no damage. ${controls}` : controls, "Take off");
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
  if (settingsDialog.open || helpDialog.open) {
    (settingsDialog.open ? settingsDialog : helpDialog).close();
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
  if (settingsDialog.open || helpDialog.open) return false;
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
removeAdsButton?.addEventListener("click", () => {
  playSound("button");
  removeAdsButton.disabled = true;
  restorePurchasesButton.disabled = true;
  postHost({ type: "purchaseRemoveAds" });
});
restorePurchasesButton?.addEventListener("click", () => {
  playSound("button");
  removeAdsButton.disabled = true;
  restorePurchasesButton.disabled = true;
  postHost({ type: "restorePurchases" });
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
document.body.classList.toggle("reduce-motion", Boolean(save.motion));
renderHome();
