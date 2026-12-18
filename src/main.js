import './styles/main.css';
import { CARS } from './data/cars.js';
import { LOCATIONS } from './data/locations.js';
import { AudioEngine } from './game/AudioEngine.js';
import { HandTracker } from './game/HandTracker.js';
import { GameEngine } from './game/GameEngine.js';

// --- Application State ---
const state = {
  selectedCarIndex: 0,
  selectedLocationIndex: 0,
  customColors: {},
  underglow: true,
  highScore: Number(localStorage.getItem('hd3d_highscore') || 0),
  settings: {
    sensitivity: 1.3,
    smoothing: 0.18,
    autoAccel: true,
    quality: 'medium',
    cameraView: 'chase',
    audio: true,
    mirror: true
  },
  useKeyboardOnly: false
};

// Keyboard state (always available as backup)
const keys = {};

// DOM References
const el = {
  canvasContainer: document.getElementById('canvas-container'),
  speedVignette: document.getElementById('speed-vignette'),
  toastContainer: document.getElementById('toast-container'),
  screens: {
    menu: document.getElementById('main-menu'),
    garage: document.getElementById('garage-screen'),
    location: document.getElementById('location-screen'),
    settings: document.getElementById('settings-screen'),
    howto: document.getElementById('howto-screen')
  },
  modals: {
    calib: document.getElementById('calibration-modal'),
    pause: document.getElementById('pause-modal'),
    gameover: document.getElementById('gameover-modal')
  },
  hud: document.getElementById('hud'),
  // Menu indicators
  menuSelectedCar: document.getElementById('menu-selected-car'),
  menuSelectedLoc: document.getElementById('menu-selected-loc'),
  menuCamDot: document.getElementById('menu-cam-dot'),
  menuCamStatus: document.getElementById('menu-cam-status'),
  menuHighScore: document.getElementById('menu-high-score'),
  // HUD telemetry
  hudScore: document.getElementById('hud-score'),
  hudDistance: document.getElementById('hud-distance'),
  hudCarName: document.getElementById('hud-car-name'),
  hudLocName: document.getElementById('hud-loc-name'),
  hudCamDot: document.getElementById('hud-cam-dot'),
  hudCamStatus: document.getElementById('hud-cam-status'),
  hudGesture: document.getElementById('hud-gesture'),
  hudSpeed: document.getElementById('hud-speed'),
  hudRpmFill: document.getElementById('hud-rpm-fill'),
  hudNitroFill: document.getElementById('hud-nitro-fill'),
  hudGear: document.getElementById('hud-gear'),
  hudControlMode: document.getElementById('hud-control-mode'),
  steerIndicator: document.getElementById('steer-indicator'),
  // Calibration
  calibProgress: document.getElementById('calib-progress'),
  calibLiveStatus: document.getElementById('calib-live-status')
};

// Initialize Core Engines
const audioEngine = new AudioEngine();
const game = new GameEngine(el.canvasContainer, audioEngine);
const tracker = new HandTracker(
  document.getElementById('webcam-video'),
  document.getElementById('webcam-overlay')
);

// Helper: Toast Notification
function showToast(msg) {
  const div = document.createElement('div');
  div.className = 'toast';
  div.textContent = msg;
  el.toastContainer.appendChild(div);
  setTimeout(() => div.remove(), 1650);
}

// Helper: Switch Screen
function showScreen(name) {
  Object.values(el.screens).forEach((s) => s.classList.remove('active'));
  if (name && el.screens[name]) {
    el.screens[name].classList.add('active');
  }
  el.hud.classList.toggle('hidden', name !== null);

  if (name === 'garage') game.mode = 'garage';
  else if (name === 'menu' || name === 'location' || name === 'settings' || name === 'howto') {
    game.mode = 'menu';
  }
}

function hideModals() {
  Object.values(el.modals).forEach((m) => m.classList.remove('active'));
}

