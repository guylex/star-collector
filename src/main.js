import { GameState, LY_PER_WORLD_UNIT } from './engine/gameState.js';
import { CosmicAudio } from './engine/audio.js';
import { CODEX_ENTRIES, CODEX_SETS, MASS_MILESTONES, PHYSICS_SOURCES, TELESCOPE_IMAGES } from './data/codex.js';
import { UPGRADES, SHIP_HULLS, COSMOLOGICAL_RULES, PRIMORDIAL_UPGRADES } from './data/upgrades.js';
import { COSMIC_REGIONS, getRegionAt, getObjectsInCell, isVoidAt, CELL_SIZE } from './data/regions.js';

const state = new GameState();
const audio = new CosmicAudio();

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
let waypoint = null;

let canvas, ctx, mapCanvas, mapCtx;
let width = 1000, height = 650;

const backdropImg = new Image();
let backdropLoaded = false;
backdropImg.onload = () => { backdropLoaded = true; };
backdropImg.src = TELESCOPE_IMAGES.backdrop;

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
let anomaly = null;
let anomalyCooldown = 20;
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
  shockwaves.push({ x: ship.x, y: ship.y, r: 16, maxR: 155, life: 1.0, color });
  shockwaves.push({ x: ship.x, y: ship.y, r: 6, maxR: 98, life: 1.0, color: '#7dd3fc' });
  spawnStardustBurst(ship.x, ship.y, color, 26);
  floaters.push({ x: ship.x, y: ship.y - 26, text: label, color, life: 2.2 });
}

