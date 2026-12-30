import { GameState } from './engine/gameState.js';
import { CosmicAudio } from './engine/audio.js';
import { CODEX_ENTRIES, CODEX_SETS } from './data/codex.js';
import { UPGRADES, COSMOLOGICAL_RULES, PRIMORDIAL_UPGRADES } from './data/upgrades.js';

const state = new GameState();
const audio = new CosmicAudio();

let activeTab = 'upgrades';
let drawerOpen = false;
let zenMode = false;

let canvas, ctx;
let width = 1000, height = 650;

// Free-roaming spacecraft & smooth camera in infinite 2D space
const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2 };
const cam = { x: 0, y: 0 };
const trail = [];
const keys = {};
const pointer = { x: 0, y: 0, screenX: -999, screenY: -999, down: false, active: false };

// World entities in world-coordinates around the player
let bgDust = [];
let nebulae = [];
let worldStars = [];
let particles = [];
let floaters = [];
let anomaly = null;
let anomalyCooldown = 14;
let toastTimer = null;
let bigBangFlash = 0;
let harvestNoteCounter = 0;

const STAR_PALETTE = [
  { core: '#fff7ed', glow: 'rgba(253, 230, 138, 0.55)' }, // warm gold
  { core: '#e0f2fe', glow: 'rgba(125, 211, 252, 0.55)' }, // pale ice blue
  { core: '#fef2f2', glow: 'rgba(252, 165, 165, 0.5)' },  // soft rose giant
  { core: '#f5f3ff', glow: 'rgba(196, 181, 253, 0.52)' }, // lavender star
  { core: '#ffffff', glow: 'rgba(255, 255, 255, 0.45)' }  // pure white
];

const NEBULA_COLORS = [
  'rgba(56, 189, 248, 0.085)',
  'rgba(167, 139, 250, 0.095)',
  'rgba(244, 114, 182, 0.065)',
  'rgba(251, 191, 36, 0.055)',
  'rgba(45, 212, 191, 0.07)'
];

function spawnWorldStar(aroundX, aroundY, minDist = 140, maxDist = 920) {
  const angle = Math.random() * Math.PI * 2;
  const dist = minDist + Math.random() * (maxDist - minDist);
  const pal = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
  return {
    x: aroundX + Math.cos(angle) * dist,
    y: aroundY + Math.sin(angle) * dist,
    r: 2.5 + Math.random() * 3.4,
    core: pal.core,
    glow: pal.glow,
    twinkle: Math.random() * Math.PI * 2,
    pulling: false
  };
}

function spawnNebula(aroundX, aroundY, minDist = 100, maxDist = 1400) {
  const angle = Math.random() * Math.PI * 2;
  const dist = minDist + Math.random() * (maxDist - minDist);
  return {
    x: aroundX + Math.cos(angle) * dist,
    y: aroundY + Math.sin(angle) * dist,
    r: 220 + Math.random() * 300,
    color: NEBULA_COLORS[Math.floor(Math.random() * NEBULA_COLORS.length)],
    parallax: 0.22 + Math.random() * 0.2
  };
}

function initCosmos() {
  bgDust = [];
  for (let i = 0; i < 160; i++) {
    bgDust.push({
      x: (Math.random() - 0.5) * 2600,
      y: (Math.random() - 0.5) * 2600,
      r: 0.7 + Math.random() * 1.4,
      parallax: 0.1 + Math.random() * 0.32,
      twinkle: Math.random() * Math.PI * 2
    });
  }
  nebulae = [];
  for (let i = 0; i < 10; i++) nebulae.push(spawnNebula(0, 0, 0, 1200));
  worldStars = [];
  for (let i = 0; i < 85; i++) worldStars.push(spawnWorldStar(0, 0, 90, 950));
}

function resizeCanvas() {
  width = window.innerWidth || 900;
  height = window.innerHeight || 600;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

function syncTabButtons() {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active-tab-pill', b.dataset.tab === activeTab);
  });
  document.getElementById('openUpgradesBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'upgrades');
  document.getElementById('openPrestigeBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'prestige');
  document.getElementById('openCodexBtn').classList.toggle('active-tab-pill', drawerOpen && activeTab === 'codex');
}

function showModal(title, bodyHtml, buttons) {
  const backdrop = document.getElementById('modalBackdrop');
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  const actions = document.getElementById('modalActions');
  actions.innerHTML = '';
  buttons.forEach((b) => {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    if (b.cls) btn.className = b.cls;
    btn.addEventListener('click', () => {
      backdrop.classList.remove('open');
      if (b.onClick) b.onClick();
    });
    actions.appendChild(btn);
  });
  backdrop.classList.add('open');
}

function showDiscoveryToast(entry) {
  const toast = document.getElementById('discoveryToast');
  document.getElementById('toastEyebrow').textContent = `Cosmic Discovery • ${entry.category} (${entry.distance})`;
  document.getElementById('toastTitle').textContent = entry.name;
  document.getElementById('toastFact').textContent = entry.fact;
  toast.classList.add('show');
  audio.playDiscovery();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 7500);
}