// --- Build Garage UI ---
function renderGarage() {
  const listEl = document.getElementById('car-list');
  listEl.innerHTML = '';
  CARS.forEach((car, idx) => {
    const item = document.createElement('div');
    item.className = 'car-item' + (idx === state.selectedCarIndex ? ' selected' : '');
    item.innerHTML = `<h4>${car.name}</h4><small>${car.category}</small>`;
    item.addEventListener('click', () => {
      state.selectedCarIndex = idx;
      applySelectedCar();
      renderGarage();
    });
    listEl.appendChild(item);
  });

  const car = CARS[state.selectedCarIndex];
  const color = state.customColors[car.id] || car.defaultColor;
  document.getElementById('garage-car-class').textContent = car.category;
  document.getElementById('garage-car-name').textContent = car.name;
  document.getElementById('garage-car-desc').textContent = car.description;
  document.getElementById('stat-speed').style.width = `${car.stats.speed}%`;
  document.getElementById('stat-accel').style.width = `${car.stats.accel}%`;
  document.getElementById('stat-handling').style.width = `${car.stats.handling}%`;
  document.getElementById('stat-braking').style.width = `${car.stats.braking}%`;

  const swatchesEl = document.getElementById('color-swatches');
  swatchesEl.innerHTML = '';
  car.swatches.forEach((hex) => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (hex.toLowerCase() === color.toLowerCase() ? ' active' : '');
    sw.style.background = hex;
    sw.addEventListener('click', () => {
      state.customColors[car.id] = hex;
      document.getElementById('custom-color-picker').value = hex;
      applySelectedCar();
      renderGarage();
    });
    swatchesEl.appendChild(sw);
  });
  document.getElementById('custom-color-picker').value = color;
  document.getElementById('toggle-underglow').checked = state.underglow;
}

// --- Build Locations UI ---
function renderLocations() {
  const grid = document.getElementById('location-grid');
  grid.innerHTML = '';
  LOCATIONS.forEach((loc, idx) => {
    const card = document.createElement('div');
    card.className = 'loc-card glass-panel' + (idx === state.selectedLocationIndex ? ' selected' : '');
    card.style.setProperty('--loc-accent', loc.accent);
    card.innerHTML = `
      <h3>${loc.name}</h3>
      <p>${loc.description}</p>
      <div class="loc-tags">${loc.tags.map((t) => `<span class="loc-tag">${t}</span>`).join('')}</div>
    `;
    card.addEventListener('click', () => {
      state.selectedLocationIndex = idx;
      applySelectedLocation();
      renderLocations();
      showToast(`LOCATION: ${loc.name.toUpperCase()}`);
    });
    grid.appendChild(card);
  });
}

function applySelectedCar() {
  const car = CARS[state.selectedCarIndex];
  const color = state.customColors[car.id] || car.defaultColor;
  game.setPlayerCar(car, color, state.underglow);
  el.menuSelectedCar.textContent = car.name;
  el.hudCarName.textContent = car.name;
}

function applySelectedLocation() {
  const loc = LOCATIONS[state.selectedLocationIndex];
  game.setLocation(loc);
  el.menuSelectedLoc.textContent = loc.name;
  el.hudLocName.textContent = loc.name;
}

// --- Calibration Flow ---
let calibHoldTime = 0;
let isCalibrating = false;

async function openCalibration(launchAfter = true) {
  audioEngine.init();
  hideModals();
  el.modals.calib.classList.add('active');
  isCalibrating = true;
  calibHoldTime = 0;
  el.calibProgress.style.width = '0%';
  el.calibLiveStatus.textContent = 'Initializing webcam & MediaPipe...';

  const ok = await tracker.init();
  if (!ok) {
    el.calibLiveStatus.textContent = 'Webcam unavailable — click "USE KEYBOARD ONLY" to race.';
  } else {
    el.calibLiveStatus.textContent = 'Show both hands in front of camera to auto-lock neutral...';
  }

  document.getElementById('btn-calib-confirm').onclick = () => {
    tracker.calibrateNeutral();
    isCalibrating = false;
    state.useKeyboardOnly = false;
    hideModals();
    showToast('NEUTRAL STEERING CALIBRATED');
    if (launchAfter) launchGameplay();
  };

  document.getElementById('btn-calib-skip').onclick = () => {
    isCalibrating = false;
    state.useKeyboardOnly = true;
    hideModals();
    showToast('KEYBOARD CONTROL MODE ACTIVE');
    if (launchAfter) launchGameplay();
  };
}

