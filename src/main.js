import { LANGUAGES } from './data/i18n.js';
import { VOICE_SAMPLES, CODEX_AUDIO, MUSIC_TRACKS } from './data/voiceSamples.js';
import { BigNum } from './engine/bignum.js';
import { GameState, LY_PER_WORLD_UNIT } from './engine/gameState.js';
import { CosmicAudio } from './engine/audio.js';
import { CODEX_ENTRIES, CODEX_SETS, MASS_MILESTONES, PHYSICS_SOURCES, TELESCOPE_IMAGES, PLANET_IMAGES } from './data/codex.js';
import { UPGRADES, SHIP_HULLS, COSMOLOGICAL_RULES, PRIMORDIAL_UPGRADES } from './data/upgrades.js';
import { COSMIC_REGIONS, OFFLINE_DESTINATIONS, getRegionAt, getObjectsInCell, isVoidAt, CELL_SIZE, SECTOR_SIZE, getSectorCoords, getSectorStats } from './data/regions.js';

const state = new GameState();
const audio = new CosmicAudio(MUSIC_TRACKS);

let activeTab = 'upgrades';
let drawerOpen = false;
let settingsOpen = false;
let mapOpen = false;
let mapZoomMode = 'local';
let mapCustomScale = null;
let zenMode = false;
let gameEntered = false;
let lastToastEntry = null;
let currentRegionId = 'orion_spur';
let regionBannerTimer = null;
let waypoints = [];
let camZoom = 1.0;
let speedZoomFactor = 1.0;
let liveSpeedPx = 0;
let lastSectorKey = null;
let autoPilotTarget = null;
let autoPilotAim = null;
let autoPilotCommitTimer = 0;
let shipAngVel = 0;
let targetCamZoom = 1.0;
let clearedSectors = new Set();
let lastSectorId = null;
let mapNotice = '';
let mapNoticeTimer = 0;

// Dramatic Earth -> Venus -> Mercury -> Sun opening sequence
let earthIntro = {
  active: false,
  progress: 0,       // 0 = departing Earth, 1 = arriving at Sun corona
  collectingSun: false,
  sunHarvestT: 0,
  boost: 0
};

// Cinematic bioluminescent evolution metamorphosis state (manual & auto-buy)
const evolutionAnim = {
  active: false,
  t: 0,
  duration: 2.8,
  fromId: 'dart',
  toId: 'dart',
  toName: ''
};

function startEvolutionAnimation(fromId, newHull) {
  if (!newHull) return;
  evolutionAnim.active = true;
  evolutionAnim.t = 0;
  evolutionAnim.duration = 2.8;
  evolutionAnim.fromId = fromId || newHull.id;
  evolutionAnim.toId = newHull.id;
  evolutionAnim.toName = newHull.name;
  upgradeGlowPulse = 1.4;
  // Bioluminescent metamorphosis stardust bloom around the creature
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + Math.random() * 0.25;
    const sp = 35 + Math.random() * 145;
    particles.push({
      x: ship.x + Math.cos(a) * 14,
      y: ship.y + Math.sin(a) * 14,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 1.4 + Math.random() * 2.6,
      color: i % 3 === 0 ? '#fde68a' : (i % 3 === 1 ? '#bae6fd' : '#c4b5fd'),
      life: 1.35 + Math.random() * 0.7
    });
  }
  floaters.push({
    x: ship.x,
    y: ship.y - 46,
    vy: -22,
    text: `✦ Evolved: ${newHull.name}`,
    color: '#fde68a',
    life: 2.6
  });
}

// 20 Human Voice Audition state
const APPROVED_VOICES_KEY = 'star_collector_approved_voices_v1';
let approvedVoices = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(APPROVED_VOICES_KEY) || '[]');
  if (Array.isArray(saved)) approvedVoices = new Set(saved);
} catch (_) {}
let voiceAuditionOpen = false;
let voiceFilter = 'all';
let auditionAudio = null;
let playingVoiceId = null;

// Live session persistence so expanding to full screen (even if iframe reloads) maintains your exact game!
const LIVE_SESSION_KEY = 'star_collector_live_session_v1';
function saveLiveSession() {
  if (!gameEntered) return;
  try {
    const snap = {
      gameEntered: true,
      ship: { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, angle: ship.angle },
      cam: { x: cam.x, y: cam.y },
      waypoints: waypoints.map((w) => ({ ...w })), camZoom,
      earthIntro: {
        active: !!earthIntro.active,
        progress: earthIntro.progress || 0,
        collectingSun: !!earthIntro.collectingSun,
        sunHarvestT: earthIntro.sunHarvestT || 0
      },
      zenMode: !!zenMode,
      ts: Date.now()
    };
    const raw = JSON.stringify(snap);
    try { sessionStorage.setItem(LIVE_SESSION_KEY, raw); } catch (_) {}
    try { localStorage.setItem(LIVE_SESSION_KEY, raw); } catch (_) {}
  } catch (_) {}
}

function clearLiveSession() {
  try { sessionStorage.removeItem(LIVE_SESSION_KEY); } catch (_) {}
  try { localStorage.removeItem(LIVE_SESSION_KEY); } catch (_) {}
}

function tryRestoreLiveSession() {
  try {
    const raw = sessionStorage.getItem(LIVE_SESSION_KEY) || localStorage.getItem(LIVE_SESSION_KEY);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || !snap.gameEntered) return false;
    // Restore seamlessly if saved within the last 30 minutes (e.g., Canvas fullscreen toggle/reload)
    if (Date.now() - (snap.ts || 0) > 30 * 60 * 1000) return false;

    gameEntered = true;
    if (snap.ship) {
      ship.x = Number(snap.ship.x) || 0;
      ship.y = Number(snap.ship.y) || 0;
      ship.vx = Number(snap.ship.vx) || 0;
      ship.vy = Number(snap.ship.vy) || 0;
      ship.angle = Number(snap.ship.angle) || -Math.PI / 2;
    }
    if (snap.cam) {
      cam.x = Number(snap.cam.x) || ship.x;
      cam.y = Number(snap.cam.y) || ship.y;
    }
    waypoints = Array.isArray(snap.waypoints) ? snap.waypoints : [];
    if (snap.camZoom) { camZoom = targetCamZoom = Math.max(0.06, Math.min(1.45, Number(snap.camZoom) || 1.0)); }

    document.getElementById('titleCurtain').classList.add('hidden');
    if (snap.earthIntro && snap.earthIntro.active) {
      earthIntro.active = true;
      earthIntro.progress = Math.min(0.96, Number(snap.earthIntro.progress) || 0);
      earthIntro.collectingSun = false;
      earthIntro.sunHarvestT = 0;
      document.getElementById('hudTop').classList.add('zen-hidden');
      document.getElementById('locationBanner').classList.add('zen-hidden');
      document.getElementById('bottomHint').classList.add('zen-hidden');
  document.getElementById('flightZoomPill')?.classList.add('zen-hidden');
      const lb = document.getElementById('launchBanner');
      if (lb) lb.classList.add('active');
    } else {
      earthIntro.active = false;
      document.getElementById('hudTop').classList.remove('zen-hidden');
      document.getElementById('locationBanner').classList.remove('zen-hidden');
      document.getElementById('bottomHint').classList.remove('zen-hidden');
      document.getElementById('flightZoomPill')?.classList.remove('zen-hidden');
    }
    return true;
  } catch (_) {
    return false;
  }
}


let canvas, ctx, mapCanvas, mapCtx;
let width = 1000, height = 650;

const BACKDROP_KEYS = Object.keys(TELESCOPE_IMAGES);
const backdropImgs = {};
const backdropReady = {};
BACKDROP_KEYS.forEach((k) => {
  const img = new Image();
  img.onload = () => { backdropReady[k] = true; };
  img.src = TELESCOPE_IMAGES[k] || TELESCOPE_IMAGES.backdrop;
  backdropImgs[k] = img;
});
let bgCurrentKey = 'backdrop';
let bgNextKey = 'backdrop';
let bgFade = 1.0;
let upgradeGlowPulse = 0;
let autoBuyTimer = 0;
let activeDroneBeams = [];
let droneFleet = [];
let mapPinCollectorMode = false;
let lastMapLiveRedraw = 0;

const REGION_BACKDROP_POOLS = {
  orion_spur:         ['backdrop', 'orion_nebula_nasa', 'carina_cliffs', 'horsehead', 'southern_ring', 'ring_nebula_m57'],
  perseus_arm:        ['pillars', 'carina_cliffs', 'veil_nebula', 'butterfly_nebula', 'crab'],
  sagittarius_arm:    ['lagoon_nebula', 'tarantula_nebula', 'horsehead', 'helix', 'pillars'],
  scutum_centaurus:   ['crab', 'veil_nebula', 'butterfly_nebula', 'centaurus_a', 'sombrero'],
  galactic_core:      ['centaurus_a', 'sombrero', 'crab', 'tarantula_nebula', 'carina_cliffs'],
  norma_outer:        ['helix', 'southern_ring', 'ring_nebula_m57', 'veil_nebula', 'backdrop'],
  andromeda_bridge:   ['andromeda', 'whirlpool_m51', 'sombrero', 'cartwheel_galaxy', 'antennae_galaxies'],
  intergalactic_void: ['stephans_quintet', 'antennae_galaxies', 'cartwheel_galaxy', 'whirlpool_m51', 'andromeda'],
  cosmic_web:         ['deep_field_jwst', 'hubble_deep_field', 'cosmic_web', 'stephans_quintet', 'cartwheel_galaxy']
};

function pickBackdropKeyForPos(wx, wy) {
  const reg = getRegionAt(wx, wy);
  const { sx, sy } = getSectorCoords(wx, wy);
  const pool = REGION_BACKDROP_POOLS[reg.id] || BACKDROP_KEYS;
  const h = Math.abs(sx * 7 + sy * 13 + sx * sy * 3);
  return pool[h % pool.length] || 'backdrop';
}

const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2 };
const cam = { x: 0, y: 0 };
const trail = [];
const mapHistory = [{ x: 0, y: 0 }];
const keys = {};
const pointer = { screenX: -999, screenY: -999, down: false, active: false };

let bgDust = [];
let landmarks = [];
let particles = [];
let floaters = [];
let shockwaves = []; // Visible ship upgrade / hull evolution rings!

let toastTimer = null;
let bigBangFlash = 0;
let harvestNoteCounter = 0;

function formatYears(yrs) {
  if (yrs < 1 / 365.25) return `${(yrs * 365.25 * 24).toFixed(1)} hrs`;
  if (yrs < 1) return `${(yrs * 365.25).toFixed(1)} days`;
  if (yrs < 1000) return `${yrs.toFixed(1)} yrs`;
  if (yrs < 1e6) return `${(yrs / 1e3).toFixed(2)}K yrs`;
  if (yrs < 1e9) return `${(yrs / 1e6).toFixed(2)}M yrs`;
  if (yrs < 1e12) return `${(yrs / 1e9).toFixed(2)}B yrs`;
  return `${yrs.toExponential(2)} yrs`;
}

function formatSci(num, unit = '') {
  if (num === 0) return `0${unit ? ' ' + unit : ''}`;
  if (num < 1e4) return `${num.toLocaleString('en-US', { maximumFractionDigits: 1 })}${unit ? ' ' + unit : ''}`;
  if (num < 1e6) return `${(num / 1e3).toFixed(2)}K${unit ? ' ' + unit : ''}`;
  if (num < 1e9) return `${(num / 1e6).toFixed(2)}M${unit ? ' ' + unit : ''}`;
  return `${num.toExponential(2)}${unit ? ' ' + unit : ''}`;
}

function triggerShipUpgradeFX(label, color = '#fde68a') {
  upgradeGlowPulse = 1.0;
  shockwaves.push({ x: ship.x, y: ship.y, r: 18, maxR: 220, life: 1.15, color });
  shockwaves.push({ x: ship.x, y: ship.y, r: 8, maxR: 145, life: 1.0, color: '#7dd3fc' });
  shockwaves.push({ x: ship.x, y: ship.y, r: 4, maxR: 88, life: 0.9, color: '#ffffff' });
  spawnStardustBurst(ship.x, ship.y, color, 44);
  floaters.push({ x: ship.x, y: ship.y - 30, text: label, color, life: 2.4 });
}

function spawnLandmarks() {
  // Spread ALL 40 Codex entries as physical, discoverable landmarks across 5 expanding cosmic rings
  // so every narration is earned by flying through the universe (8 landmarks per Act ring).
  const ringRadii = {
    1: [580, 3200],     // Wide Orion Spur & nearby stars/nebulae (uncluttered start)
    2: [3700, 7600],    // Milky Way Spiral Arms & Galactic Core
    3: [8400, 14200],   // Local Group & Neighboring Galaxies
    4: [15400, 22600],  // Superclusters & Cosmic Web Filaments
    5: [24000, 34000]   // Deep Cosmic Dawn & Observable Horizon
  };
  const actCounters = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  landmarks = CODEX_ENTRIES.map((entry, idx) => {
    const act = entry.act || 1;
    const slot = actCounters[act] || 0;
    actCounters[act] = slot + 1;
    const [rMin, rMax] = ringRadii[act] || [580, 3200];
    const frac = slot / 7;
    const radius = rMin + (rMax - rMin) * frac;
    // Golden-angle spiral distribution so every landmark feels like an intentional voyage
    const angle = (slot * 2.399963) + (act * 1.18) - 0.4;
    const x = Math.round(Math.cos(angle) * radius);
    const y = Math.round(Math.sin(angle) * radius);
    return { entry, x, y, r: 28, inspectedCooldown: 0 };
  });
}

function initCosmos() {
  bgDust = [];
  for (let i = 0; i < 165; i++) {
    bgDust.push({
      x: (Math.random() - 0.5) * 2600,
      y: (Math.random() - 0.5) * 2600,
      r: 0.6 + Math.random() * 1.35,
      parallax: 0.08 + Math.random() * 0.24,
      twinkle: Math.random() * Math.PI * 2
    });
  }
  spawnLandmarks();
}

function resizeCanvas() {
  width = window.innerWidth || 900;
  height = window.innerHeight || 600;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (mapOpen) renderStarMap();
}

function toggleSettings(force = null) {
  settingsOpen = force !== null ? force : !settingsOpen;
  document.getElementById('settingsPopover').classList.toggle('open', settingsOpen);
  document.getElementById('settingsBtn').classList.toggle('active-tab-pill', settingsOpen);
  if (settingsOpen) closeDrawer();
  if (typeof syncMobileControlsVisibility === 'function') syncMobileControlsVisibility();
}

function openDrawer(tab) {
  activeTab = tab;
  drawerOpen = true;
  toggleSettings(false);
  document.getElementById('sideDrawer').classList.add('open');
  if (typeof syncMobileControlsVisibility === 'function') syncMobileControlsVisibility();
  syncTabButtons();
  renderSidePanel();
}

function closeDrawer() {
  drawerOpen = false;
  document.getElementById('sideDrawer').classList.remove('open');
  if (typeof syncMobileControlsVisibility === 'function') syncMobileControlsVisibility();
  syncTabButtons();
}

function toggleMap(forceState = null) {
  mapOpen = forceState !== null ? forceState : !mapOpen;
  document.getElementById('mapOverlay').classList.toggle('open', mapOpen);
  if (typeof syncMobileControlsVisibility === 'function') syncMobileControlsVisibility();
  if (mapOpen) {
    closeDrawer();
    toggleSettings(false);
    renderStarMap();
  }
}

function syncTabButtons() {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active-tab-pill', b.dataset.tab === activeTab);
  });
  document.getElementById('openUpgradesBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'upgrades');
  document.getElementById('openPhysicsBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'physics');
  document.getElementById('openCodexBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'codex');
}

function checkCurrentSectorCleared(wx, wy) {
  const { sx, sy } = getSectorCoords(wx, wy);
  const st = getSectorStats(sx, sy, state.collectedStarIds);
  if (st.cleared && !clearedSectors.has(st.id)) {
    clearedSectors.add(st.id);
    const newlyAwarded = state.recordSectorCleared(st.id);
    if (newlyAwarded) {
      shockwaves.push({ x: ship.x, y: ship.y, r: 20, maxR: 280, life: 1.25, color: '#34d399' });
      floaters.push({ x: ship.x, y: ship.y - 34, text: `✓ Sector ${st.code} Cleared! +5% Permanent Yield`, color: '#6ee7b7', life: 2.5 });
    }
    const el = document.getElementById('regionTransition');
    document.getElementById('rtEyebrow').textContent = 'SECTOR 100% CLEARED';
    document.getElementById('rtName').textContent = `✓ Sector ${st.code}`;
    document.getElementById('rtNote').textContent = `All ${st.total} cosmic bodies harvested in this sector (${clearedSectors.size} sectors cleared).`;
    el.classList.add('show');
    audio.playDiscovery();
    if (regionBannerTimer) clearTimeout(regionBannerTimer);
    regionBannerTimer = setTimeout(() => el.classList.remove('show'), 4500);
  }
}

function showRegionTransition(region) {
  const el = document.getElementById('regionTransition');
  document.getElementById('rtEyebrow').textContent = region.parent;
  document.getElementById('rtName').textContent = region.name;
  document.getElementById('rtNote').textContent = region.note;
  el.classList.add('show');
  if (regionBannerTimer) clearTimeout(regionBannerTimer);
  regionBannerTimer = setTimeout(() => el.classList.remove('show'), 5200);
}

function showModal(title, bodyHtml, buttons, photoUrl = null) {
  const backdrop = document.getElementById('modalBackdrop');
  const photoEl = document.getElementById('modalPhoto');
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  if (photoUrl) {
    photoEl.src = photoUrl;
    photoEl.style.display = 'block';
  } else {
    photoEl.style.display = 'none';
  }
  const actions = document.getElementById('modalActions');
  actions.innerHTML = '';
  buttons.forEach((b) => {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    if (b.cls) btn.className = b.cls;
    btn.addEventListener('click', () => {
      if (!b.keepOpen) backdrop.classList.remove('open');
      if (b.onClick) b.onClick();
    });
    actions.appendChild(btn);
  });
  backdrop.classList.add('open');
}

function buildEntryNarration(entry) {
  const hist = entry.history ? ` ${entry.history}` : '';
  return `${entry.name}. ${entry.category}, ${entry.distance}. ${entry.fact}${hist}`;
}

function openTelescopeObservation(entry, fromWorld = false) {
  const photoUrl = TELESCOPE_IMAGES[entry.photoKey] || TELESCOPE_IMAGES.backdrop;
  const narration = buildEntryNarration(entry);
  if (fromWorld && audio.voiceEnabled && state.shouldAutoNarrate(entry.id)) {
    audio.speak(narration, false, false);
  }
  const histBlock = entry.history ? `<br><br><b>History &amp; Lore:</b> ${entry.history}` : '';
  const srcBlock = entry.sourceUrl
    ? `<br><br><a class="source-link" href="${entry.sourceUrl}" target="_blank" rel="noopener noreferrer">Source: ${entry.sourceName || 'Verified Astronomy Reference'} ↗</a>`
    : '';
  showModal(
    `${entry.name} — Telescope Observation`,
    `<b>${entry.category}</b> • ${entry.distance}<br><br>${entry.fact}${histBlock}${srcBlock}`,
    [
      { label: 'Listen', keepOpen: true, onClick: () => audio.speak(narration, true, true) },
      { label: fromWorld ? 'Continue Drifting' : 'Close', cls: 'primary' }
    ],
    photoUrl
  );
}

function showDiscoveryToast(entry, durationMs = 3500, isLandmarkPass = false) {
  lastToastEntry = entry;
  const toast = document.getElementById('discoveryToast');
  document.getElementById('toastEyebrow').textContent = isLandmarkPass
    ? `Codex Point Passed • ${entry.category} (Click Read within 3.5s)`
    : `Cosmic Discovery • ${entry.category} (${entry.distance})`;
  document.getElementById('toastTitle').textContent = entry.name;
  document.getElementById('toastFact').textContent = entry.fact;
  toast.classList.add('show');
  audio.playDiscovery();
  if (audio.voiceEnabled && gameEntered && state.shouldAutoNarrate(entry.id)) {
    audio.playNarration(CODEX_AUDIO[entry.audioKey || entry.id], false, false);
  }
  const fill = document.getElementById('toastTimerFill');
  if (fill) {
    fill.style.transition = 'none';
    fill.style.transform = 'scaleX(1)';
    void fill.offsetWidth;
    fill.style.transition = `transform ${durationMs}ms linear`;
    fill.style.transform = 'scaleX(0)';
  }
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, durationMs);
}

function spawnStardustBurst(wx, wy, color, count = 9) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 24 + Math.random() * 72;
    particles.push({
      x: wx, y: wy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 1.2 + Math.random() * 2.1,
      color,
      life: 0.65 + Math.random() * 0.5
    });
  }
}

function checkFreeSectionModal() {
  if (!state.fullUniverseUnlocked && state.lifetimeStars.gte(1000) && !state.freeCapReachedNotified) {
    state.freeCapReachedNotified = true;
    showModal(
      'Orion Spur Complete — 1,000 M☉ Gathered',
      'You completed the peaceful ~25-minute free Act 1 arc in the Orion Spur and lit up your first Dyson Harvester. On Steam and Mobile, the camera zooms out here to reveal the <b>Milky Way (10<sup>11</sup> M☉)</b>.<br><br>Unlock the full cosmos below to continue drifting across spiral arms, black holes, and voids toward 7.5 × 10<sup>22</sup> M☉.',
      [
        { label: 'Keep Drifting in Act 1' },
        {
          label: 'Unlock Full Universe (Playtest)',
          cls: 'gold',
          onClick: () => {
            state.fullUniverseUnlocked = true;
            audio.playDiscovery();
            if (drawerOpen) renderSidePanel();
          }
        }
      ],
      TELESCOPE_IMAGES.andromeda
    );
  }
}