function spawnStardustBurst(wx, wy, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 25 + Math.random() * 75;
    particles.push({
      x: wx, y: wy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 1.2 + Math.random() * 2.2,
      color,
      life: 0.7 + Math.random() * 0.55
    });
  }
}

function checkFreeSectionModal() {
  if (!state.fullUniverseUnlocked && state.lifetimeStars.gte(1000) && !state.freeCapReachedNotified) {
    state.freeCapReachedNotified = true;
    showModal(
      'Local Neighborhood Complete — 1,000 Stars Gathered',
      'You completed the peaceful ~25-minute free Act 1 arc and lit up your first Dyson Harvester. On Steam and Mobile, the camera zooms out here to reveal the <b>Milky Way (10<sup>11</sup> stars)</b>.<br><br>Unlock the full cosmos below to continue drifting through Acts 2–5 and The Big Bang.',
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
      ]
    );
  }
}

function renderSidePanel() {
  const body = document.getElementById('tabBody');
  document.getElementById('codexCount').textContent = state.discoveredIds.length;
  body.innerHTML = '';

  if (activeTab === 'upgrades') {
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
      if (state.triggerSupernova()) {
        audio.playDiscovery();
        renderSidePanel();
      }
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
      if (state.triggerSingularity()) {
        audio.playDiscovery();
        renderSidePanel();
      }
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
        if (state.buyPrimordial(p.id)) {
          audio.playUpgrade();
          renderSidePanel();
        }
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
        eCard.innerHTML = unlocked
          ? `<div class="card-row"><div class="card-title">${entry.name}</div><span class="card-sub">${entry.distance}</span></div>
             <div class="card-sub"><b>${entry.category}:</b> ${entry.fact}</div>`
          : `<div class="card-row"><div class="card-title">??? (Undiscovered)</div><span class="card-sub">Act ${entry.act}</span></div>
             <div class="card-sub">Collect ${entry.unlockStars} stars to discover this cosmic landmark.</div>`;
        body.appendChild(eCard);
      });
    });
  }
}