function launchGameplay() {
  audioEngine.init();
  hideModals();
  showScreen(null);
  game.cameraView = state.settings.cameraView;
  game.startRace();
}

// --- Event Wiring ---
document.getElementById('btn-play').addEventListener('click', () => {
  if (tracker.isReady && tracker.isCalibrated) {
    launchGameplay();
  } else {
    openCalibration(true);
  }
});

document.getElementById('btn-garage').addEventListener('click', () => {
  renderGarage();
  showScreen('garage');
});

document.getElementById('btn-location').addEventListener('click', () => {
  renderLocations();
  showScreen('location');
});

document.getElementById('btn-settings').addEventListener('click', () => showScreen('settings'));
document.getElementById('btn-howto').addEventListener('click', () => showScreen('howto'));

document.querySelectorAll('[data-back]').forEach((btn) => {
  btn.addEventListener('click', () => showScreen('menu'));
});

document.getElementById('btn-equip-play').addEventListener('click', () => {
  if (tracker.isReady && tracker.isCalibrated) launchGameplay();
  else openCalibration(true);
});

document.getElementById('custom-color-picker').addEventListener('input', (e) => {
  const car = CARS[state.selectedCarIndex];
  state.customColors[car.id] = e.target.value;
  applySelectedCar();
});

document.getElementById('toggle-underglow').addEventListener('change', (e) => {
  state.underglow = e.target.checked;
  applySelectedCar();
});

document.getElementById('btn-init-cam-menu').addEventListener('click', async () => {
  const ok = await tracker.init();
  showToast(ok ? 'WEBCAM & HAND TRACKING READY' : 'CAMERA PERMISSION DENIED');
});

document.getElementById('btn-calibrate-menu').addEventListener('click', () => openCalibration(false));
document.getElementById('btn-recalibrate-settings').addEventListener('click', () => openCalibration(false));

// Settings Controls
document.getElementById('set-sensitivity').addEventListener('input', (e) => {
  state.settings.sensitivity = Number(e.target.value);
  tracker.sensitivity = state.settings.sensitivity;
  document.getElementById('val-sensitivity').textContent = `${state.settings.sensitivity.toFixed(1)}x`;
});

document.getElementById('set-smoothing').addEventListener('input', (e) => {
  state.settings.smoothing = Number(e.target.value);
  tracker.smoothing = state.settings.smoothing;
  document.getElementById('val-smoothing').textContent = state.settings.smoothing.toFixed(2);
});

document.getElementById('set-auto-accel').addEventListener('change', (e) => {
  state.settings.autoAccel = e.target.checked;
});

document.getElementById('set-quality').addEventListener('change', (e) => {
  state.settings.quality = e.target.value;
  game.applyQuality(state.settings.quality);
  showToast(`GRAPHICS: ${state.settings.quality.toUpperCase()}`);
});

document.getElementById('set-camera').addEventListener('change', (e) => {
  state.settings.cameraView = e.target.value;
  game.cameraView = state.settings.cameraView;
});

document.getElementById('set-audio').addEventListener('change', (e) => {
  state.settings.audio = e.target.checked;
  audioEngine.setEnabled(state.settings.audio);
});

document.getElementById('set-mirror').addEventListener('change', (e) => {
  state.settings.mirror = e.target.checked;
  tracker.mirror = state.settings.mirror;
});

