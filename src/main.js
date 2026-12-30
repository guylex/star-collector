import { GameState } from './engine/gameState.js';
import { CosmicAudio } from './engine/audio.js';
import { CODEX_ENTRIES, CODEX_SETS } from './data/codex.js';
import { UPGRADES, COSMOLOGICAL_RULES, PRIMORDIAL_UPGRADES } from './data/upgrades.js';

const state = new GameState();
const audio = new CosmicAudio();

let activeTab = 'upgrades';
let canvas, ctx;
let width = 800, height = 600;
let pointer = { x: -999, y: -999, down: false };
let fieldStars = [];
let floaters = [];
let anomaly = null;
let anomalyCooldown = 14;
let toastTimer = null;
let bigBangFlash = 0;

function spawnFieldStar() {
  const colors = ['#ffffff', '#bae6fd', '#fde68a', '#fca5a5', '#ddd6fe'];
  return {
    x: 30 + Math.random() * Math.max(100, width - 60),
    y: 55 + Math.random() * Math.max(100, height - 110),
    vx: (Math.random() - 0.5) * 14,
    vy: (Math.random() - 0.5) * 14,
    r: 2.2 + Math.random() * 2.8,
    color: colors[Math.floor(Math.random() * colors.length)],
    twinkle: Math.random() * Math.PI * 2
  };
}

function initStarfield() {
  fieldStars = [];
  for (let i = 0; i < 65; i++) fieldStars.push(spawnFieldStar());
}

function resizeCanvas() {
  const stage = canvas.parentElement;
  width = stage.clientWidth || 600;
  height = stage.clientHeight || 400;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (fieldStars.length === 0) initStarfield();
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
  toastTimer = setTimeout(() => toast.classList.remove('show'), 6500);
}

function harvestAt(x, y, isClick = false) {
  audio.unlock();
  const radius = 56 + state.getUpgradeLevel('sweep_lens') * 3.5;

  // Check transient cosmic anomaly first
  if (anomaly) {
    const distA = Math.hypot(x - anomaly.x, y - anomaly.y);
    if (distA <= anomaly.r + radius * 0.55) {
      const burst = state.getActivePowerPerStar().mul(12);
      const found = state.addStars(burst);
      found.forEach(showDiscoveryToast);
      state.surgeTimer = 15;
      state.registerActiveInput(0.45);
      floaters.push({ x: anomaly.x, y: anomaly.y, text: `+${burst.format()} (${anomaly.name} 3×!)`, color: '#fbbf24', life: 1.4 });
      audio.playDiscovery();
      anomaly = null;
      anomalyCooldown = 22;
      renderSidePanel();
      return;
    }
  }

  let hitCount = 0;
  for (let i = 0; i < fieldStars.length; i++) {
    const s = fieldStars[i];
    const d = Math.hypot(x - s.x, y - s.y);
    if (d <= radius) {
      hitCount++;
      const gain = state.getActivePowerPerStar();
      const found = state.addStars(gain);
      found.forEach(showDiscoveryToast);
      floaters.push({ x: s.x, y: s.y, text: `+${gain.format()}`, color: s.color, life: 0.85 });
      fieldStars[i] = spawnFieldStar();
      if (hitCount >= 5) break;
    }
  }

  if (hitCount > 0 || isClick) {
    if (hitCount === 0 && isClick) {
      const gain = state.getActivePowerPerStar();
      const found = state.addStars(gain);
      found.forEach(showDiscoveryToast);
      floaters.push({ x, y, text: `+${gain.format()}`, color: '#38bdf8', life: 0.85 });
    }
    state.registerActiveInput(0.08 + hitCount * 0.03);
    audio.playHarvest(state.resonance * 4);
  }
}

