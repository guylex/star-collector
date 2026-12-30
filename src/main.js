import { GameState } from './engine/gameState.js';
import { CosmicAudio } from './engine/audio.js';
import { CODEX_ENTRIES, CODEX_SETS, TELESCOPE_IMAGES } from './data/codex.js';
import { UPGRADES, SHIP_HULLS, COSMOLOGICAL_RULES, PRIMORDIAL_UPGRADES } from './data/upgrades.js';
import { COSMIC_REGIONS, getRegionAt, getStarsInCell, CELL_SIZE } from './data/regions.js';

const state = new GameState();
const audio = new CosmicAudio();

let activeTab = 'upgrades';
let drawerOpen = false;
let mapOpen = false;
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
const keys = {};
const pointer = { screenX: -999, screenY: -999, down: false, active: false };

let bgDust = [];
let landmarks = [];
let particles = [];
let floaters = [];
let anomaly = null;
let anomalyCooldown = 18;
let toastTimer = null;
let bigBangFlash = 0;
let harvestNoteCounter = 0;

function spawnLandmarks() {
  // Placed in their scientifically appropriate regions on the map
  const placements = [
    { id: 'orion_nebula', x: 340, y: -210 },       // Orion Spur
    { id: 'crab_nebula', x: -390, y: -790 },       // Perseus Arm
    { id: 'pillars_creation', x: 260, y: 880 },    // Sagittarius-Carina Arm
    { id: 'andromeda', x: 1650, y: -2100 }         // Andromeda Corridor
  ];
  landmarks = placements.map((p) => {
    const entry = CODEX_ENTRIES.find((e) => e.id === p.id) || CODEX_ENTRIES[0];
    return { entry, x: p.x, y: p.y, r: 26, inspectedCooldown: 0 };
  });
}