document.getElementById('btn-reset-settings').addEventListener('click', () => {
  state.settings = {
    sensitivity: 1.3,
    smoothing: 0.18,
    autoAccel: true,
    quality: 'medium',
    cameraView: 'chase',
    audio: true,
    mirror: true
  };
  tracker.sensitivity = 1.3;
  tracker.smoothing = 0.18;
  tracker.mirror = true;
  game.applyQuality('medium');
  audioEngine.setEnabled(true);
  document.getElementById('set-sensitivity').value = 1.3;
  document.getElementById('val-sensitivity').textContent = '1.3x';
  document.getElementById('set-smoothing').value = 0.18;
  document.getElementById('val-smoothing').textContent = '0.18';
  document.getElementById('set-auto-accel').checked = true;
  document.getElementById('set-quality').value = 'medium';
  document.getElementById('set-camera').value = 'chase';
  document.getElementById('set-audio').checked = true;
  document.getElementById('set-mirror').checked = true;
  showToast('SETTINGS RESET');
});

// HUD Buttons
document.getElementById('btn-hud-cam').addEventListener('click', toggleCameraView);
document.getElementById('btn-hud-calib').addEventListener('click', () => {
  tracker.calibrateNeutral();
  showToast('NEUTRAL HANDS RE-CALIBRATED');
});
document.getElementById('btn-hud-pause').addEventListener('click', togglePause);
document.getElementById('btn-hud-restart').addEventListener('click', () => launchGameplay());

// Pause Modal Buttons
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-pause-calib').addEventListener('click', () => openCalibration(false));
document.getElementById('btn-pause-restart').addEventListener('click', () => launchGameplay());
document.getElementById('btn-pause-menu').addEventListener('click', () => {
  hideModals();
  showScreen('menu');
});

// Game Over Modal Buttons
document.getElementById('btn-go-restart').addEventListener('click', () => launchGameplay());
document.getElementById('btn-go-menu').addEventListener('click', () => {
  hideModals();
  showScreen('menu');
});

function toggleCameraView() {
  game.cameraView = game.cameraView === 'chase' ? 'cockpit' : 'chase';
  showToast(game.cameraView === 'cockpit' ? 'COCKPIT CAMERA' : 'CHASE CAMERA');
}

function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused';
    el.modals.pause.classList.add('active');
  } else if (game.mode === 'paused') {
    game.mode = 'playing';
    el.modals.pause.classList.remove('active');
  }
}

// Game Engine Callbacks
game.onNearMiss = (pts) => showToast(`NEAR MISS! +${pts}`);
game.onCrash = () => {
  const finalScore = Math.floor(game.score);
  if (finalScore > state.highScore) {
    state.highScore = finalScore;
    localStorage.setItem('hd3d_highscore', String(finalScore));
    el.menuHighScore.textContent = finalScore.toLocaleString();
  }
  document.getElementById('go-score').textContent = finalScore.toLocaleString();
  document.getElementById('go-distance').textContent = `${(game.physics.distance / 1000).toFixed(2)} km`;
  document.getElementById('go-topspeed').textContent = `${game.physics.topSpeedKmh} km/h`;
  document.getElementById('go-nearmiss').textContent = String(game.nearMisses);
  el.modals.gameover.classList.add('active');
};