function downloadJsonSave(entry) {
  const safeName = (entry.saveName || 'star-collector-save').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();
  const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderSidePanel() {
  const body = document.getElementById('tabBody');
  document.getElementById('codexCount').textContent = state.discoveredIds.length;
  body.innerHTML = '';

  if (activeTab === 'upgrades') {
    // Live Vessel Stats Card so every speed/pull/hull upgrade is visibly reflected!
    const stats = state.getShipStats();
    const vesselCard = document.createElement('div');
    vesselCard.className = 'card';
    vesselCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Active Vessel: ${stats.hull.name}</div>
        <span class="badge-lvl">Thrusters Lv ${stats.thrusterLvl}</span>
      </div>
      <div class="stat-grid">
        <div class="stat-cell">
          <div class="stat-k">Cruise Speed</div>
          <div class="stat-v green">${Math.round(stats.maxSpeed)} u/s (${Math.round(stats.lyPerSecond).toLocaleString()} ly/s)</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Void Cruise</div>
          <div class="stat-v">${Math.round(stats.voidSpeed)} u/s (+25% in voids)</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Gravity Pull Radius</div>
          <div class="stat-v gold">${Math.round(stats.pullRadius)} px</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Cumulative Harvest (${stats.mastery.formsCount} Forms)</div>
          <div class="stat-v">×${stats.harvestMult.toFixed(2)} Mass</div>
        </div>
      </div>
    `;
    body.appendChild(vesselCard);

    // Automation Suite Card — Auto-Pilot & Auto-Buy strictly available Post-Purchase (Full Game + Mass Unlock)
    const droneCount = Math.min(24, state.getUpgradeLevel('solar_probe') + state.getUpgradeLevel('dyson_harvester') * 2 + state.getUpgradeLevel('von_neumann') * 2);
    const fullUnlocked = state.fullUniverseUnlocked;
    const canBuyAP = fullUnlocked && !state.autoPilotUnlocked && state.stars.gte(BigNum.from('2.5e3'));
    const canBuyAB = fullUnlocked && !state.autoBuyUnlocked && state.stars.gte(BigNum.from('2.5e4'));
    const apLabel = !fullUnlocked
      ? '🔒 Auto-Pilot (Post-Purchase)'
      : (state.autoPilotUnlocked
          ? (state.autoPilotEnabled ? '✦ Auto-Pilot: ON' : 'Auto-Pilot: OFF')
          : 'Buy Auto-Pilot • 2.5K M☉');
    const abLabel = !fullUnlocked
      ? '🔒 Auto-Buy (Post-Purchase)'
      : (state.autoBuyUnlocked
          ? (state.autoBuyEnabled ? '⚡ Auto-Buy: ON' : 'Auto-Buy: OFF')
          : 'Buy Auto-Buy • 25K M☉');
    const autoCard = document.createElement('div');
    autoCard.className = 'card';
    autoCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Automation Suite</div>
        <span class="badge-lvl">${droneCount} ${state.getPilotFishTier().name} (T${state.getPilotFishTier().tier})</span>
      </div>
      <div class="card-sub">${fullUnlocked
        ? 'Unlock & toggle Auto-Pilot and Auto-Buy modules (mirrors active play up to 100% until Infinite Mode).'
        : 'Auto-Pilot & Auto-Buy unlock post-purchase in the Full Universe (Act 2+).'}</div>
      <div class="auto-toggle-row">
        <button id="toggleAutoPilotBtn" class="${state.autoPilotUnlocked && state.autoPilotEnabled ? 'auto-on' : (canBuyAP ? 'primary' : '')}" ${(!fullUnlocked || (!state.autoPilotUnlocked && !canBuyAP)) ? 'disabled' : ''}>
          ${apLabel}
        </button>
        <button id="toggleAutoBuyBtn" class="${state.autoBuyUnlocked && state.autoBuyEnabled ? 'auto-on' : (canBuyAB ? 'primary' : '')}" ${(!fullUnlocked || (!state.autoBuyUnlocked && !canBuyAB)) ? 'disabled' : ''}>
          ${abLabel}
        </button>
      </div>
      <div class="section-label" style="margin-top:8px;">Collector Fleet Focus</div>
      <select id="drawerCollectorFocus" class="voice-select">
        <option value="escort" ${state.collectorFocusMode === 'escort' ? 'selected' : ''}>Escort My Ship</option>
        <option value="nearest_sector" ${state.collectorFocusMode === 'nearest_sector' ? 'selected' : ''}>Nearest Uncleared Sector</option>
        <option value="waypoints" ${state.collectorFocusMode === 'waypoints' ? 'selected' : ''}>Follow Waypoint Route</option>
        <option value="custom_zone" ${state.collectorFocusMode === 'custom_zone' ? 'selected' : ''}>Pinned Map Focus Zone (${state.collectorFocusTarget?.label || 'Custom'})</option>
      </select>
    `;
    autoCard.querySelector('#toggleAutoPilotBtn').addEventListener('click', () => {
      audio.unlock();
      if (!state.fullUniverseUnlocked) return;
      if (!state.autoPilotUnlocked) {
        if (state.unlockAutoPilot()) {
          audio.playUpgrade();
          triggerShipUpgradeFX('✦ Auto-Pilot Unlocked', '#a7f3d0');
        }
      } else {
        state.autoPilotEnabled = !state.autoPilotEnabled;
        state.save();
      }
      renderSidePanel();
      updateHUD();
    });
    autoCard.querySelector('#toggleAutoBuyBtn').addEventListener('click', () => {
      audio.unlock();
      if (!state.fullUniverseUnlocked) return;
      if (!state.autoBuyUnlocked) {
        if (state.unlockAutoBuy()) {
          audio.playUpgrade();
          triggerShipUpgradeFX('⚡ Auto-Buy Unlocked', '#a7f3d0');
        }
      } else {
        state.autoBuyEnabled = !state.autoBuyEnabled;
        state.save();
      }
      renderSidePanel();
      updateHUD();
    });
    autoCard.querySelector('#drawerCollectorFocus')?.addEventListener('change', (e) => {
      state.collectorFocusMode = e.target.value;
      const mapSel = document.getElementById('mapCollectorFocus');
      if (mapSel) mapSel.value = state.collectorFocusMode;
      state.save();
      if (mapOpen) renderStarMap();
    });
    body.appendChild(autoCard);

    const shipLbl = document.createElement('div');
    shipLbl.className = 'section-label';
    shipLbl.textContent = 'Vessel Hull Shapes (Visible Transformation)';
    body.appendChild(shipLbl);

    const hullActCap = state.getCurrentAct().id + (state.fullUniverseUnlocked ? 1 : 0);
    SHIP_HULLS.filter((h) => (h.act || 1) <= hullActCap || state.unlockedShips.includes(h.id)).forEach((hull) => {
      const unlocked = state.unlockedShips.includes(hull.id);
      const equipped = state.activeShipId === hull.id;
      const cost = BigNum.from(hull.cost);
      const canBuy = !unlocked && state.stars.gte(cost);
      const spdPct = Math.round((hull.speedMult - 1) * 100);
      const pullPct = Math.round((hull.pullMult - 1) * 100);
      const harvPct = Math.round((hull.harvestMult - 1) * 100);
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-row">
          <div class="card-title">${hull.name}</div>
          <span class="badge-lvl ${equipped ? 'badge-done' : ''}">${equipped ? 'EQUIPPED' : (unlocked ? 'OWNED' : `${cost.format()} M☉`)}</span>
        </div>
        <div class="card-sub">${hull.desc}</div>
        <div class="delta-chips">
          <span class="delta-chip">Speed +${spdPct}%</span>
          <span class="delta-chip">Pull +${pullPct}%</span>
          <span class="delta-chip">Harvest +${harvPct}%</span>
        </div>
        <div class="card-row">
          <span class="card-sub">Retains all prior forms' bonuses</span>
          <button class="${equipped ? 'gold' : (unlocked || canBuy ? 'primary' : '')}" ${(!unlocked && !canBuy) || equipped ? 'disabled' : ''}>
            ${equipped ? 'Active Form' : (unlocked ? 'Equip Form' : `Evolve • ${cost.format()} M☉`)}
          </button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        audio.unlock();
        const res = state.unlockOrEquipShip(hull.id);
        if (res.ok) {
          audio.playUpgrade();
          const s = state.getShipStats();
          if (res.evolved) {
            startEvolutionAnimation(res.prevHullId, hull);
          } else {
            triggerShipUpgradeFX(`✦ ${hull.name} • ${Math.round(s.maxSpeed)} u/s`, '#fde68a');
          }
          renderSidePanel();
        }
      });
      body.appendChild(card);
    });

    const upgLbl = document.createElement('div');
    upgLbl.className = 'section-label';
    upgLbl.textContent = 'Ship Systems & Cosmic Harvesters';
    body.appendChild(upgLbl);

    const currentAct = state.getCurrentAct().id;
    const visibleUpgrades = UPGRADES.filter((u) => u.act <= currentAct + (state.fullUniverseUnlocked ? 1 : 0));
    visibleUpgrades.forEach((u) => {
      const lvl = state.getUpgradeLevel(u.id);
      const cost = state.getUpgradeCost(u);
      const lockedByDemo = u.act > 1 && !state.fullUniverseUnlocked;
      const canBuy = !lockedByDemo && lvl < u.maxLevel && state.stars.gte(cost);
      let statNote = `Act ${u.act} • ${u.kind === 'auto' ? `Collector Mirror (${Math.round(state.getAutomationMirrorRatio() * 100)}% of Active)` : 'Active Harvest Scale'}`;
      if (u.id === 'warp_thrusters') {
        const nextSpd = Math.round(260 * stats.hull.speedMult * (1 + (lvl + 1) * 0.14));
        statNote = `Next Speed: ${nextSpd} u/s (+14%)`;
      } else if (u.id === 'sweep_lens') {
        const nextPull = Math.round((92 + (lvl + 1) * 8) * stats.hull.pullMult);
        statNote = `Next Pull Radius: ${nextPull} px (+45% harvest)`;
      }
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-row">
          <div class="card-title">${u.name}</div>
          <span class="badge-lvl">Lv ${lvl}/${u.maxLevel}</span>
        </div>
        <div class="card-sub">${u.desc}</div>
        <div class="card-row">
          <span class="card-sub">${statNote}</span>
          <button class="${canBuy ? 'primary' : ''}" ${canBuy ? '' : 'disabled'}>
            ${lockedByDemo ? 'Full Game' : (lvl >= u.maxLevel ? 'MAX' : `Buy • ${cost.format()} M☉`)}
          </button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        audio.unlock();
        if (state.buyUpgrade(u.id)) {
          audio.playUpgrade();
          const newStats = state.getShipStats();
          if (u.id === 'warp_thrusters') {
            triggerShipUpgradeFX(`⚡ Speed ↑ ${Math.round(newStats.maxSpeed)} u/s`, '#7dd3fc');
          } else if (u.id === 'sweep_lens') {
            triggerShipUpgradeFX(`✦ Pull Aura ↑ ${Math.round(newStats.pullRadius)} px`, '#fde68a');
          } else if (u.id === 'solar_probe' || u.id === 'dyson_harvester') {
            triggerShipUpgradeFX(`✦ +1 Orbiting Companion`, '#c4b5fd');
          }
          renderSidePanel();
        }
      });
      body.appendChild(card);
    });
  } else if (activeTab === 'physics') {
    const phys = state.getPhysicsTelemetry();
    const travelCard = document.createElement('div');
    travelCard.className = 'card';
    travelCard.innerHTML = `
      <div class="card-title">Relativistic Travel &amp; IRL Time Telemetry</div>
      <div class="card-sub">Your flight path translated into real astrophysical distances and how long humanity's fastest spacecraft would need to fly it.</div>
      <div class="stat-grid">
        <div class="stat-cell">
          <div class="stat-k">Distance Covered</div>
          <div class="stat-v gold">${formatSci(phys.distLy, 'ly')}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Metric Distance</div>
          <div class="stat-v">${formatSci(phys.distKm, 'km')}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Astronomical Units</div>
          <div class="stat-v">${formatSci(phys.distAu, 'AU')}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Time IRL @ Light Speed (c)</div>
          <div class="stat-v green">${formatYears(phys.lightTimeYears)}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Time IRL @ Voyager 1 (17 km/s)</div>
          <div class="stat-v">${formatYears(phys.voyagerYears)}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Time IRL @ Commercial Jet</div>
          <div class="stat-v">${formatYears(phys.jetYears)}</div>
        </div>
      </div>
      <div class="card-sub" style="margin-top:4px;">For perspective: NASA's Voyager 1 needed <b>49 years</b> of constant flight at 17 km/s to reach just <b>1 light-day</b> (25.9 billion km) from Earth.</div>
    `;
    body.appendChild(travelCard);

    const massCard = document.createElement('div');
    massCard.className = 'card';
    massCard.innerHTML = `
      <div class="card-title">Captured Mass in Real Physics Units</div>
      <div class="stat-grid">
        <div class="stat-cell">
          <div class="stat-k">Total Solar Masses</div>
          <div class="stat-v gold">${state.lifetimeStars.format()} M☉</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Mass in Kilograms</div>
          <div class="stat-v">${phys.massKg.format()} kg</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Equivalent Earths</div>
          <div class="stat-v green">${phys.equivEarths.format()} × Earth</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">Black Hole Horizon (r_s)</div>
          <div class="stat-v">${phys.schwarzschildKm.format()} km</div>
        </div>
      </div>
      <div class="card-sub" style="margin-top:4px;">If all mass you've gathered collapsed into a single black hole, its event horizon radius (2GM/c²) would span <b>${phys.schwarzschildKm.format()} km</b>.</div>
    `;
    body.appendChild(massCard);

    const msLbl = document.createElement('div');
    msLbl.className = 'section-label';
    msLbl.textContent = 'Cosmic Mass Comparison Milestones';
    body.appendChild(msLbl);

    MASS_MILESTONES.forEach((ms) => {
      const target = BigNum.from(ms.mass);
      const reached = state.lifetimeStars.gte(target);
      const pct = reached ? 100 : Math.min(99, (Math.max(0, state.lifetimeStars.log10()) / Math.max(0.01, target.log10())) * 100);
      const mCard = document.createElement('div');
      mCard.className = `card ${reached ? '' : 'codex-locked'}`;
      mCard.innerHTML = `
        <div class="card-row">
          <div class="card-title">${reached ? '✓ ' : ''}${ms.name}</div>
          <span class="badge-lvl ${reached ? 'badge-done' : ''}">${reached ? 'SURPASSED' : `${target.format()} M☉`}</span>
        </div>
        <div class="card-sub">${ms.comparison}</div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${reached ? 100 : Math.max(2, pct).toFixed(1)}%"></div></div>
        <a class="source-link" href="${ms.sourceUrl}" target="_blank" rel="noopener noreferrer">Reference Source ↗</a>
      `;
      body.appendChild(mCard);
    });

    const srcCard = document.createElement('div');
    srcCard.className = 'card';
    srcCard.innerHTML = `
      <div class="card-title">Verified Physics &amp; NASA Sources</div>
      <div style="display:flex;flex-direction:column;gap:5px;margin-top:2px;">
        ${PHYSICS_SOURCES.map((s) => `<a class="source-link" href="${s.url}" target="_blank" rel="noopener noreferrer">• ${s.name} ↗</a>`).join('')}
      </div>
    `;
    body.appendChild(srcCard);
  } else if (activeTab === 'prestige') {
    const dmGain = state.getPendingDarkMatter();
    const dmCard = document.createElement('div');
    dmCard.className = 'card';
    dmCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Supernova Collapse (Act 2)</div>
        <span class="badge-lvl">${state.darkMatter.format()} DM</span>
      </div>
      <div class="card-sub">Reset Acts 1–2 harvesters for Dark Matter (+50% all mass yield per DM). Requires 10K run M☉.</div>
      <div class="card-row">
        <span class="card-sub">Pending: +${dmGain.format()} Dark Matter</span>
        <button class="${dmGain.gte(1) ? 'primary' : ''}" ${dmGain.gte(1) ? '' : 'disabled'}>Collapse</button>
      </div>
    `;
    dmCard.querySelector('button').addEventListener('click', () => {
      if (state.triggerSupernova()) { audio.playDiscovery(); renderSidePanel(); }
    });
    body.appendChild(dmCard);

    const stGain = state.getPendingSpacetime();
    const stCard = document.createElement('div');
    stCard.className = 'card';
    stCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Singularity (Act 3)</div>
        <span class="badge-lvl">${state.spacetime.format()} ST</span>
      </div>
      <div class="card-sub">Reset mass &amp; Dark Matter for Spacetime Curvature (×4 scaling). Requires 100B run M☉.</div>
      <div class="card-row">
        <span class="card-sub">Pending: +${stGain.format()} Spacetime</span>
        <button class="${stGain.gte(1) ? 'primary' : ''}" ${stGain.gte(1) ? '' : 'disabled'}>Enter Singularity</button>
      </div>
    `;
    stCard.querySelector('button').addEventListener('click', () => {
      if (state.triggerSingularity()) { audio.playDiscovery(); renderSidePanel(); }
    });
    body.appendChild(stCard);

    const rule = COSMOLOGICAL_RULES[state.ruleIndex] || COSMOLOGICAL_RULES[0];
    const bbCard = document.createElement('div');
    bbCard.className = 'card';
    bbCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">The Big Bang • Universe #${state.universeCycle}</div>
        <span class="badge-lvl">${state.primordialConstants} Constants</span>
      </div>
      <div class="card-sub"><b>Active Rule:</b> ${rule.name} — ${rule.desc}</div>
      <div class="card-sub">Observable Universe Target: <b>${state.getUniverseTarget().format()} M☉</b></div>
      <div class="card-sub" style="margin-top:4px;color:${state.canTriggerBigBang() ? '#a7f3d0' : '#94a3b8'};">
        ${state.canTriggerBigBang()
          ? '✦ Full Observable Universe Collected! Open the Finale to enter Infinite Mode.'
          : '🔒 Locked until 100% of the Observable Universe (7.5 × 10²² M☉) has been gathered.'}
      </div>
    `;
    body.appendChild(bbCard);

    PRIMORDIAL_UPGRADES.forEach((p) => {
      const lvl = state.primordialLevels[p.id] || 0;
      const cost = Math.floor(p.baseCost * Math.pow(p.scale, lvl));
      const canBuy = state.primordialConstants >= cost;
      const pCard = document.createElement('div');
      pCard.className = 'card';
      pCard.innerHTML = `
        <div class="card-row">
          <div class="card-title">${p.name}</div>
          <span class="badge-lvl">Lv ${lvl}</span>
        </div>
        <div class="card-sub">${p.desc}</div>
        <div class="card-row">
          <span class="card-sub">Permanent across all cycles</span>
          <button class="${canBuy ? 'gold' : ''}" ${canBuy ? '' : 'disabled'}>${cost} Constants</button>
        </div>
      `;
      pCard.querySelector('button').addEventListener('click', () => {
        if (state.buyPrimordial(p.id)) { audio.playUpgrade(); renderSidePanel(); }
      });
      body.appendChild(pCard);
    });
  } else if (activeTab === 'codex') {
    CODEX_SETS.forEach((set) => {
      const entries = CODEX_ENTRIES.filter((e) => e.set === set.id);
      const foundCount = entries.filter((e) => state.discoveredIds.includes(e.id)).length;
      const complete = foundCount === entries.length;
      const header = document.createElement('div');
      header.className = 'card';
      header.innerHTML = `
        <div class="card-row">
          <div class="card-title">${set.name} (${foundCount}/${entries.length})</div>
          <span class="badge-lvl ${complete ? 'badge-done' : ''}">${complete ? 'ACTIVE' : 'Set Bonus'}</span>
        </div>
        <div class="card-sub">${set.bonusText}</div>
      `;
      body.appendChild(header);

      entries.forEach((entry) => {
        const unlocked = state.discoveredIds.includes(entry.id);
        const eCard = document.createElement('div');
        eCard.className = `card ${unlocked ? '' : 'codex-locked'}`;
        if (unlocked) {
          const photoUrl = TELESCOPE_IMAGES[entry.photoKey] || TELESCOPE_IMAGES.backdrop;
          eCard.innerHTML = `
            <div class="card-row">
              <div class="card-title">${entry.name}</div>
              <span class="card-sub">${entry.distance}</span>
            </div>
            <img class="codex-thumb" src="${photoUrl}" alt="${entry.name}" />
            <div class="card-sub"><b>${entry.category}:</b> ${entry.fact}</div>
            ${entry.history ? `<div class="history-box"><b>History &amp; Myth:</b> ${entry.history}</div>` : ''}
            ${entry.sourceUrl ? `<a class="source-link" href="${entry.sourceUrl}" target="_blank" rel="noopener noreferrer">Source: ${entry.sourceName || 'Astronomy Reference'} ↗</a>` : ''}
            <div class="card-row">
              <button class="inspect-btn">High-Res Photo</button>
              <button class="listen-btn">Listen</button>
            </div>
          `;
          eCard.querySelector('.codex-thumb').addEventListener('click', () => openTelescopeObservation(entry, false));
          eCard.querySelector('.inspect-btn').addEventListener('click', () => openTelescopeObservation(entry, false));
          eCard.querySelector('.listen-btn').addEventListener('click', () => {
            audio.playNarration(CODEX_AUDIO[entry.audioKey || entry.id], true, true);
          });
        } else {
          eCard.innerHTML = `
            <div class="card-row"><div class="card-title">??? (Undiscovered)</div><span class="card-sub">Act ${entry.act}</span></div>
            <div class="card-sub">Gather ${entry.unlockMass} M☉ to unlock science, discovery history, source link &amp; telescope photo.</div>
          `;
        }
        body.appendChild(eCard);
      });
    });
  } else if (activeTab === 'saves') {
    const createCard = document.createElement('div');
    createCard.className = 'card';
    createCard.innerHTML = `
      <div class="card-title">Save Current Journey</div>
      <div class="card-sub">Name your save file to store it locally or export as a portable .json file.</div>
      <input class="save-input" id="saveNameInput" type="text" placeholder="e.g. Orion Drift, Perseus Voyage..." value="${state.saveName || ''}" />
      <div class="card-row">
        <button class="primary" id="saveSlotBtn">Save Named Slot</button>
        <button id="exportCurrentBtn">Download .json</button>
        <button id="importFileBtn">Import .json</button>
      </div>
    `;
    createCard.querySelector('#saveSlotBtn').addEventListener('click', () => {
      const val = createCard.querySelector('#saveNameInput').value;
      state.saveNamedSlot(val);
      audio.playUpgrade();
      renderSidePanel();
    });
    createCard.querySelector('#exportCurrentBtn').addEventListener('click', () => {
      const val = createCard.querySelector('#saveNameInput').value;
      const entry = state.saveNamedSlot(val);
      downloadJsonSave(entry);
    });
    createCard.querySelector('#importFileBtn').addEventListener('click', () => {
      document.getElementById('importFileInput').click();
    });
    body.appendChild(createCard);

    const slots = state.listNamedSaves();
    if (slots.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.innerHTML = `<div class="card-sub">No named save files yet. Give your journey a name above to create one.</div>`;
      body.appendChild(empty);
    } else {
      slots.forEach((slot) => {
        const dtStr = new Date(slot.lastSaveTimestamp || Date.now()).toLocaleString();
        const sCard = document.createElement('div');
        sCard.className = 'card';
        sCard.innerHTML = `
          <div class="card-row">
            <div class="card-title">${slot.saveName}</div>
            <span class="badge-lvl">Cycle #${slot.universeCycle || 1}</span>
          </div>
          <div class="card-sub">${BigNum.from(slot.stars).format()} M☉ • ${(slot.collectedStarIds || []).length} cleared • ${dtStr}</div>
          <div class="card-row">
            <button class="primary load-slot-btn">Load</button>
            <button class="dl-slot-btn">Export .json</button>
            <button class="del-slot-btn">Delete</button>
          </div>
        `;
        sCard.querySelector('.load-slot-btn').addEventListener('click', () => {
          state.loadNamedSlot(slot.saveName);
          enterCosmosNow();
          renderSidePanel();
          updateHUD();
        });
        sCard.querySelector('.dl-slot-btn').addEventListener('click', () => downloadJsonSave(slot));
        sCard.querySelector('.del-slot-btn').addEventListener('click', () => {
          state.deleteNamedSlot(slot.saveName);
          renderSidePanel();
        });
        body.appendChild(sCard);
      });
    }

    const resetCard = document.createElement('div');
    resetCard.className = 'card';
    resetCard.innerHTML = `
      <div class="card-row">
        <div class="card-sub">Start over from 0 M☉ (keeps named saves).</div>
        <button id="drawerResetBtn">Reset Active Run</button>
      </div>
    `;
    resetCard.querySelector('#drawerResetBtn').addEventListener('click', () => {
      showModal('Reset Active Run?', 'This clears your current autosave and restores uncollected stars, nebular gas & black holes from 0 M☉.', [
        { label: 'Cancel' },
        {
          label: 'Reset Run',
          cls: 'gold',
          onClick: () => {
            clearLiveSession(); state.resetAll(true);
            ship.x = 0; ship.y = 0; cam.x = 0; cam.y = 0;
            mapHistory.length = 0;
            mapHistory.push({ x: 0, y: 0 });
            renderSidePanel();
            updateHUD();
          }
        }
      ]);
    });
    body.appendChild(resetCard);
  }
}

function getEffectiveMapScale(mw, mh) {
  if (mapCustomScale) return mapCustomScale;
  const minDim = Math.min(mw, mh);
  if (mapZoomMode === 'local') return minDim / 1700;
  if (mapZoomMode === 'galaxy') return minDim / 5200;
  return minDim / 10800;
}

function renderStarMap() {
  if (!mapCanvas) return;
  const wrap = mapCanvas.parentElement;
  const mw = wrap.clientWidth || 580;
  const mh = wrap.clientHeight || 540;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  mapCanvas.width = Math.floor(mw * dpr);
  mapCanvas.height = Math.floor(mh * dpr);
  mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  mapCtx.fillStyle = '#030612';
  mapCtx.fillRect(0, 0, mw, mh);

  const cx = mw / 2;
  const cy = mh / 2;
  const scale = getEffectiveMapScale(mw, mh);
  const worldToMap = (wx, wy) => ({
    x: cx + (wx - ship.x) * scale,
    y: cy + (wy - ship.y) * scale
  });

  // Soft logarithmic spiral arm ribbons
  mapCtx.save();
  for (let arm = 0; arm < 2; arm++) {
    mapCtx.strokeStyle = arm === 0 ? 'rgba(125, 211, 252, 0.038)' : 'rgba(196, 181, 253, 0.035)';
    mapCtx.lineWidth = Math.max(8, 220 * scale);
    mapCtx.lineCap = 'round';
    mapCtx.beginPath();
    for (let step = 0; step <= 60; step++) {
      const r = 240 + (step / 60) * 2180;
      const logR = Math.log(r / 220);
      const theta = (3.35 * logR) / 2 + arm * Math.PI;
      const pt = worldToMap(Math.cos(theta) * r, Math.sin(theta) * r);
      if (step === 0) mapCtx.moveTo(pt.x, pt.y);
      else mapCtx.lineTo(pt.x, pt.y);
    }
    mapCtx.stroke();
  }
  mapCtx.restore();

  const solPt = worldToMap(0, 0);
  const contours = [
    { r: 2450, label: 'Milky Way Rim → Intergalactic Void', color: 'rgba(125, 211, 252, 0.18)' },
    { r: 3650, label: 'Laniakea & Cosmic Web Filaments', color: 'rgba(52, 211, 153, 0.16)' }
  ];
  contours.forEach((c) => {
    const pxR = c.r * scale;
    mapCtx.strokeStyle = c.color;
    mapCtx.lineWidth = 1;
    mapCtx.setLineDash([5, 6]);
    mapCtx.beginPath();
    mapCtx.arc(solPt.x, solPt.y, pxR, 0, Math.PI * 2);
    mapCtx.stroke();
    mapCtx.setLineDash([]);
    if (pxR > 70 && pxR < 1600) {
      mapCtx.fillStyle = 'rgba(163, 182, 217, 0.55)';
      mapCtx.font = '600 10px Inter, sans-serif';
      mapCtx.textAlign = 'center';
      mapCtx.fillText(c.label, solPt.x, solPt.y - pxR + 14);
    }
  });

  const halfSpanX = (mw / 2) / scale + CELL_SIZE;
  const halfSpanY = (mh / 2) / scale + CELL_SIZE;
  const minGx = Math.floor((ship.x - halfSpanX) / CELL_SIZE);
  const maxGx = Math.floor((ship.x + halfSpanX) / CELL_SIZE);
  const minGy = Math.floor((ship.y - halfSpanY) / CELL_SIZE);
  const maxGy = Math.floor((ship.y + halfSpanY) / CELL_SIZE);
  const cellStep = (maxGx - minGx) > 40 ? 2 : 1;

  for (let gx = minGx; gx <= maxGx; gx += cellStep) {
    for (let gy = minGy; gy <= maxGy; gy += cellStep) {
      const objs = getObjectsInCell(gx, gy);

      for (const g of objs.gas) {
        if (state.collectedStarIds.has(g.id)) continue;
        const p = worldToMap(g.x, g.y);
        if (p.x < -30 || p.x > mw + 30 || p.y < -30 || p.y > mh + 30) continue;
        const gr = Math.max(4, g.r * scale);
        const grad = mapCtx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, gr);
        grad.addColorStop(0, g.inner);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        mapCtx.fillStyle = grad;
        mapCtx.beginPath();
        mapCtx.arc(p.x, p.y, gr, 0, Math.PI * 2);
        mapCtx.fill();
      }

      for (const s of objs.stars) {
        const p = worldToMap(s.x, s.y);
        if (p.x < -4 || p.x > mw + 4 || p.y < -4 || p.y > mh + 4) continue;
        if (state.collectedStarIds.has(s.id)) continue;
        const sr = Math.max(1.1, Math.min(3.4, s.r * scale * 2.2));
        mapCtx.fillStyle = s.core;
        mapCtx.beginPath();
        mapCtx.arc(p.x, p.y, sr, 0, Math.PI * 2);
        mapCtx.fill();
      }

      for (const bh of objs.blackHoles) {
        if (state.collectedStarIds.has(bh.id)) continue;
        const p = worldToMap(bh.x, bh.y);
        if (p.x < -12 || p.x > mw + 12 || p.y < -12 || p.y > mh + 12) continue;
        const br = Math.max(3, bh.r * scale * 1.4);
        mapCtx.strokeStyle = bh.supermassive ? '#fde68a' : '#fb923c';
        mapCtx.lineWidth = 1.6;
        mapCtx.beginPath();
        mapCtx.arc(p.x, p.y, br + 1.5, 0, Math.PI * 2);
        mapCtx.stroke();
        mapCtx.fillStyle = '#000';
        mapCtx.beginPath();
        mapCtx.arc(p.x, p.y, br * 0.75, 0, Math.PI * 2);
        mapCtx.fill();
      }
    }
  }

  if (solPt.x > -20 && solPt.x < mw + 20 && solPt.y > -20 && solPt.y < mh + 20) {
    mapCtx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
    mapCtx.lineWidth = 1.2;
    mapCtx.beginPath();
    mapCtx.arc(solPt.x, solPt.y, 5, 0, Math.PI * 2);
    mapCtx.stroke();
    mapCtx.fillStyle = 'rgba(253, 230, 138, 0.85)';
    mapCtx.font = '600 10px Inter, sans-serif';
    mapCtx.textAlign = 'left';
    mapCtx.fillText('Sol (Origin)', solPt.x + 8, solPt.y + 3);
  }

  landmarks.forEach((lm) => {
    const p = worldToMap(lm.x, lm.y);
    if (p.x < -20 || p.x > mw + 20 || p.y < -20 || p.y > mh + 20) return;
    const visited = state.discoveredIds.includes(lm.entry.id);
    if (visited) {
      mapCtx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      mapCtx.lineWidth = 1.2;
      mapCtx.beginPath();
      mapCtx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      mapCtx.stroke();
      mapCtx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      mapCtx.font = '500 9.5px Inter, sans-serif';
      mapCtx.textAlign = 'left';
      mapCtx.fillText(`✓ ${lm.entry.name}`, p.x + 6, p.y + 3);
    } else {
      mapCtx.fillStyle = '#fde68a';
      mapCtx.beginPath();
      mapCtx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      mapCtx.fill();
      mapCtx.fillStyle = '#fef3c7';
      mapCtx.font = '600 10px Inter, sans-serif';
      mapCtx.textAlign = 'left';
      mapCtx.fillText(lm.entry.name, p.x + 7, p.y + 3);
    }
  });

  if (mapHistory.length > 1) {
    mapCtx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    mapCtx.lineWidth = 1.6;
    mapCtx.setLineDash([3, 4]);
    mapCtx.beginPath();
    mapHistory.forEach((pt, idx) => {
      const mp = worldToMap(pt.x, pt.y);
      if (idx === 0) mapCtx.moveTo(mp.x, mp.y);
      else mapCtx.lineTo(mp.x, mp.y);
    });
    mapCtx.lineTo(cx, cy);
    mapCtx.stroke();
    mapCtx.setLineDash([]);
  }

  const vpW = width * scale;
  const vpH = height * scale;
  if (vpW > 18 && vpW < mw * 0.95) {
    mapCtx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    mapCtx.lineWidth = 1.1;
    mapCtx.setLineDash([4, 4]);
    mapCtx.strokeRect(cx - vpW / 2, cy - vpH / 2, vpW, vpH);
    mapCtx.setLineDash([]);
  }

  // Sector Grid & Live Clearance Progress Overlay on Star Map
  const secMinX = Math.floor((ship.x - halfSpanX) / SECTOR_SIZE);
  const secMaxX = Math.floor((ship.x + halfSpanX) / SECTOR_SIZE);
  const secMinY = Math.floor((ship.y - halfSpanY) / SECTOR_SIZE);
  const secMaxY = Math.floor((ship.y + halfSpanY) / SECTOR_SIZE);
  if ((secMaxX - secMinX) <= 10 && (secMaxY - secMinY) <= 10) {
    mapCtx.save();
    for (let sx = secMinX; sx <= secMaxX; sx++) {
      for (let sy = secMinY; sy <= secMaxY; sy++) {
        const tl = worldToMap(sx * SECTOR_SIZE, sy * SECTOR_SIZE);
        const sz = SECTOR_SIZE * scale;
        const st = getSectorStats(sx, sy, state.collectedStarIds);
        if (st.cleared) {
          clearedSectors.add(st.id);
          mapCtx.fillStyle = 'rgba(16, 185, 129, 0.085)';
          mapCtx.fillRect(tl.x, tl.y, sz, sz);
        }
        mapCtx.strokeStyle = st.cleared ? 'rgba(52, 211, 153, 0.28)' : 'rgba(148, 163, 184, 0.12)';
        mapCtx.lineWidth = 1;
        mapCtx.strokeRect(tl.x, tl.y, sz, sz);
        if (sz >= 62) {
          mapCtx.font = '600 9.5px Inter, sans-serif';
          mapCtx.textAlign = 'left';
          mapCtx.fillStyle = st.cleared ? 'rgba(110, 231, 183, 0.85)' : 'rgba(148, 163, 184, 0.62)';
          const tag = st.empty ? `${st.code} • Void` : (st.cleared ? `✓ ${st.code} (100%)` : `${st.code} • ${st.pct}%`);
          mapCtx.fillText(tag, tl.x + 6, tl.y + 13);
        }
      }
    }
    mapCtx.restore();
  }

  // Multi-Waypoint Flight Route Line & Numbered Beacons on Map
  if (waypoints.length) {
    mapCtx.save();
    mapCtx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
    mapCtx.lineWidth = 2;
    mapCtx.setLineDash([6, 5]);
    mapCtx.beginPath();
    mapCtx.moveTo(cx, cy);
    waypoints.forEach((w) => {
      const mp = worldToMap(w.x, w.y);
      mapCtx.lineTo(mp.x, mp.y);
    });
    mapCtx.stroke();
    mapCtx.setLineDash([]);

    waypoints.forEach((w, idx) => {
      const wp = worldToMap(w.x, w.y);
      const wg = mapCtx.createRadialGradient(wp.x, wp.y, 2, wp.x, wp.y, idx === 0 ? 34 : 20);
      wg.addColorStop(0, idx === 0 ? 'rgba(253, 230, 138, 0.45)' : 'rgba(125, 211, 252, 0.30)');
      wg.addColorStop(1, 'rgba(125, 211, 252, 0)');
      mapCtx.fillStyle = wg;
      mapCtx.beginPath();
      mapCtx.arc(wp.x, wp.y, idx === 0 ? 34 : 20, 0, Math.PI * 2);
      mapCtx.fill();

      mapCtx.strokeStyle = idx === 0 ? '#fde68a' : '#7dd3fc';
      mapCtx.lineWidth = 1.6;
      mapCtx.beginPath();
      mapCtx.arc(wp.x, wp.y, 7.5, 0, Math.PI * 2);
      mapCtx.stroke();
      mapCtx.fillStyle = idx === 0 ? '#fde68a' : '#bae6fd';
      mapCtx.font = '700 10px Inter, sans-serif';
      mapCtx.textAlign = 'center';
      mapCtx.fillText(`${idx + 1}`, wp.x, wp.y + 3.5);
    });
    mapCtx.restore();
  }

  // Live Non-Controlled Collector Fleet & Collector Focus Zone on Star Map
  const cFocus = getCollectorFocusAnchor();
  if (state.collectorFocusMode !== 'escort') {
    const fp = worldToMap(cFocus.x, cFocus.y);
    const fPulse = 1 + 0.14 * Math.sin(performance.now() * 0.0045);
    mapCtx.save();
    mapCtx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
    mapCtx.lineWidth = 1.8;
    mapCtx.setLineDash([5, 4]);
    mapCtx.beginPath();
    mapCtx.arc(fp.x, fp.y, 18 * fPulse, 0, Math.PI * 2);
    mapCtx.stroke();
    mapCtx.setLineDash([]);
    mapCtx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    mapCtx.beginPath();
    mapCtx.arc(fp.x, fp.y, 18 * fPulse, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.fillStyle = '#6ee7b7';
    mapCtx.font = '700 9.5px Inter, sans-serif';
    mapCtx.textAlign = 'center';
    mapCtx.fillText(`COLLECTORS: ${cFocus.label || 'Focus Zone'}`, fp.x, fp.y - 22);
    mapCtx.restore();
  }

  if (droneFleet.length) {
    mapCtx.save();
    for (let i = 0; i < droneFleet.length; i++) {
      const d = droneFleet[i];
      const dp = worldToMap(d.x, d.y);
      if (d.trail.length > 1) {
        mapCtx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
        mapCtx.lineWidth = 1;
        mapCtx.beginPath();
        d.trail.forEach((pt, idx) => {
          const tp = worldToMap(pt.x, pt.y);
          if (idx === 0) mapCtx.moveTo(tp.x, tp.y);
          else mapCtx.lineTo(tp.x, tp.y);
        });
        mapCtx.stroke();
      }
      mapCtx.save();
      mapCtx.translate(dp.x, dp.y);
      mapCtx.rotate(d.angle);
      mapCtx.fillStyle = i % 2 === 0 ? '#34d399' : '#fde68a';
      mapCtx.beginPath();
      mapCtx.moveTo(4.2, 0); mapCtx.lineTo(-2.8, -2.2); mapCtx.lineTo(-1.4, 0); mapCtx.lineTo(-2.8, 2.2);
      mapCtx.closePath();
      mapCtx.fill();
      mapCtx.restore();
    }
    mapCtx.restore();
  }

  // Pulsing "YOU ARE HERE" Ship Beacon
  const pulse = 1 + 0.22 * Math.sin(performance.now() * 0.005);
  mapCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  mapCtx.lineWidth = 1.8;
  mapCtx.beginPath();
  mapCtx.arc(cx, cy, 13 * pulse, 0, Math.PI * 2);
  mapCtx.stroke();

  mapCtx.save();
  mapCtx.translate(cx, cy);
  mapCtx.rotate(ship.angle);
  mapCtx.fillStyle = '#38bdf8';
  mapCtx.strokeStyle = '#ffffff';
  mapCtx.lineWidth = 1.4;
  mapCtx.beginPath();
  mapCtx.moveTo(9, 0);
  mapCtx.lineTo(-6, -5.5);
  mapCtx.lineTo(-3, 0);
  mapCtx.lineTo(-6, 5.5);
  mapCtx.closePath();
  mapCtx.fill();
  mapCtx.stroke();
  mapCtx.restore();

  mapCtx.fillStyle = 'rgba(8, 15, 32, 0.88)';
  mapCtx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  mapCtx.lineWidth = 1;
  const tagW = 86, tagH = 18;
  mapCtx.beginPath();
  mapCtx.roundRect(cx - tagW / 2, cy - 34, tagW, tagH, 9);
  mapCtx.fill();
  mapCtx.stroke();
  mapCtx.fillStyle = '#e0f2fe';
  mapCtx.font = '700 9.5px Inter, sans-serif';
  mapCtx.textAlign = 'center';
  mapCtx.fillText('YOU ARE HERE', cx, cy - 22);

  document.getElementById('mapSummaryStats').textContent =
    `${clearedSectors.size} sectors cleared • ${state.physicalStarsCount} stars • ${state.gasCloudsCount} gas • ${state.blackHolesCount} black holes`;
  const pct = !state.fullUniverseUnlocked
    ? Math.min(100, (state.lifetimeStars.toNumber() / 1000) * 100)
    : Math.min(100, (Math.max(0, state.lifetimeStars.log10()) / state.getUniverseTarget().log10()) * 100);
  document.getElementById('mapUniverseBar').style.width = `${pct.toFixed(1)}%`;

  const list = document.getElementById('mapRegionList');
  list.innerHTML = '';
  COSMIC_REGIONS.forEach((reg) => {
    const cleared = state.regionCounts[reg.id] || 0;
    const isHere = reg.id === currentRegionId;
    const item = document.createElement('div');
    item.className = 'card';
    item.innerHTML = `
      <div class="card-row">
        <div class="card-title">${isHere ? '📍 ' : ''}${reg.name}</div>
        <span class="badge-lvl">${cleared} cleared</span>
      </div>
      <div class="card-sub">${reg.parent} — ${reg.note}</div>
    `;
    list.appendChild(item);
  });
}

function executeBigBangTransition() {
  if (!state.triggerBigBang()) return;
  bigBangFlash = 1.0;
  audio.playBigBang();
  updateHUD();
  saveLiveSession();
  const rule = COSMOLOGICAL_RULES[state.ruleIndex];
  showModal(
    `THE BIG BANG — Universe #${state.universeCycle} Born!`,
    `All cosmic mass collapsed into a serene new universe with fresh spiral arms, nebular gas, and black holes—and <b>Infinite Mode</b> is now active (automation can now scale beyond 100% of active flight)!<br><br><b>New Cosmological Rule:</b> ${rule.name} (${rule.desc})<br><b>Primordial Constants Available:</b> ${state.primordialConstants}<br><b>Next Target:</b> ${state.getUniverseTarget().format()} M☉.`,
    [{ label: 'Enter Infinite Cycle', cls: 'gold', onClick: () => openDrawer('prestige') }],
    TELESCOPE_IMAGES.cosmic_web
  );
}