function checkFreeSectionModal() {
  if (!state.fullUniverseUnlocked && state.lifetimeStars.gte(1000) && !state.freeCapReachedNotified) {
    state.freeCapReachedNotified = true;
    showModal(
      'Free Act 1 Complete — 1,000 Stars Collected!',
      'You finished the ~25-minute Local Neighborhood free section and built your first Dyson Harvester. On Steam/Mobile, this is the natural zoom-out cliffhanger to the <b>Milky Way (10<sup>11</sup> stars)</b>.<br><br>Click below to unlock Acts 2–5 & The Big Bang in Playtest Mode.',
      [
        { label: 'Keep Exploring Act 1' },
        {
          label: 'Unlock Full Universe (Playtest)',
          cls: 'gold',
          onClick: () => {
            state.fullUniverseUnlocked = true;
            audio.playDiscovery();
            renderSidePanel();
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
      const btn = card.querySelector('button');
      btn.addEventListener('click', () => {
        audio.unlock();
        if (state.buyUpgrade(u.id)) {
          audio.playUpgrade();
          renderSidePanel();
        }
      });
      body.appendChild(card);
    });
  } else if (activeTab === 'prestige') {
    // Supernova Collapse
    const dmGain = state.getPendingDarkMatter();
    const dmCard = document.createElement('div');
    dmCard.className = 'card';
    dmCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Supernova Collapse (Act 2 Prestige)</div>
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

    // Singularity
    const stGain = state.getPendingSpacetime();
    const stCard = document.createElement('div');
    stCard.className = 'card';
    stCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">Singularity (Act 3 Prestige)</div>
        <span class="badge-lvl">${state.spacetime.format()} ST</span>
      </div>
      <div class="card-sub">Reset stars & Dark Matter for Spacetime Curvature (×4 multiplier scaling). Requires 100B run stars.</div>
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

    // Big Bang & Infinite Mode
    const rule = COSMOLOGICAL_RULES[state.ruleIndex] || COSMOLOGICAL_RULES[0];
    const bbCard = document.createElement('div');
    bbCard.className = 'card';
    bbCard.innerHTML = `
      <div class="card-row">
        <div class="card-title">The Big Bang • Universe #${state.universeCycle}</div>
        <span class="badge-lvl">${state.primordialConstants} Constants</span>
      </div>
      <div class="card-sub"><b>Active Rule:</b> ${rule.name} — ${rule.desc}</div>
      <div class="card-sub">Target for next Big Bang: <b>${state.getUniverseTarget().format()} stars</b></div>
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
          <span class="card-sub">Permanent across all Big Bangs</span>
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
             <div class="card-sub">Collect ${entry.unlockStars} stars to discover this cosmic object.</div>`;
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

  // Progress bar (log scale across acts, linear in Act 1 free section)
  let pct = 0;
  if (!state.fullUniverseUnlocked) {
    pct = Math.min(100, (state.lifetimeStars.toNumber() / 1000) * 100);
    document.getElementById('goalReadout').textContent =
      `Free Act 1 Goal: ${state.lifetimeStars.format()} / 1,000 Stars`;
  } else {
    const targetLog = state.getUniverseTarget().log10();
    const curLog = Math.max(0, state.lifetimeStars.log10());
    pct = Math.min(100, (curLog / targetLog) * 100);
    document.getElementById('goalReadout').textContent =
      `Universe #${state.universeCycle} Goal: ${state.lifetimeStars.format()} / ${state.getUniverseTarget().format()}`;
  }
  document.getElementById('progressFill').style.width = `${pct.toFixed(1)}%`;

  const bbBanner = document.getElementById('bigBangBanner');
  if (state.canTriggerBigBang()) {
    bbBanner.classList.add('visible');
  } else {
    bbBanner.classList.remove('visible');
  }
}

function drawCanvas(dt) {
  ctx.clearRect(0, 0, width, height);

  // Subtle cosmic vault ring at center
  const cx = width / 2;
  const cy = height / 2;
  const time = performance.now() * 0.001;
  const vaultRadius = 26 + Math.min(34, Math.max(0, state.lifetimeStars.log10()) * 1.4);

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, vaultRadius * 2.4);
  grad.addColorStop(0, 'rgba(167, 139, 250, 0.55)');
  grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
  grad.addColorStop(1, 'rgba(5, 8, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, vaultRadius * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(112, 165, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, vaultRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting automated harvesters
  const autoCount = Math.min(28, state.getUpgradeLevel('solar_probe') + state.getUpgradeLevel('dyson_harvester') * 2 + state.getUpgradeLevel('von_neumann') * 2);
  for (let i = 0; i < autoCount; i++) {
    const angle = time * (0.7 + (i % 4) * 0.25) + (i * Math.PI * 2) / Math.max(1, autoCount);
    const orbitR = vaultRadius + 16 + (i % 3) * 16;
    const ox = cx + Math.cos(angle) * orbitR;
    const oy = cy + Math.sin(angle) * orbitR;
    ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(ox, oy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Harvestable starfield
  for (const s of fieldStars) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 10 || s.x > width - 10) s.vx *= -1;
    if (s.y < 40 || s.y > height - 20) s.vy *= -1;
    s.twinkle += dt * 3;
    const alpha = 0.65 + 0.35 * Math.sin(s.twinkle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Transient Cosmic Anomaly (Active-Play Bonus)
  anomalyCooldown -= dt;
  if (!anomaly && anomalyCooldown <= 0) {
    const names = ['Pulsar Beam', 'Supernova Shockwave', 'Rogue Comet'];
    anomaly = {
      x: 70 + Math.random() * Math.max(80, width - 140),
      y: 80 + Math.random() * Math.max(80, height - 160),
      r: 18,
      life: 10,
      name: names[Math.floor(Math.random() * names.length)]
    };
  }
  if (anomaly) {
    anomaly.life -= dt;
    const pulse = 1 + 0.18 * Math.sin(time * 8);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(anomaly.x, anomaly.y, anomaly.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(anomaly.name, anomaly.x, anomaly.y - anomaly.r - 8);
    if (anomaly.life <= 0) {
      anomaly = null;
      anomalyCooldown = 18;
    }
  }

  // Active Sweep Cursor Ring
  if (pointer.x > 0 && pointer.y > 0) {
    const radius = 56 + state.getUpgradeLevel('sweep_lens') * 3.5;
    ctx.strokeStyle = pointer.down ? 'rgba(52, 211, 153, 0.75)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = pointer.down ? 2 : 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Floating harvest popups
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 28 * dt;
    f.life -= dt;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    if (f.life <= 0) floaters.splice(i, 1);
  }
  ctx.globalAlpha = 1;

  // Big Bang Whiteout Flash
  if (bigBangFlash > 0) {
    bigBangFlash = Math.max(0, bigBangFlash - dt * 0.9);
    ctx.fillStyle = `rgba(255, 250, 230, ${bigBangFlash})`;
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
  drawCanvas(dt);

  uiTimer += dt;
  if (uiTimer >= 0.15) {
    uiTimer = 0;
    updateHUD();
    // Refresh affordability cleanly without destroying scroll too often
    if (activeTab === 'upgrades' || activeTab === 'prestige') {
      const buttons = document.querySelectorAll('#tabBody button');
      if (buttons.length === 0) renderSidePanel();
    }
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
  window.addEventListener('resize', resizeCanvas);

  const offlineReport = state.load();
  if (offlineReport && offlineReport.gained.gt(0)) {
    showModal(
      'Welcome Back — Offline Progress',
      `While you were away (${Math.floor(offlineReport.seconds)}s), your automated harvesters ran at the <b>1.0× Offline Baseline</b> and collected <b>${offlineReport.gained.format()} stars</b>, plus banked <b>${Math.floor(offlineReport.overchargeAdded)}s</b> of Rested Overcharge (2× active boost).`,
      [{ label: 'Collect & Play', cls: 'primary' }]
    );
  }

  // Pointer & touch sweeping
  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = getPos(e);
    pointer.x = p.x; pointer.y = p.y; pointer.down = true;
    harvestAt(p.x, p.y, true);
    renderSidePanel();
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = getPos(e);
    pointer.x = p.x; pointer.y = p.y;
    if (pointer.down) harvestAt(p.x, p.y, false);
  });
  window.addEventListener('pointerup', () => { pointer.down = false; });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeTab = btn.dataset.tab;
      renderSidePanel();
    });
  });

  // HUD Controls
  document.getElementById('overchargeBtn').addEventListener('click', () => {
    if (state.overchargeBank > 0) {
      state.overchargeActive = !state.overchargeActive;
      updateHUD();
    }
  });

  document.getElementById('simOfflineBtn').addEventListener('click', () => {
    audio.unlock();
    const res = state.applyOfflineSeconds(900); // 15 min offline test
    showModal(
      'Simulated 15 Minutes Offline (1.0× Rate)',
      `Your automated harvesters earned <b>${res.gained.format()} stars</b> at the 1.0× offline rate and banked <b>${Math.floor(res.overchargeAdded)}s</b> of Rested Overcharge.<br><br>Compare that with actively sweeping online (up to 5× with Resonance + Surges + Overcharge)!`,
      [{ label: 'Awesome', cls: 'primary', onClick: () => renderSidePanel() }]
    );
  });

  document.getElementById('warpBtn').addEventListener('click', () => {
    const speeds = [1, 10, 100];
    const nextIdx = (speeds.indexOf(state.timeWarp) + 1) % speeds.length;
    state.timeWarp = speeds[nextIdx];
    document.getElementById('warpBtn').textContent = `Speed: ${state.timeWarp}×`;
  });

  document.getElementById('muteBtn').addEventListener('click', () => {
    const muted = audio.toggleMute();
    document.getElementById('muteBtn').textContent = muted ? 'SFX: Off' : 'SFX: On';
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    showModal('Reset Save?', 'This clears your local progress and restarts Act 1 from 0 stars.', [
      { label: 'Cancel' },
      {
        label: 'Hard Reset',
        cls: 'gold',
        onClick: () => {
          state.resetAll(true);
          renderSidePanel();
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
        `All stars collapsed into a new cosmos!<br><br><b>New Cosmological Rule:</b> ${rule.name} (${rule.desc})<br><b>Primordial Constants Available:</b> ${state.primordialConstants}<br><b>Next Target:</b> ${state.getUniverseTarget().format()} stars.`,
        [{ label: 'Begin Infinite Cycle', cls: 'gold', onClick: () => { activeTab = 'prestige'; renderSidePanel(); } }]
      );
    }
  });

  // Periodic side-panel button refresh so affordable upgrades highlight live
  setInterval(() => {
    if (activeTab === 'upgrades' || activeTab === 'prestige') {
      renderSidePanel();
    }
  }, 900);

  renderSidePanel();
  updateHUD();
  requestAnimationFrame(gameLoop);
});