// Keyboard Listeners
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (game.mode === 'playing' || game.mode === 'paused') {
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    if (e.code === 'KeyC' && game.mode === 'playing') toggleCameraView();
    if (e.code === 'KeyR' && game.mode === 'playing') launchGameplay();
    if (e.code === 'KeyK' && game.mode === 'playing') {
      tracker.calibrateNeutral();
      showToast('NEUTRAL HANDS CALIBRATED');
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Combine Real Hand Tracking + Keyboard Backup Inputs
function gatherDrivingInput() {
  const kbLeft = keys['ArrowLeft'] || keys['KeyA'];
  const kbRight = keys['ArrowRight'] || keys['KeyD'];
  const kbGas = keys['ArrowUp'] || keys['KeyW'];
  const kbBrake = keys['ArrowDown'] || keys['KeyS'] || keys['Space'];
  const kbBoost = keys['ShiftLeft'] || keys['ShiftRight'];

  const kbSteer = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
  const usingHand = tracker.isReady && !state.useKeyboardOnly && tracker.handsDetected > 0;

  let steer = usingHand ? tracker.steer : 0;
  if (kbSteer !== 0) steer = kbSteer; // Instant keyboard override

  let brake = (usingHand && tracker.brake) || kbBrake;
  let boost = (usingHand && tracker.boost) || kbBoost;

  let throttle = 0;
  if (kbGas) {
    throttle = 1.0;
  } else if (usingHand) {
    throttle = tracker.throttle;
  } else if (state.settings.autoAccel && !brake && tracker.isReady && !state.useKeyboardOnly) {
    throttle = 0.4; // Smooth coast if hands briefly leave frame
  }

  return { steer, throttle, brake, boost, usingHand };
}

// --- Main Animation Loop ---
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Update MediaPipe Hand Tracking
  tracker.update(dt, state.settings.autoAccel);

  // Sync camera status badges
  el.menuCamStatus.textContent = tracker.statusText;
  el.menuCamDot.className = `dot ${tracker.statusState}`;
  el.hudCamStatus.textContent = tracker.statusText;
  el.hudCamDot.className = `dot ${tracker.statusState}`;
  el.hudGesture.textContent = tracker.gestureLabel;

  // Auto-lock calibration when 2 hands are held steady for 1.5s
  if (isCalibrating && tracker.isReady) {
    if (tracker.handsDetected >= 2) {
      calibHoldTime += dt;
      const pct = Math.min(100, (calibHoldTime / 1.5) * 100);
      el.calibProgress.style.width = `${pct}%`;
      el.calibLiveStatus.textContent = '2 Hands Detected! Hold steady...';
      if (calibHoldTime >= 1.5) {
        document.getElementById('btn-calib-confirm').click();
      }
    } else {
      calibHoldTime = Math.max(0, calibHoldTime - dt * 0.8);
      el.calibProgress.style.width = `${(calibHoldTime / 1.5) * 100}%`;
      el.calibLiveStatus.textContent = tracker.handsDetected === 1
        ? '1 Hand detected — raise both hands or click LOCK NEUTRAL'
        : 'Position both hands in front of webcam...';
    }
  }

  const input = gatherDrivingInput();
  game.update(dt, input);

  // Update Gameplay HUD
  if (game.mode === 'playing') {
    const p = game.physics;
    const kmh = p.getSpeedKmh();
    el.hudSpeed.textContent = String(kmh);
    el.hudScore.textContent = Math.floor(game.score).toLocaleString();
    el.hudDistance.textContent = `${(p.distance / 1000).toFixed(2)} km`;
    el.hudGear.textContent = String(p.getGear(game.carSpec));
    el.hudControlMode.textContent = input.usingHand ? 'HAND AI' : 'KEYBOARD';

    const rpmPct = Math.min(100, (kmh / game.carSpec.topSpeed) * 100);
    el.hudRpmFill.style.width = `${rpmPct}%`;
    el.hudNitroFill.style.width = `${p.nitro}%`;

    // Steering bar indicator (0% left .. 50% center .. 100% right)
    const steerPct = 50 + (p.steerAngle * 46);
    el.steerIndicator.style.left = `${steerPct}%`;

    // Speed vignette motion effect
    const vignetteOpacity = Math.max(0, (rpmPct - 62) / 38) * (p.isBoosting ? 0.85 : 0.45);
    el.speedVignette.style.opacity = vignetteOpacity.toFixed(2);
    el.speedVignette.style.background = p.isBoosting
      ? 'radial-gradient(circle at center, transparent 48%, rgba(0, 229, 255, 0.35) 100%)'
      : 'radial-gradient(circle at center, transparent 58%, rgba(0, 229, 255, 0.16) 100%)';
  } else {
    el.speedVignette.style.opacity = '0';
  }
}

// Initial Setup
el.menuHighScore.textContent = state.highScore.toLocaleString();
applySelectedLocation();
applySelectedCar();
renderGarage();
renderLocations();
showScreen('menu');

// Attempt automatic non-blocking webcam initialization on load
tracker.init();

requestAnimationFrame(animate);