function openObservableUniverseFinale() {
  if (!state.canTriggerBigBang()) return;
  state.observableFinaleShown = true;
  const phys = state.getPhysicsTelemetry();
  const totalObjs = state.physicalStarsCount + state.gasCloudsCount + state.blackHolesCount;
  const bodyHtml =
    `<b>You have gathered the entire Observable Universe — ${state.lifetimeStars.format()} M☉ (${phys.massKg.format()} kg)!</b><br><br>` +
    `<b>Your Voyage Summary:</b><br>` +
    `• <b>Distance Traveled:</b> ${formatSci(phys.distLy, 'ly')} (${formatSci(phys.distKm, 'km')}) — a trip that would take NASA's Voyager 1 <b>${formatYears(phys.voyagerYears)}</b><br>` +
    `• <b>Cosmic Mass Captured:</b> ${state.lifetimeStars.format()} M☉ (${phys.equivEarths.format()} × Earths; event horizon radius ${phys.schwarzschildKm.format()} km)<br>` +
    `• <b>Objects Cleared &amp; Knowledge:</b> ${totalObjs.toLocaleString('en-US')} cosmic bodies cleared • ${state.discoveredIds.length}/${CODEX_ENTRIES.length} Codex entries discovered<br><br>` +
    `<b>About the Observable Universe:</b><br>` +
    `Across a sphere <b>93 billion light-years</b> wide, roughly <b>2 trillion galaxies</b> hold ~7.5 × 10²² Solar Masses of ordinary baryonic matter—yet that luminous matter is only ~<b>5%</b> of the cosmos, woven along a scaffold of ~<b>27% Dark Matter</b> and propelled by ~<b>68% Dark Energy</b> over 13.8 billion years of expansion.<br><br>` +
    `Ready to collapse this horizon into <b>The Big Bang</b> and unlock <b>Infinite Mode</b> (where Primordial Constants &amp; uncapped collector fleets begin)?`;
  showModal(
    'The Observable Universe — Complete',
    bodyHtml,
    [
      { label: 'Stay & Explore', onClick: () => {} },
      { label: 'Proceed to Infinite Mode (Big Bang)', cls: 'gold', onClick: executeBigBangTransition }
    ],
    TELESCOPE_IMAGES.cosmic_web
  );
}



// === Turn 19: Mobile Steering State (Compact Thumb Joystick & Tilt-to-Steer Gyroscope) ===
const MOBILE_CTRL_STORAGE_KEY = 'star_collector_mobile_ctrl_v1';
const isTouchPrimaryDevice = () => (
  (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
  (typeof window !== 'undefined' && window.innerWidth <= 760)
);
let mobileControlMode = (() => {
  try {
    const saved = localStorage.getItem(MOBILE_CTRL_STORAGE_KEY);
    if (saved && ['joystick', 'tilt', 'drag'].includes(saved)) return saved;
  } catch (_) {}
  return isTouchPrimaryDevice() ? 'joystick' : 'drag';
})();
const mobileJoy = { active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 };
const tiltState = { enabled: false, calibrated: false, neutralBeta: 42, neutralGamma: 0, dx: 0, dy: 0, listenerBound: false };

function syncMobileControlsVisibility() {
  const joyEl = document.getElementById('mobileJoystick');
  const tiltEl = document.getElementById('tiltStatusPill');
  const showControls = gameEntered && !zenMode && !mapOpen && !drawerOpen && !settingsOpen && !earthIntro.active;
  if (joyEl) {
    const showJoy = showControls && mobileControlMode === 'joystick';
    joyEl.classList.toggle('visible', showJoy);
    if (!showJoy && mobileJoy.active) {
      mobileJoy.active = false;
      mobileJoy.dx = 0;
      mobileJoy.dy = 0;
      const stick = document.getElementById('joystickStick');
      if (stick) stick.style.transform = 'translate(0px, 0px)';
      joyEl.classList.remove('active');
    }
  }
  if (tiltEl) {
    const showTilt = showControls && mobileControlMode === 'tilt';
    tiltEl.classList.toggle('visible', showTilt);
  }
}

function handleDeviceOrientation(e) {
  if (mobileControlMode !== 'tilt') return;
  if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
  if (!tiltState.calibrated) {
    tiltState.neutralBeta = e.beta;
    tiltState.neutralGamma = e.gamma;
    tiltState.calibrated = true;
  }
  let dGamma = e.gamma - tiltState.neutralGamma;
  let dBeta = e.beta - tiltState.neutralBeta;
  const orient = (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number')
    ? window.screen.orientation.angle
    : (typeof window.orientation === 'number' ? window.orientation : 0);
  let rawX = dGamma;
  let rawY = dBeta;
  if (orient === 90) { rawX = dBeta; rawY = -dGamma; }
  else if (orient === -90 || orient === 270) { rawX = -dBeta; rawY = dGamma; }
  else if (orient === 180) { rawX = -dGamma; rawY = -dBeta; }

  const dead = 4.5;
  const maxTilt = 24;
  const norm = (v) => {
    if (Math.abs(v) < dead) return 0;
    const s = (Math.abs(v) - dead) / (maxTilt - dead);
    return Math.sign(v) * Math.min(1, s);
  };
  const tx = norm(rawX);
  const ty = norm(rawY);
  tiltState.dx += (tx - tiltState.dx) * 0.24;
  tiltState.dy += (ty - tiltState.dy) * 0.24;
}

async function enableTiltSteering() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== 'granted') return false;
    }
  } catch (_) {
    return false;
  }
  if (!tiltState.listenerBound) {
    window.addEventListener('deviceorientation', handleDeviceOrientation, true);
    tiltState.listenerBound = true;
  }
  tiltState.enabled = true;
  tiltState.calibrated = false;
  tiltState.dx = 0;
  tiltState.dy = 0;
  return true;
}

function calibrateTiltNeutral() {
  tiltState.calibrated = false;
  tiltState.dx = 0;
  tiltState.dy = 0;
  const pill = document.getElementById('tiltStatusPill');
  if (pill) {
    pill.textContent = '✓ Centered';
    setTimeout(() => { pill.textContent = '◎ Level Tilt'; }, 1200);
  }
}

function updateHUD() {
  syncMobileControlsVisibility();
  const act = state.getCurrentAct();
  const info = state.getPlayStateInfo();
  const phys = state.getPhysicsTelemetry();
  const reg = getRegionAt(ship.x, ship.y);
  const inVoid = isVoidAt(ship.x, ship.y);

  if (reg.id !== currentRegionId) {
    currentRegionId = reg.id;
    if (gameEntered) showRegionTransition(reg);
  }

  const distLy = Math.floor(Math.hypot(ship.x, ship.y) * LY_PER_WORLD_UNIT);
  document.getElementById('locPrimary').textContent = inVoid
    ? `${reg.parent} • Empty Void (${reg.name})`
    : `${reg.parent} • ${reg.name}`;
  const sc = getSectorCoords(ship.x, ship.y);
  const secStat = getSectorStats(sc.sx, sc.sy, state.collectedStarIds);
  const secText = secStat.empty ? `Sector ${secStat.code} (Void)` : (secStat.cleared ? `✓ Sector ${secStat.code} Cleared` : `Sector ${secStat.code}: ${secStat.collected}/${secStat.total} (${secStat.pct}%)`);
  document.getElementById('locSecondary').textContent =
    `${secText} • ${distLy.toLocaleString('en-US')} ly from Sol • ${state.physicalStarsCount} Stars`;

  document.getElementById('starCount').textContent = state.stars.format();
  const totalEl = document.getElementById('totalMassCount');
  if (totalEl) totalEl.textContent = state.lifetimeStars.format();
  document.getElementById('actBadge').textContent = act.name;
  document.getElementById('cycleBadge').textContent = `Universe #${state.universeCycle}`;
  document.getElementById('codexCount').textContent = state.discoveredIds.length;

  const msEl = document.getElementById('milestoneLine');
  const msFill = document.getElementById('scaleMilestoneFill');
  let msPct = 0;
  if (phys.currentMilestone && phys.nextMilestone) {
    const lo = Math.max(0, Math.log10(Math.max(1e-6, phys.currentMilestone.stars)));
    const hi = Math.max(lo + 0.1, Math.log10(Math.max(1e-5, phys.nextMilestone.stars)));
    const cur = Math.max(lo, state.lifetimeStars.log10());
    msPct = Math.max(2, Math.min(99, ((cur - lo) / (hi - lo)) * 100));
    msEl.textContent = `Scale: ≥ ${phys.currentMilestone.name} • ${Math.round(msPct)}% → ${phys.nextMilestone.name}`;
  } else if (phys.nextMilestone) {
    const hi = Math.max(0.1, Math.log10(Math.max(10, phys.nextMilestone.stars)));
    const cur = Math.max(0, state.lifetimeStars.log10());
    msPct = Math.max(2, Math.min(99, (cur / hi) * 100));
    msEl.textContent = `Next Scale: ${phys.nextMilestone.name} (${Math.round(msPct)}% • ${phys.equivEarths.format()} Earths)`;
  } else {
    msPct = 100;
    msEl.textContent = `Scale: Full Observable Universe Matter Captured!`;
  }
  if (msFill) msFill.style.width = `${msPct.toFixed(1)}%`;

  const nextGoal = state.getNextUnlockGoal();
  const ngText = document.getElementById('nextGoalText');
  const ngFill = document.getElementById('nextGoalFill');
  if (ngText && ngFill) {
    if (nextGoal) {
      const readyTag = nextGoal.pct >= 100 ? 'READY!' : `${Math.round(nextGoal.pct)}%`;
      ngText.textContent = `Next ${nextGoal.kind}: ${nextGoal.name} (${nextGoal.cost.format()} M☉ • ${readyTag})`;
      ngFill.style.width = `${Math.min(100, nextGoal.pct).toFixed(1)}%`;
    } else {
      ngText.textContent = `Cleared Sectors: ${state.clearedSectorIds.size} (+${state.clearedSectorIds.size * 5}% Permanent Yield)`;
      ngFill.style.width = '100%';
    }
  }

  const chainEl = document.getElementById('chainPill');
  if (chainEl) {
    if (state.slingshotTimer > 0) {
      chainEl.style.display = 'inline-flex';
      chainEl.textContent = `⚡ Slingshot ×2.0 (${state.slingshotTimer.toFixed(1)}s)`;
    } else if (state.chainCount >= 2 && state.chainTimer > 0) {
      chainEl.style.display = 'inline-flex';
      const pctBonus = Math.round((state.getChainMultiplier() - 1) * 100);
      chainEl.textContent = `✦ ${state.chainCount}× Chain (+${pctBonus}%)`;
    } else if (state.clearedSectorIds.size > 0) {
      chainEl.style.display = 'inline-flex';
      chainEl.textContent = `✓ ${state.clearedSectorIds.size} Sector${state.clearedSectorIds.size === 1 ? '' : 's'} (+${state.clearedSectorIds.size * 5}%)`;
    } else {
      chainEl.style.display = 'none';
    }
  }

  const pill = document.getElementById('playStatePill');
  pill.textContent = info.label;
  pill.className = 'pill ' + (state.surgeTimer > 0 ? 'surge-mode' : (info.isInteractive ? 'active-mode' : ''));

  const activePow = state.getActivePowerPerStar();
  document.getElementById('rateReadout').textContent = state.isInfiniteMode()
    ? `Active: ${activePow.format()} M☉ | Auto: ${info.mirrorPct}% (Infinite) | Passive: ${info.onlineRate.format()}/s`
    : `Active: ${activePow.format()} M☉/star | Auto Mirror: ${info.mirrorPct}% (Cap 100% pre-Big Bang)`;

  const ocBtn = document.getElementById('overchargeBtn');
  const mins = Math.floor(state.overchargeBank / 60);
  const secs = Math.floor(state.overchargeBank % 60);
  ocBtn.disabled = state.overchargeBank < 1;
  ocBtn.className = state.overchargeActive ? 'gold' : '';
  ocBtn.textContent = state.overchargeActive ? `Overcharge ON (${mins}m ${secs}s)` : `Overcharge: ${mins}m ${secs}s`;

  let pct = 0;
  if (!state.fullUniverseUnlocked) {
    pct = Math.min(100, (state.lifetimeStars.toNumber() / 1000) * 100);
    document.getElementById('goalReadout').textContent = `${state.lifetimeStars.format()} / 1,000 M☉`;
  } else {
    const targetLog = state.getUniverseTarget().log10();
    const curLog = Math.max(0, state.lifetimeStars.log10());
    pct = Math.min(100, (curLog / targetLog) * 100);
    document.getElementById('goalReadout').textContent = `${state.lifetimeStars.format()} / ${state.getUniverseTarget().format()} M☉`;
  }
  document.getElementById('progressFill').style.width = `${pct.toFixed(1)}%`;
  const bbReady = state.canTriggerBigBang();
  document.getElementById('bigBangBanner').classList.toggle('visible', bbReady);
  if (bbReady && gameEntered && !state.observableFinaleShown && !earthIntro.active && !document.getElementById('modalBackdrop')?.classList.contains('open')) {
    openObservableUniverseFinale();
  }
}