function updateHUD() {
  const act = state.getCurrentAct();
  const info = state.getPlayStateInfo();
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
  ocBtn.textContent = state.overchargeActive
    ? `Overcharge ON (${mins}m ${secs}s)`
    : `Overcharge: ${mins}m ${secs}s`;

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

function updateNavigationAndWorld(dt) {
  let ax = 0, ay = 0;
  if (keys['KeyW'] || keys['ArrowUp']) ay -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) ay += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) ax -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) ax += 1;

  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    ax /= len; ay /= len;
    ship.vx += ax * 360 * dt;
    ship.vy += ay * 360 * dt;
    state.registerActiveInput(0.025 * dt * 10);
  } else if (pointer.down) {
    const targetWx = cam.x + (pointer.screenX - width / 2);
    const targetWy = cam.y + (pointer.screenY - height / 2);
    const dx = targetWx - ship.x;
    const dy = targetWy - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const pull = Math.min(1, dist / 180);
      ship.vx += (dx / dist) * 340 * pull * dt;
      ship.vy += (dy / dist) * 340 * pull * dt;
      state.registerActiveInput(0.02 * dt * 10);
    }
  } else {
    // Gentle tranquil cosmic drift when hands-off
    ship.vx += Math.cos(performance.now() * 0.0002) * 8 * dt;
    ship.vy += Math.sin(performance.now() * 0.00017) * 8 * dt;
  }

  // Silky zero-gravity damping
  const damp = Math.pow(0.18, dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 240;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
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

  // Smooth cinematic camera lag
  cam.x += (ship.x - cam.x) * Math.min(1, dt * 4.2);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 4.2);

  // Luminous wake ribbon behind vessel
  trail.push({ x: ship.x, y: ship.y, life: 1.0 });
  if (trail.length > 42) trail.shift();
  for (const t of trail) t.life -= dt * 1.1;

  // Star attraction & harvesting around ship
  const pullRadius = 92 + state.getUpgradeLevel('sweep_lens') * 5.5;
  for (let i = 0; i < worldStars.length; i++) {
    const s = worldStars[i];
    s.twinkle += dt * 2.2;
    const dx = ship.x - s.x;
    const dy = ship.y - s.y;
    const dist = Math.hypot(dx, dy);

    if (dist < pullRadius) {
      s.pulling = true;
      const pullSpeed = 160 + (1 - dist / pullRadius) * 260;
      s.x += (dx / Math.max(1, dist)) * pullSpeed * dt;
      s.y += (dy / Math.max(1, dist)) * pullSpeed * dt;
      if (dist < 22) {
        const gain = state.getActivePowerPerStar();
        const found = state.addStars(gain);
        found.forEach(showDiscoveryToast);
        state.registerActiveInput(0.08);
        spawnStardustBurst(s.x, s.y, s.core, 8);
        floaters.push({ x: s.x, y: s.y - 10, text: `+${gain.format()}`, color: s.core, life: 1.1 });
        audio.playHarvest(harvestNoteCounter++);
        worldStars[i] = spawnWorldStar(ship.x, ship.y, 460, 980);
      }
    } else {
      s.pulling = false;
      // Recycle stars left far behind as player roams infinitely
      if (dist > 1100) {
        worldStars[i] = spawnWorldStar(ship.x, ship.y, 520, 980);
      }
    }
  }

  // Recycle nebulae seamlessly as player explores
  for (let i = 0; i < nebulae.length; i++) {
    const n = nebulae[i];
    const dist = Math.hypot(ship.x * n.parallax - n.x, ship.y * n.parallax - n.y);
    if (dist > 1600) {
      nebulae[i] = spawnNebula(ship.x * n.parallax, ship.y * n.parallax, 700, 1400);
    }
  }

  // Transient Cosmic Anomaly spawning in the nearby neighborhood
  anomalyCooldown -= dt;
  if (!anomaly && anomalyCooldown <= 0) {
    const names = ['Pulsar Beacon', 'Supernova Bloom', 'Wandering Comet'];
    const a = Math.random() * Math.PI * 2;
    const d = 260 + Math.random() * 240;
    anomaly = {
      x: ship.x + Math.cos(a) * d,
      y: ship.y + Math.sin(a) * d,
      r: 22,
      life: 24,
      name: names[Math.floor(Math.random() * names.length)]
    };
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
      spawnStardustBurst(anomaly.x, anomaly.y, '#fde68a', 26);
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

  // Update stardust particles & floaters
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 24 * dt;
    f.life -= dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
}