function initCosmos() {
  bgDust = [];
  for (let i = 0; i < 180; i++) {
    bgDust.push({
      x: (Math.random() - 0.5) * 2600,
      y: (Math.random() - 0.5) * 2600,
      r: 0.6 + Math.random() * 1.4,
      parallax: 0.08 + Math.random() * 0.28,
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

function openDrawer(tab) {
  activeTab = tab;
  drawerOpen = true;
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
    renderStarMap();
  }
}

function syncTabButtons() {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active-tab-pill', b.dataset.tab === activeTab);
  });
  document.getElementById('openUpgradesBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'upgrades');
  document.getElementById('openPrestigeBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'prestige');
  document.getElementById('openCodexBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'codex');
  document.getElementById('openSavesBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'saves');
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

function openTelescopeObservation(entry, fromWorld = false) {
  const photoUrl = TELESCOPE_IMAGES[entry.photoKey] || TELESCOPE_IMAGES.backdrop;
  const narration = `${entry.name}. ${entry.category}, located at ${entry.distance}. ${entry.fact}`;
  // Auto-read ONLY once when first discovered; manual Codex selection or Listen button always reads
  if (!fromWorld) {
    // Opened explicitly from Codex/Toast -> only read if user clicks Listen (or first time)
  } else if (audio.voiceEnabled && state.shouldAutoNarrate(entry.id)) {
    audio.speak(narration);
  }
  showModal(
    `${entry.name} — Telescope Observation`,
    `<b>${entry.category}</b> • ${entry.distance}<br><br>${entry.fact}`,
    [
      { label: 'Listen', keepOpen: true, onClick: () => audio.speak(narration, true) },
      { label: fromWorld ? 'Continue Drifting' : 'Close', cls: 'primary', onClick: () => audio.stopSpeech() }
    ],
    photoUrl
  );
}

function showDiscoveryToast(entry) {
  lastToastEntry = entry;
  const toast = document.getElementById('discoveryToast');
  document.getElementById('toastEyebrow').textContent = `Cosmic Discovery • ${entry.category} (${entry.distance})`;
  document.getElementById('toastTitle').textContent = entry.name;
  document.getElementById('toastFact').textContent = entry.fact;
  toast.classList.add('show');
  audio.playDiscovery();
  // Read automatically ONLY ONCE per Codex entry
  if (audio.voiceEnabled && gameEntered && state.shouldAutoNarrate(entry.id)) {
    audio.speak(`${entry.name}. ${entry.fact}`);
  }
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 8000);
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
      'Local Neighborhood Complete — 1,000 Stars Gathered',
      'You completed the peaceful ~25-minute free Act 1 arc in the Orion Spur and lit up your first Dyson Harvester. On Steam and Mobile, the camera zooms out here to reveal the <b>Milky Way (10<sup>11</sup> stars)</b>.<br><br>Unlock the full cosmos below to continue drifting through Acts 2–5 and The Big Bang.',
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
    // Ship Hull Evolution Section
    const shipLbl = document.createElement('div');
    shipLbl.className = 'section-label';
    shipLbl.textContent = 'Vessel Hull Shapes (Progress & Equip)';
    body.appendChild(shipLbl);

    SHIP_HULLS.forEach((hull) => {
      const unlocked = state.unlockedShips.includes(hull.id);
      const equipped = state.activeShipId === hull.id;
      const cost = BigNum.from(hull.cost);
      const canBuy = !unlocked && state.stars.gte(cost);
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-row">
          <div class="card-title">${hull.name}</div>
          <span class="badge-lvl">${equipped ? 'EQUIPPED' : (unlocked ? 'OWNED' : `${cost.format()} Stars`)}</span>
        </div>
        <div class="card-sub">${hull.desc}</div>
        <div class="card-row">
          <span class="card-sub">Hull Perk</span>
          <button class="${equipped ? 'gold' : (unlocked || canBuy ? 'primary' : '')}" ${(!unlocked && !canBuy) || equipped ? 'disabled' : ''}>
            ${equipped ? 'Active Hull' : (unlocked ? 'Equip Shape' : `Evolve • ${cost.format()}`)}
          </button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        audio.unlock();
        if (state.unlockOrEquipShip(hull.id)) {
          audio.playUpgrade();
          renderSidePanel();
        }
      });
      body.appendChild(card);
    });

    const upgLbl = document.createElement('div');
    upgLbl.className = 'section-label';
    upgLbl.textContent = 'Cosmic Upgrades & Harvesters';
    body.appendChild(upgLbl);

    const currentAct = state.getCurrentAct().id;
    const visibleUpgrades = UPGRADES.filter((u) => u.act <= currentAct + (state.fullUniverseUnlocked ? 1 : 0));
    visibleUpgrades.forEach((u) => {
      const lvl = state.getUpgradeLevel(u.id);
      const cost = state.getUpgradeCost(u);
      const lockedByDemo = u.act > 1 && !state.fullUniverseUnlocked;
      const canBuy = !lockedByDemo && lvl < u.maxLevel && state.stars.gte(cost);
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-row">
          <div class="card-title">${u.name}</div>
          <span class="badge-lvl">Lv ${lvl}/${u.maxLevel}</span>
        </div>
        <div class="card-sub">${u.desc}</div>
        <div class="card-row">
          <span class="card-sub">Act ${u.act} • ${u.kind === 'auto' ? `+${u.basePower}/s base` : u.kind}</span>
          <button class="${canBuy ? 'primary' : ''}" ${canBuy ? '' : 'disabled'}>
            ${lockedByDemo ? 'Full Game' : (lvl >= u.maxLevel ? 'MAX' : `Buy • ${cost.format()}`)}
          </button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        audio.unlock();
        if (state.buyUpgrade(u.id)) {
          audio.playUpgrade();
          renderSidePanel();
        }
      });
      body.appendChild(card);
    });
  } else if (activeTab === 'prestige') {
    const dmGain = state.getPendingDarkMatter();
    const dmCard = document.createElement('div');
    dmCard.className = 'card';
    dmCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Supernova Collapse (Act 2)</div>
        <span class="badge-lvl">${state.darkMatter.format()} DM</span>
      </div>
      <div class="card-sub">Reset Acts 1–2 harvesters for Dark Matter (+50% all output per DM). Requires 10K run stars.</div>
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
      <div class="card-sub">Reset stars & Dark Matter for Spacetime Curvature (×4 scaling). Requires 100B run stars.</div>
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
      <div class="card-sub">Next Big Bang Target: <b>${state.getUniverseTarget().format()} stars</b></div>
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
          <span class="badge-lvl">${complete ? 'ACTIVE' : 'Set Bonus'}</span>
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
            <div class="card-row">
              <button class="inspect-btn">High-Res Photo</button>
              <button class="listen-btn">Listen</button>
            </div>
          `;
          eCard.querySelector('.codex-thumb').addEventListener('click', () => openTelescopeObservation(entry, false));
          eCard.querySelector('.inspect-btn').addEventListener('click', () => openTelescopeObservation(entry, false));
          eCard.querySelector('.listen-btn').addEventListener('click', () => {
            audio.speak(`${entry.name}. ${entry.category}, ${entry.distance}. ${entry.fact}`, true);
          });
        } else {
          eCard.innerHTML = `
            <div class="card-row"><div class="card-title">??? (Undiscovered)</div><span class="card-sub">Act ${entry.act}</span></div>
            <div class="card-sub">Collect ${entry.unlockStars} stars to unlock telescope imagery & narration.</div>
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
          <div class="card-sub">${BigNum.from(slot.stars).format()} stars • ${(slot.collectedStarIds || []).length} cleared • ${dtStr}</div>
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
        <div class="card-sub">Start over from 0 stars (keeps named saves).</div>
        <button id="drawerResetBtn">Reset Active Run</button>
      </div>
    `;
    resetCard.querySelector('#drawerResetBtn').addEventListener('click', () => {
      showModal('Reset Active Run?', 'This clears your current autosave and restores uncollected stars from 0. Your named save slots remain safe.', [
        { label: 'Cancel' },
        {
          label: 'Reset Run',
          cls: 'gold',
          onClick: () => {
            state.resetAll(true);
            ship.x = 0; ship.y = 0; cam.x = 0; cam.y = 0;
            renderSidePanel();
            updateHUD();
          }
        }
      ]);
    });
    body.appendChild(resetCard);
  }
}

function renderStarMap() {
  if (!mapCanvas) return;
  const wrap = mapCanvas.parentElement;
  const mw = wrap.clientWidth || 560;
  const mh = wrap.clientHeight || 520;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  mapCanvas.width = Math.floor(mw * dpr);
  mapCanvas.height = Math.floor(mh * dpr);
  mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  mapCtx.fillStyle = '#040714';
  mapCtx.fillRect(0, 0, mw, mh);

  const cx = mw / 2;
  const cy = mh / 2;
  const mapScale = Math.min(mw, mh) / 7600; // fits up to ~3800 world units cleanly

  // Draw concentric astronomical regions
  const rings = [
    { r: 680, label: 'Orion Spur', color: 'rgba(125,211,252,0.32)' },
    { r: 1480, label: 'Perseus / Sagittarius Arms', color: 'rgba(167,139,250,0.28)' },
    { r: 2350, label: 'Scutum–Centaurus / Outer Arm', color: 'rgba(244,114,182,0.25)' },
    { r: 3400, label: 'Local Group (Andromeda)', color: 'rgba(52,211,153,0.22)' }
  ];
  rings.forEach((ring) => {
    const pxR = ring.r * mapScale;
    mapCtx.strokeStyle = ring.color;
    mapCtx.lineWidth = 1.2;
    mapCtx.beginPath();
    mapCtx.arc(cx, cy, pxR, 0, Math.PI * 2);
    mapCtx.stroke();
    mapCtx.fillStyle = 'rgba(203, 213, 225, 0.58)';
    mapCtx.font = '600 10px Inter, sans-serif';
    mapCtx.textAlign = 'center';
    mapCtx.fillText(ring.label, cx, cy - pxR + 12);
  });

  // Render nearby persistent cells: bright dots for uncollected, faint rings for permanently cleared stars
  const shipGx = Math.floor(ship.x / CELL_SIZE);
  const shipGy = Math.floor(ship.y / CELL_SIZE);
  for (let gx = shipGx - 6; gx <= shipGx + 6; gx++) {
    for (let gy = shipGy - 6; gy <= shipGy + 6; gy++) {
      const stars = getStarsInCell(gx, gy);
      for (const s of stars) {
        const mx = cx + s.x * mapScale;
        const my = cy + s.y * mapScale;
        if (mx < 0 || mx > mw || my < 0 || my > mh) continue;
        if (state.collectedStarIds.has(s.id)) {
          // Cleared star footprint
          mapCtx.fillStyle = 'rgba(52, 211, 153, 0.25)';
          mapCtx.fillRect(mx - 1, my - 1, 2, 2);
        } else {
          mapCtx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          mapCtx.fillRect(mx - 0.8, my - 0.8, 1.6, 1.6);
        }
      }
    }
  }

  // Telescope Landmarks on map
  landmarks.forEach((lm) => {
    const lx = cx + lm.x * mapScale;
    const ly = cy + lm.y * mapScale;
    mapCtx.fillStyle = '#fde68a';
    mapCtx.beginPath();
    mapCtx.arc(lx, ly, 4.2, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.fillStyle = '#fef3c7';
    mapCtx.font = '600 10px Inter, sans-serif';
    mapCtx.textAlign = 'left';
    mapCtx.fillText(lm.entry.name, lx + 7, ly + 3);
  });

  // Waypoint marker
  if (waypoint) {
    const wx = cx + waypoint.x * mapScale;
    const wy = cy + waypoint.y * mapScale;
    mapCtx.strokeStyle = '#fde68a';
    mapCtx.lineWidth = 1.6;
    mapCtx.beginPath();
    mapCtx.arc(wx, wy, 7, 0, Math.PI * 2);
    mapCtx.stroke();
  }

  // Ship Position
  const sx = cx + ship.x * mapScale;
  const sy = cy + ship.y * mapScale;
  mapCtx.fillStyle = '#38bdf8';
  mapCtx.beginPath();
  mapCtx.arc(sx, sy, 5, 0, Math.PI * 2);
  mapCtx.fill();
  mapCtx.strokeStyle = '#fff';
  mapCtx.lineWidth = 1.5;
  mapCtx.stroke();

  // Populate Map Progress Sidebar
  const totalCleared = state.collectedStarIds.size;
  document.getElementById('mapSummaryStats').textContent =
    `${totalCleared} map stars permanently cleared • ${state.discoveredIds.length}/14 Codex`;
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
  const reg = getRegionAt(ship.x, ship.y);

  // Detect region crossing & show subtle cinematic banner
  if (reg.id !== currentRegionId) {
    currentRegionId = reg.id;
    if (gameEntered) showRegionTransition(reg);
  }

  const distLy = Math.floor(Math.hypot(ship.x, ship.y) * 18);
  document.getElementById('locPrimary').textContent = `${reg.parent} • ${reg.name}`;
  document.getElementById('locSecondary').textContent =
    `${distLy.toLocaleString('en-US')} ly from Sol • ${state.collectedStarIds.size} Map Stars Cleared`;

  document.getElementById('starCount').textContent = state.stars.format();
  document.getElementById('actBadge').textContent = act.name;
  document.getElementById('cycleBadge').textContent = `Universe #${state.universeCycle}`;
  document.getElementById('codexCount').textContent = state.discoveredIds.length;

  const pill = document.getElementById('playStatePill');
  pill.textContent = info.label;
  pill.className = 'pill ' + (state.surgeTimer > 0 ? 'surge-mode' : (info.isInteractive ? 'active-mode' : ''));

  document.getElementById('rateReadout').textContent =
    `Online: ${info.onlineRate.format()}/s | Offline: ${info.offlineRate.format()}/s`;

  const ocBtn = document.getElementById('overchargeBtn');
  const mins = Math.floor(state.overchargeBank / 60);
  const secs = Math.floor(state.overchargeBank % 60);
  ocBtn.disabled = state.overchargeBank < 1;
  ocBtn.className = state.overchargeActive ? 'gold' : '';
  ocBtn.textContent = state.overchargeActive ? `Overcharge ON (${mins}m ${secs}s)` : `Overcharge: ${mins}m ${secs}s`;

  let pct = 0;
  if (!state.fullUniverseUnlocked) {
    pct = Math.min(100, (state.lifetimeStars.toNumber() / 1000) * 100);
    document.getElementById('goalReadout').textContent = `${state.lifetimeStars.format()} / 1,000`;
  } else {
    const targetLog = state.getUniverseTarget().log10();
    const curLog = Math.max(0, state.lifetimeStars.log10());
    pct = Math.min(100, (curLog / targetLog) * 100);
    document.getElementById('goalReadout').textContent = `${state.lifetimeStars.format()} / ${state.getUniverseTarget().format()}`;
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

function drawShipHull(shipSx, shipSy, time) {
  const hull = state.getActiveShip();
  ctx.save();
  ctx.translate(shipSx, shipSy);
  ctx.rotate(ship.angle);

  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
  halo.addColorStop(0.45, 'rgba(125, 211, 252, 0.34)');
  halo.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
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
    // Celestial Astrolabe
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

function getNearbyUncollectedStars() {
  const minGx = Math.floor((cam.x - width * 0.65) / CELL_SIZE);
  const maxGx = Math.floor((cam.x + width * 0.65) / CELL_SIZE);
  const minGy = Math.floor((cam.y - height * 0.65) / CELL_SIZE);
  const maxGy = Math.floor((cam.y + height * 0.65) / CELL_SIZE);
  const result = [];
  for (let gx = minGx; gx <= maxGx; gx++) {
    for (let gy = minGy; gy <= maxGy; gy++) {
      const cellStars = getStarsInCell(gx, gy);
      for (const s of cellStars) {
        if (!state.collectedStarIds.has(s.id)) result.push(s);
      }
    }
  }
  return result;
}

function updateNavigationAndWorld(dt) {
  if (!gameEntered) {
    cam.x += 12 * dt;
    cam.y += 4 * dt;
    ship.x = cam.x;
    ship.y = cam.y;
    return;
  }

  const hull = state.getActiveShip();
  const accel = 370 * hull.speedMult;
  const maxSpd = 245 * hull.speedMult;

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

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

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
  if (trail.length > 42) trail.shift();
  for (const t of trail) t.life -= dt * 1.1;

  if (waypoint && Math.hypot(ship.x - waypoint.x, ship.y - waypoint.y) < 60) {
    waypoint = null;
  }

  // Persistent Star Harvesting (collected stars disappear FOREVER!)
  const pullRadius = (92 + state.getUpgradeLevel('sweep_lens') * 5.5) * hull.pullMult;
  const nearbyStars = getNearbyUncollectedStars();
  const reg = getRegionAt(ship.x, ship.y);

  for (const s of nearbyStars) {
    const dist = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (dist < pullRadius * 0.62) {
      if (state.markStarCollected(s.id, reg.id)) {
        const gain = state.getActivePowerPerStar();
        const found = state.addStars(gain);
        found.forEach(showDiscoveryToast);
        state.registerActiveInput(0.08);
        spawnStardustBurst(s.x, s.y, s.core, 7);
        floaters.push({ x: s.x, y: s.y - 10, text: `+${gain.format()}`, color: s.core, life: 1.05 });
        audio.playHarvest(harvestNoteCounter++);
      }
    }
  }

  // Documented Telescope Landmarks
  for (const lm of landmarks) {
    if (lm.inspectedCooldown > 0) lm.inspectedCooldown -= dt;
    const d = Math.hypot(ship.x - lm.x, ship.y - lm.y);
    if (d < lm.r + 22 && lm.inspectedCooldown <= 0) {
      lm.inspectedCooldown = 40;
      if (!state.discoveredIds.includes(lm.entry.id)) state.discoveredIds.push(lm.entry.id);
      const bonus = state.getActivePowerPerStar().mul(8);
      state.addStars(bonus);
      spawnStardustBurst(lm.x, lm.y, '#fde68a', 20);
      openTelescopeObservation(lm.entry, true);
    }
  }

  // Transient Cosmic Anomaly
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
      floaters.push({ x: anomaly.x, y: anomaly.y - 16, text: `+${burst.format()} (${anomaly.name} 3×!)`, color: '#fde68a', life: 1.8 });
      audio.playDiscovery();
      anomaly = null;
      anomalyCooldown = 26;
      if (drawerOpen) renderSidePanel();
    } else if (anomaly.life <= 0) {
      anomaly = null;
      anomalyCooldown = 20;
    }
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
    ctx.globalAlpha = 0.56;
    ctx.drawImage(backdropImg, (width - drawW) / 2 - ox, (height - drawH) / 2 - oy, drawW, drawH);
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.18, width / 2, height / 2, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(3, 5, 13, 0.12)');
  vig.addColorStop(1, 'rgba(2, 4, 11, 0.72)');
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
    const a = 0.28 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.3 + d.twinkle));
    ctx.fillStyle = `rgba(226, 238, 255, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const shipSx = halfW + (ship.x - cam.x);
  const shipSy = halfH + (ship.y - cam.y);
  const hull = state.getActiveShip();
  const pullRadius = (92 + state.getUpgradeLevel('sweep_lens') * 5.5) * hull.pullMult;

  // Documented Telescope Landmarks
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

  // Persistent Uncollected Stars in Nearby Sectors
  const nearbyStars = getNearbyUncollectedStars();
  for (const s of nearbyStars) {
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

  if (!gameEntered) return;

  // Waypoint Compass Arrow around ship
  if (waypoint) {
    const dir = Math.atan2(waypoint.y - ship.y, waypoint.x - ship.x);
    const cx = shipSx + Math.cos(dir) * 80;
    const cy = shipSy + Math.sin(dir) * 80;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Transient Cosmic Anomaly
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

  // Wake Trail
  if (trail.length > 2) {
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1], p1 = trail[i];
      const alpha = Math.max(0, p1.life * 0.34);
      ctx.strokeStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, (i / trail.length) * 4.2);
      ctx.beginPath();
      ctx.moveTo(halfW + (p0.x - cam.x), halfH + (p0.y - cam.y));
      ctx.lineTo(halfW + (p1.x - cam.x), halfH + (p1.y - cam.y));
      ctx.stroke();
    }
  }

  ctx.strokeStyle = state.surgeTimer > 0 ? 'rgba(253, 230, 138, 0.28)' : 'rgba(125, 211, 252, 0.16)';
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

  if (pointer.active && !drawerOpen && !mapOpen) {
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
    document.getElementById('trackBtn').textContent = `Track: ${t.name}`;
  };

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
        `While you were away (${Math.floor(offlineReport.seconds)}s), your companions drifted at the <b>1.0× Offline Rate</b> and gathered <b>${offlineReport.gained.format()} stars</b>, banking <b>${Math.floor(offlineReport.overchargeAdded)}s</b> of Rested Overcharge.`,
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

  // Interactive Map Click -> Drop Waypoint
  mapCanvas.addEventListener('click', (e) => {
    const rect = mapCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const mapScale = Math.min(rect.width, rect.height) / 7600;
    waypoint = {
      x: (mx - rect.width / 2) / mapScale,
      y: (my - rect.height / 2) / mapScale
    };
    renderStarMap();
  });

  document.getElementById('openMapBtn').addEventListener('click', () => { audio.unlock(); toggleMap(); });
  document.getElementById('closeMapBtn').addEventListener('click', () => toggleMap(false));
  document.getElementById('clearWaypointBtn').addEventListener('click', () => { waypoint = null; renderStarMap(); });
  document.getElementById('returnSolBtn').addEventListener('click', () => { waypoint = { x: 0, y: 0 }; renderStarMap(); });

  document.getElementById('openUpgradesBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'upgrades') closeDrawer(); else openDrawer('upgrades'); });
  document.getElementById('openPrestigeBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'prestige') closeDrawer(); else openDrawer('prestige'); });
  document.getElementById('openCodexBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'codex') closeDrawer(); else openDrawer('codex'); });
  document.getElementById('openSavesBtn').addEventListener('click', () => { audio.unlock(); if (drawerOpen && activeTab === 'saves') closeDrawer(); else openDrawer('saves'); });
  document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => { activeTab = btn.dataset.tab; syncTabButtons(); renderSidePanel(); });
  });

  document.getElementById('toastInspectBtn').addEventListener('click', () => { if (lastToastEntry) openTelescopeObservation(lastToastEntry, false); });
  document.getElementById('toastSpeakBtn').addEventListener('click', () => { if (lastToastEntry) audio.speak(`${lastToastEntry.name}. ${lastToastEntry.fact}`, true); });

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
    document.getElementById('trackBtn').textContent = `Track: ${t.name}`;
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

  const setZen = (val) => {
    zenMode = val;
    document.getElementById('hudTop').classList.toggle('zen-hidden', zenMode);
    document.getElementById('bottomHint').classList.toggle('zen-hidden', zenMode);
    document.getElementById('zenRestoreBtn').classList.toggle('visible', zenMode);
    if (zenMode) closeDrawer();
  };
  document.getElementById('zenBtn').addEventListener('click', () => { audio.unlock(); setZen(true); });
  document.getElementById('zenRestoreBtn').addEventListener('click', () => setZen(false));

  document.getElementById('overchargeBtn').addEventListener('click', () => {
    audio.unlock();
    if (state.overchargeBank > 0) { state.overchargeActive = !state.overchargeActive; updateHUD(); }
  });
  document.getElementById('simOfflineBtn').addEventListener('click', () => {
    audio.unlock();
    const res = state.applyOfflineSeconds(900);
    showModal(
      'Simulated 15 Minutes Offline (1.0× Rate)',
      `Your automated companions gathered <b>${res.gained.format()} stars</b> at the 1.0× offline rate and banked <b>${Math.floor(res.overchargeAdded)}s</b> of Rested Overcharge.`,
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
        `All stars collapsed into a serene new cosmos with fresh uncollected starfields!<br><br><b>New Cosmological Rule:</b> ${rule.name} (${rule.desc})<br><b>Primordial Constants Available:</b> ${state.primordialConstants}<br><b>Next Target:</b> ${state.getUniverseTarget().format()} stars.`,
        [{ label: 'Enter Infinite Cycle', cls: 'gold', onClick: () => openDrawer('prestige') }],
        TELESCOPE_IMAGES.backdrop
      );
    }
  });

  setInterval(() => {
    if (drawerOpen && (activeTab === 'upgrades' || activeTab === 'prestige')) renderSidePanel();
  }, 900);

  updateHUD();
  requestAnimationFrame(gameLoop);
});