function spawnLandmarks() {
  const placements = [
    { id: 'orion_nebula', x: 340, y: -210 },
    { id: 'crab_nebula', x: -390, y: -880 },
    { id: 'pillars_creation', x: 260, y: 940 },
    { id: 'sagittarius_a', x: 120, y: 1850 },
    { id: 'andromeda', x: 1850, y: -2350 },
    { id: 'm87_powehi', x: -2600, y: -3300 }
  ];
  landmarks = placements.map((p) => {
    const entry = CODEX_ENTRIES.find((e) => e.id === p.id) || CODEX_ENTRIES[0];
    return { entry, x: p.x, y: p.y, r: 26, inspectedCooldown: 0 };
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
}

function openDrawer(tab) {
  activeTab = tab;
  drawerOpen = true;
  toggleSettings(false);
  document.getElementById('sideDrawer').classList.add('open');
  syncTabButtons();
  renderSidePanel();
}

function closeDrawer() {
  drawerOpen = false;
  document.getElementById('sideDrawer').classList.remove('open');
  syncTabButtons();
}

function toggleMap(forceState = null) {
  mapOpen = forceState !== null ? forceState : !mapOpen;
  document.getElementById('mapOverlay').classList.toggle('open', mapOpen);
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

function showDiscoveryToast(entry) {
  lastToastEntry = entry;
  const toast = document.getElementById('discoveryToast');
  document.getElementById('toastEyebrow').textContent = `Cosmic Discovery • ${entry.category} (${entry.distance})`;
  document.getElementById('toastTitle').textContent = entry.name;
  document.getElementById('toastFact').textContent = entry.history ? `${entry.fact} ${entry.history}` : entry.fact;
  toast.classList.add('show');
  audio.playDiscovery();
  if (audio.voiceEnabled && gameEntered && state.shouldAutoNarrate(entry.id)) {
    audio.speak(buildEntryNarration(entry), false, false);
  }
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 8500);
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
          <div class="stat-k">Hull Harvest Bonus</div>
          <div class="stat-v">×${stats.hull.harvestMult.toFixed(2)} Mass</div>
        </div>
      </div>
    `;
    body.appendChild(vesselCard);

    const shipLbl = document.createElement('div');
    shipLbl.className = 'section-label';
    shipLbl.textContent = 'Vessel Hull Shapes (Visible Transformation)';
    body.appendChild(shipLbl);

    SHIP_HULLS.forEach((hull) => {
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
          <span class="card-sub">Instant visual hull morph</span>
          <button class="${equipped ? 'gold' : (unlocked || canBuy ? 'primary' : '')}" ${(!unlocked && !canBuy) || equipped ? 'disabled' : ''}>
            ${equipped ? 'Active Hull' : (unlocked ? 'Equip Shape' : `Evolve • ${cost.format()} M☉`)}
          </button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        audio.unlock();
        const res = state.unlockOrEquipShip(hull.id);
        if (res.ok) {
          audio.playUpgrade();
          const s = state.getShipStats();
          triggerShipUpgradeFX(`✦ ${hull.name} • ${Math.round(s.maxSpeed)} u/s`, '#fde68a');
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
      let statNote = `Act ${u.act} • ${u.kind === 'auto' ? `+${u.basePower} M☉/s` : u.kind}`;
      if (u.id === 'warp_thrusters') {
        const nextSpd = Math.round(260 * stats.hull.speedMult * (1 + (lvl + 1) * 0.12));
        statNote = `Next Speed: ${nextSpd} u/s (+12%)`;
      } else if (u.id === 'sweep_lens') {
        const nextPull = Math.round((92 + (lvl + 1) * 6) * stats.hull.pullMult);
        statNote = `Next Pull Radius: ${nextPull} px`;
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
      <div class="card-sub">Next Big Bang Target: <b>${state.getUniverseTarget().format()} M☉</b></div>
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
            audio.speak(buildEntryNarration(entry), true, true);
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
            state.resetAll(true);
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
    mapCtx.strokeStyle = arm === 0 ? 'rgba(125, 211, 252, 0.11)' : 'rgba(196, 181, 253, 0.10)';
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
  const cellStep = (maxGx - minGx) > 26 ? 2 : 1;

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
        if (state.collectedStarIds.has(s.id)) {
          if (mapZoomMode === 'local') {
            mapCtx.fillStyle = 'rgba(52, 211, 153, 0.22)';
            mapCtx.beginPath();
            mapCtx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
            mapCtx.fill();
          }
          continue;
        }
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
    mapCtx.fillStyle = '#fde68a';
    mapCtx.beginPath();
    mapCtx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.fillStyle = '#fef3c7';
    mapCtx.font = '600 10px Inter, sans-serif';
    mapCtx.textAlign = 'left';
    mapCtx.fillText(lm.entry.name, p.x + 7, p.y + 3);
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

  // Softly Illuminated Waypoint Beacon on Map
  if (waypoint) {
    const wp = worldToMap(waypoint.x, waypoint.y);
    const wg = mapCtx.createRadialGradient(wp.x, wp.y, 2, wp.x, wp.y, 38);
    wg.addColorStop(0, 'rgba(253, 230, 138, 0.42)');
    wg.addColorStop(0.55, 'rgba(125, 211, 252, 0.16)');
    wg.addColorStop(1, 'rgba(125, 211, 252, 0)');
    mapCtx.fillStyle = wg;
    mapCtx.beginPath();
    mapCtx.arc(wp.x, wp.y, 38, 0, Math.PI * 2);
    mapCtx.fill();

    mapCtx.strokeStyle = '#fde68a';
    mapCtx.lineWidth = 1.8;
    mapCtx.beginPath();
    mapCtx.arc(wp.x, wp.y, 8, 0, Math.PI * 2);
    mapCtx.stroke();

    mapCtx.beginPath();
    mapCtx.moveTo(cx, cy);
    mapCtx.lineTo(wp.x, wp.y);
    mapCtx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
    mapCtx.setLineDash([4, 4]);
    mapCtx.stroke();
    mapCtx.setLineDash([]);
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
    `${state.physicalStarsCount} stars • ${state.gasCloudsCount} gas clouds • ${state.blackHolesCount} black holes`;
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

function updateHUD() {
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
  document.getElementById('locSecondary').textContent =
    `${distLy.toLocaleString('en-US')} ly from Sol • ${state.physicalStarsCount} Stars • ${state.gasCloudsCount} Gas • ${state.blackHolesCount} Black Holes`;

  document.getElementById('starCount').textContent = state.stars.format();
  document.getElementById('actBadge').textContent = act.name;
  document.getElementById('cycleBadge').textContent = `Universe #${state.universeCycle}`;
  document.getElementById('codexCount').textContent = state.discoveredIds.length;

  const msEl = document.getElementById('milestoneLine');
  if (phys.currentMilestone && phys.nextMilestone) {
    msEl.textContent = `Scale: ≥ ${phys.currentMilestone.name} • Next: ${phys.nextMilestone.name}`;
  } else if (phys.nextMilestone) {
    msEl.textContent = `Next Scale Milestone: ${phys.nextMilestone.name} (${phys.equivEarths.format()} Earths)`;
  } else {
    msEl.textContent = `Scale: Full Observable Universe Matter Captured!`;
  }

  const pill = document.getElementById('playStatePill');
  pill.textContent = info.label;
  pill.className = 'pill ' + (state.surgeTimer > 0 ? 'surge-mode' : (info.isInteractive ? 'active-mode' : ''));

  document.getElementById('rateReadout').textContent =
    `Online: ${info.onlineRate.format()} M☉/s | Offline: ${info.offlineRate.format()} M☉/s`;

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
  document.getElementById('bigBangBanner').classList.toggle('visible', state.canTriggerBigBang());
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
  if (!waypoint) return;
  const wx = halfW + (waypoint.x - cam.x);
  const wy = halfH + (waypoint.y - cam.y);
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

function drawShipHull(shipSx, shipSy, time) {
  const stats = state.getShipStats();
  const hull = stats.hull;
  const speedRatio = Math.min(1.6, Math.hypot(ship.vx, ship.vy) / 180);
  ctx.save();
  ctx.translate(shipSx, shipSy);
  ctx.rotate(ship.angle);

  // Visible thruster plume scaling dynamically with ship speed upgrades!
  if (speedRatio > 0.08 || stats.thrusterLvl > 0) {
    const plumeLen = (12 + stats.thrusterLvl * 3.5 + (hull.speedMult - 1) * 26) * (0.55 + speedRatio * 0.75);
    const plumeGrad = ctx.createLinearGradient(-6, 0, -6 - plumeLen, 0);
    plumeGrad.addColorStop(0, stats.thrusterLvl >= 3 ? 'rgba(253, 230, 138, 0.92)' : 'rgba(125, 211, 252, 0.88)');
    plumeGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.45)');
    plumeGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = plumeGrad;
    ctx.beginPath();
    ctx.moveTo(-6, -4.5);
    ctx.lineTo(-6 - plumeLen, 0);
    ctx.lineTo(-6, 4.5);
    ctx.closePath();
    ctx.fill();
  }

  const haloR = 34 + stats.thrusterLvl * 2.5;
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, haloR);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
  halo.addColorStop(0.45, stats.thrusterLvl >= 3 ? 'rgba(253, 230, 138, 0.34)' : 'rgba(125, 211, 252, 0.34)');
  halo.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.fill();

  if (hull.id === 'dart') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
  } else if (hull.id === 'crescent') {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-2, 0, 13, -1.15, 1.15);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(2, -5); ctx.lineTo(4, 0); ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fill();
  } else if (hull.id === 'lantern') {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(10, -3.5); ctx.lineTo(10, 3.5);
    ctx.closePath();
    ctx.fill();
  } else if (hull.id === 'manta') {
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(2, -16, -12, -12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 12);
    ctx.quadraticCurveTo(2, 16, 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(3, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.save();
    ctx.rotate(time * 1.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(-time * 0.9);
    ctx.strokeStyle = '#c4b5fd';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7, Math.PI / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(0, -6); ctx.lineTo(-9, 0); ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function getNearbyUncollectedObjects() {
  const minGx = Math.floor((cam.x - width * 0.65) / CELL_SIZE);
  const maxGx = Math.floor((cam.x + width * 0.65) / CELL_SIZE);
  const minGy = Math.floor((cam.y - height * 0.65) / CELL_SIZE);
  const maxGy = Math.floor((cam.y + height * 0.65) / CELL_SIZE);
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

function updateNavigationAndWorld(dt) {
  if (!gameEntered) {
    cam.x += 12 * dt;
    cam.y += 4 * dt;
    ship.x = cam.x;
    ship.y = cam.y;
    return;
  }

  const stats = state.getShipStats();
  const inVoid = isVoidAt(ship.x, ship.y);
  const voidBoost = inVoid ? 1.25 : 1.0;
  const accel = stats.accel * voidBoost;
  const maxSpd = stats.maxSpeed * voidBoost;

  let ax = 0, ay = 0;
  if (keys['KeyW'] || keys['ArrowUp']) ay -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) ay += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) ax -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) ax += 1;

  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    ax /= len; ay /= len;
    ship.vx += ax * accel * dt;
    ship.vy += ay * accel * dt;
    state.registerActiveInput(0.025 * dt * 10);
  } else if (pointer.down && !mapOpen) {
    const targetWx = cam.x + (pointer.screenX - width / 2);
    const targetWy = cam.y + (pointer.screenY - height / 2);
    const dx = targetWx - ship.x;
    const dy = targetWy - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const pull = Math.min(1, dist / 180);
      ship.vx += (dx / dist) * accel * pull * dt;
      ship.vy += (dy / dist) * accel * pull * dt;
      state.registerActiveInput(0.02 * dt * 10);
    }
  } else {
    ship.vx += Math.cos(performance.now() * 0.0002) * 8 * dt;
    ship.vy += Math.sin(performance.now() * 0.00017) * 8 * dt;
  }

  const damp = Math.pow(0.18, dt);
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
  state.distanceTraveledWorld += Math.hypot(ship.x - prevX, ship.y - prevY);

  if (speed > 8) {
    const targetAngle = Math.atan2(ship.vy, ship.vx);
    let diff = targetAngle - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 7);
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

  if (waypoint && Math.hypot(ship.x - waypoint.x, ship.y - waypoint.y) < 60) {
    waypoint = null;
  }

  const pullRadius = stats.pullRadius;
  const nearby = getNearbyUncollectedObjects();
  const reg = getRegionAt(ship.x, ship.y);

  for (const s of nearby.stars) {
    const dist = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (dist < pullRadius * 0.62) {
      if (state.markObjectCollected(s.id, reg.id, 'star')) {
        const gain = state.getActivePowerPerStar().mul(s.massMult || 1);
        const found = state.addStars(gain);
        found.forEach(showDiscoveryToast);
        state.registerActiveInput(0.08);
        spawnStardustBurst(s.x, s.y, s.core, 7);
        floaters.push({ x: s.x, y: s.y - 10, text: `+${gain.format()} M☉`, color: s.core, life: 1.05 });
        audio.playHarvest(harvestNoteCounter++);
      }
    }
  }

  for (const g of nearby.gas) {
    const dist = Math.hypot(ship.x - g.x, ship.y - g.y);
    if (dist < g.r + pullRadius * 0.35) {
      if (state.markObjectCollected(g.id, reg.id, 'gas')) {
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
    }
    if (dist < bh.r + pullRadius * 0.42) {
      if (state.markObjectCollected(bh.id, reg.id, 'blackhole')) {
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
    if (d < lm.r + 22 && lm.inspectedCooldown <= 0) {
      lm.inspectedCooldown = 40;
      if (!state.discoveredIds.includes(lm.entry.id)) state.discoveredIds.push(lm.entry.id);
      const bonus = state.getActivePowerPerStar().mul(10);
      state.addStars(bonus);
      spawnStardustBurst(lm.x, lm.y, '#fde68a', 20);
      openTelescopeObservation(lm.entry, true);
    }
  }

  anomalyCooldown -= dt;
  if (!anomaly && anomalyCooldown <= 0) {
    const names = ['Pulsar Beacon', 'Supernova Bloom', 'Wandering Comet'];
    const a = Math.random() * Math.PI * 2;
    const d = 260 + Math.random() * 240;
    anomaly = { x: ship.x + Math.cos(a) * d, y: ship.y + Math.sin(a) * d, r: 22, life: 24, name: names[Math.floor(Math.random() * names.length)] };
  }
  if (anomaly) {
    anomaly.life -= dt;
    const d = Math.hypot(ship.x - anomaly.x, ship.y - anomaly.y);
    if (d < anomaly.r + 36) {
      const burst = state.getActivePowerPerStar().mul(14);
      const found = state.addStars(burst);
      found.forEach(showDiscoveryToast);
      state.surgeTimer = 16;
      state.registerActiveInput(0.5);
      spawnStardustBurst(anomaly.x, anomaly.y, '#fde68a', 24);
      floaters.push({ x: anomaly.x, y: anomaly.y - 16, text: `+${burst.format()} M☉ (${anomaly.name} 3×!)`, color: '#fde68a', life: 1.8 });
      audio.playDiscovery();
      anomaly = null;
      anomalyCooldown = 26;
      if (drawerOpen) renderSidePanel();
    } else if (anomaly.life <= 0) {
      anomaly = null;
      anomalyCooldown = 20;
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
  ctx.fillStyle = '#03050d';
  ctx.fillRect(0, 0, width, height);

  if (backdropLoaded) {
    const scale = Math.max((width * 1.32) / backdropImg.width, (height * 1.32) / backdropImg.height);
    const drawW = backdropImg.width * scale;
    const drawH = backdropImg.height * scale;
    const maxShiftX = (drawW - width) * 0.45;
    const maxShiftY = (drawH - height) * 0.45;
    const ox = Math.sin(cam.x * 0.00045) * maxShiftX;
    const oy = Math.sin(cam.y * 0.00045) * maxShiftY;
    ctx.save();
    ctx.globalAlpha = isVoidAt(ship.x, ship.y) ? 0.28 : 0.56;
    ctx.drawImage(backdropImg, (width - drawW) / 2 - ox, (height - drawH) / 2 - oy, drawW, drawH);
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.18, width / 2, height / 2, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(3, 5, 13, 0.12)');
  vig.addColorStop(1, 'rgba(2, 4, 11, 0.76)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  const halfW = width / 2;
  const halfH = height / 2;
  const time = performance.now() * 0.001;

  for (const d of bgDust) {
    const span = 2400;
    const rx = ((d.x - cam.x * d.parallax) % span + span * 1.5) % span - span / 2;
    const ry = ((d.y - cam.y * d.parallax) % span + span * 1.5) % span - span / 2;
    const sx = halfW + rx, sy = halfH + ry;
    if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
    const a = 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.3 + d.twinkle));
    ctx.fillStyle = `rgba(226, 238, 255, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const shipSx = halfW + (ship.x - cam.x);
  const shipSy = halfH + (ship.y - cam.y);
  const stats = state.getShipStats();
  const pullRadius = stats.pullRadius;

  const nearby = getNearbyUncollectedObjects();

  for (const g of nearby.gas) {
    const gx = halfW + (g.x - cam.x);
    const gy = halfH + (g.y - cam.y);
    if (gx < -g.r - 20 || gx > width + g.r + 20 || gy < -g.r - 20 || gy > height + g.r + 20) continue;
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
    if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;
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
    if (bx < -80 || bx > width + 80 || by < -80 || by > height + 80) continue;
    drawBlackHole(bx, by, bh, time);
  }

  if (!gameEntered) return;

  // Soft Peripheral Waypoint Glow!
  drawPeripheralWaypointGlow(halfW, halfH, time);

  if (anomaly) {
    const ax = halfW + (anomaly.x - cam.x);
    const ay = halfH + (anomaly.y - cam.y);
    const pulse = 1 + 0.16 * Math.sin(time * 4.5);
    drawDiffractionStar(ax, ay, 7 * pulse, '#fef3c7', 'rgba(251, 191, 36, 0.5)', true);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ax, ay, anomaly.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(anomaly.name, ax, ay - anomaly.r - 12);
    const dist = Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y);
    if (dist > 150) {
      const dir = Math.atan2(anomaly.y - ship.y, anomaly.x - ship.x);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.82)';
      ctx.beginPath();
      ctx.arc(shipSx + Math.cos(dir) * 68, shipSy + Math.sin(dir) * 68, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Evolving Wake Trail (brighter & richer as speed upgrades increase)
  if (trail.length > 2) {
    const trailRgb = stats.thrusterLvl >= 3 ? '253, 230, 138' : '125, 211, 252';
    const trailScale = 1 + Math.min(0.8, stats.thrusterLvl * 0.1);
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1], p1 = trail[i];
      const alpha = Math.max(0, p1.life * 0.38);
      ctx.strokeStyle = `rgba(${trailRgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, (i / trail.length) * 4.4 * trailScale);
      ctx.beginPath();
      ctx.moveTo(halfW + (p0.x - cam.x), halfH + (p0.y - cam.y));
      ctx.lineTo(halfW + (p1.x - cam.x), halfH + (p1.y - cam.y));
      ctx.stroke();
    }
  }

  // Visible Ship Upgrade Shockwave Rings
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

  ctx.strokeStyle = state.surgeTimer > 0 ? 'rgba(253, 230, 138, 0.28)' : 'rgba(125, 211, 252, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(shipSx, shipSy, pullRadius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  const companions = Math.min(24, state.getUpgradeLevel('solar_probe') + state.getUpgradeLevel('dyson_harvester') * 2 + state.getUpgradeLevel('von_neumann') * 2);
  for (let i = 0; i < companions; i++) {
    const a = time * (0.6 + (i % 3) * 0.22) + (i * Math.PI * 2) / Math.max(1, companions);
    const r = 34 + (i % 3) * 15;
    ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#fde68a';
    ctx.beginPath();
    ctx.arc(shipSx + Math.cos(a) * r, shipSy + Math.sin(a) * r, 2.3, 0, Math.PI * 2);
    ctx.fill();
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

function enterCosmosNow() {
  if (gameEntered) return;
  gameEntered = true;
  audio.unlock();
  document.getElementById('titleCurtain').classList.add('hidden');
  document.getElementById('hudTop').classList.remove('zen-hidden');
  document.getElementById('locationBanner').classList.remove('zen-hidden');
  document.getElementById('bottomHint').classList.remove('zen-hidden');
}

function populateVoiceSelect(voices) {
  const sel = document.getElementById('voiceSelect');
  if (!sel) return;
  const current = sel.value || 'auto';
  sel.innerHTML = '<option value="auto">Auto (Best Natural Voices)</option>';
  (voices || []).slice(0, 18).forEach((v) => {
    const opt = document.createElement('option');
    opt.value = v.name;
    const tag = /(Natural|Neural|Online|Enhanced|Premium|Google)/i.test(v.name) ? ' ★' : '';
    opt.textContent = `${v.name} (${v.lang})${tag}`;
    sel.appendChild(opt);
  });
  sel.value = current;
}

let lastFrame = 0;
let uiTimer = 0;
let saveTimer = 0;

function gameLoop(ts) {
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

  uiTimer += dt;
  if (uiTimer >= 0.16) {
    uiTimer = 0;
    updateHUD();
    if (mapOpen) renderStarMap();
  }

  saveTimer += dt;
  if (saveTimer >= 5 && gameEntered) {
    saveTimer = 0;
    state.save();
  }

  requestAnimationFrame(gameLoop);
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
  populateVoiceSelect(audio.getRankedEnglishVoices());

  const hadSave = state.hasAutosave();
  const offlineReport = state.load();
  if (hadSave && state.lifetimeStars.gt(0)) {
    document.getElementById('enterCosmosBtn').textContent = `Continue "${state.saveName}"`;
    document.getElementById('titleNewBtn').style.display = 'inline-block';
  }

  document.getElementById('enterCosmosBtn').addEventListener('click', () => {
    enterCosmosNow();
    if (offlineReport && offlineReport.gained.gt(0)) {
      showModal(
        'Welcome Back to the Cosmos',
        `While you were away (${Math.floor(offlineReport.seconds)}s), your companions drifted at the <b>1.0× Offline Rate</b> and gathered <b>${offlineReport.gained.format()} M☉</b>, banking <b>${Math.floor(offlineReport.overchargeAdded)}s</b> of Rested Overcharge.`,
        [{ label: 'Continue Drifting', cls: 'primary' }]
      );
    }
  });
  document.getElementById('titleLoadBtn').addEventListener('click', () => { enterCosmosNow(); openDrawer('saves'); });
  document.getElementById('titleNewBtn').addEventListener('click', () => { state.resetAll(true); enterCosmosNow(); updateHUD(); });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (gameEntered && e.code === 'KeyM' && document.activeElement.tagName !== 'INPUT') {
      toggleMap();
    }
    if (gameEntered && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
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

  mapCanvas.addEventListener('click', (e) => {
    const rect = mapCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const scale = getEffectiveMapScale(rect.width, rect.height);
    waypoint = {
      x: ship.x + (mx - rect.width / 2) / scale,
      y: ship.y + (my - rect.height / 2) / scale
    };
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
  document.getElementById('clearWaypointBtn').addEventListener('click', () => { waypoint = null; renderStarMap(); });
  document.getElementById('returnSolBtn').addEventListener('click', () => { waypoint = { x: 0, y: 0 }; renderStarMap(); });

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

  document.getElementById('toastInspectBtn').addEventListener('click', () => { if (lastToastEntry) openTelescopeObservation(lastToastEntry, false); });
  document.getElementById('toastSpeakBtn').addEventListener('click', () => { if (lastToastEntry) audio.speak(buildEntryNarration(lastToastEntry), true, true); });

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
  });
  document.getElementById('testVoiceBtn').addEventListener('click', () => {
    audio.unlock();
    audio.speak('Welcome to the Orion Spur. Every light-year you glide across these stars would take Voyager 1 more than seventeen thousand years to cross.', true, true);
  });

  const setZen = (val) => {
    zenMode = val;
    document.getElementById('hudTop').classList.toggle('zen-hidden', zenMode);
    document.getElementById('bottomHint').classList.toggle('zen-hidden', zenMode);
    document.getElementById('zenRestoreBtn').classList.toggle('visible', zenMode);
    if (zenMode) { closeDrawer(); toggleSettings(false); }
  };
  document.getElementById('zenBtn').addEventListener('click', () => { audio.unlock(); setZen(true); });
  document.getElementById('zenRestoreBtn').addEventListener('click', () => setZen(false));

  document.getElementById('overchargeBtn').addEventListener('click', () => {
    audio.unlock();
    if (state.overchargeBank > 0) { state.overchargeActive = !state.overchargeActive; updateHUD(); }
  });
  document.getElementById('simOfflineBtn').addEventListener('click', () => {
    audio.unlock();
    toggleSettings(false);
    const res = state.applyOfflineSeconds(900);
    showModal(
      'Simulated 15 Minutes Offline (1.0× Rate)',
      `Your automated companions gathered <b>${res.gained.format()} M☉</b> at the 1.0× offline rate and banked <b>${Math.floor(res.overchargeAdded)}s</b> of Rested Overcharge.`,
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
    if (state.triggerBigBang()) {
      bigBangFlash = 1.0;
      audio.playBigBang();
      const rule = COSMOLOGICAL_RULES[state.ruleIndex];
      showModal(
        `THE BIG BANG — Universe #${state.universeCycle} Born!`,
        `All cosmic mass collapsed into a serene new universe with fresh spiral arms, nebular gas, and black holes!<br><br><b>New Cosmological Rule:</b> ${rule.name} (${rule.desc})<br><b>Primordial Constants Available:</b> ${state.primordialConstants}<br><b>Next Target:</b> ${state.getUniverseTarget().format()} M☉.`,
        [{ label: 'Enter Infinite Cycle', cls: 'gold', onClick: () => openDrawer('prestige') }],
        TELESCOPE_IMAGES.backdrop
      );
    }
  });

  setInterval(() => {
    if (drawerOpen && (activeTab === 'upgrades' || activeTab === 'prestige' || activeTab === 'physics')) renderSidePanel();
  }, 900);

  updateHUD();
  requestAnimationFrame(gameLoop);
});