function drawCosmos(dt) {
  // Deep velvety space backdrop
  const bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.45, 40, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
  bgGrad.addColorStop(0, '#0a1026');
  bgGrad.addColorStop(0.55, '#050817');
  bgGrad.addColorStop(1, '#02040a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const halfW = width / 2;
  const halfH = height / 2;
  const time = performance.now() * 0.001;

  // 1. Parallax Watercolor Nebulae
  for (const n of nebulae) {
    const sx = halfW + (n.x - cam.x * n.parallax);
    const sy = halfH + (n.y - cam.y * n.parallax);
    if (sx + n.r < 0 || sx - n.r > width || sy + n.r < 0 || sy - n.r > height) continue;
    const g = ctx.createRadialGradient(sx, sy, n.r * 0.08, sx, sy, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(4, 6, 17, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Parallax Distant Star Dust (infinite wrap)
  for (const d of bgDust) {
    const span = 2400;
    const rx = ((d.x - cam.x * d.parallax) % span + span * 1.5) % span - span / 2;
    const ry = ((d.y - cam.y * d.parallax) % span + span * 1.5) % span - span / 2;
    const sx = halfW + rx;
    const sy = halfH + ry;
    if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
    const a = 0.28 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.4 + d.twinkle));
    ctx.fillStyle = `rgba(218, 232, 255, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Collectible Foreground Stars & Soft Pull Tethers
  const shipSx = halfW + (ship.x - cam.x);
  const shipSy = halfH + (ship.y - cam.y);

  for (const s of worldStars) {
    const sx = halfW + (s.x - cam.x);
    const sy = halfH + (s.y - cam.y);
    if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

    if (s.pulling) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(shipSx, shipSy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }

    const pulse = 0.85 + 0.2 * Math.sin(s.twinkle);
    const glowR = s.r * 4.4 * pulse;
    const sg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, glowR);
    sg.addColorStop(0, s.core);
    sg.addColorStop(0.32, s.glow);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = s.core;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Transient Cosmic Anomaly + Gentle Edge Compass
  if (anomaly) {
    const ax = halfW + (anomaly.x - cam.x);
    const ay = halfH + (anomaly.y - cam.y);
    const pulse = 1 + 0.16 * Math.sin(time * 4.5);
    const ag = ctx.createRadialGradient(ax, ay, 4, ax, ay, anomaly.r * 2.8 * pulse);
    ag.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
    ag.addColorStop(0.4, 'rgba(251, 191, 36, 0.35)');
    ag.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(ax, ay, anomaly.r * 2.8 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ax, ay, anomaly.r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(anomaly.name, ax, ay - anomaly.r - 12);

    // Subtle directional compass near vessel if anomaly is far
    const dist = Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y);
    if (dist > 150) {
      const dir = Math.atan2(anomaly.y - ship.y, anomaly.x - ship.x);
      const cx = shipSx + Math.cos(dir) * 68;
      const cy = shipSy + Math.sin(dir) * 68;
      ctx.fillStyle = 'rgba(253, 230, 138, 0.75)';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Vessel Wake Ribbon & Orbiting Companion Gliders
  if (trail.length > 2) {
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1];
      const p1 = trail[i];
      const alpha = Math.max(0, p1.life * 0.32);
      ctx.strokeStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, (i / trail.length) * 4.5);
      ctx.beginPath();
      ctx.moveTo(halfW + (p0.x - cam.x), halfH + (p0.y - cam.y));
      ctx.lineTo(halfW + (p1.x - cam.x), halfH + (p1.y - cam.y));
      ctx.stroke();
    }
  }

  // Soft gravitational aura ring around ship
  const pullRadius = 92 + state.getUpgradeLevel('sweep_lens') * 5.5;
  ctx.strokeStyle = state.surgeTimer > 0 ? 'rgba(253, 230, 138, 0.25)' : 'rgba(125, 211, 252, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(shipSx, shipSy, pullRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting Solar-Sail Companions & Dyson Rings
  const companions = Math.min(24, state.getUpgradeLevel('solar_probe') + state.getUpgradeLevel('dyson_harvester') * 2 + state.getUpgradeLevel('von_neumann') * 2);
  for (let i = 0; i < companions; i++) {
    const a = time * (0.6 + (i % 3) * 0.22) + (i * Math.PI * 2) / Math.max(1, companions);
    const r = 34 + (i % 3) * 15;
    const ox = shipSx + Math.cos(a) * r;
    const oy = shipSy + Math.sin(a) * r;
    ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#fde68a';
    ctx.beginPath();
    ctx.arc(ox, oy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous Star-Vessel (minimalist glowing diamond-glider)
  ctx.save();
  ctx.translate(shipSx, shipSy);
  ctx.rotate(ship.angle);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  halo.addColorStop(0.4, 'rgba(125, 211, 252, 0.32)');
  halo.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 6. Stardust Particles & Soft Floating Numbers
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

  // Gentle custom cursor beacon when pointer is over space
  if (pointer.active && !drawerOpen) {
    ctx.strokeStyle = pointer.down ? 'rgba(253, 230, 138, 0.65)' : 'rgba(186, 214, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pointer.screenX, pointer.screenY, pointer.down ? 12 : 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Big Bang Whiteout Bloom
  if (bigBangFlash > 0) {
    bigBangFlash = Math.max(0, bigBangFlash - dt * 0.65);
    ctx.fillStyle = `rgba(255, 250, 235, ${bigBangFlash})`;
    ctx.fillRect(0, 0, width, height);
  }
}

let lastFrame = 0;
let uiTimer = 0;
let saveTimer = 0;

function gameLoop(ts) {
  if (!lastFrame) lastFrame = ts;
  const dt = Math.min(0.1, (ts - lastFrame) / 1000);
  lastFrame = ts;

  const found = state.tick(dt);
  found.forEach(showDiscoveryToast);
  checkFreeSectionModal();

  updateNavigationAndWorld(dt);
  drawCosmos(dt);

  uiTimer += dt;
  if (uiTimer >= 0.16) {
    uiTimer = 0;
    updateHUD();
  }

  saveTimer += dt;
  if (saveTimer >= 5) {
    saveTimer = 0;
    state.save();
  }

  requestAnimationFrame(gameLoop);
}

window.addEventListener('load', () => {
  canvas = document.getElementById('starCanvas');
  ctx = canvas.getContext('2d');
  resizeCanvas();
  initCosmos();
  window.addEventListener('resize', resizeCanvas);

  const offlineReport = state.load();
  if (offlineReport && offlineReport.gained.gt(0)) {
    showModal(
      'Welcome Back to the Cosmos',
      `While you were away (${Math.floor(offlineReport.seconds)}s), your companions drifted at the <b>1.0× Offline Rate</b> and gathered <b>${offlineReport.gained.format()} stars</b>, banking <b>${Math.floor(offlineReport.overchargeAdded)}s</b> of Rested Overcharge.`,
      [{ label: 'Continue Drifting', cls: 'primary' }]
    );
  }

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      audio.unlock();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  // Pointer & touch gliding
  canvas.addEventListener('pointerdown', (e) => {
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

  // Drawer & Tabs
  document.getElementById('openUpgradesBtn').addEventListener('click', () => {
    audio.unlock();
    if (drawerOpen && activeTab === 'upgrades') closeDrawer();
    else openDrawer('upgrades');
  });
  document.getElementById('openPrestigeBtn').addEventListener('click', () => {
    audio.unlock();
    if (drawerOpen && activeTab === 'prestige') closeDrawer();
    else openDrawer('prestige');
  });
  document.getElementById('openCodexBtn').addEventListener('click', () => {
    audio.unlock();
    if (drawerOpen && activeTab === 'codex') closeDrawer();
    else openDrawer('codex');
  });
  document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      syncTabButtons();
      renderSidePanel();
    });
  });

  // Zen Mode toggle
  const setZen = (val) => {
    zenMode = val;
    document.getElementById('hudTop').classList.toggle('zen-hidden', zenMode);
    document.getElementById('bottomHint').classList.toggle('zen-hidden', zenMode);
    document.getElementById('zenRestoreBtn').classList.toggle('visible', zenMode);
    if (zenMode) closeDrawer();
  };
  document.getElementById('zenBtn').addEventListener('click', () => { audio.unlock(); setZen(true); });
  document.getElementById('zenRestoreBtn').addEventListener('click', () => setZen(false));

  // HUD Controls
  document.getElementById('overchargeBtn').addEventListener('click', () => {
    audio.unlock();
    if (state.overchargeBank > 0) {
      state.overchargeActive = !state.overchargeActive;
      updateHUD();
    }
  });

  document.getElementById('simOfflineBtn').addEventListener('click', () => {
    audio.unlock();
    const res = state.applyOfflineSeconds(900);
    showModal(
      'Simulated 15 Minutes Offline (1.0× Rate)',
      `Your automated companions gathered <b>${res.gained.format()} stars</b> at the 1.0× offline rate and banked <b>${Math.floor(res.overchargeAdded)}s</b> of Rested Overcharge.<br><br>Gliding actively online reaches up to 5× with Resonance, Cosmic Anomalies, and Overcharge.`,
      [{ label: 'Return to Space', cls: 'primary', onClick: () => { if (drawerOpen) renderSidePanel(); } }]
    );
  });

  document.getElementById('warpBtn').addEventListener('click', () => {
    const speeds = [1, 10, 100];
    state.timeWarp = speeds[(speeds.indexOf(state.timeWarp) + 1) % speeds.length];
    document.getElementById('warpBtn').textContent = `Speed: ${state.timeWarp}×`;
  });

  document.getElementById('muteBtn').addEventListener('click', () => {
    audio.unlock();
    const muted = audio.toggleMute();
    document.getElementById('muteBtn').textContent = muted ? 'Audio: Off' : 'Audio: On';
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    showModal('Reset Save?', 'This clears your local progress and restarts Act 1 from 0 stars.', [
      { label: 'Cancel' },
      {
        label: 'Hard Reset',
        cls: 'gold',
        onClick: () => {
          state.resetAll(true);
          if (drawerOpen) renderSidePanel();
          updateHUD();
        }
      }
    ]);
  });

  document.getElementById('triggerBigBangBtn').addEventListener('click', () => {
    audio.unlock();
    if (state.triggerBigBang()) {
      bigBangFlash = 1.0;
      audio.playBigBang();
      const rule = COSMOLOGICAL_RULES[state.ruleIndex];
      showModal(
        `THE BIG BANG — Universe #${state.universeCycle} Born!`,
        `All stars collapsed into a serene new cosmos.<br><br><b>New Cosmological Rule:</b> ${rule.name} (${rule.desc})<br><b>Primordial Constants Available:</b> ${state.primordialConstants}<br><b>Next Target:</b> ${state.getUniverseTarget().format()} stars.`,
        [{ label: 'Enter Infinite Cycle', cls: 'gold', onClick: () => openDrawer('prestige') }]
      );
    }
  });

  setInterval(() => {
    if (drawerOpen && (activeTab === 'upgrades' || activeTab === 'prestige')) {
      renderSidePanel();
    }
  }, 900);

  updateHUD();
  requestAnimationFrame(gameLoop);
});