function drawDiffractionStar(sx, sy, r, core, glow, withSpikes) {
  const glowR = r * 4.2;
  const sg = ctx.createRadialGradient(sx, sy, 0.4, sx, sy, glowR);
  sg.addColorStop(0, core);
  sg.addColorStop(0.32, glow);
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
  ctx.fill();

  if (withSpikes) {
    ctx.strokeStyle = glow;
    ctx.lineWidth = 0.85;
    const spikeLen = r * 4.5;
    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(ang) * spikeLen, sy - Math.sin(ang) * spikeLen);
      ctx.lineTo(sx + Math.cos(ang) * spikeLen, sy + Math.sin(ang) * spikeLen);
      ctx.stroke();
    }
  }

  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlackHole(sx, sy, bh, time) {
  ctx.save();
  ctx.translate(sx, sy);
  const lens = ctx.createRadialGradient(0, 0, bh.r * 0.8, 0, 0, bh.r * 3.1);
  lens.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
  lens.addColorStop(0.4, bh.supermassive ? 'rgba(253, 224, 71, 0.48)' : 'rgba(251, 146, 60, 0.42)');
  lens.addColorStop(0.7, 'rgba(196, 181, 253, 0.14)');
  lens.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lens;
  ctx.beginPath();
  ctx.arc(0, 0, bh.r * 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(time * bh.spin * 0.45);
  ctx.strokeStyle = bh.supermassive ? 'rgba(254, 240, 138, 0.82)' : 'rgba(251, 146, 60, 0.78)';
  ctx.lineWidth = bh.supermassive ? 3.2 : 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, bh.r * 2.15, bh.r * 0.72, 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#010205';
  ctx.beginPath();
  ctx.arc(0, 0, bh.r * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 247, 214, 0.92)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, bh.r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawNebularGas(sx, sy, g, time) {
  const driftX = Math.cos(time * 0.4 + g.driftPhase) * 4;
  const driftY = Math.sin(time * 0.35 + g.driftPhase) * 4;
  const grad = ctx.createRadialGradient(sx + driftX, sy + driftY, g.r * 0.1, sx, sy, g.r);
  grad.addColorStop(0, g.inner);
  grad.addColorStop(0.55, g.outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, g.r, 0, Math.PI * 2);
  ctx.fill();
}

// Soft glowing peripheral edge highlight guiding player toward active Waypoint
function drawPeripheralWaypointGlow(halfW, halfH, time) {
  if (!waypoints.length) return;
  const waypoint = waypoints[0];
  const wx = halfW + (waypoint.x - cam.x) * camZoom;
  const wy = halfH + (waypoint.y - cam.y) * camZoom;
  const distWorld = Math.hypot(waypoint.x - ship.x, waypoint.y - ship.y);
  const distLy = Math.round(distWorld * LY_PER_WORLD_UNIT);
  const pulse = 0.85 + 0.15 * Math.sin(time * 3.2);

  // If waypoint is visible on screen, softly illuminate its destination zone
  if (wx > 36 && wx < width - 36 && wy > 36 && wy < height - 36) {
    const g = ctx.createRadialGradient(wx, wy, 4, wx, wy, 64 * pulse);
    g.addColorStop(0, 'rgba(253, 230, 138, 0.34)');
    g.addColorStop(0.5, 'rgba(125, 211, 252, 0.16)');
    g.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wx, wy, 64 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.82)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(wx, wy, 14 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`✦ Waypoint • ${distLy.toLocaleString()} ly`, wx, wy - 20);
    return;
  }

  // Off-screen: compute exact intersection along screen perimeter and paint a soft peripheral aura!
  const dx = waypoint.x - ship.x;
  const dy = waypoint.y - ship.y;
  const angle = Math.atan2(dy, dx);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pad = 22;
  const tx = Math.abs(cos) > 1e-4 ? (cos > 0 ? (width - pad - halfW) / cos : (pad - halfW) / cos) : 1e9;
  const ty = Math.abs(sin) > 1e-4 ? (sin > 0 ? (height - pad - halfH) / sin : (pad - halfH) / sin) : 1e9;
  const tEdge = Math.min(tx, ty);
  const ex = halfW + cos * tEdge;
  const ey = halfH + sin * tEdge;

  // Soft wide peripheral glow hugging the screen border in the waypoint's direction
  const auraR = 165 * pulse;
  const edgeGrad = ctx.createRadialGradient(ex, ey, 6, ex, ey, auraR);
  edgeGrad.addColorStop(0, 'rgba(253, 230, 138, 0.34)');
  edgeGrad.addColorStop(0.38, 'rgba(125, 211, 252, 0.20)');
  edgeGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = edgeGrad;
  ctx.beginPath();
  ctx.arc(ex, ey, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Gentle chevron pointer + distance label inside the peripheral highlight
  const ix = halfW + cos * (tEdge - 14);
  const iy = halfH + sin * (tEdge - 14);
  ctx.save();
  ctx.translate(ix, iy);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(5, 0);
  ctx.lineTo(-6, 6);
  ctx.stroke();
  ctx.restore();

  const lx = Math.max(82, Math.min(width - 82, halfW + cos * (tEdge - 42)));
  const ly = Math.max(70, Math.min(height - 54, halfH + sin * (tEdge - 42)));
  ctx.fillStyle = 'rgba(9, 15, 32, 0.78)';
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(lx - 58, ly - 10, 116, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  ctx.font = '600 10.5px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`✦ ${distLy.toLocaleString()} ly`, lx, ly + 3.5);
}

const CREATURE_SCALE_MAP = {
  dart: 0.94,            // Moon Jellyfish
  crescent: 1.14,        // Firefly Squid
  lantern: 1.42,         // Celestial Sea Turtle
  manta: 1.75,           // Spotted Eagle Ray
  astrolabe: 2.15,       // Giant Manta Ray
  valkyrie: 2.55,        // Starlight Orca
  sovereign: 3.05,       // Celestial Whale Shark
  leviathan: 3.60,       // Humpback Whale
  weaver: 4.25,          // Blue Whale
  singularity_ark: 5.00  // Astral Leviathan
};

function drawShipHull(shipSx, shipSy, time, opts = null) {
  const stats = state.getShipStats();
  const hull = stats.hull;
  const speedRatio = Math.min(1.6, Math.hypot(ship.vx, ship.vy) / 180);
  const swimFreq = 2.6 + speedRatio * 2.2;
  const swimPhase = time * swimFreq;

  // Handle cinematic bioluminescent metamorphosis animation when evolving
  if (evolutionAnim.active && !opts) {
    const u = Math.min(1, evolutionAnim.t / evolutionAnim.duration);
    const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const fromScale = CREATURE_SCALE_MAP[evolutionAnim.fromId] || 1.0;
    const toScale = CREATURE_SCALE_MAP[evolutionAnim.toId] || 1.0;
    const morphScale = fromScale + (toScale - fromScale) * ease;

    // 1. Expanding concentric bioluminescent bloom wave
    ctx.save();
    ctx.translate(shipSx, shipSy);
    const bloomAlpha = Math.sin(u * Math.PI);
    const waveR = (22 + u * 115) * Math.max(1, morphScale * 0.65);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, waveR * 0.85);
    glow.addColorStop(0, `rgba(255, 251, 235, ${(0.45 * bloomAlpha).toFixed(3)})`);
    glow.addColorStop(0.45, `rgba(125, 211, 252, ${(0.28 * bloomAlpha).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, waveR * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer metamorphosis ring
    ctx.strokeStyle = `rgba(253, 230, 138, ${(0.72 * (1 - u)).toFixed(3)})`;
    ctx.lineWidth = 2.2 * (1 - u * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, waveR, 0, Math.PI * 2);
    ctx.stroke();

    // Swirling chrysalis filaments coiling around the creature during transformation
    for (let k = 0; k < 4; k++) {
      const baseA = time * 3.4 + (k * Math.PI) / 2;
      const coilR = (18 + Math.sin(u * Math.PI) * 26) * Math.max(1, morphScale * 0.6);
      ctx.strokeStyle = k % 2 === 0
        ? `rgba(253, 230, 138, ${(0.65 * bloomAlpha).toFixed(3)})`
        : `rgba(186, 230, 253, ${(0.62 * bloomAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, coilR, baseA, baseA + 1.35);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Smooth cross-fade from old creature to newly evolved creature
    const oldAlpha = Math.max(0, 1 - Math.max(0, (u - 0.25) / 0.42));
    const newAlpha = Math.min(1, Math.max(0, (u - 0.30) / 0.42));
    if (oldAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= oldAlpha;
      drawCreatureForm(shipSx, shipSy, time, evolutionAnim.fromId, stats, speedRatio, swimPhase, morphScale, null);
      ctx.restore();
    }
    if (newAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= newAlpha;
      drawCreatureForm(shipSx, shipSy, time, evolutionAnim.toId, stats, speedRatio, swimPhase, morphScale, null);
      ctx.restore();
    }
    return;
  }

  const creatureScale = CREATURE_SCALE_MAP[hull.id] || 1.0;
  drawCreatureForm(shipSx, shipSy, time, hull.id, stats, speedRatio, swimPhase, creatureScale, opts);
}

function drawCreatureForm(shipSx, shipSy, time, hullId, stats, speedRatio, swimPhase, creatureScale, opts) {
  const hull = SHIP_HULLS.find((h) => h.id === hullId) || stats.hull;
  ctx.save();
  ctx.translate(shipSx, shipSy);
  ctx.rotate(ship.angle);
  ctx.scale(creatureScale, creatureScale);

  // Soft bioluminescent aura (replaces harsh arcade neon glow)
  const auraR = 34 + stats.thrusterLvl * 2.0 + (stats.mastery.totalPullMult - 1) * 7;
  const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, auraR);
  const sunWarmth = opts && opts.sunWarmth ? opts.sunWarmth : 0;
  if (sunWarmth > 0.02) {
    aura.addColorStop(0, `rgba(255, 248, 220, ${(0.34 + sunWarmth * 0.40).toFixed(3)})`);
    aura.addColorStop(0.5, `rgba(253, 210, 95, ${(0.18 + sunWarmth * 0.28).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    aura.addColorStop(0, 'rgba(186, 230, 253, 0.28)');
    aura.addColorStop(0.5, stats.thrusterLvl >= 4 ? 'rgba(253, 230, 138, 0.14)' : 'rgba(56, 189, 248, 0.12)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Soft, translucent stardust current ribbons trailing gently behind
  if (speedRatio > 0.08) {
    const ribbonLen = 18 + speedRatio * 22 + stats.thrusterLvl * 2.5;
    ctx.save();
    for (const side of [-1, 1]) {
      const rGrad = ctx.createLinearGradient(-4, side * 5, -4 - ribbonLen, side * 8);
      rGrad.addColorStop(0, stats.thrusterLvl >= 4 ? 'rgba(253, 230, 138, 0.36)' : 'rgba(186, 230, 253, 0.34)');
      rGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, side * 5);
      const wave1 = Math.sin(swimPhase + side) * 4.5;
      const wave2 = Math.sin(swimPhase * 0.8 + side * 2) * 6.5;
      ctx.bezierCurveTo(-4 - ribbonLen * 0.35, side * 7 + wave1, -4 - ribbonLen * 0.7, side * 9 - wave2, -4 - ribbonLen, side * 6 + wave1 * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Helper for soft bioluminescent body gradient
  const makeBodyGrad = (x0, x1, c0, c1, c2) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(1, c2);
    return g;
  };

  if (hull.id === 'dart') {
    // 1. PAINTERLY BIOLUMINESCENT MOON JELLYFISH — detailed radial bell ribs, golden clover gonads & long flowing tentacles
    const pulse = Math.sin(time * 3.1);
    const bellR = 13.8 + pulse * 1.5;
    const bellLen = 15.8 - pulse * 1.3;
    const hideTrailing = !!(opts && opts.tentaclesWrappingSun);

    // A. Long, graceful trailing outer tentacles (9 slender filaments, 46-72px!) + 4 ruffled translucent oral arms
    if (!hideTrailing) {
      // 9 slender marginal tentacles with sinusoidal wave physics & glowing stardust beads
      for (let t = -4; t <= 4; t++) {
        const frac = t / 4;
        const baseY = frac * (bellR * 0.88);
        const len = 46 + (1 - Math.abs(frac) * 0.55) * 26 + Math.sin(time * 1.7 + t * 1.3) * 4;
        const tGrad = ctx.createLinearGradient(-3, baseY, -3 - len, baseY);
        tGrad.addColorStop(0, t % 2 === 0 ? 'rgba(224, 242, 254, 0.76)' : 'rgba(186, 230, 253, 0.58)');
        tGrad.addColorStop(0.45, t % 2 === 0 ? 'rgba(125, 211, 252, 0.46)' : 'rgba(253, 230, 138, 0.36)');
        tGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.strokeStyle = tGrad;
        ctx.lineWidth = t === 0 ? 1.35 : 0.85;
        ctx.beginPath();
        ctx.moveTo(-3.5, baseY);
        const segs = 6;
        let lastX = -3.5, lastY = baseY;
        for (let s = 1; s <= segs; s++) {
          const u = s / segs;
          const sx = -3.5 - len * u;
          const amp = (2.4 + u * 6.8) * (1 + speedRatio * 0.25);
          const sy = baseY * (1 - u * 0.18) + Math.sin(time * 3.5 - u * 4.4 + t * 0.85) * amp;
          const mx = (lastX + sx) * 0.5;
          const my = (lastY + sy) * 0.5;
          ctx.quadraticCurveTo(lastX, lastY, mx, my);
          lastX = sx; lastY = sy;
          // Delicate bioluminescent stardust beads along outer tentacles
          if ((s === 3 || s === 5) && Math.abs(t) <= 3) {
            ctx.save();
            ctx.fillStyle = s === 3 ? 'rgba(253, 230, 138, 0.65)' : 'rgba(224, 242, 254, 0.55)';
            ctx.beginPath();
            ctx.arc(sx, sy, 0.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.beginPath();
            ctx.moveTo(mx, my);
          }
        }
        ctx.lineTo(lastX, lastY);
        ctx.stroke();
      }

      // 4 wider, ruffled luminous golden-cyan oral arms trailing from the inner bell
      for (const side of [-1.2, -0.42, 0.42, 1.2]) {
        const armLen = 38 + (Math.abs(side) < 0.8 ? 14 : 4);
        const armGrad = ctx.createLinearGradient(-1, side * 3, -1 - armLen, side * 4);
        armGrad.addColorStop(0, 'rgba(254, 243, 199, 0.72)');
        armGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.44)');
        armGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.strokeStyle = armGrad;
        ctx.lineWidth = Math.abs(side) < 0.8 ? 2.4 : 1.75;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-1, side * 2.8);
        const w1 = Math.sin(time * 3.1 + side * 1.6) * 4.2;
        const w2 = Math.cos(time * 2.6 + side * 2.1) * 6.0;
        const w3 = Math.sin(time * 2.9 + side * 1.2) * 5.2;
        ctx.bezierCurveTo(
          -1 - armLen * 0.34, side * 3.8 + w1,
          -1 - armLen * 0.68, side * 3.2 - w2,
          -1 - armLen, side * 2.5 + w3
        );
        ctx.stroke();
      }
    }

    // B. Soft inner sub-umbrella translucency (warm golden-blue luminescence)
    const innerBell = ctx.createRadialGradient(5.5, 0, 1.2, 1.5, 0, bellR + 5);
    innerBell.addColorStop(0, sunWarmth > 0.05 ? 'rgba(255, 251, 235, 0.96)' : 'rgba(240, 249, 255, 0.94)');
    innerBell.addColorStop(0.42, sunWarmth > 0.05 ? 'rgba(253, 224, 130, 0.72)' : 'rgba(147, 197, 253, 0.62)');
    innerBell.addColorStop(0.78, 'rgba(56, 189, 248, 0.30)');
    innerBell.addColorStop(1, 'rgba(30, 64, 175, 0.12)');
    ctx.fillStyle = innerBell;
    ctx.beginPath();
    ctx.moveTo(-3.5, -bellR);
    ctx.bezierCurveTo(bellLen * 1.22, -bellR * 0.98, bellLen * 1.22, bellR * 0.98, -3.5, bellR);
    // Scalloped translucent bell margin
    const scallops = 6;
    for (let sc = 0; sc < scallops; sc++) {
      const y1 = bellR - (sc / scallops) * (bellR * 2);
      const y2 = bellR - ((sc + 1) / scallops) * (bellR * 2);
      const ym = (y1 + y2) * 0.5;
      ctx.quadraticCurveTo(-0.8 + pulse * 0.4, ym, -3.5, y2);
    }
    ctx.closePath();
    ctx.fill();

    // C. 12 fine radial bioluminescent canal ribs curving gracefully over the dome
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.34)';
    ctx.lineWidth = 0.65;
    for (let r = -5; r <= 5; r++) {
      const rf = r / 5.5;
      const edgeY = rf * (bellR * 0.92);
      ctx.beginPath();
      ctx.moveTo(bellLen * 0.78, 0);
      ctx.quadraticCurveTo(bellLen * 0.42, edgeY * 0.92, -3.2, edgeY);
      ctx.stroke();
    }
    ctx.restore();

    // D. Luminous bell rim highlight
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-3.5, -bellR);
    ctx.bezierCurveTo(bellLen * 1.22, -bellR * 0.98, bellLen * 1.22, bellR * 0.98, -3.5, bellR);
    ctx.stroke();

    // E. Iconic 4-leaf golden-amber moon-jellyfish clover gonads with soft radial core
    const cloverGlow = ctx.createRadialGradient(4.2, 0, 0.5, 4.2, 0, 7.5);
    cloverGlow.addColorStop(0, 'rgba(254, 243, 199, 0.82)');
    cloverGlow.addColorStop(0.55, 'rgba(251, 191, 36, 0.34)');
    cloverGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = cloverGlow;
    ctx.beginPath();
    ctx.arc(4.2, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.92)';
    ctx.lineWidth = 1.25;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.arc(4.2 + Math.cos(a) * 3.1, Math.sin(a) * 3.1, 2.1, 0, Math.PI * 2);
      ctx.stroke();
    }

  } else if (hull.id === 'crescent') {
    // 2. FIREFLY SQUID — sleek glowing mantle, fluttering side fins & trailing tentacles
    const finFlap = Math.sin(swimPhase * 1.3) * 2.8;
    // Tentacles
    for (let t = -2; t <= 2; t++) {
      const len = 14 + (t === 0 ? 5 : 0);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.6)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-8, t * 1.7);
      ctx.quadraticCurveTo(-8 - len * 0.5, t * 2.4 + Math.sin(swimPhase + t) * 2.4, -8 - len, t * 1.8);
      ctx.stroke();
    }
    // Diamond fluttering fins near the apex
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(6, -11 - finFlap, -1, -5);
    ctx.lineTo(-1, 5);
    ctx.quadraticCurveTo(6, 11 + finFlap, 15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sleek torpedo mantle
    ctx.fillStyle = makeBodyGrad(16, -9, '#e0f2fe', '#38bdf8', '#1e3a8a');
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.bezierCurveTo(10, -5.5, -2, -5.5, -9, -3.2);
    ctx.lineTo(-9, 3.2);
    ctx.bezierCurveTo(-2, 5.5, 10, 5.5, 17, 0);
    ctx.closePath();
    ctx.fill();
    // Bioluminescent photophore dots
    ctx.fillStyle = '#fde68a';
    for (const [px, py] of [[9, 0], [4, -2.2], [4, 2.2], [-2, -2.5], [-2, 2.5], [-6, 0]]) {
      ctx.beginPath(); ctx.arc(px, py, 1.0, 0, Math.PI * 2); ctx.fill();
    }

  } else if (hull.id === 'lantern') {
    // 3. CELESTIAL SEA TURTLE — anatomically true carapace, hexagonal starlight scutes, rowing flippers!
    const stroke = Math.sin(swimPhase * 0.85);
    const frontSweep = stroke * 0.34;
    const hindSweep = -stroke * 0.22;

    // Sweeping front flippers (left & right)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(4, side * 8.5);
      ctx.rotate(side * (-0.32 + frontSweep));
      const fGrad = ctx.createLinearGradient(0, 0, -4, side * 18);
      fGrad.addColorStop(0, 'rgba(30, 58, 138, 0.92)');
      fGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.72)');
      fGrad.addColorStop(1, 'rgba(253, 230, 138, 0.78)');
      ctx.fillStyle = fGrad;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.bezierCurveTo(6, side * 8, 1, side * 17, -4.5, side * 18.5);
      ctx.bezierCurveTo(-7.5, side * 13, -5, side * 5, -3.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Smaller hind flippers
      ctx.save();
      ctx.translate(-10.5, side * 5.2);
      ctx.rotate(side * (0.25 + hindSweep));
      ctx.fillStyle = 'rgba(30, 64, 175, 0.85)';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(-2, side * 6.5, -7.5, side * 6.5);
      ctx.quadraticCurveTo(-6.5, side * 1.5, -2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Sculpted head
    ctx.fillStyle = makeBodyGrad(19, 10, '#bae6fd', '#38bdf8', '#1e3a8a');
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.82)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(15.2, 0, 4.4, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny tail tip
    ctx.fillStyle = '#93c5fd';
    ctx.beginPath();
    ctx.moveTo(-12.5, -1.2); ctx.lineTo(-16, 0); ctx.lineTo(-12.5, 1.2); ctx.closePath(); ctx.fill();

    // Oval domed carapace shell
    const shGrad = ctx.createRadialGradient(1, 0, 1.5, -1, 0, 14);
    shGrad.addColorStop(0, 'rgba(254, 243, 199, 0.92)');
    shGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.78)');
    shGrad.addColorStop(0.82, 'rgba(23, 37, 84, 0.96)');
    shGrad.addColorStop(1, 'rgba(186, 230, 253, 0.85)');
    ctx.fillStyle = shGrad;
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.82)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-0.5, 0, 12.8, 10.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden starlight hexagonal scute pattern across the shell
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
    ctx.lineWidth = 0.9;
    for (const cx of [4.8, -0.8, -6.2]) {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const hx = cx + Math.cos(a) * 3.1;
        const hy = Math.sin(a) * 2.8;
        if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // Side scute ribs
    for (const side of [-1, 1]) {
      for (const sx of [5, 0, -5.5]) {
        ctx.beginPath();
        ctx.moveTo(sx, side * 2.8);
        ctx.lineTo(sx - 0.8, side * 9.0);
        ctx.stroke();
      }
    }

  } else if (hull.id === 'manta' || hull.id === 'astrolabe') {
    // 4 & 5. SPOTTED EAGLE RAY & GIANT MANTA RAY — undulating graceful wingspan & whip tail
    const isGiant = hull.id === 'astrolabe';
    const span = isGiant ? 23.5 : 19.0;
    const flap = Math.sin(swimPhase * 0.95) * (isGiant ? 3.8 : 3.0);
    const tailWag = Math.sin(swimPhase * 1.1) * 4.5;

    // Long graceful whip tail
    ctx.strokeStyle = isGiant ? 'rgba(253, 230, 138, 0.72)' : 'rgba(186, 230, 253, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-20, tailWag * 0.6, -30 - (isGiant ? 5 : 0), tailWag);
    ctx.stroke();

    // Flowing diamond/curved wings
    const wGrad = ctx.createRadialGradient(4, 0, 2, -2, 0, span);
    wGrad.addColorStop(0, isGiant ? 'rgba(254, 243, 199, 0.92)' : 'rgba(224, 242, 254, 0.92)');
    wGrad.addColorStop(0.45, isGiant ? 'rgba(99, 102, 241, 0.76)' : 'rgba(56, 189, 248, 0.78)');
    wGrad.addColorStop(1, 'rgba(30, 58, 138, 0.45)');
    ctx.fillStyle = wGrad;
    ctx.strokeStyle = isGiant ? 'rgba(253, 230, 138, 0.84)' : 'rgba(186, 230, 253, 0.82)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(isGiant ? 13 : 16, 0);
    ctx.bezierCurveTo(10, -span * 0.42, 1, -span + flap, -7, -span * 0.86 + flap);
    ctx.bezierCurveTo(-5, -span * 0.35, -9, -5, -13, 0);
    ctx.bezierCurveTo(-9, 5, -5, span * 0.35, -7, span * 0.86 - flap);
    ctx.bezierCurveTo(1, span - flap, 10, span * 0.42, isGiant ? 13 : 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Giant Manta forward cephalic fins funneling starlight
    if (isGiant) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.88)';
      ctx.lineWidth = 1.7;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(11, side * 3.8);
        ctx.quadraticCurveTo(17, side * 4.8, 19.5, side * 2.2);
        ctx.stroke();
      }
    } else {
      // Spotted Eagle Ray luminous spots
      ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
      for (const [px, py] of [[4, -5], [4, 5], [-1, -9], [-1, 9], [-3, -4], [-3, 4], [-6, 0]]) {
        ctx.beginPath(); ctx.arc(px, py, 1.15, 0, Math.PI * 2); ctx.fill();
      }
    }

  } else if (hull.id === 'valkyrie') {
    // 6. STARLIGHT ORCA — sculpted cetacean silhouette, pectoral fins, saddle patch & sinuous fluke
    const wag = Math.sin(swimPhase * 0.9) * 3.8;
    // Pectoral flippers
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(5, side * 5);
      ctx.bezierCurveTo(3, side * 14, -4, side * 15, -6, side * 10);
      ctx.quadraticCurveTo(-3, side * 5.5, 5, side * 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Tail fluke
    ctx.fillStyle = 'rgba(30, 58, 138, 0.92)';
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-18, wag * 0.65);
    ctx.quadraticCurveTo(-23, -8 + wag, -26, -9.5 + wag);
    ctx.quadraticCurveTo(-22, wag * 0.8, -22, wag * 0.8);
    ctx.quadraticCurveTo(-26, 9.5 + wag, -23, 8 + wag);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Main body
    ctx.fillStyle = makeBodyGrad(20, -21, '#1e293b', '#0f172a', '#1e3a8a');
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.88)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.bezierCurveTo(16, -7.2, 2, -7.8, -19, -2.2 + wag * 0.65);
    ctx.lineTo(-19, 2.2 + wag * 0.65);
    ctx.bezierCurveTo(2, 7.8, 16, 7.2, 20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Iconic luminous eye patches & dorsal saddle patch
    ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
    ctx.beginPath(); ctx.ellipse(12.5, -4.0, 2.8, 1.1, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12.5, 4.0, 2.8, 1.1, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(167, 139, 250, 0.55)';
    ctx.beginPath(); ctx.ellipse(-3, 0, 5.2, 3.8, 0, 0, Math.PI * 2); ctx.fill();

  } else if (hull.id === 'sovereign') {
    // 7. CELESTIAL WHALE SHARK — iconic broad blunt head, wide pectoral fins & constellation spot grid!
    const wag = Math.sin(swimPhase * 0.78) * 4.6;
    const midWag = wag * 0.35;

    // Wide sweeping pectoral fins
    for (const side of [-1, 1]) {
      ctx.fillStyle = makeBodyGrad(8, -8, 'rgba(30, 64, 175, 0.9)', 'rgba(56, 189, 248, 0.65)', 'rgba(186, 230, 253, 0.8)');
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.82)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(8, side * 7.2);
      ctx.bezierCurveTo(4, side * 15, -3, side * 21.5, -8.5, side * 19.5);
      ctx.bezierCurveTo(-7, side * 13, -4, side * 8.5, -4, side * 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Smaller pelvic fins
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(30, 58, 138, 0.82)';
      ctx.beginPath();
      ctx.moveTo(-10, side * 4.2 + midWag);
      ctx.lineTo(-15, side * 9.2 + midWag);
      ctx.lineTo(-16, side * 3.5 + midWag);
      ctx.closePath();
      ctx.fill();
    }
    // Graceful curved caudal tail
    ctx.fillStyle = 'rgba(56, 189, 248, 0.68)';
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-22, wag * 0.8);
    ctx.quadraticCurveTo(-29, -8.5 + wag * 1.15, -33, -10.5 + wag * 1.25);
    ctx.quadraticCurveTo(-27, wag * 0.95, -26, wag * 0.95);
    ctx.quadraticCurveTo(-31, 7.5 + wag * 1.15, -28, 6.5 + wag * 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signature Whale Shark body with broad flat blunt nose!
    ctx.fillStyle = makeBodyGrad(22, -23, '#1e3a8a', '#172554', '#0f172a');
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.88)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(21, -5.6);
    ctx.quadraticCurveTo(22.8, 0, 21, 5.6); // broad blunt filter-feeder mouth
    ctx.bezierCurveTo(15, 8.8, 2, 8.6, -22, 2.0 + wag * 0.8);
    ctx.lineTo(-22, -2.0 + wag * 0.8);
    ctx.bezierCurveTo(2, -8.6, 15, -8.8, 21, -5.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signature constellation-like rows of pale-gold & cyan spots + faint ridges along back!
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 0.8;
    for (const ry of [-3.2, 0, 3.2]) {
      ctx.beginPath();
      ctx.moveTo(16, ry);
      ctx.quadraticCurveTo(0, ry * 0.9, -18, ry * 0.35 + wag * 0.65);
      ctx.stroke();
    }
    const spotRows = [17, 13, 9, 5, 1, -3, -7, -11, -15];
    for (let r = 0; r < spotRows.length; r++) {
      const sx = spotRows[r];
      const halfSpan = Math.max(1.8, 6.2 - r * 0.52);
      const yShift = r > 4 ? wag * ((r - 4) / 6) * 0.6 : 0;
      for (let k = -2; k <= 2; k++) {
        const sy = (k / 2) * halfSpan + yShift;
        ctx.fillStyle = (r + k) % 2 === 0 ? 'rgba(254, 243, 199, 0.92)' : 'rgba(186, 230, 253, 0.85)';
        ctx.beginPath();
        ctx.arc(sx, sy, r < 3 ? 0.95 : 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

  } else {
    // 8, 9, 10. HUMPBACK WHALE ('leviathan'), BLUE WHALE ('weaver'), ASTRAL LEVIATHAN ('singularity_ark')
    const isHumpback = hull.id === 'leviathan';
    const isBlue = hull.id === 'weaver';
    const isAstral = !isHumpback && !isBlue;
    const scale = isAstral ? 1.24 : (isBlue ? 1.15 : 1.04);
    const wag = Math.sin(swimPhase * 0.65) * 4.8;

    ctx.save();
    ctx.scale(scale, scale);

    // Long sweeping pectoral fins (extra-long iconic wing-fins for Humpback & Astral Leviathan)
    const finSpan = isHumpback || isAstral ? 24 : 16.5;
    const finSweep = Math.sin(swimPhase * 0.65) * 0.14;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(6, side * 6.8);
      ctx.rotate(side * (-0.22 + finSweep));
      ctx.fillStyle = isAstral
        ? 'rgba(167, 139, 250, 0.55)'
        : (isBlue ? 'rgba(30, 64, 175, 0.88)' : 'rgba(56, 189, 248, 0.62)');
      ctx.strokeStyle = isAstral ? 'rgba(253, 230, 138, 0.88)' : 'rgba(224, 242, 254, 0.82)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.bezierCurveTo(2, side * (finSpan * 0.55), -5, side * finSpan, -10, side * (finSpan * 0.92));
      ctx.bezierCurveTo(-8, side * (finSpan * 0.4), -5, side * 4, -4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Broad majestic horizontal tail fluke
    ctx.fillStyle = isAstral ? 'rgba(139, 92, 246, 0.72)' : 'rgba(30, 58, 138, 0.92)';
    ctx.strokeStyle = isAstral ? 'rgba(253, 230, 138, 0.9)' : 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-23, wag * 0.75);
    ctx.bezierCurveTo(-27, -6 + wag, -31, -13 + wag, -33, -12.5 + wag);
    ctx.quadraticCurveTo(-28, wag * 0.85, -27.5, wag * 0.85);
    ctx.quadraticCurveTo(-33, 12.5 + wag, -31, 13 + wag);
    ctx.bezierCurveTo(-27, 6 + wag, -23, wag * 0.75, -23, wag * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted whale body
    ctx.fillStyle = isAstral
      ? makeBodyGrad(24, -25, '#312e81', '#1e1b4b', '#0f172a')
      : (isBlue ? makeBodyGrad(25, -25, '#1d4ed8', '#1e3a8a', '#0f172a') : makeBodyGrad(23, -24, '#0f172a', '#1e3a8a', '#172554'));
    ctx.strokeStyle = isAstral ? 'rgba(253, 230, 138, 0.92)' : 'rgba(186, 230, 253, 0.88)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.bezierCurveTo(21, -7.8, 6, -8.5, -24, -2.0 + wag * 0.75);
    ctx.lineTo(-24, 2.0 + wag * 0.75);
    ctx.bezierCurveTo(6, 8.5, 21, 7.8, 24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isAstral) {
      // Swirling golden-violet spiral galaxy glowing inside the Astral Leviathan's spine!
      ctx.save();
      ctx.translate(3, 0);
      ctx.rotate(time * 0.9);
      for (let arm = 0; arm < 2; arm++) {
        ctx.strokeStyle = arm === 0 ? 'rgba(253, 230, 138, 0.88)' : 'rgba(196, 181, 253, 0.82)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let t = 0; t < 12; t++) {
          const a = arm * Math.PI + t * 0.45;
          const r = t * 0.52;
          const gx = Math.cos(a) * r, gy = Math.sin(a) * r;
          if (t === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // Luminous dorsal ridges & starlight speckles along the whale's back
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(0, 0, -18, wag * 0.55);
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 243, 199, 0.75)';
      for (const [px, py] of [[14, -2.5], [14, 2.5], [7, -3.5], [7, 3.5], [-2, -2.2], [-2, 2.2]]) {
        ctx.beginPath(); ctx.arc(px, py, 0.85, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

function getNearbyUncollectedObjects() {
  const invZ = 1 / Math.max(0.08, camZoom);
  const spanX = Math.min(4400, width * 0.65 * invZ);
  const spanY = Math.min(3600, height * 0.65 * invZ);
  const minGx = Math.floor((cam.x - spanX) / CELL_SIZE);
  const maxGx = Math.floor((cam.x + spanX) / CELL_SIZE);
  const minGy = Math.floor((cam.y - spanY) / CELL_SIZE);
  const maxGy = Math.floor((cam.y + spanY) / CELL_SIZE);
  const stars = [], gas = [], blackHoles = [];
  for (let gx = minGx; gx <= maxGx; gx++) {
    for (let gy = minGy; gy <= maxGy; gy++) {
      const cell = getObjectsInCell(gx, gy);
      for (const s of cell.stars) if (!state.collectedStarIds.has(s.id)) stars.push(s);
      for (const g of cell.gas) if (!state.collectedStarIds.has(g.id)) gas.push(g);
      for (const bh of cell.blackHoles) if (!state.collectedStarIds.has(bh.id)) blackHoles.push(bh);
    }
  }
  return { stars, gas, blackHoles };
}

function updateEarthIntro(dt) {
  const manualBoost =
    keys.KeyW || keys.ArrowUp || keys.Space || pointer.down ? 1 : 0;
  earthIntro.boost += (manualBoost - earthIntro.boost) * Math.min(1, dt * 4);

  if (earthIntro.collectingSun) {
    earthIntro.sunHarvestT += dt * 0.55;
    if (earthIntro.sunHarvestT >= 1) {
      finishEarthIntro(false);
    }
    return;
  }

  // Smooth ~18-second cinematic glide (or ~9s when boosting)
  const baseSpeed = 0.056 + earthIntro.boost * 0.068;
  earthIntro.progress = Math.min(1, earthIntro.progress + dt * baseSpeed);

  const p = earthIntro.progress;
  const bar = document.getElementById('launchBarFill');
  const titleEl = document.getElementById('launchTitle');
  const subEl = document.getElementById('launchSub');
  const scaleEl = document.getElementById('launchScale');
  if (bar) bar.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.26) {
    if (titleEl) titleEl.textContent = 'Leaving Earth • 12,742 km diameter';
    if (subEl) subEl.textContent = '150,000,000 km to Our Sun — Hold W / Click to accelerate or relax & watch';
    if (scaleEl) scaleEl.textContent = 'Scale: 1× Earth • Moon receding behind';
  } else if (p < 0.56) {
    if (titleEl) titleEl.textContent = 'Passing Venus • 12,104 km diameter';
    if (subEl) subEl.textContent = "108,200,000 km from The Sun — Veiled in sulfuric clouds, Earth's sister world";
    if (scaleEl) scaleEl.textContent = 'Scale: 0.95× Earth • 0.72 AU from Sol';
  } else if (p < 0.80) {
    if (titleEl) titleEl.textContent = 'Passing Mercury • 4,879 km diameter';
    if (subEl) subEl.textContent = '57,900,000 km from The Sun — Scorched cratered world in fierce solar wind';
    if (scaleEl) scaleEl.textContent = 'Scale: 0.38× Earth • 0.39 AU from Sol';
  } else {
    if (titleEl) titleEl.textContent = 'Approaching Our Sun (Sol) • 1,392,700 km';
    if (subEl) subEl.textContent = "109× wider than Earth • 332,900× Earth's mass — Harvesting your first star!";
    if (scaleEl) scaleEl.textContent = 'Scale: 109× Earth • 1.00 M☉';
  }

  // Trigger dramatic solar harvest when reaching the Sun's corona
  if (p >= 0.985 && !earthIntro.collectingSun) {
    earthIntro.collectingSun = true;
    earthIntro.sunHarvestT = 0;
    audio.playDiscovery();
    shockwaves.push({ x: 0, y: 0, r: 22, maxR: 260, life: 1.0, color: '#fde68a' });
    shockwaves.push({ x: 0, y: 0, r: 12, maxR: 190, life: 1.0, color: '#fb923c' });
  }
}

function finishEarthIntro(skipped = false) {
  earthIntro.active = false;
  earthIntro.collectingSun = false;
  earthIntro.progress = 1;
  const lb = document.getElementById('launchBanner');
  if (lb) lb.classList.remove('active');

  document.getElementById('hudTop').classList.remove('zen-hidden');
  document.getElementById('locationBanner').classList.remove('zen-hidden');
  document.getElementById('bottomHint').classList.remove('zen-hidden');
      document.getElementById('flightZoomPill')?.classList.remove('zen-hidden');

  // Grant our Sun (1.00 M☉) as the very first collected star if not yet collected
  if (!state.collectedStarIds.has('sol_origin')) {
    state.collectedStarIds.add('sol_origin');
    state.physicalStarsCount += 1;
    state.distanceTraveledWorld += 0.01;
    const newly = state.addStars(1);
    newly.forEach(showDiscoveryToast);
    spawnStardustBurst(0, 0, '#fde68a', 32);
    shockwaves.push({ x: 0, y: 0, r: 18, maxR: 170, life: 1.0, color: '#fde68a' });
    floaters.push({ x: 0, y: -26, text: '+1.00 M☉ — Our Sun (Sol) Collected!', color: '#fde68a', life: 2.8 });
    if (!skipped) audio.playHarvest(0);
    state.save();
  }
  ship.x = 0;
  ship.y = 0;
  cam.x = 0;
  cam.y = 0;
  if (!skipped) bigBangFlash = 0.72;
  updateHUD();
}

const REALISTIC_PLANET_CACHE = {};
const NASA_PLANET_IMGS = {};
for (const [k, src] of Object.entries(PLANET_IMAGES || {})) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  NASA_PLANET_IMGS[k] = img;
}

function getRealisticPlanetSprite(kind) {
  if (REALISTIC_PLANET_CACHE[kind]) return REALISTIC_PLANET_CACHE[kind];
  const size = kind === 'sun' ? 240 : 220;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const data = img.data;
  const half = size * 0.5;
  const rad = size * 0.455;

  // Deterministic smooth value noise + fBm for realistic continents, clouds, craters & photosphere granulation
  const hash = (x, y, s) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const vnoise = (x, y, s) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s);
    const c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, s, oct = 4) => {
    let v = 0, amp = 0.5, freq = 1;
    for (let o = 0; o < oct; o++) {
      v += amp * vnoise(x * freq, y * freq, s + o * 13.3);
      freq *= 2.05;
      amp *= 0.5;
    }
    return v;
  };

  // Directional solar illumination from upper-front (where the Sun sits in the opening flight)
  const lx = -0.14, ly = -0.82, lz = 0.55;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - half) / rad;
      const dy = (py - half) / rad;
      const r2 = dx * dx + dy * dy;
      if (r2 > 1.0) continue;
      const nz = Math.sqrt(Math.max(0, 1.0 - r2));
      const nx = dx, ny = dy;
      // Spherical longitude/latitude coordinates for natural 3D wrapping
      const lon = Math.atan2(nx, nz) * 1.45;
      const lat = Math.asin(Math.max(-1, Math.min(1, ny))) * 1.45;
      const ndotl = nx * lx + ny * ly + nz * lz;
      const edgeAA = r2 > 0.96 ? Math.max(0, (1.0 - r2) / 0.04) : 1.0;
      const fresnel = Math.pow(1.0 - nz, 3.2);

      let R = 0, G = 0, B = 0, A = 255 * edgeAA;

      if (kind === 'earth') {
        const cont = fbm(lon * 1.65 + 2.2, lat * 1.65 + 1.1, 1.7, 5);
        const detail = fbm(lon * 4.5, lat * 4.5, 9.1, 3);
        const isLand = cont > 0.51;
        const polar = Math.abs(ny) > 0.80 + (detail - 0.5) * 0.14;
        // Deep sapphire ocean vs sculpted green/ochre continents vs polar ice caps
        let baseR, baseG, baseB;
        if (polar) {
          baseR = 226; baseG = 236; baseB = 248;
        } else if (isLand) {
          const elev = Math.min(1, (cont - 0.51) * 4.8);
          const arid = fbm(lon * 2.2, lat * 2.8, 22.4, 3);
          baseR = 46 + elev * 78 + arid * 42;
          baseG = 78 + elev * 54 + (1 - arid) * 24;
          baseB = 42 + elev * 28;
        } else {
          const depth = Math.max(0, (0.51 - cont) * 2.2);
          baseR = 10 + (1 - depth) * 14;
          baseG = 38 + (1 - depth) * 44;
          baseB = 96 + (1 - depth) * 58;
        }
        // Swirling translucent cyclonic cloud deck
        const warp = fbm(lon * 2.0, lat * 2.0, 41.2, 3) * 0.9;
        const cloudRaw = fbm(lon * 2.6 + warp, lat * 3.4 - warp * 0.6, 33.1, 4);
        const cloud = Math.max(0, Math.min(1, (cloudRaw - 0.52) * 3.1));
        baseR = baseR * (1 - cloud) + 244 * cloud;
        baseG = baseG * (1 - cloud) + 248 * cloud;
        baseB = baseB * (1 - cloud) + 255 * cloud;

        // Soft solar terminator + ocean specular glint
        const diff = Math.max(0, ndotl);
        const term = Math.pow(diff, 0.78);
        const spec = (!isLand && !polar && cloud < 0.35 && diff > 0)
          ? Math.pow(Math.max(0, nz * 0.85 - ny * 0.52), 26) * 0.65
          : 0;
        // Rayleigh blue atmospheric scattering along sunlit limb
        const atmo = fresnel * Math.max(0.08, Math.min(1, ndotl + 0.38));
        // Subtle warm golden city lights on the dark night-side continents!
        const nightMask = Math.max(0, Math.min(1, (-ndotl - 0.04) * 3.2));
        const citySpark = (isLand && !polar && cloud < 0.45 && nightMask > 0.1)
          ? Math.pow(Math.max(0, vnoise(lon * 26, lat * 26, 77.7) - 0.78) * 4.5, 2) * nightMask
          : 0;

        R = baseR * (0.04 + term * 1.05) + spec * 240 + atmo * 72 + citySpark * 255;
        G = baseG * (0.05 + term * 1.04) + spec * 245 + atmo * 148 + citySpark * 195;
        B = baseB * (0.09 + term * 1.02) + spec * 255 + atmo * 255 + citySpark * 95;

      } else if (kind === 'moon') {
        const maria = fbm(lon * 1.9 + 0.8, lat * 1.9 - 0.5, 5.2, 4);
        const craters = fbm(lon * 7.5, lat * 7.5, 19.8, 4);
        const fine = vnoise(lon * 24, lat * 24, 61.3);
        const albedo = (maria < 0.46 ? 78 : 148) + (craters - 0.5) * 62 + (fine - 0.5) * 20;
        // Stark airless lunar terminator (crisp shadow, zero atmosphere)
        const diff = Math.max(0, ndotl);
        const lit = Math.pow(diff, 0.72);
        R = albedo * (0.03 + lit * 1.12);
        G = albedo * (0.03 + lit * 1.10);
        B = albedo * (0.035 + lit * 1.06);

      } else if (kind === 'venus') {
        // Dense sulfuric acid chevron cloud bands
        const chevron = Math.sin(lat * 4.8 + fbm(lon * 1.8, lat * 2.4, 14.2, 4) * 3.4);
        const swirl = fbm(lon * 2.5 + chevron * 0.35, lat * 4.2, 28.6, 4);
        const baseR = 216 + swirl * 34;
        const baseG = 178 + swirl * 36 + chevron * 10;
        const baseB = 112 + swirl * 34;
        const diff = Math.max(0, ndotl);
        const term = Math.pow(diff, 0.72);
        const atmo = fresnel * Math.max(0.05, ndotl + 0.32);
        R = baseR * (0.05 + term * 1.02) + atmo * 248;
        G = baseG * (0.04 + term * 0.98) + atmo * 205;
        B = baseB * (0.03 + term * 0.92) + atmo * 120;

      } else if (kind === 'mercury') {
        const regolith = fbm(lon * 4.2, lat * 4.2, 31.7, 5);
        const basins = fbm(lon * 11.5, lat * 11.5, 52.1, 3);
        const albedo = 96 + (regolith - 0.5) * 68 + (basins - 0.5) * 44;
        const diff = Math.max(0, ndotl);
        const lit = Math.pow(diff, 0.68);
        R = (albedo * 1.04) * (0.025 + lit * 1.15);
        G = (albedo * 1.00) * (0.025 + lit * 1.12);
        B = (albedo * 0.94) * (0.025 + lit * 1.06);

      } else if (kind === 'sun') {
        // Photorealistic Solar Photosphere: boiling granulation + limb darkening + subtle sunspots!
        const gran = fbm(lon * 6.5, lat * 6.5, 88.2, 4);
        const cells = fbm(lon * 16.0, lat * 16.0, 102.4, 3);
        const spot = fbm(lon * 2.4 + 1.2, lat * 2.4, 67.1, 3);
        const isSpot = spot > 0.74 ? (spot - 0.74) * 3.4 : 0;
        const limbDark = Math.pow(nz, 0.42);
        const heat = Math.max(0.25, Math.min(1.18, (0.72 + gran * 0.34 + cells * 0.16 - isSpot * 0.65) * (0.48 + 0.58 * limbDark)));
        R = Math.min(255, 255 * Math.pow(heat, 0.55));
        G = Math.min(255, 232 * Math.pow(heat, 1.05));
        B = Math.min(255, 165 * Math.pow(heat, 2.25));
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.max(0, Math.min(255, R));
      data[idx + 1] = Math.max(0, Math.min(255, G));
      data[idx + 2] = Math.max(0, Math.min(255, B));
      data[idx + 3] = Math.max(0, Math.min(255, A));
    }
  }
  octx.putImageData(img, 0, 0);
  REALISTIC_PLANET_CACHE[kind] = off;
  return off;
}

function drawEarthIntro(dt) {
  const time = performance.now() * 0.001;
  const p = earthIntro.progress;
  const cx = width / 2;
  const cy = height / 2;

  // Deep realistic interplanetary space (pure obsidian with faint zodiacal solar scatter near Sol)
  const warmth = Math.max(0, (p - 0.58) / 0.42);
  const bgGrad = ctx.createRadialGradient(cx, cy - height * 0.38, 24, cx, cy, Math.max(width, height) * 0.92);
  bgGrad.addColorStop(0, `rgba(${Math.floor(12 + 78 * warmth)}, ${Math.floor(16 + 44 * warmth)}, ${Math.floor(32 - 14 * warmth)}, 1)`);
  bgGrad.addColorStop(1, '#010308');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Crisp realistic starfield (subtle parallax, no cartoonish dots)
  for (let i = 0; i < bgDust.length; i++) {
    const d = bgDust[i];
    const sx = ((d.x + 1200) % width);
    const sy = ((d.y + 1200 + p * 2400 * (0.32 + d.parallax)) % height);
    const a = 0.22 + 0.38 * Math.abs(Math.sin(time * 0.8 + d.twinkle));
    ctx.fillStyle = `rgba(232, 242, 255, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.55, d.r * 0.85), 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle orbital reference arcs in deep space for genuine astronomical scale
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.075)';
  ctx.lineWidth = 1;
  for (const orbitR of [height * 0.35, height * 0.62, height * 0.92]) {
    ctx.beginPath();
    ctx.arc(cx, height * 0.14, orbitR + p * 120, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle solar wind filaments past Mercury
  if (p > 0.54) {
    const alpha = Math.min(0.32, (p - 0.54) * 0.7);
    ctx.strokeStyle = `rgba(253, 230, 138, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.0;
    for (let i = 0; i < 20; i++) {
      const lx = ((i * 97.3) % width);
      const ly = ((time * (440 + earthIntro.boost * 320) + i * 113) % (height + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + 24 + earthIntro.boost * 20);
      ctx.stroke();
    }
  }

  function drawRealisticBody(kind, px, py, r, haloColor, label, subLabel) {
    if (r < 2 || px < -r - 90 || px > width + r + 90 || py < -r - 90 || py > height + r + 90) return;
    ctx.save();
    if (haloColor) {
      const glow = ctx.createRadialGradient(px, py - r * 0.12, r * 0.88, px, py, r * 1.24);
      glow.addColorStop(0, haloColor);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, r * 1.24, 0, Math.PI * 2);
      ctx.fill();
    }
    const realImg = NASA_PLANET_IMGS[kind];
    if (realImg && realImg.complete && realImg.naturalWidth > 0) {
      const drawSize = r * 2.04;
      ctx.drawImage(realImg, px - drawSize / 2, py - drawSize / 2, drawSize, drawSize);
      // Layer subtle realistic solar-terminator shadow on planets (sunlit top facing Our Sun, soft shadow bottom)
      if (kind !== 'sun') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, r * 0.99, 0, Math.PI * 2);
        ctx.clip();
        const term = ctx.createRadialGradient(px - r * 0.14, py - r * 0.58, r * 0.18, px, py + r * 0.18, r * 1.18);
        term.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
        term.addColorStop(0.56, 'rgba(0, 0, 0, 0)');
        term.addColorStop(0.84, 'rgba(2, 6, 18, 0.52)');
        term.addColorStop(1, 'rgba(1, 3, 10, 0.86)');
        ctx.fillStyle = term;
        ctx.fillRect(px - r - 2, py - r - 2, r * 2 + 4, r * 2 + 4);
        ctx.restore();
      }
    } else {
      const sprite = getRealisticPlanetSprite(kind);
      const drawSize = r * 2.198;
      ctx.drawImage(sprite, px - drawSize / 2, py - drawSize / 2, drawSize, drawSize);
    }

    if (label && r > 15) {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.font = '600 11.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, px, py + r + 18);
      if (subLabel) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.82)';
        ctx.font = '500 10px Inter, monospace';
        ctx.fillText(subLabel, px, py + r + 32);
      }
    }
    ctx.restore();
  }

  // 1. EARTH & MOON (photorealistic sunlit terminator, clouds, Rayleigh blue limb & night city lights)
  if (p < 0.44) {
    const t = p / 0.44;
    const earthR = Math.max(4, 245 * Math.pow(1 - t, 1.85));
    const earthY = height * 0.79 + t * height * 0.55;
    const earthX = cx - t * 88;
    drawRealisticBody('earth', earthX, earthY, earthR, 'rgba(56, 189, 248, 0.34)', 'Earth', '12,742 km • 1.00 AU');
    const moonR = Math.max(2, earthR * 0.272);
    drawRealisticBody('moon', earthX + earthR * 1.48, earthY - earthR * 0.54, moonR, null, earthR > 42 ? 'Luna' : '', earthR > 65 ? '3,474 km' : '');
  }

  // 2. VENUS FLYBY (0.72 AU — golden sulfuric cloud deck)
  if (p > 0.16 && p < 0.66) {
    const vNorm = (p - 0.16) / 0.50;
    const passCurve = Math.sin(vNorm * Math.PI);
    const venusR = 14 + passCurve * 168;
    const venusX = cx + width * 0.29 + (0.5 - passCurve) * 85;
    const venusY = -120 + vNorm * (height + 360);
    drawRealisticBody('venus', venusX, venusY, venusR, 'rgba(253, 230, 138, 0.26)', 'Venus', '12,104 km • 0.72 AU');
  }

  // 3. MERCURY FLYBY (0.39 AU — stark airless cratered silicate regolith)
  if (p > 0.48 && p < 0.88) {
    const mNorm = (p - 0.48) / 0.40;
    const passCurve = Math.sin(mNorm * Math.PI);
    const mercR = 9 + passCurve * 78;
    const mercX = cx - width * 0.27 - (0.5 - passCurve) * 60;
    const mercY = -90 + mNorm * (height + 280);
    drawRealisticBody('mercury', mercX, mercY, mercR, null, 'Mercury', '4,879 km • 0.39 AU');
  }

  // 4. OUR SUN (SOL) — photorealistic granulation photosphere, limb darkening, coronal streamers & optical flare
  const sunScale = Math.pow(p, 2.35);
  const harvestShrink = earthIntro.collectingSun ? Math.max(0.05, 1 - earthIntro.sunHarvestT * 0.95) : 1;
  const sunR = (10 + sunScale * Math.max(width, height) * 0.62) * harvestShrink;
  const sunY = height * 0.14 - (1 - p) * 20 + (earthIntro.collectingSun ? earthIntro.sunHarvestT * (cy - height * 0.14) : 0);

  // Soft, photorealistic multi-layered inverse-square solar corona (zero cartoon flares or arches)
  const outerCoronaR = sunR * 2.85;
  const outerCorona = ctx.createRadialGradient(cx, sunY, sunR * 0.85, cx, sunY, outerCoronaR);
  outerCorona.addColorStop(0, 'rgba(255, 244, 214, 0.54)');
  outerCorona.addColorStop(0.18, 'rgba(251, 191, 36, 0.28)');
  outerCorona.addColorStop(0.44, 'rgba(234, 88, 12, 0.11)');
  outerCorona.addColorStop(0.75, 'rgba(180, 50, 8, 0.03)');
  outerCorona.addColorStop(1, 'rgba(180, 50, 8, 0)');
  ctx.fillStyle = outerCorona;
  ctx.beginPath();
  ctx.arc(cx, sunY, outerCoronaR, 0, Math.PI * 2);
  ctx.fill();

  const innerCoronaR = sunR * 1.38;
  const innerCorona = ctx.createRadialGradient(cx, sunY, sunR * 0.90, cx, sunY, innerCoronaR);
  innerCorona.addColorStop(0, 'rgba(255, 251, 235, 0.82)');
  innerCorona.addColorStop(0.45, 'rgba(253, 210, 95, 0.34)');
  innerCorona.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = innerCorona;
  ctx.beginPath();
  ctx.arc(cx, sunY, innerCoronaR, 0, Math.PI * 2);
  ctx.fill();

  // Photorealistic NASA SDO Solar Photosphere photograph
  drawRealisticBody('sun', cx, sunY, sunR, null, '', '');

  const shipY = height * 0.62;
  const ht = earthIntro.collectingSun ? earthIntro.sunHarvestT : 0;

  // Moon Jellyfish tentacles reaching upward & wrapping around Our Sun to consume it through its tendrils!
  if (earthIntro.collectingSun) {
    const reach = Math.min(1, ht * 2.1); // extends smoothly to embrace the Sun
    ctx.save();
    for (let t = -4; t <= 4; t++) {
      const frac = t / 4; // -1..1
      const baseX = cx + frac * 11;
      const baseY = shipY + 3;
      // Target point wraps gracefully around the Sun's limb & narrows as the Sun is drawn in
      const wrapAngle = Math.PI * 0.5 - frac * (1.28 + reach * 0.48);
      const wrapRad = sunR * (0.96 - ht * 0.25);
      const tipX = cx + Math.cos(wrapAngle) * wrapRad * (0.85 + 0.15 * Math.sin(time * 2.4 + t));
      const tipY = sunY + Math.sin(wrapAngle) * wrapRad * 0.88 - Math.abs(frac) * sunR * 0.28 * reach;

      // Interpolate tip from trailing downward -> reaching upward to embrace the Sun
      const endX = baseX + (tipX - baseX) * reach;
      const endY = baseY + (tipY - baseY) * reach;
      const midX = (baseX + endX) * 0.5 + frac * (28 + sunR * 0.26 * reach) + Math.sin(time * 3.8 + t * 0.9) * 8;
      const midY = (baseY + endY) * 0.5 + Math.cos(time * 3.2 + t * 1.1) * 10;

      // Bioluminescent translucent tentacle glowing warm gold near the Sun, cyan-white near the bell
      const tGrad = ctx.createLinearGradient(baseX, baseY, endX, endY);
      tGrad.addColorStop(0, 'rgba(224, 242, 254, 0.86)');
      tGrad.addColorStop(0.45, 'rgba(253, 230, 138, 0.78)');
      tGrad.addColorStop(1, 'rgba(251, 146, 60, 0.58)');
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = Math.abs(t) <= 1 ? 2.1 : 1.35;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();

      // Golden solar plasma pearls flowing DOWN each tentacle from the Sun into the jellyfish's bell!
      for (let b = 0; b < 3; b++) {
        const flow = (1 - ((time * 1.35 + b * 0.33 + (t + 4) * 0.11) % 1));
        const inv = 1 - flow;
        const px = inv * inv * baseX + 2 * inv * flow * midX + flow * flow * endX;
        const py = inv * inv * baseY + 2 * inv * flow * midY + flow * flow * endY;
        ctx.fillStyle = flow > 0.5 ? 'rgba(255, 251, 235, 0.92)' : 'rgba(253, 224, 71, 0.88)';
        ctx.beginPath();
        ctx.arc(px, py, 1.8 + Math.sin(flow * Math.PI) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Draw the player's celestial Moon Jellyfish gliding upward (with tentacles embracing Sun during harvest)
  ship.angle = -Math.PI / 2; ship.vx = 0; ship.vy = -(180 + earthIntro.boost * 180);
  drawShipHull(cx, shipY, time, earthIntro.collectingSun ? { tentaclesWrappingSun: true, sunWarmth: ht } : null);

  if (earthIntro.collectingSun && earthIntro.sunHarvestT > 0.65) {
    const fAlpha = ((earthIntro.sunHarvestT - 0.65) / 0.35) * 0.82;
    ctx.fillStyle = `rgba(255, 251, 235, ${Math.min(0.82, fAlpha).toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function getUncollectedAroundPoint(wx, wy, cellRadius = 2) {
  const cGx = Math.floor(wx / CELL_SIZE);
  const cGy = Math.floor(wy / CELL_SIZE);
  const out = [];
  for (let gx = cGx - cellRadius; gx <= cGx + cellRadius; gx++) {
    for (let gy = cGy - cellRadius; gy <= cGy + cellRadius; gy++) {
      const objs = getObjectsInCell(gx, gy);
      for (const s of objs.stars) if (!state.collectedStarIds.has(s.id)) out.push({ ...s, _kind: 'star' });
      for (const g of objs.gas) if (!state.collectedStarIds.has(g.id)) out.push({ ...g, _kind: 'gas' });
      for (const b of objs.blackHoles) if (!state.collectedStarIds.has(b.id)) out.push({ ...b, _kind: 'blackhole' });
    }
  }
  out.sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy));
  return out;
}

function getCollectorFocusAnchor() {
  const mode = state.collectorFocusMode || 'escort';
  if (mode === 'waypoints' && waypoints.length) {
    return { x: waypoints[0].x, y: waypoints[0].y, label: waypoints[0].label || 'Waypoint Route' };
  }
  if (mode === 'custom_zone' && state.collectorFocusTarget && typeof state.collectorFocusTarget.x === 'number') {
    return state.collectorFocusTarget;
  }
  if (mode === 'nearest_sector') {
    const nearbyObjs = getUncollectedAroundPoint(ship.x, ship.y, 4);
    if (nearbyObjs.length) {
      return { x: nearbyObjs[0].x, y: nearbyObjs[0].y, label: 'Nearest Uncleared Sector' };
    }
  }
  return { x: ship.x, y: ship.y, label: 'Escort Ship' };
}

function updateNavigationAndWorld(dt) {
  if (earthIntro.active) {
    updateEarthIntro(dt);
    return;
  }
  if (!gameEntered) {
    cam.x += 12 * dt;
    cam.y += 4 * dt;
    ship.x = cam.x;
    ship.y = cam.y;
    return;
  }

  const stats = state.getShipStats();
  const inVoid = isVoidAt(ship.x, ship.y);
  const voidBoost = (inVoid ? 1.25 : 1.0) * (state.slingshotTimer > 0 ? 1.55 : 1.0);
  const accel = stats.accel * voidBoost;
  const maxSpd = stats.maxSpeed * voidBoost;

  let ax = 0, ay = 0;
  let manualSteer = false;
  let whaleAutoPilot = false;
  if (keys['KeyW'] || keys['ArrowUp']) ay -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) ay += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) ax -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) ax += 1;

  const applyCrispManualThrust = (dirX, dirY, mag = 1.0) => {
    manualSteer = true;
    // Rapid, responsive manual turning: blend velocity sharply toward desired heading
    const desiredVx = dirX * maxSpd * mag;
    const desiredVy = dirY * maxSpd * mag;
    const turnBlend = Math.min(1, dt * 8.2);
    ship.vx += (desiredVx - ship.vx) * turnBlend;
    ship.vy += (desiredVy - ship.vy) * turnBlend;
  };

  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    applyCrispManualThrust(ax / len, ay / len, 1.0);
    state.registerActiveInput(0.025 * dt * 10);
  } else if (mobileJoy.active && (Math.abs(mobileJoy.dx) > 0.01 || Math.abs(mobileJoy.dy) > 0.01)) {
    const jLen = Math.min(1, Math.hypot(mobileJoy.dx, mobileJoy.dy));
    applyCrispManualThrust(mobileJoy.dx / Math.max(0.01, jLen), mobileJoy.dy / Math.max(0.01, jLen), jLen);
    state.registerActiveInput(0.025 * dt * 10);
  } else if (mobileControlMode === 'tilt' && !mapOpen && !drawerOpen && !settingsOpen && (Math.abs(tiltState.dx) > 0.02 || Math.abs(tiltState.dy) > 0.02)) {
    const tLen = Math.min(1, Math.hypot(tiltState.dx, tiltState.dy));
    applyCrispManualThrust(tiltState.dx / Math.max(0.01, tLen), tiltState.dy / Math.max(0.01, tLen), tLen);
    state.registerActiveInput(0.022 * dt * 10);
  } else if (pointer.down && !mapOpen && (mobileControlMode === 'drag' || !isTouchPrimaryDevice())) {
    const targetWx = cam.x + (pointer.screenX - width / 2);
    const targetWy = cam.y + (pointer.screenY - height / 2);
    const dx = targetWx - ship.x;
    const dy = targetWy - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const pull = Math.min(1, dist / 140);
      applyCrispManualThrust(dx / dist, dy / dist, pull);
      state.registerActiveInput(0.02 * dt * 10);
    }
  } else if (state.autoPilotUnlocked && state.autoPilotEnabled) {
    // Fluid Swimming Auto-Pilot: commit to distant major cluster centers of mass and glide
    // smoothly with damped angular inertia + gentle fish-like undulation (zero jerky darting!)
    whaleAutoPilot = true;
    const nowSecAP = performance.now() * 0.001;
    autoPilotCommitTimer = Math.max(0, autoPilotCommitTimer - dt);

    if (waypoints.length) {
      autoPilotTarget = { x: waypoints[0].x, y: waypoints[0].y };
    } else {
      const distToCurrent = autoPilotTarget
        ? Math.hypot(autoPilotTarget.x - ship.x, autoPilotTarget.y - ship.y)
        : 0;
      const needsNewCluster = !autoPilotTarget || distToCurrent < 115 || autoPilotCommitTimer <= 0;
      if (needsNewCluster) {
        const candidates = getUncollectedAroundPoint(ship.x, ship.y, 5);
        if (candidates.length) {
          const fwdX = Math.cos(ship.angle);
          const fwdY = Math.sin(ship.angle);
          const objWeight = (o) => (o._kind === 'blackhole' ? 10.0 : (o._kind === 'gas' ? 5.0 : 1.0));
          const seeds = candidates.slice(0, 42);
          let bestScore = -1;
          let chosen = null;
          for (let sIdx = 0; sIdx < seeds.length; sIdx++) {
            const seed = seeds[sIdx];
            let sumW = 0, cx = 0, cy = 0;
            for (let j = 0; j < candidates.length; j++) {
              const o = candidates[j];
              const d2 = (o.x - seed.x) * (o.x - seed.x) + (o.y - seed.y) * (o.y - seed.y);
              if (d2 <= 270 * 270) {
                const w = objWeight(o);
                sumW += w;
                cx += o.x * w;
                cy += o.y * w;
              }
            }
            if (sumW <= 0) continue;
            cx /= sumW;
            cy /= sumW;
            const distShip = Math.hypot(cx - ship.x, cy - ship.y);
            // Ignore tiny crumbs right under the nose so the ship swims in long, tranquil arcs
            if (distShip < 165) continue;
            const dotFwd = ((cx - ship.x) * fwdX + (cy - ship.y) * fwdY) / Math.max(1, distShip);
            // Strong forward-cone preference prevents abrupt U-turns
            const forwardBias = 0.25 + 0.75 * Math.max(0, (dotFwd + 0.35) / 1.35);
            const score = (sumW * forwardBias) / (1 + distShip / 720);
            if (score > bestScore) {
              bestScore = score;
              chosen = { x: cx, y: cy };
            }
          }
          if (!chosen) {
            // Fall back to a smooth point ahead in the direction of the densest nearby object
            const farCand = candidates.find((c) => Math.hypot(c.x - ship.x, c.y - ship.y) > 140) || candidates[0];
            chosen = { x: farCand.x, y: farCand.y };
          }
          autoPilotTarget = chosen;
          autoPilotCommitTimer = 4.5;
        } else {
          autoPilotTarget = null;
        }
      }
    }

    if (autoPilotTarget) {
      if (!autoPilotAim) {
        autoPilotAim = { x: autoPilotTarget.x, y: autoPilotTarget.y };
      } else {
        // Smoothly glide the aim point toward the new cluster center so heading never snaps
        const aimLerp = Math.min(1, dt * 1.15);
        autoPilotAim.x += (autoPilotTarget.x - autoPilotAim.x) * aimLerp;
        autoPilotAim.y += (autoPilotTarget.y - autoPilotAim.y) * aimLerp;
      }
      const desiredAngle = Math.atan2(autoPilotAim.y - ship.y, autoPilotAim.x - ship.x);
      let angDiff = desiredAngle - ship.angle;
      while (angDiff > Math.PI) angDiff -= Math.PI * 2;
      while (angDiff < -Math.PI) angDiff += Math.PI * 2;

      // Gentle, organic fish-swimming undulation layered onto damped angular inertia
      const swimSway = Math.sin(nowSecAP * 1.15) * 0.14;
      const desiredAngVel = Math.max(-0.92, Math.min(0.92, (angDiff + swimSway) * 0.9));
      shipAngVel += (desiredAngVel - shipAngVel) * Math.min(1, dt * 2.1);
      ship.angle += shipAngVel * dt;

      // Tranquil, uninterrupted gliding speed (gently eases on wider curves, never stops/stutters)
      const curveSlow = 1.0 - Math.min(0.18, Math.abs(angDiff) * 0.08);
      const cruiseSpd = maxSpd * 0.78 * curveSlow;
      const goalVx = Math.cos(ship.angle) * cruiseSpd;
      const goalVy = Math.sin(ship.angle) * cruiseSpd;
      ship.vx += (goalVx - ship.vx) * Math.min(1, dt * 1.85);
      ship.vy += (goalVy - ship.vy) * Math.min(1, dt * 1.85);
    } else {
      const gentleDrift = Math.sin(nowSecAP * 0.45) * 0.18;
      shipAngVel += (gentleDrift - shipAngVel) * Math.min(1, dt * 1.5);
      ship.angle += shipAngVel * dt;
      ship.vx += (Math.cos(ship.angle) * maxSpd * 0.48 - ship.vx) * Math.min(1, dt * 1.5);
      ship.vy += (Math.sin(ship.angle) * maxSpd * 0.48 - ship.vy) * Math.min(1, dt * 1.5);
    }
  } else {
    ship.vx += Math.cos(performance.now() * 0.0002) * 8 * dt;
    ship.vy += Math.sin(performance.now() * 0.00017) * 8 * dt;
  }

  // Auto-Buy Upgrades tick
  if (state.fullUniverseUnlocked && state.autoBuyUnlocked && state.autoBuyEnabled) {
    autoBuyTimer += dt;
    if (autoBuyTimer >= 0.85) {
      autoBuyTimer = 0;
      const bought = state.autoBuyCheapestUpgrade();
      if (bought) {
        if (bought._isEvolution) {
          audio.playUpgrade();
          startEvolutionAnimation(bought.prevHullId, bought);
        } else {
          triggerShipUpgradeFX(`⚡ Auto: ${bought.name}`, '#a7f3d0');
        }
        if (drawerOpen && activeTab === 'upgrades') renderSidePanel();
      }
    }
  }
  if (evolutionAnim.active) {
    evolutionAnim.t += dt;
    if (evolutionAnim.t >= evolutionAnim.duration) {
      evolutionAnim.active = false;
      evolutionAnim.t = evolutionAnim.duration;
    }
  }
  if (upgradeGlowPulse > 0) upgradeGlowPulse = Math.max(0, upgradeGlowPulse - dt * 1.4);


  const damp = manualSteer ? Math.pow(0.32, dt) : (whaleAutoPilot ? Math.pow(0.90, dt) : Math.pow(0.18, dt));
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpd) {
    ship.vx = (ship.vx / speed) * maxSpd;
    ship.vy = (ship.vy / speed) * maxSpd;
  }

  const prevX = ship.x, prevY = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  liveSpeedPx = Math.hypot(ship.vx, ship.vy);
  state.distanceTraveledWorld += Math.hypot(ship.x - prevX, ship.y - prevY);
  // Subtle velocity-coupled camera pullback so higher speeds visibly widen your cosmic horizon
  const speedNorm = Math.min(1, Math.max(0, (liveSpeedPx - 140) / 560));
  const targetSpeedZoom = state.slingshotTimer > 0 ? 0.80 : (1.0 - speedNorm * 0.14);
  speedZoomFactor += (targetSpeedZoom - speedZoomFactor) * Math.min(1, dt * 2.8);
  // Subtle measured sector-crossing chime/floater
  const curSc = getSectorCoords(ship.x, ship.y);
  const curSecKey = `${curSc.sx},${curSc.sy}`;
  if (lastSectorKey && lastSectorKey !== curSecKey && gameEntered) {
    const secLy = Math.round(SECTOR_SIZE * LY_PER_WORLD_UNIT);
    const secSt = getSectorStats(curSc.sx, curSc.sy, state.collectedStarIds);
    floaters.push({ x: ship.x, y: ship.y - 34, text: `Sector ${secSt.code} • ${secLy} ly grid`, life: 1.1, color: 'rgba(148, 163, 184, 0.82)' });
  }
  lastSectorKey = curSecKey;

  if (speed > 8 && !whaleAutoPilot) {
    const targetAngle = Math.atan2(ship.vy, ship.vx);
    let diff = targetAngle - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnGain = manualSteer ? 18.0 : 7.0;
    ship.angle += diff * Math.min(1, dt * turnGain);
  }

  cam.x += (ship.x - cam.x) * Math.min(1, dt * 4.2);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 4.2);

  trail.push({ x: ship.x, y: ship.y, life: 1.0 });
  if (trail.length > 48) trail.shift();
  for (const t of trail) t.life -= dt * 1.05;

  const lastHist = mapHistory[mapHistory.length - 1];
  if (!lastHist || Math.hypot(ship.x - lastHist.x, ship.y - lastHist.y) > 45) {
    mapHistory.push({ x: ship.x, y: ship.y });
    if (mapHistory.length > 160) mapHistory.shift();
  }

  camZoom += (targetCamZoom - camZoom) * Math.min(1, dt * 7);
  if (waypoints.length && Math.hypot(ship.x - waypoints[0].x, ship.y - waypoints[0].y) < 68) {
    waypoints.shift();
    if (mapOpen) renderStarMap();
    saveLiveSession();
  }

  const pullRadius = stats.pullRadius;
  const nearby = getNearbyUncollectedObjects();
  const reg = getRegionAt(ship.x, ship.y);

  for (const s of nearby.stars) {
    const dx = ship.x - s.x;
    const dy = ship.y - s.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Tactile Magnetic Star Pull: stars visibly curve & accelerate into your hull when inside pull aura!
    if (dist < pullRadius * 1.15 && dist > 10) {
      const pullStrength = (1 - dist / (pullRadius * 1.15)) * 340;
      s.x += (dx / dist) * pullStrength * dt;
      s.y += (dy / dist) * pullStrength * dt;
    }
    if (dist < pullRadius * 0.62) {
      if (state.markObjectCollected(s.id, reg.id, 'star')) {
        const chain = state.registerHarvestChain();
        checkCurrentSectorCleared(s.x, s.y);
        if (mapOpen) renderStarMap();
        const gain = state.getActivePowerPerStar().mul(s.massMult || 1);
        const found = state.addStars(gain);
        found.forEach(showDiscoveryToast);
        state.registerActiveInput(0.08);
        spawnStardustBurst(s.x, s.y, s.core, 7);
        const chainTag = chain >= 3 ? ` (${chain}×)` : '';
        floaters.push({ x: s.x, y: s.y - 10, text: `+${gain.format()} M☉${chainTag}`, color: chain >= 5 ? '#fde68a' : s.core, life: 1.05 });
        audio.playHarvest(harvestNoteCounter++, chain);
      }
    }
  }

  for (const g of nearby.gas) {
    const dist = Math.hypot(ship.x - g.x, ship.y - g.y);
    if (dist < g.r + pullRadius * 0.35) {
      if (state.markObjectCollected(g.id, reg.id, 'gas')) {
        checkCurrentSectorCleared(g.x, g.y);
        const gain = state.getActivePowerPerStar().mul(g.massMult);
        const found = state.addStars(gain);
        found.forEach(showDiscoveryToast);
        state.registerActiveInput(0.16);
        spawnStardustBurst(g.x, g.y, g.tint, 18);
        floaters.push({ x: g.x, y: g.y - 14, text: `+${gain.format()} M☉ (${g.name})`, color: g.tint, life: 1.45 });
        audio.playGasHarvest();
      }
    }
  }

  for (const bh of nearby.blackHoles) {
    const dx = bh.x - ship.x;
    const dy = bh.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > bh.r && dist < bh.r * 9) {
      const gPull = (bh.supermassive ? 85 : 48) * (1 - dist / (bh.r * 9));
      ship.vx += (dx / dist) * gPull * dt;
      ship.vy += (dy / dist) * gPull * dt;
      // Gravity Slingshot Boost when skimming close to the accretion disk at speed!
      if (dist < bh.r * 4.5 && dist > bh.r * 1.4 && speed > maxSpd * 0.45 && state.slingshotTimer <= 0.5) {
        state.triggerSlingshotBoost();
        audio.playSlingshot();
        shockwaves.push({ x: ship.x, y: ship.y, r: 12, maxR: 190, life: 1.1, color: '#38bdf8' });
        floaters.push({ x: ship.x, y: ship.y - 28, text: '⚡ Gravity Slingshot! ×2.0 Yield +55% Speed', color: '#7dd3fc', life: 2.2 });
      }
    }
    if (dist < bh.r + pullRadius * 0.42) {
      if (state.markObjectCollected(bh.id, reg.id, 'blackhole')) {
        checkCurrentSectorCleared(bh.x, bh.y);
        const gain = state.getActivePowerPerStar().mul(bh.massMult);
        const found = state.addStars(gain);
        found.forEach(showDiscoveryToast);
        state.registerActiveInput(0.35);
        spawnStardustBurst(bh.x, bh.y, '#fb923c', 26);
        const label = bh.supermassive ? 'Supermassive Black Hole' : 'Black Hole';
        floaters.push({ x: bh.x, y: bh.y - 18, text: `+${gain.format()} M☉ (${label})`, color: '#fde68a', life: 1.8 });
        audio.playBlackHoleHarvest();
      }
    }
  }

  for (const lm of landmarks) {
    if (lm.inspectedCooldown > 0) lm.inspectedCooldown -= dt;
    const d = Math.hypot(ship.x - lm.x, ship.y - lm.y);
    if (d < lm.r + 26 && lm.inspectedCooldown <= 0) {
      lm.inspectedCooldown = 45;
      const isFirstDiscovery = state.discoverCodexLandmark(lm.entry.id);
      if (isFirstDiscovery) {
        const bonus = state.getActivePowerPerStar().mul(12);
        state.addStars(bonus);
        spawnStardustBurst(lm.x, lm.y, '#fde68a', 24);
        shockwaves.push({ x: lm.x, y: lm.y, r: 10, maxR: 130, life: 1.0, color: '#fde68a' });
        floaters.push({ x: lm.x, y: lm.y - 18, text: `✦ Discovered: ${lm.entry.name} (+${bonus.format()} M☉)`, color: '#fde68a', life: 2.2 });
        showDiscoveryToast(lm.entry, 3500, true);
      } else {
        // Revisiting an already-discovered landmark: show quiet non-intrusive toast without re-narrating
        showDiscoveryToast(lm.entry, 3500, true);
      }
    }
  }

  // Autonomous Non-Controlled Collector Fleet simulation (world-space flight & live harvesting)
  const desiredDrones = Math.min(24, state.getUpgradeLevel('solar_probe') + state.getUpgradeLevel('dyson_harvester') * 2 + state.getUpgradeLevel('von_neumann') * 2);
  while (droneFleet.length < desiredDrones) {
    const idx = droneFleet.length;
    const a = (idx * Math.PI * 2) / Math.max(1, desiredDrones);
    droneFleet.push({
      x: ship.x + Math.cos(a) * 42,
      y: ship.y + Math.sin(a) * 42,
      vx: 0, vy: 0, angle: a,
      ring: 38 + (idx % 3) * 18,
      speedBias: 0.9 + (idx % 4) * 0.08,
      phase: idx * 1.17,
      beamTarget: null,
      trail: []
    });
  }
  if (droneFleet.length > desiredDrones) droneFleet.length = desiredDrones;

  const focusAnchor = getCollectorFocusAnchor();
  const isEscortMode = (state.collectorFocusMode || 'escort') === 'escort';
  const rawFocusObjs = getUncollectedAroundPoint(focusAnchor.x, focusAnchor.y, isEscortMode ? 2 : 3);
  // In Escort mode, probes stay tightly tethered to the main ship and sweep stragglers in its flanks & wake
  const focusObjs = isEscortMode
    ? rawFocusObjs.filter((o) => Math.hypot(o.x - ship.x, o.y - ship.y) <= 360)
    : rawFocusObjs;
  // Escort probes match the main ship's speed (with catch-up overdrive if the ship boosts ahead)
  const baseDroneSpeed = Math.max(210, stats.maxSpeed * (state.isInfiniteMode() ? 1.6 : 1.05));
  const nowSec = performance.now() * 0.001;
  const harvestCooldown = state.isInfiniteMode() ? 0.35 : Math.max(1.1, 2.5 - state.getAutomationMirrorRatio() * 1.25);

  const shipBackX = -Math.cos(ship.angle);
  const shipBackY = -Math.sin(ship.angle);
  const shipSideX = -shipBackY;
  const shipSideY = shipBackX;

  for (let i = 0; i < droneFleet.length; i++) {
    const d = droneFleet[i];
    if (d.cd === undefined) d.cd = 0;
    if (d.cd > 0) d.cd -= dt;

    // Wingman / wake escort formation around the main ship
    const sideSign = i % 2 === 0 ? 1 : -1;
    const rank = Math.floor(i / 2) + 1;
    const flankOffset = (48 + rank * 22) * sideSign;
    const wakeOffset = 34 + rank * 20;
    let tx = isEscortMode
      ? ship.x + shipBackX * wakeOffset + shipSideX * flankOffset + Math.cos(nowSec * 1.2 + d.phase) * 14
      : focusAnchor.x + Math.cos(nowSec * (0.65 + (i % 3) * 0.2) + d.phase) * (d.ring * 2.2);
    let ty = isEscortMode
      ? ship.y + shipBackY * wakeOffset + shipSideY * flankOffset + Math.sin(nowSec * 1.2 + d.phase) * 14
      : focusAnchor.y + Math.sin(nowSec * (0.65 + (i % 3) * 0.2) + d.phase) * (d.ring * 2.2);
    d.beamTarget = null;

    const distFromShip = Math.hypot(d.x - ship.x, d.y - ship.y);
    const mustCatchUp = isEscortMode && distFromShip > 410;

    if (!mustCatchUp && focusObjs.length) {
      const cand = focusObjs[i % focusObjs.length];
      if (cand && !state.collectedStarIds.has(cand.id)) {
        tx = cand.x;
        ty = cand.y;
        const distToCand = Math.hypot(cand.x - d.x, cand.y - d.y);
        if (distToCand < 150) {
          d.beamTarget = { x: cand.x, y: cand.y };
        }
        if (distToCand < 34 && d.cd <= 0) {
          const dReg = getRegionAt(cand.x, cand.y);
          if (state.markObjectCollected(cand.id, dReg.id, cand._kind || 'star')) {
            d.cd = harvestCooldown;
            checkCurrentSectorCleared(cand.x, cand.y);
            const gain = state.getCollectorHarvestPower().mul(cand.massMult || 1);
            const found = state.addStars(gain);
            found.forEach((entry) => showDiscoveryToast(entry, 3500, false));
            spawnStardustBurst(cand.x, cand.y, cand.core || cand.tint || '#34d399', 6);
          }
        }
      }
    }

    const dx = tx - d.x;
    const dy = ty - d.y;
    const dist = Math.hypot(dx, dy) || 1;
    const spdCap = mustCatchUp ? baseDroneSpeed * 1.45 : baseDroneSpeed * d.speedBias;
    const desiredSpd = Math.min(spdCap, dist * 4.4);
    const dvx = (dx / dist) * desiredSpd;
    const dvy = (dy / dist) * desiredSpd;
    d.vx += (dvx - d.vx) * Math.min(1, dt * 6.0);
    d.vy += (dvy - d.vy) * Math.min(1, dt * 6.0);
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (Math.hypot(d.vx, d.vy) > 6) d.angle = Math.atan2(d.vy, d.vx);
    if (Math.random() < 0.35) {
      d.trail.push({ x: d.x, y: d.y });
      if (d.trail.length > 10) d.trail.shift();
    }
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 5.2);
    sw.life -= dt * 1.15;
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 24 * dt; f.life -= dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
}

function drawCosmos(dt) {
  if (earthIntro.active) {
    drawEarthIntro(dt);
    return;
  }
  ctx.fillStyle = '#03050d';
  ctx.fillRect(0, 0, width, height);

  // Silky gradual (~11s smoothstep) cross-fade across 8 cosmic backdrops at steady brightness
  const desiredBg = pickBackdropKeyForPos(ship.x, ship.y);
  if (desiredBg !== bgNextKey && bgFade >= 0.92 && backdropReady[desiredBg]) {
    bgCurrentKey = bgNextKey;
    bgNextKey = desiredBg;
    bgFade = 0;
  }
  if (bgFade < 1) bgFade = Math.min(1, bgFade + dt * 0.09);

  const drawBackdropLayer = (key, alpha) => {
    const img = backdropImgs[key];
    if (!img || !backdropReady[key] || alpha <= 0.005) return;
    const scale = Math.max((width * 1.32) / img.width, (height * 1.32) / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const maxShiftX = (drawW - width) * 0.45;
    const maxShiftY = (drawH - height) * 0.45;
    const ox = Math.sin(cam.x * 0.00042) * maxShiftX;
    const oy = Math.sin(cam.y * 0.00042) * maxShiftY;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (width - drawW) / 2 - ox, (height - drawH) / 2 - oy, drawW, drawH);
    ctx.restore();
  };
  if (bgFade < 1) {
    const eased = bgFade * bgFade * (3 - 2 * bgFade);
    drawBackdropLayer(bgCurrentKey, 0.50 * (1 - eased));
    drawBackdropLayer(bgNextKey, 0.50 * eased);
  } else {
    drawBackdropLayer(bgNextKey, 0.50);
  }

  const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.18, width / 2, height / 2, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(3, 5, 13, 0.12)');
  vig.addColorStop(1, 'rgba(2, 4, 11, 0.76)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  const halfW = width / 2;
  const halfH = height / 2;
  const time = performance.now() * 0.001;

  const warpIntensity = Math.min(1, Math.max(0, (liveSpeedPx - 165) / 420)) * (state.slingshotTimer > 0 ? 1.45 : 1.0);
  const velDirX = liveSpeedPx > 1 ? ship.vx / liveSpeedPx : 0;
  const velDirY = liveSpeedPx > 1 ? ship.vy / liveSpeedPx : 0;
  for (const d of bgDust) {
    const span = 2400;
    const rx = ((d.x - cam.x * d.parallax) % span + span * 1.5) % span - span / 2;
    const ry = ((d.y - cam.y * d.parallax) % span + span * 1.5) % span - span / 2;
    const sx = halfW + rx, sy = halfH + ry;
    if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
    const a = 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.3 + d.twinkle));
    if (warpIntensity > 0.06 && d.parallax > 0.14) {
      const streakLen = (6 + 26 * warpIntensity) * d.parallax;
      ctx.strokeStyle = state.slingshotTimer > 0
        ? `rgba(253, 230, 138, ${(a * 0.85).toFixed(2)})`
        : `rgba(186, 230, 253, ${(a * 0.78).toFixed(2)})`;
      ctx.lineWidth = Math.max(0.8, d.r * 0.9);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - velDirX * streakLen, sy - velDirY * streakLen);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(226, 238, 255, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const stats = state.getShipStats();
  const pullRadius = stats.pullRadius;
  const nearby = getNearbyUncollectedObjects();

  // Apply smooth in-flight camera zoom (manual zoom * subtle velocity pullback)
  const effectiveZoom = Math.max(0.05, Math.min(1.45, camZoom * speedZoomFactor));
  ctx.save();
  ctx.translate(halfW, halfH);
  ctx.scale(effectiveZoom, effectiveZoom);
  ctx.translate(-halfW, -halfH);

  // Subtle Measured Cosmic Coordinate Grid (aligned to SECTOR_SIZE so movement & speed feel physically grounded)
  if (gameEntered) {
    const viewW = width / effectiveZoom;
    const viewH = height / effectiveZoom;
    const minWX = cam.x - viewW * 0.6;
    const maxWX = cam.x + viewW * 0.6;
    const minWY = cam.y - viewH * 0.6;
    const maxWY = cam.y + viewH * 0.6;
    const gridStride = effectiveZoom < 0.12 ? 4 : (effectiveZoom < 0.24 ? 2 : 1);
    const startSX = Math.floor(minWX / (SECTOR_SIZE * gridStride)) * gridStride;
    const endSX = Math.ceil(maxWX / (SECTOR_SIZE * gridStride)) * gridStride;
    const startSY = Math.floor(minWY / (SECTOR_SIZE * gridStride)) * gridStride;
    const endSY = Math.ceil(maxWY / (SECTOR_SIZE * gridStride)) * gridStride;

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1 / effectiveZoom;
    ctx.beginPath();
    for (let sxIdx = startSX; sxIdx <= endSX; sxIdx += gridStride) {
      const wx = halfW + (sxIdx * SECTOR_SIZE - cam.x);
      ctx.moveTo(wx, halfH + (minWY - cam.y));
      ctx.lineTo(wx, halfH + (maxWY - cam.y));
    }
    for (let syIdx = startSY; syIdx <= endSY; syIdx += gridStride) {
      const wy = halfH + (syIdx * SECTOR_SIZE - cam.y);
      ctx.moveTo(halfW + (minWX - cam.x), wy);
      ctx.lineTo(halfW + (maxWX - cam.x), wy);
    }
    ctx.stroke();

    // Crisp crosshair ticks & subtle coordinate labels at sector intersections
    const tick = 6 / effectiveZoom;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.font = `600 ${Math.round(9.5 / Math.max(0.18, effectiveZoom))}px Inter, monospace`;
    ctx.textAlign = 'left';
    for (let sxIdx = startSX; sxIdx <= endSX; sxIdx += gridStride) {
      for (let syIdx = startSY; syIdx <= endSY; syIdx += gridStride) {
        const ix = halfW + (sxIdx * SECTOR_SIZE - cam.x);
        const iy = halfH + (syIdx * SECTOR_SIZE - cam.y);
        ctx.beginPath();
        ctx.moveTo(ix - tick, iy); ctx.lineTo(ix + tick, iy);
        ctx.moveTo(ix, iy - tick); ctx.lineTo(ix, iy + tick);
        ctx.stroke();
        if (effectiveZoom >= 0.42) {
          const distFromSol = Math.round(Math.hypot(sxIdx * SECTOR_SIZE, syIdx * SECTOR_SIZE) * LY_PER_WORLD_UNIT);
          ctx.fillText(`${distFromSol.toLocaleString('en-US')} ly`, ix + 8 / effectiveZoom, iy - 6 / effectiveZoom);
        }
      }
    }
    ctx.restore();
  }

  const shipSx = halfW + (ship.x - cam.x);
  const shipSy = halfH + (ship.y - cam.y);

  // Draw multi-waypoint flight route line directly in space
  if (gameEntered && waypoints.length) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.lineWidth = 2 / Math.max(0.35, camZoom);
    ctx.setLineDash([10 / camZoom, 8 / camZoom]);
    ctx.beginPath();
    ctx.moveTo(shipSx, shipSy);
    waypoints.forEach((w) => {
      ctx.lineTo(halfW + (w.x - cam.x), halfH + (w.y - cam.y));
    });
    ctx.stroke();
    ctx.setLineDash([]);
    waypoints.forEach((w, idx) => {
      const wx = halfW + (w.x - cam.x);
      const wy = halfH + (w.y - cam.y);
      ctx.strokeStyle = idx === 0 ? 'rgba(253, 230, 138, 0.85)' : 'rgba(125, 211, 252, 0.72)';
      ctx.lineWidth = 1.6 / Math.max(0.4, camZoom);
      ctx.beginPath();
      ctx.arc(wx, wy, 11 / Math.max(0.5, camZoom), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = idx === 0 ? '#fde68a' : '#bae6fd';
      ctx.font = `700 ${Math.round(11 / Math.max(0.55, camZoom))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`WP ${idx + 1}`, wx, wy - 16 / Math.max(0.55, camZoom));
    });
    ctx.restore();
  }

  for (const g of nearby.gas) {
    const gx = halfW + (g.x - cam.x);
    const gy = halfH + (g.y - cam.y);
    const padG = g.r + Math.max(60, width * (1 / Math.max(0.06, camZoom)));
    if (gx < -padG || gx > width + padG || gy < -padG || gy > height + padG) continue;
    drawNebularGas(gx, gy, g, time);
  }

  for (const lm of landmarks) {
    const lx = halfW + (lm.x - cam.x);
    const ly = halfH + (lm.y - cam.y);
    if (lx < -80 || lx > width + 80 || ly < -80 || ly > height + 80) continue;
    const pulse = 1 + 0.12 * Math.sin(time * 2.5);
    drawDiffractionStar(lx, ly, 6.2 * pulse, '#fef3c7', 'rgba(196, 181, 253, 0.55)', true);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(lx, ly, lm.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(241, 245, 255, 0.88)';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🔭 ${lm.entry.name}`, lx, ly - lm.r - 10);
  }

  for (const s of nearby.stars) {
    const sx = halfW + (s.x - cam.x);
    const sy = halfH + (s.y - cam.y);
    const padS = Math.max(60, width * (1 / Math.max(0.06, camZoom)));
    if (sx < -padS || sx > width + padS || sy < -padS || sy > height + padS) continue;
    const dist = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (dist < pullRadius && gameEntered) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(shipSx, shipSy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
    const pulse = 0.86 + 0.18 * Math.sin(time * 2.1 + s.twinkleOffset);
    drawDiffractionStar(sx, sy, s.r * pulse, s.core, s.glow, s.spike);
  }

  for (const bh of nearby.blackHoles) {
    const bx = halfW + (bh.x - cam.x);
    const by = halfH + (bh.y - cam.y);
    const padB = Math.max(100, width * (1 / Math.max(0.06, camZoom)));
    if (bx < -padB || bx > width + padB || by < -padB || by > height + padB) continue;
    drawBlackHole(bx, by, bh, time);
  }

  if (!gameEntered) {
    ctx.restore();
    return;
  }

  for (const sw of shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(halfW + (sw.x - cam.x), halfH + (sw.y - cam.y), sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Expanding Gravitational Lensing Field scaling visibly with Gravitational Lantern upgrades
  const lensLvl = state.getUpgradeLevel('sweep_lens');
  const outerR = pullRadius * 0.64;
  const fieldGrad = ctx.createRadialGradient(shipSx, shipSy, outerR * 0.25, shipSx, shipSy, outerR);
  fieldGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
  fieldGrad.addColorStop(0.75, lensLvl >= 4 ? 'rgba(253, 230, 138, 0.07)' : 'rgba(125, 211, 252, 0.05)');
  fieldGrad.addColorStop(1, state.surgeTimer > 0 || upgradeGlowPulse > 0 ? 'rgba(253, 230, 138, 0.28)' : 'rgba(125, 211, 252, 0.16)');
  ctx.fillStyle = fieldGrad;
  ctx.beginPath();
  ctx.arc(shipSx, shipSy, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = state.surgeTimer > 0 || upgradeGlowPulse > 0 ? 'rgba(253, 230, 138, 0.45)' : 'rgba(125, 211, 252, 0.26)';
  ctx.lineWidth = 1.25 + Math.min(1.5, lensLvl * 0.08);
  ctx.beginPath();
  ctx.arc(shipSx, shipSy, outerR, 0, Math.PI * 2);
  ctx.stroke();

  if (lensLvl >= 2) {
    ctx.save();
    ctx.translate(shipSx, shipSy);
    ctx.rotate(time * 0.35);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // World-space Non-Controlled Collector Drones with visible harvest beams
  for (let i = 0; i < droneFleet.length; i++) {
    const d = droneFleet[i];
    const dx = halfW + (d.x - cam.x);
    const dy = halfH + (d.y - cam.y);
    if (d.beamTarget) {
      const tx = halfW + (d.beamTarget.x - cam.x);
      const ty = halfH + (d.beamTarget.y - cam.y);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.50)' : 'rgba(253, 230, 138, 0.46)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    // 5-Tier Evolving Bioluminescent Pilot Fish School!
    const pilotTier = state.getPilotFishTier().tier;
    const pilotScale = 0.88 + (pilotTier - 1) * 0.16;
    const glowR = 6.5 + pilotTier * 1.4;
    const remoraGlow = pilotTier >= 5
      ? (i % 2 === 0 ? 'rgba(196, 181, 253, 0.30)' : 'rgba(253, 230, 138, 0.30)')
      : (i % 2 === 0 ? 'rgba(125, 211, 252, 0.25)' : 'rgba(253, 230, 138, 0.25)');
    ctx.fillStyle = remoraGlow;
    ctx.beginPath();
    ctx.arc(dx, dy, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(d.angle);
    ctx.scale(pilotScale, pilotScale);
    const tailWiggle = Math.sin(time * (9.2 - pilotTier * 0.5) + d.phase) * 2.4;

    if (pilotTier === 1) {
      // Tier 1: Starlight Fry — delicate pearlescent translucent fry
      ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.90)' : 'rgba(254, 243, 199, 0.90)';
      ctx.beginPath();
      ctx.ellipse(1.5, 0, 3.8, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-2.0, 0);
      ctx.quadraticCurveTo(-4.8, tailWiggle * 0.6, -7.2, tailWiggle);
      ctx.stroke();
    } else if (pilotTier === 2) {
      // Tier 2: Banded Pilot Fish — sleek indigo-silver escort fish with iconic vertical bands
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.quadraticCurveTo(1.8, -2.6, -4.4, tailWiggle * 0.45);
      ctx.lineTo(-7.6, -2.5 + tailWiggle);
      ctx.lineTo(-5.8, tailWiggle * 0.75);
      ctx.lineTo(-7.6, 2.5 + tailWiggle);
      ctx.lineTo(-4.4, tailWiggle * 0.45);
      ctx.quadraticCurveTo(1.8, 2.6, 6.5, 0);
      ctx.closePath();
      ctx.fill();
      // Classic dark-indigo pilot fish bands
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.72)';
      ctx.lineWidth = 1.0;
      for (const bx of [2.2, 0, -2.2]) {
        ctx.beginPath(); ctx.moveTo(bx, -1.7); ctx.lineTo(bx, 1.7); ctx.stroke();
      }
    } else if (pilotTier === 3) {
      // Tier 3: Luminous Remoras — elongated cyan & gold remoras with glowing dorsal fin & stardust ribbon
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-6, tailWiggle * 0.7);
      ctx.quadraticCurveTo(-11, -tailWiggle * 0.8, -15, tailWiggle * 0.5);
      ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#fde68a';
      ctx.beginPath();
      ctx.moveTo(7.6, 0);
      ctx.quadraticCurveTo(2.0, -2.7, -5.2, tailWiggle * 0.5);
      ctx.lineTo(-8.8, -2.8 + tailWiggle);
      ctx.lineTo(-6.6, tailWiggle * 0.8);
      ctx.lineTo(-8.8, 2.8 + tailWiggle);
      ctx.lineTo(-5.2, tailWiggle * 0.5);
      ctx.quadraticCurveTo(2.0, 2.7, 7.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(4.2, 0, 1.0, 0, Math.PI * 2); ctx.fill();
    } else if (pilotTier === 4) {
      // Tier 4: Lantern Ribbon Eels — undulating golden-cyan bioluminescent ribbon swimmers
      ctx.strokeStyle = i % 2 === 0 ? '#38bdf8' : '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7.2, 0);
      ctx.bezierCurveTo(2, -tailWiggle * 0.7, -4, tailWiggle * 1.1, -11.5, -tailWiggle * 0.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.82)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.bezierCurveTo(2, -tailWiggle * 0.7, -4, tailWiggle * 1.1, -11.0, -tailWiggle * 0.8);
      ctx.stroke();
      // Golden lantern head glow
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.arc(7.4, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    } else {
      // Tier 5: Astral Raylings — miniature winged celestial manta raylings
      const wingFlap = Math.sin(time * 7.2 + d.phase) * 2.2;
      ctx.fillStyle = i % 2 === 0 ? '#c4b5fd' : '#fde68a';
      ctx.beginPath();
      ctx.moveTo(6.8, 0);
      ctx.quadraticCurveTo(1.5, -7.8 - wingFlap, -3.2, -3.5);
      ctx.lineTo(-4.6, 0);
      ctx.lineTo(-3.2, 3.5);
      ctx.quadraticCurveTo(1.5, 7.8 + wingFlap, 6.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4.4, 0);
      ctx.quadraticCurveTo(-8.5, tailWiggle * 0.6, -12.5, tailWiggle);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(2.5, 0, 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawShipHull(shipSx, shipSy, time);

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(halfW + (p.x - cam.x), halfH + (p.y - cam.y), p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, halfW + (f.x - cam.x), halfH + (f.y - cam.y));
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Crisp On-Canvas Astronomical Scale Bar + Live Speedometer + Harvest Field Span (screen-space)
  if (gameEntered && !zenMode && !mapOpen) {
    const isNarrow = width <= 760;
    const lyPerScreenPx = LY_PER_WORLD_UNIT / effectiveZoom;
    // Choose a clean architectural ruler span near ~92px
    const targetLy = lyPerScreenPx * (isNarrow ? 76 : 98);
    const niceSteps = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 150, 200, 250, 500, 1000, 2500, 5000];
    let rulerLy = niceSteps[0];
    for (const s of niceSteps) {
      if (s <= targetLy * 1.25) rulerLy = s;
    }
    const rulerPx = Math.max(46, Math.min(130, rulerLy / Math.max(1e-6, lyPerScreenPx)));
    const speedLyPerSec = liveSpeedPx * LY_PER_WORLD_UNIT;
    const maxSpeedLyPerSec = stats.maxSpeed * LY_PER_WORLD_UNIT;
    const speedFill = Math.min(1, liveSpeedPx / Math.max(1, stats.maxSpeed));
    const fieldDiameterLy = pullRadius * 1.28 * LY_PER_WORLD_UNIT;
    const formatLy = (v) => v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} kly` : (v >= 10 ? `${Math.round(v)} ly` : `${v.toFixed(1)} ly`);

    // Position: bottom-right just above flightZoomPill on desktop; top-right below Zen button on mobile
    const boxW = isNarrow ? 132 : 168;
    const boxH = isNarrow ? 50 : 62;
    const bx = width - boxW - (isNarrow ? 10 : 16);
    const by = isNarrow ? 46 : (height - boxH - 54);

    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 24, 0.56)';
    ctx.strokeStyle = state.slingshotTimer > 0 ? 'rgba(253, 230, 138, 0.48)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 11);
    ctx.fill();
    ctx.stroke();

    // Scale Bar Ruler (├───────┤)
    const rx = bx + 10;
    const ry = by + (isNarrow ? 14 : 17);
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx, ry - 3.5); ctx.lineTo(rx, ry + 3.5);
    ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.min(rulerPx, boxW - 58), ry);
    const rEnd = rx + Math.min(rulerPx, boxW - 58);
    ctx.moveTo(rEnd, ry - 3.5); ctx.lineTo(rEnd, ry + 3.5);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = `700 ${isNarrow ? 9.5 : 10.5}px Inter, monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(formatLy(rulerLy), bx + boxW - 9, ry + 3.5);

    // Live Velocity Bar + Readout (ly/s)
    const vy = by + (isNarrow ? 31 : 36);
    const barW = boxW - 20;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.beginPath();
    ctx.roundRect(rx, vy, barW, 4, 2);
    ctx.fill();
    const vGrad = ctx.createLinearGradient(rx, vy, rx + barW, vy);
    vGrad.addColorStop(0, '#38bdf8');
    vGrad.addColorStop(0.65, '#a78bfa');
    vGrad.addColorStop(1, '#fde68a');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.roundRect(rx, vy, Math.max(2, barW * speedFill), 4, 2);
    ctx.fill();

    ctx.fillStyle = state.slingshotTimer > 0 ? '#fde68a' : '#cbd5e1';
    ctx.font = `600 ${isNarrow ? 9 : 10}px Inter, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(`${speedLyPerSec.toFixed(1)} ly/s`, rx, vy - 4);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillText(`Max ${Math.round(maxSpeedLyPerSec)}`, bx + boxW - 9, vy - 4);

    if (!isNarrow) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.86)';
      ctx.font = '600 9.5px Inter, monospace';
      ctx.fillText(`Pull Field Ø ${formatLy(fieldDiameterLy)}`, rx, by + boxH - 8);
    }
    ctx.restore();
  } // Exit zoomed world space back to crisp screen space

  // Soft Peripheral Waypoint Glow in screen space
  drawPeripheralWaypointGlow(halfW, halfH, time);

  if (pointer.active && !drawerOpen && !mapOpen && !settingsOpen) {
    ctx.strokeStyle = pointer.down ? 'rgba(253, 230, 138, 0.7)' : 'rgba(186, 214, 255, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pointer.screenX, pointer.screenY, pointer.down ? 12 : 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (bigBangFlash > 0) {
    bigBangFlash = Math.max(0, bigBangFlash - dt * 0.65);
    ctx.fillStyle = `rgba(255, 250, 235, ${bigBangFlash})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function startEarthToSunLaunch() {
  earthIntro.active = true;
  earthIntro.progress = 0;
  earthIntro.collectingSun = false;
  earthIntro.sunHarvestT = 0;
  earthIntro.boost = 0;
  document.getElementById('hudTop').classList.add('zen-hidden');
  document.getElementById('locationBanner').classList.add('zen-hidden');
  document.getElementById('bottomHint').classList.add('zen-hidden');
  document.getElementById('flightZoomPill')?.classList.add('zen-hidden');
  const lb = document.getElementById('launchBanner');
  if (lb) lb.classList.add('active');
}

function enterCosmosNow(forceSkipIntro = false) {
  if (gameEntered) return;
  gameEntered = true;
  try { audio.unlock(); } catch (_) {}
  saveLiveSession();
  document.getElementById('titleCurtain').classList.add('hidden');

  const isBrandNewRun = !forceSkipIntro && !state.collectedStarIds.has('sol_origin') && state.lifetimeStars.lt(1);
  if (isBrandNewRun) {
    startEarthToSunLaunch();
  } else {
    document.getElementById('hudTop').classList.remove('zen-hidden');
    document.getElementById('locationBanner').classList.remove('zen-hidden');
    document.getElementById('bottomHint').classList.remove('zen-hidden');
      document.getElementById('flightZoomPill')?.classList.remove('zen-hidden');
  }
}

function stopAuditionAudio() {
  if (auditionAudio) {
    auditionAudio.pause();
    auditionAudio.currentTime = 0;
    auditionAudio = null;
  }
}

let currentLangCode = localStorage.getItem('star_collector_lang_v1') || 'en-US';
if (!LANGUAGES[currentLangCode]) currentLangCode = 'en-US';

function populateLanguageSelect() {
  const sel = document.getElementById('languageSelect');
  if (!sel) return;
  sel.innerHTML = '';
  Object.entries(LANGUAGES).forEach(([code, info]) => {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = info.name;
    sel.appendChild(opt);
  });
  sel.value = currentLangCode;
}

function applyLanguage(code) {
  if (!LANGUAGES[code]) code = 'en-US';
  currentLangCode = code;
  try { localStorage.setItem('star_collector_lang_v1', code); } catch (_) {}
  audio.setLanguage(code);
  const t = LANGUAGES[code];
  document.documentElement.lang = code;
  document.documentElement.dir = t.dir || 'ltr';

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  if (!state.lifetimeStars.gt(0)) setText('enterCosmosBtn', t.enter);
  setText('titleLoadBtn', t.saves);
  setText('openMapBtn', t.map);
  setText('openUpgradesBtn', t.ship);
  setText('openPhysicsBtn', t.physics);
  setText('settingsBtn', t.settings);
  setText('zenBtn', t.zen);
  setText('zenRestoreBtn', t.showHud);
  setText('settingsLangLabel', t.langLabel);
  setText('settingsAudioLabel', t.audioLabel);
  setText('settingsVoiceLabel', t.voiceLabel);
  setText('testVoiceBtn', `▶ ${t.previewVoice}`);
  const codexBtn = document.getElementById('openCodexBtn');
  if (codexBtn) codexBtn.innerHTML = `${t.codex} (<span id="codexCount">${state.discoveredIds.length}</span>/${CODEX_ENTRIES.length})`;
  const sh = document.querySelector('.settings-header span');
  if (sh) sh.textContent = t.settingsTitle;
}

function populateVoiceSelect() {
  const sel = document.getElementById('voiceSelect');
  if (!sel) return;
  const saved = localStorage.getItem('star_collector_voice_v1') || sel.value || 'auto';
  sel.innerHTML = `
    <option value="auto">Auto (Alternating Approved 4)</option>
    <optgroup label="Approved Voices (US English)">
      ${VOICE_SAMPLES.filter((v) => v.accent === 'US').map((v) => `<option value="${v.id}">${v.label}</option>`).join('')}
    </optgroup>
    <optgroup label="British Equivalents (UK English)">
      ${VOICE_SAMPLES.filter((v) => v.accent === 'UK').map((v) => `<option value="${v.id}">${v.label}</option>`).join('')}
    </optgroup>
  `;
  sel.value = saved;
  audio.setCustomVoice(sel.value);
}

let lastFrame = 0;
let uiTimer = 0;
let saveTimer = 0;

function gameLoop(ts) {
  requestAnimationFrame(gameLoop);
  if (!lastFrame) lastFrame = ts;
  const dt = Math.min(0.1, (ts - lastFrame) / 1000);
  lastFrame = ts;

  if (gameEntered) {
    const found = state.tick(dt);
    found.forEach(showDiscoveryToast);
    checkFreeSectionModal();
  }

  updateNavigationAndWorld(dt);
  drawCosmos(dt);
  if (mapOpen && performance.now() - lastMapLiveRedraw > 55) {
    lastMapLiveRedraw = performance.now();
    renderStarMap();
  }

  uiTimer += dt;
  if (uiTimer >= 0.16) {
    uiTimer = 0;
    updateHUD();
    if (mapOpen) renderStarMap();
  }

  saveTimer += dt;
  if (saveTimer >= 1.5 && gameEntered) {
    saveTimer = 0;
    state.save();
    saveLiveSession();
  }

}

window.addEventListener('load', () => {
  canvas = document.getElementById('starCanvas');
  ctx = canvas.getContext('2d');
  mapCanvas = document.getElementById('mapCanvas');
  mapCtx = mapCanvas.getContext('2d');
  resizeCanvas();
  initCosmos();
  window.addEventListener('resize', resizeCanvas);

  audio.onTrackChange = (t) => {
    document.getElementById('trackBtn').textContent = `Track: ${t.name} (Switch)`;
  };
  audio.onSpeechStateChange = (speaking, queued) => {
    const stopBtn = document.getElementById('stopSpeechBtn');
    stopBtn.disabled = !speaking && queued === 0;
    stopBtn.textContent = speaking ? (queued > 0 ? `Stop (+${queued} queued)` : 'Stop Voice') : 'Stop Voice';
  };
  audio.onVoicesLoaded = populateVoiceSelect;
  populateVoiceSelect();

  const hadSave = state.hasAutosave();
  const offlineReport = state.load();
  if (hadSave && state.lifetimeStars.gt(0)) {
    document.getElementById('enterCosmosBtn').textContent = `Continue "${state.saveName}"`;
    document.getElementById('titleNewBtn').style.display = 'inline-block';
  }

  const skipLaunchBtn = document.getElementById('skipLaunchBtn');
  if (skipLaunchBtn) skipLaunchBtn.addEventListener('click', () => finishEarthIntro(true));
  const replayLaunchBtn = document.getElementById('replayLaunchBtn');
  if (replayLaunchBtn) {
    replayLaunchBtn.addEventListener('click', () => {
      toggleSettings(false);
      startEarthToSunLaunch();
    });
  }

  document.getElementById('enterCosmosBtn').addEventListener('click', () => {
    enterCosmosNow();
    if (offlineReport && offlineReport.gained.gt(0)) {
      const landed = applyOfflineLanding(offlineReport);
      const landNote = landed ? `<br/><br/>Your ship completed its offline flight (${landed.distLy.toLocaleString('en-US')} ly) and landed at <b>${landed.name}</b>.` : '';
      showModal(
        landed ? `Welcome Back — Arrived at ${landed.name}` : 'Welcome Back to the Cosmos',
        `While you were away (${Math.floor(offlineReport.seconds)}s), your companions drifted at the <b>1.0× Offline Rate</b> and gathered <b>${offlineReport.gained.format()} M☉</b>, banking <b>${Math.floor(offlineReport.overchargeAdded)}s</b> of Rested Overcharge.${landNote}`,
        [{ label: 'Continue Drifting', cls: 'primary' }]
      );
    }
  });
  document.getElementById('titleLoadBtn').addEventListener('click', () => { enterCosmosNow(true); openDrawer('saves'); });
  document.getElementById('titleNewBtn').addEventListener('click', () => { clearLiveSession(); state.resetAll(true); enterCosmosNow(); updateHUD(); });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (!gameEntered || typing) return;
    if (e.code === 'KeyM') {
      toggleMap();
    } else if ((e.code === 'KeyZ' || e.code === 'Backspace') && !earthIntro.active) {
      if (waypoints.length) {
        e.preventDefault();
        waypoints.pop();
        if (mapOpen) renderStarMap();
        saveLiveSession();
        floaters.push({ x: ship.x, y: ship.y - 26, text: `↩ Waypoint undone (${waypoints.length} left)`, color: '#7dd3fc', life: 1.5 });
      }
    } else if ((e.code === 'KeyX' || e.code === 'Delete') && !earthIntro.active) {
      if (waypoints.length) {
        e.preventDefault();
        waypoints = [];
        if (mapOpen) renderStarMap();
        saveLiveSession();
        floaters.push({ x: ship.x, y: ship.y - 26, text: '✕ All waypoints cleared', color: '#fde68a', life: 1.5 });
      }
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      audio.unlock();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  canvas.addEventListener('pointerdown', (e) => {
    if (!gameEntered || mapOpen) return;
    if (settingsOpen) toggleSettings(false);
    audio.unlock();
    pointer.down = true;
    pointer.active = true;
    pointer.screenX = e.clientX;
    pointer.screenY = e.clientY;
  });
  canvas.addEventListener('pointermove', (e) => {
    pointer.active = true;
    pointer.screenX = e.clientX;
    pointer.screenY = e.clientY;
  });
  window.addEventListener('pointerup', () => { pointer.down = false; });
  canvas.addEventListener('pointerleave', () => { pointer.active = false; });

  // Mobile iOS / Android two-finger pinch-to-zoom
  let pinchStartDist = 0;
  let pinchStartZoom = 1.0;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      pointer.down = false;
      pinchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchStartZoom = targetCamZoom;
    }
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchStartDist > 0) {
      e.preventDefault();
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const nextZ = Math.max(0.28, Math.min(1.35, pinchStartZoom * (d / pinchStartDist)));
      targetCamZoom = nextZ;
      const zr = document.getElementById('zoomReadout');
      if (zr) zr.textContent = `${targetCamZoom.toFixed(2).replace(/0$/, '')}×`;
    }
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) pinchStartDist = 0;
  }, { passive: true });

  // === Turn 19: Mobile Steering Controls (Thumb Joystick, Tilt-to-Steer & Mobile Audio Unlock) ===
  const mobileCtrlSel = document.getElementById('mobileControlSelect');
  if (mobileCtrlSel) {
    mobileCtrlSel.value = mobileControlMode;
    mobileCtrlSel.addEventListener('change', async (e) => {
      audio.unlock();
      const chosen = e.target.value;
      mobileControlMode = chosen;
      try { localStorage.setItem(MOBILE_CTRL_STORAGE_KEY, chosen); } catch (_) {}
      if (chosen === 'tilt') {
        await enableTiltSteering();
      }
      syncMobileControlsVisibility();
    });
  }
  const calTiltBtn = document.getElementById('calibrateTiltBtn');
  if (calTiltBtn) {
    calTiltBtn.addEventListener('click', async () => {
      audio.unlock();
      if (mobileControlMode === 'tilt') await enableTiltSteering();
      calibrateTiltNeutral();
    });
  }
  const tiltPill = document.getElementById('tiltStatusPill');
  if (tiltPill) {
    tiltPill.addEventListener('click', async () => {
      audio.unlock();
      await enableTiltSteering();
      calibrateTiltNeutral();
    });
  }
  const nextGoalWrap = document.getElementById('nextGoalWrap');
  if (nextGoalWrap) {
    nextGoalWrap.addEventListener('click', () => {
      if (window.innerWidth <= 760) {
        const upBtn = document.getElementById('openUpgradesBtn');
        if (upBtn) upBtn.click();
      }
    });
  }

  // Virtual Thumb Joystick pointer + touch handler (works seamlessly on iOS, Android & desktop)
  const joyEl = document.getElementById('mobileJoystick');
  const stickEl = document.getElementById('joystickStick');
  if (joyEl && stickEl) {
    const maxR = 32;
    const updateJoyFromPoint = (clientX, clientY) => {
      const rect = joyEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      stickEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const normD = dist / maxR;
      if (normD < 0.12) {
        mobileJoy.dx = 0;
        mobileJoy.dy = 0;
      } else {
        mobileJoy.dx = dx / maxR;
        mobileJoy.dy = dy / maxR;
      }
    };
    const endJoy = () => {
      mobileJoy.active = false;
      mobileJoy.pointerId = null;
      mobileJoy.dx = 0;
      mobileJoy.dy = 0;
      joyEl.classList.remove('active');
      stickEl.style.transform = 'translate(0px, 0px)';
    };
    joyEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      audio.unlock();
      mobileJoy.active = true;
      mobileJoy.pointerId = e.pointerId;
      joyEl.classList.add('active');
      try { joyEl.setPointerCapture(e.pointerId); } catch (_) {}
      updateJoyFromPoint(e.clientX, e.clientY);
    });
    joyEl.addEventListener('pointermove', (e) => {
      if (!mobileJoy.active || (mobileJoy.pointerId !== null && e.pointerId !== mobileJoy.pointerId)) return;
      e.stopPropagation();
      e.preventDefault();
      updateJoyFromPoint(e.clientX, e.clientY);
    });
    joyEl.addEventListener('pointerup', (e) => {
      if (mobileJoy.pointerId !== null && e.pointerId !== mobileJoy.pointerId) return;
      e.stopPropagation();
      endJoy();
    });
    joyEl.addEventListener('pointercancel', endJoy);
  }
  window.addEventListener('resize', syncMobileControlsVisibility);
  window.addEventListener('touchstart', () => audio.unlock(), { passive: true, once: true });

  let mapPinchStartDist = 0;
  let mapPinchStartScale = 0.14;
  let mapJustPinchedUntil = 0;

  mapCanvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      mapPinchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const rect = mapCanvas.getBoundingClientRect();
      mapPinchStartScale = getEffectiveMapScale(rect.width, rect.height);
      mapJustPinchedUntil = performance.now() + 450;
    }
  }, { passive: true });

  mapCanvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && mapPinchStartDist > 0) {
      e.preventDefault();
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      mapCustomScale = Math.max(0.035, Math.min(0.65, mapPinchStartScale * (d / mapPinchStartDist)));
      mapJustPinchedUntil = performance.now() + 450;
      renderStarMap();
    }
  }, { passive: false });

  mapCanvas.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) mapPinchStartDist = 0;
  }, { passive: true });

  const mapTopCloseBtn = document.getElementById('mapTopCloseBtn');
  if (mapTopCloseBtn) {
    mapTopCloseBtn.addEventListener('click', () => {
      const cb = document.getElementById('closeMapBtn');
      if (cb) cb.click();
    });
  }
  const mapOverlayEl = document.getElementById('mapOverlay');
  if (mapOverlayEl) {
    mapOverlayEl.addEventListener('click', (e) => {
      if (e.target === mapOverlayEl) {
        const cb = document.getElementById('closeMapBtn');
        if (cb) cb.click();
      }
    });
  }
  const stepMapZoom = (factor) => {
    const rect = mapCanvas.getBoundingClientRect();
    const cur = getEffectiveMapScale(rect.width, rect.height);
    mapCustomScale = Math.max(0.035, Math.min(0.65, cur * factor));
    renderStarMap();
  };
  const mzIn = document.getElementById('mapZoomInBtn');
  if (mzIn) mzIn.addEventListener('click', () => stepMapZoom(1.25));
  const mzOut = document.getElementById('mapZoomOutBtn');
  if (mzOut) mzOut.addEventListener('click', () => stepMapZoom(0.80));

  mapCanvas.addEventListener('click', (e) => {
    if (performance.now() < mapJustPinchedUntil) return;
    const rect = mapCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const scale = getEffectiveMapScale(rect.width, rect.height);
    let tx = ship.x + (mx - rect.width / 2) / scale;
    let ty = ship.y + (my - rect.height / 2) / scale;

    // Snap onto nearest uncollected star, gas cloud, or black hole within click radius
    const snapRadius = Math.max(90, 28 / scale);
    const cGx = Math.floor(tx / CELL_SIZE);
    const cGy = Math.floor(ty / CELL_SIZE);
    let bestObj = null;
    let bestDist = snapRadius;
    let sectorCount = 0;

    for (let gx = cGx - 2; gx <= cGx + 2; gx++) {
      for (let gy = cGy - 2; gy <= cGy + 2; gy++) {
        const objs = getObjectsInCell(gx, gy);
        for (const list of [objs.stars, objs.gas, objs.blackHoles]) {
          for (const o of list) {
            if (state.collectedStarIds.has(o.id)) continue;
            const d = Math.hypot(o.x - tx, o.y - ty);
            if (d < 280) sectorCount++;
            if (d < bestDist) {
              bestDist = d;
              bestObj = o;
            }
          }
        }
      }
    }

    if (bestObj) {
      tx = bestObj.x;
      ty = bestObj.y;
    }

    const hintEl = document.querySelector('.map-hint-chip');
    if (mapPinCollectorMode) {
      const regHit = getRegionAt(tx, ty);
      state.collectorFocusMode = 'custom_zone';
      state.collectorFocusTarget = { x: tx, y: ty, label: regHit.name.split(' (')[0] };
      state.save();
      mapPinCollectorMode = false;
      const pinBtn = document.getElementById('mapPinCollectorBtn');
      if (pinBtn) {
        pinBtn.classList.remove('pin-mode-active');
        pinBtn.textContent = '📍 Pin Collector Focus on Map';
      }
      const mapSel = document.getElementById('mapCollectorFocus');
      if (mapSel) mapSel.value = 'custom_zone';
      if (hintEl) hintEl.textContent = `Collector focus pinned to ${state.collectorFocusTarget.label} — watch your drones fly there live!`;
      renderStarMap();
      return;
    }
    if (sectorCount === 0) {
      waypoints.push({ x: tx, y: ty, label: 'Cleared / Void Space' });
      if (hintEl) hintEl.textContent = 'Empty or cleared space — click a bright star dot to target uncollected stars';
    } else {
      waypoints.push({ x: tx, y: ty, label: `${sectorCount} uncollected nearby` });
      if (hintEl) hintEl.textContent = `Route point #${waypoints.length} added (${sectorCount} uncollected nearby) — click more to extend line`;
    }
    renderStarMap();
  });

  mapCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = mapCanvas.getBoundingClientRect();
    const cur = getEffectiveMapScale(rect.width, rect.height);
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    mapCustomScale = Math.max(0.035, Math.min(0.65, cur * factor));
    renderStarMap();
  }, { passive: false });

  document.querySelectorAll('.zoom-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      mapZoomMode = btn.dataset.zoom;
      mapCustomScale = null;
      document.querySelectorAll('.zoom-btn').forEach((b) => b.classList.toggle('active-tab-pill', b === btn));
      renderStarMap();
    });
  });

  document.getElementById('openMapBtn').addEventListener('click', () => { audio.unlock(); toggleMap(); });
  document.getElementById('closeMapBtn').addEventListener('click', () => toggleMap(false));
  document.getElementById('centerMeBtn').addEventListener('click', () => {
    mapZoomMode = 'local';
    mapCustomScale = null;
    document.querySelectorAll('.zoom-btn').forEach((b) => b.classList.toggle('active-tab-pill', b.dataset.zoom === 'local'));
    renderStarMap();
  });
  const setFlightZoom = (z) => {
    targetCamZoom = Math.max(0.06, Math.min(1.45, Number(z) || 1.0));
    const zr = document.getElementById('zoomReadout');
    if (zr) zr.textContent = `${targetCamZoom.toFixed(2).replace(/0$/, '')}×`;
  };
  canvas.addEventListener('wheel', (e) => {
    if (!gameEntered || earthIntro.active || mapOpen || drawerOpen || settingsOpen) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setFlightZoom(targetCamZoom * factor);
  }, { passive: false });
  document.getElementById('zoomOutBtn')?.addEventListener('click', () => setFlightZoom(targetCamZoom * 0.82));
  document.getElementById('zoomInBtn')?.addEventListener('click', () => setFlightZoom(targetCamZoom * 1.22));
  window.addEventListener('keydown', (e) => {
    if (!gameEntered || earthIntro.active || mapOpen || e.target.tagName === 'INPUT') return;
    if (e.key === '-' || e.key === '_') setFlightZoom(targetCamZoom * 0.84);
    if (e.key === '=' || e.key === '+') setFlightZoom(targetCamZoom * 1.18);
  });

  document.getElementById('undoWaypointBtn')?.addEventListener('click', () => {
    waypoints.pop();
    renderStarMap();
    saveLiveSession();
  });

  document.getElementById('clearWaypointBtn').addEventListener('click', () => { waypoints = []; renderStarMap(); });
  document.getElementById('returnSolBtn').addEventListener('click', () => { waypoints = [{ x: 0, y: 0, label: 'Sol (Origin)' }]; renderStarMap(); });

  document.getElementById('settingsBtn').addEventListener('click', () => { audio.unlock(); toggleSettings(); });
  document.getElementById('closeSettingsBtn').addEventListener('click', () => toggleSettings(false));

  document.getElementById('openUpgradesBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'upgrades') closeDrawer(); else openDrawer('upgrades'); });
  document.getElementById('openPhysicsBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'physics') closeDrawer(); else openDrawer('physics'); });
  document.getElementById('openCodexBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'codex') closeDrawer(); else openDrawer('codex'); });
  document.getElementById('openPrestigeBtn').addEventListener('click', () => { audio.unlock(); openDrawer('prestige'); });
  document.getElementById('openSavesBtn').addEventListener('click', () => { audio.unlock(); openDrawer('saves'); });
  document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => { activeTab = btn.dataset.tab; syncTabButtons(); renderSidePanel(); });
  });

  document.getElementById('toastInspectBtn').addEventListener('click', () => {
    if (toastTimer) clearTimeout(toastTimer);
    document.getElementById('discoveryToast')?.classList.remove('show');
    if (lastToastEntry) openTelescopeObservation(lastToastEntry, false);
  });
  document.getElementById('toastSpeakBtn').addEventListener('click', () => { if (lastToastEntry) audio.playNarration(CODEX_AUDIO[lastToastEntry.audioKey || lastToastEntry.id], true, true); });

  const wireSlider = (id, channel, initVal) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = Math.round(initVal * 100);
    el.addEventListener('input', () => {
      audio.unlock();
      audio.setMixerLevel(channel, Number(el.value) / 100);
    });
  };
  wireSlider('brownNoiseSlider', 'brown', audio.brownLevel);
  wireSlider('musicVolSlider', 'music', audio.musicLevel);
  wireSlider('vinylSlider', 'vinyl', audio.vinylLevel);
  wireSlider('chimeVolSlider', 'chimes', audio.chimeLevel);

  document.getElementById('lofiBtn').addEventListener('click', () => {
    audio.unlock();
    const on = audio.toggleMusic();
    const btn = document.getElementById('lofiBtn');
    btn.textContent = on ? 'Lo-Fi: On' : 'Lo-Fi: Off';
    btn.classList.toggle('muted-pill', !on);
  });
  document.getElementById('trackBtn').addEventListener('click', () => {
    audio.unlock();
    const t = audio.nextTrack();
    document.getElementById('trackBtn').textContent = `Track: ${t.name} (Switch)`;
  });
  document.getElementById('chimesBtn').addEventListener('click', () => {
    audio.unlock();
    const on = audio.toggleCollectSfx();
    const btn = document.getElementById('chimesBtn');
    btn.textContent = on ? 'Chimes: On' : 'Chimes: Off';
    btn.classList.toggle('muted-pill', !on);
  });
  document.getElementById('voiceBtn').addEventListener('click', () => {
    const on = audio.toggleVoice();
    const btn = document.getElementById('voiceBtn');
    btn.textContent = on ? 'Voice: On' : 'Voice: Off';
    btn.classList.toggle('muted-pill', !on);
  });
  document.getElementById('stopSpeechBtn').addEventListener('click', () => audio.stopSpeech());

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.setVoiceMode(btn.dataset.vmode);
      document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active-tab-pill', b === btn));
    });
  });

  document.getElementById('voiceSelect').addEventListener('change', (e) => {
    audio.setCustomVoice(e.target.value);
    try { localStorage.setItem('star_collector_voice_v1', e.target.value); } catch (_) {}
  });
  const langSel = document.getElementById('languageSelect');
  if (langSel) {
    populateLanguageSelect();
    applyLanguage(currentLangCode);
    langSel.addEventListener('change', (e) => {
      applyLanguage(e.target.value);
    });
  }
  populateVoiceSelect();

  document.getElementById('testVoiceBtn').addEventListener('click', () => {
    audio.unlock();
    stopAuditionAudio();
    const chosenId = document.getElementById('voiceSelect')?.value || 'auto';
    let sample = VOICE_SAMPLES.find((v) => v.id === chosenId);
    if (!sample) {
      const wantAccent = currentLangCode === 'en-GB' ? 'UK' : 'US';
      const pool = VOICE_SAMPLES.filter((v) => v.accent === wantAccent && (audio.voiceMode === 'alternate' || v.gender === audio.voiceMode));
      sample = pool[Math.floor(Math.random() * pool.length)] || VOICE_SAMPLES[0];
    }
    audio.playNarration(sample.file, true, true);
  });

  const setZen = (val) => {
    zenMode = val;
    document.getElementById('hudTop').classList.toggle('zen-hidden', zenMode);
    document.getElementById('bottomHint').classList.toggle('zen-hidden', zenMode);
    document.getElementById('flightZoomPill')?.classList.toggle('zen-hidden', zenMode);
    document.getElementById('zenRestoreBtn').classList.toggle('visible', zenMode);
    if (zenMode) { closeDrawer(); toggleSettings(false); }
  };
  document.getElementById('zenBtn').addEventListener('click', () => { audio.unlock(); setZen(true); });
  document.getElementById('zenRestoreBtn').addEventListener('click', () => setZen(false));

  document.getElementById('overchargeBtn').addEventListener('click', () => {
    audio.unlock();
    if (state.overchargeBank > 0) { state.overchargeActive = !state.overchargeActive; updateHUD(); }
  });
  function resolveOfflineDestination() {
    const destId = state.offlineDestinationId || 'stay';
    if (destId === 'stay') return null;
    if (destId === 'waypoint') {
      if (!waypoints.length) return null;
      const last = waypoints[waypoints.length - 1];
      return { id: 'waypoint', name: last.label || 'Final Plotted Waypoint', x: last.x, y: last.y };
    }
    const found = OFFLINE_DESTINATIONS.find((d) => d.id === destId);
    if (!found || found.x === null) return null;
    return found;
  }

  function applyOfflineLanding(offlineRes) {
    const dest = resolveOfflineDestination();
    if (!dest) return null;
    const dist = Math.hypot(dest.x - ship.x, dest.y - ship.y);
    state.distanceTraveledWorld += dist;
    ship.x = dest.x;
    ship.y = dest.y;
    ship.vx = 0;
    ship.vy = 0;
    cam.x = ship.x;
    cam.y = ship.y;
    if (dest.id === 'waypoint') waypoints = [];
    state.save();
    saveLiveSession();
    return { name: dest.name, distLy: Math.round(dist * LY_PER_WORLD_UNIT) };
  }

  function syncOfflineDestSelects() {
    const optsHtml = OFFLINE_DESTINATIONS.map((d) => `<option value="${d.id}">${d.name}</option>`).join('');
    ['settingsOfflineDest', 'mapOfflineDest'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = optsHtml;
      el.value = state.offlineDestinationId || 'orion_nebula';
      el.onchange = () => {
        state.offlineDestinationId = el.value;
        state.save();
        ['settingsOfflineDest', 'mapOfflineDest'].forEach((other) => {
          const o = document.getElementById(other);
          if (o && o !== el) o.value = state.offlineDestinationId;
        });
      };
    });
  }
  syncOfflineDestSelects();

  const mapColSel = document.getElementById('mapCollectorFocus');
  if (mapColSel) {
    mapColSel.value = state.collectorFocusMode || 'escort';
    mapColSel.addEventListener('change', () => {
      state.collectorFocusMode = mapColSel.value;
      state.save();
      if (drawerOpen && activeTab === 'upgrades') renderSidePanel();
      renderStarMap();
    });
  }
  const mapPinBtn = document.getElementById('mapPinCollectorBtn');
  if (mapPinBtn) {
    mapPinBtn.addEventListener('click', () => {
      mapPinCollectorMode = !mapPinCollectorMode;
      mapPinBtn.classList.toggle('pin-mode-active', mapPinCollectorMode);
      mapPinBtn.textContent = mapPinCollectorMode
        ? '✓ Click Anywhere on Map to Pin Collectors'
        : '📍 Pin Collector Focus on Map';
      const hintEl = document.querySelector('.map-hint-chip');
      if (hintEl) {
        hintEl.textContent = mapPinCollectorMode
          ? 'Click any sector or star cluster on the map to assign your Collector Drones there'
          : 'Click map to plot multi-waypoint route • Z undo WP • X clear route';
      }
    });
  }

  document.getElementById('layerJumpBtn')?.addEventListener('click', () => {
    audio.unlock();
    const sel = document.getElementById('layerJumpSelect');
    const presetId = sel ? sel.value : 'act2';
    const p = state.jumpToLayerPreset(presetId);
    ship.x = p.pos.x;
    ship.y = p.pos.y;
    ship.vx = 0;
    ship.vy = 0;
    cam.x = ship.x;
    cam.y = ship.y;
    if (earthIntro.active) finishEarthIntro(true);
    toggleSettings(false);
    triggerShipUpgradeFX(`⚡ ${p.name}`, '#fde68a');
    updateHUD();
    if (drawerOpen) renderSidePanel();
    saveLiveSession();
  });

  document.getElementById('simOfflineBtn').addEventListener('click', () => {
    audio.unlock();
    toggleSettings(false);
    const res = state.applyOfflineSeconds(900);
    const landed = applyOfflineLanding(res);
    const landNote = landed
      ? `<br/><br/><b>Offline Flight Complete:</b> Your vessel cruised <b>${landed.distLy.toLocaleString('en-US')} ly</b> and landed cleanly at <b>${landed.name}</b>.`
      : '';
    updateHUD();
    showModal(
      landed ? `Arrived at ${landed.name}` : 'Simulated 15 Minutes Offline (1.0× Rate)',
      `Your automated companions gathered <b>${res.gained.format()} M☉</b> at the 1.0× offline rate and banked <b>${Math.floor(res.overchargeAdded)}s</b> of Rested Overcharge.${landNote}`,
      [{ label: 'Return to Space', cls: 'primary', onClick: () => { if (drawerOpen) renderSidePanel(); } }]
    );
  });
  document.getElementById('warpBtn').addEventListener('click', () => {
    const speeds = [1, 10, 100];
    state.timeWarp = speeds[(speeds.indexOf(state.timeWarp) + 1) % speeds.length];
    document.getElementById('warpBtn').textContent = `Speed: ${state.timeWarp}×`;
  });

  document.getElementById('importFileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        state.hydrate(parsed);
        state.saveNamedSlot(parsed.saveName || file.name.replace(/\.json$/i, ''));
        renderSidePanel();
        updateHUD();
      } catch (_) {
        showModal('Import Failed', 'That file does not appear to be a valid Star Collector .json save.', [{ label: 'OK' }]);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('triggerBigBangBtn').addEventListener('click', () => {
    audio.unlock();
    if (!state.canTriggerBigBang()) return;
    openObservableUniverseFinale();
  });

  setInterval(() => {
    if (drawerOpen && (activeTab === 'upgrades' || activeTab === 'prestige' || activeTab === 'physics')) renderSidePanel();
  }, 900);

  // Fullscreen toggle + responsive ResizeObserver so fullscreen never breaks or stretches canvas
  const fsBtn = document.getElementById('fullscreenBtn');
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      saveLiveSession();
      state.save();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }
  const handleViewportChange = () => {
    resizeCanvas();
    if (mapOpen) renderStarMap();
    if (gameEntered) { state.save(); saveLiveSession(); }
  };
  document.addEventListener('fullscreenchange', handleViewportChange);
  window.addEventListener('beforeunload', () => { if (gameEntered) { state.save(); saveLiveSession(); } });
  window.addEventListener('pagehide', () => { if (gameEntered) { state.save(); saveLiveSession(); } });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && gameEntered) { state.save(); saveLiveSession(); }
  });
  if (typeof ResizeObserver !== 'undefined') {
    const vp = document.querySelector('.viewport');
    if (vp) new ResizeObserver(handleViewportChange).observe(vp);
  }

  // If Canvas expanded to full screen and reloaded the iframe, seamlessly restore the live game!
  tryRestoreLiveSession();

  updateHUD();
  requestAnimationFrame(gameLoop);
});
