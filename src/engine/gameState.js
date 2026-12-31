import { BigNum } from './bignum.js';
import { CODEX_ENTRIES, CODEX_SETS, MASS_MILESTONES } from '../data/codex.js';
import { ACTS, UPGRADES, SHIP_HULLS, COSMOLOGICAL_RULES, PRIMORDIAL_UPGRADES } from '../data/upgrades.js';

const AUTOSAVE_KEY = 'star_collector_save_v1';
const NAMED_SAVES_KEY = 'star_collector_named_saves_v1';

// 1 world unit = 18 light-years (matches Sol distance scale)
export const LY_PER_WORLD_UNIT = 18;
const KM_PER_LY = 9.4607e12;
const AU_PER_LY = 63241.077;
const VOYAGER_KM_PER_YEAR = 17.0 * 31557600; // 17.0 km/s (NASA Voyager 1)
const JET_KM_PER_YEAR = 900 * 8766;         // 900 km/h commercial jet
const SOLAR_MASS_KG = 1.9884e30;            // NASA Sun Fact Sheet
const EARTHS_PER_SOLAR_MASS = 332900;       // NASA Sun/Earth ratio
const SCHWARZSCHILD_KM_PER_SOLAR = 2.953;   // 2GM/c^2 for 1 M☉

export class GameState {
  constructor() {
    this.resetAll(false);
  }

  resetAll(clearStorage = true) {
    this.saveName = 'Autosave Journey';
    this.stars = new BigNum(0, 0);
    this.lifetimeStars = new BigNum(0, 0);
    this.runStars = new BigNum(0, 0);

    this.darkMatter = new BigNum(0, 0);
    this.spacetime = new BigNum(0, 0);
    this.primordialConstants = 0;
    this.universeCycle = 1;
    this.ruleIndex = 0;
    this.primordialLevels = {};

    this.fullUniverseUnlocked = true;
    this.freeCapReachedNotified = false;
    this.observableFinaleShown = false;

    this.upgradeLevels = {};
    this.discoveredIds = [];
    this.narratedCodexIds = [];
    this.pendingNarrationIds = [];
    this.lastAutoNarrationAt = 0;
    this.reachedMilestones = [];

    this.collectedStarIds = new Set();
    this.clearedSectorIds = new Set();
    this.chainCount = 0;
    this.chainTimer = 0;
    this.slingshotTimer = 0;
    this.regionCounts = {};
    this.physicalStarsCount = 0;
    this.gasCloudsCount = 0;
    this.blackHolesCount = 0;

    // Cumulative travel physics telemetry
    this.distanceTraveledWorld = 0;

    // Ship Hull Shape Progression
    this.unlockedShips = ['dart'];
    this.activeShipId = 'dart';

    // Incremental Automation (Post-Purchase Only), Collector Focus & Offline Flight Destination
    this.autoPilotUnlocked = false;
    this.autoBuyUnlocked = false;
    this.autoPilotEnabled = false;
    this.autoBuyEnabled = false;
    this.offlineDestinationId = 'orion_nebula';
    this.collectorFocusMode = 'escort';
    this.collectorFocusTarget = { x: 340, y: -210, label: 'Orion Nebula' };

    this.resonance = 1.0;
    this.lastActiveTime = Date.now();
    this.surgeTimer = 0;
    this.overchargeBank = 0;
    this.overchargeActive = false;

    this.timeWarp = 1;
    this.lastSaveTimestamp = Date.now();
    this.sessionSeconds = 0;

    if (clearStorage) {
      try { localStorage.removeItem(AUTOSAVE_KEY); } catch (_) {}
    }
  }

  getActiveShip() {
    return SHIP_HULLS.find((s) => s.id === this.activeShipId) || SHIP_HULLS[0];
  }

  // Cumulative ancestral progression: evolving retains all prior creatures' benefits
  getEvolutionMastery() {
    const unlocked = SHIP_HULLS.filter((s) => this.unlockedShips.includes(s.id));
    if (!unlocked.length) {
      return {
        formsCount: 1,
        baseSpeedMult: 1,
        basePullMult: 1,
        baseHarvestMult: 1,
        ancestralSpeedMult: 1,
        ancestralPullMult: 1,
        ancestralHarvestMult: 1,
        totalSpeedMult: 1,
        totalPullMult: 1,
        totalHarvestMult: 1
      };
    }
    let bestSpeed = 1, bestPull = 1, bestHarvest = 1;
    for (const h of unlocked) {
      if (h.speedMult > bestSpeed) bestSpeed = h.speedMult;
      if (h.pullMult > bestPull) bestPull = h.pullMult;
      if (h.harvestMult > bestHarvest) bestHarvest = h.harvestMult;
    }
    const priorForms = Math.max(0, unlocked.length - 1);
    const ancestralSpeedMult = 1 + priorForms * 0.05;
    const ancestralPullMult = 1 + priorForms * 0.06;
    const ancestralHarvestMult = Math.pow(1.15, priorForms);
    return {
      formsCount: unlocked.length,
      baseSpeedMult: bestSpeed,
      basePullMult: bestPull,
      baseHarvestMult: bestHarvest,
      ancestralSpeedMult,
      ancestralPullMult,
      ancestralHarvestMult,
      totalSpeedMult: bestSpeed * ancestralSpeedMult,
      totalPullMult: bestPull * ancestralPullMult,
      totalHarvestMult: bestHarvest * ancestralHarvestMult
    };
  }

  // Evolving Pilot Fish / Escort School tier based on probe/escort upgrade depth
  getPilotFishTier() {
    const totalLvl =
      this.getUpgradeLevel('solar_probe') +
      this.getUpgradeLevel('dyson_harvester') +
      this.getUpgradeLevel('von_neumann') +
      this.getUpgradeLevel('cluster_anchor') +
      this.getUpgradeLevel('dark_siphon');
    if (totalLvl >= 21) return { tier: 5, name: 'Astral Raylings', totalLvl };
    if (totalLvl >= 13) return { tier: 4, name: 'Lantern Ribbon Eels', totalLvl };
    if (totalLvl >= 7) return { tier: 3, name: 'Luminous Remoras', totalLvl };
    if (totalLvl >= 3) return { tier: 2, name: 'Banded Pilot Fish', totalLvl };
    return { tier: 1, name: 'Starlight Fry', totalLvl };
  }

  // Unified live vessel stats so speed, pull, and cumulative ancestral evolution bonuses are immediately visible
  getShipStats() {
    const hull = this.getActiveShip();
    const mastery = this.getEvolutionMastery();
    const thrusterLvl = this.getUpgradeLevel('warp_thrusters');
    const lensLvl = this.getUpgradeLevel('sweep_lens');
    const thrusterMult = 1 + thrusterLvl * 0.14;
    const speedMult = mastery.totalSpeedMult * thrusterMult;
    const maxSpeed = 260 * speedMult;
    const voidSpeed = maxSpeed * 1.25;
    const accel = 385 * speedMult;
    const pullRadius = (92 + lensLvl * 8) * mastery.totalPullMult;
    return {
      hull,
      mastery,
      thrusterLvl,
      lensLvl,
      speedMult,
      maxSpeed,
      voidSpeed,
      accel,
      pullRadius,
      harvestMult: mastery.totalHarvestMult,
      lyPerSecond: maxSpeed * LY_PER_WORLD_UNIT
    };
  }

  getPhysicsTelemetry() {
    const distLy = this.distanceTraveledWorld * LY_PER_WORLD_UNIT;
    const distKm = distLy * KM_PER_LY;
    const distAu = distLy * AU_PER_LY;
    const lightDays = distLy * 365.25;
    const lightTimeYears = distLy;
    const voyagerYears = distKm / VOYAGER_KM_PER_YEAR;
    const jetYears = distKm / JET_KM_PER_YEAR;

    const massKg = this.lifetimeStars.mul(SOLAR_MASS_KG);
    const equivEarths = this.lifetimeStars.mul(EARTHS_PER_SOLAR_MASS);
    const schwarzschildKm = this.lifetimeStars.mul(SCHWARZSCHILD_KM_PER_SOLAR);

    let currentMilestone = null;
    let nextMilestone = MASS_MILESTONES[0];
    for (const ms of MASS_MILESTONES) {
      if (this.lifetimeStars.gte(BigNum.from(ms.mass))) {
        currentMilestone = ms;
      } else {
        nextMilestone = ms;
        break;
      }
    }
    if (currentMilestone === MASS_MILESTONES[MASS_MILESTONES.length - 1]) {
      nextMilestone = null;
    }

    return {
      distLy, distKm, distAu, lightDays,
      lightTimeYears, voyagerYears, jetYears,
      massKg, equivEarths, schwarzschildKm,
      currentMilestone, nextMilestone
    };
  }

  checkMassMilestones() {
    const newlyReached = [];
    for (const ms of MASS_MILESTONES) {
      if (this.reachedMilestones.includes(ms.id)) continue;
      if (this.lifetimeStars.gte(BigNum.from(ms.mass))) {
        this.reachedMilestones.push(ms.id);
        newlyReached.push(ms);
      }
    }
    return newlyReached;
  }

  unlockOrEquipShip(id) {
    const hull = SHIP_HULLS.find((s) => s.id === id);
    if (!hull) return { ok: false };
    const prevHullId = this.activeShipId;
    if (this.unlockedShips.includes(id)) {
      this.activeShipId = id;
      this.save();
      return { ok: true, evolved: false, prevHullId, hull };
    }
    const cost = BigNum.from(hull.cost);
    if (this.stars.lt(cost)) return { ok: false };
    this.stars = this.stars.sub(cost);
    this.unlockedShips.push(id);
    this.activeShipId = id;
    this.save();
    return { ok: true, evolved: true, prevHullId, hull };
  }

  markObjectCollected(objId, regionId, kind = 'star') {
    if (this.collectedStarIds.has(objId)) return false;
    this.collectedStarIds.add(objId);
    if (regionId) {
      this.regionCounts[regionId] = (this.regionCounts[regionId] || 0) + 1;
    }
    if (kind === 'gas') this.gasCloudsCount++;
    else if (kind === 'blackhole') this.blackHolesCount++;
    else this.physicalStarsCount++;
    return true;
  }

  shouldAutoNarrate(entryId) {
    if (!entryId || this.narratedCodexIds.includes(entryId)) return false;
    this.narratedCodexIds.push(entryId);
    this.lastAutoNarrationAt = Date.now();
    return true;
  }

  popReadyQueuedNarration(minGapMs = 65000) {
    if (!this.pendingNarrationIds.length) return null;
    const now = Date.now();
    if (this.lastAutoNarrationAt > 0 && (now - this.lastAutoNarrationAt) < minGapMs) return null;
    while (this.pendingNarrationIds.length) {
      const nextId = this.pendingNarrationIds.shift();
      if (!this.narratedCodexIds.includes(nextId)) {
        this.narratedCodexIds.push(nextId);
        this.lastAutoNarrationAt = now;
        return nextId;
      }
    }
    return null;
  }

  getUniverseTarget() {
    const exp = 22 + (this.universeCycle - 1) * 3;
    return new BigNum(7.5, exp);
  }

  getCurrentAct() {
    if (!this.fullUniverseUnlocked) return ACTS[0];
    const logS = this.lifetimeStars.log10();
    if (logS < 3) return ACTS[0];
    if (logS < 11) return ACTS[1];
    if (logS < 16) return ACTS[2];
    if (logS < 21) return ACTS[3];
    return ACTS[4];
  }

  getUpgradeLevel(id) { return this.upgradeLevels[id] || 0; }

  getUpgradeCost(upg) {
    const lvl = this.getUpgradeLevel(upg.id);
    return BigNum.from(upg.baseCost).mul(Math.pow(upg.costScale, lvl));
  }

  getCodexSetBonus(setId) {
    const entries = CODEX_ENTRIES.filter((e) => e.set === setId);
    const allFound = entries.every((e) => this.discoveredIds.includes(e.id));
    const setObj = CODEX_SETS.find((s) => s.id === setId);
    return allFound && setObj ? setObj.mult : 1.0;
  }

  isInfiniteMode() {
    return this.universeCycle >= 2;
  }

  // Automation Mirror Ratio:
  // Pre-Big Bang (Universe #1): grows from 0.25 (25%) up to a hard cap of 1.00 (100% — mirrors active engagement, never outperforms it!)
  // Post-Big Bang (Infinite Mode, Universe #2+): breaks the cap and scales with Universe cycles & Primordial Constants.
  getAutomationMirrorRatio() {
    const autoLevels =
      this.getUpgradeLevel('solar_probe') +
      this.getUpgradeLevel('dyson_harvester') +
      this.getUpgradeLevel('von_neumann') +
      this.getUpgradeLevel('cluster_anchor') +
      this.getUpgradeLevel('dark_siphon');
    if (autoLevels <= 0) return 0;
    const rawRatio = 0.25 + autoLevels * 0.045;
    if (!this.isInfiniteMode()) {
      return Math.min(1.0, rawRatio);
    }
    const infiniteBoost = 1 + (this.universeCycle - 1) * 0.85 + (this.primordialLevels.star_density || 0) * 0.6;
    return rawRatio * infiniteBoost;
  }

  getGlobalMultiplier() {
    let mult = new BigNum(1, 0);
    if (this.darkMatter.gt(0)) mult = mult.mul(this.darkMatter.mul(0.35).add(1));
    if (this.spacetime.gt(0)) mult = mult.mul(this.spacetime.mul(2.5).add(1));
    const rule = COSMOLOGICAL_RULES[this.ruleIndex] || COSMOLOGICAL_RULES[0];
    mult = mult.mul(rule.mult);
    const densityLvl = this.primordialLevels.star_density || 0;
    if (densityLvl > 0) mult = mult.mul(Math.pow(4, densityLvl));
    mult = mult.mul(this.getCodexSetBonus('superclusters'));
    mult = mult.mul(this.getCodexSetBonus('horizon'));
    if (this.getCurrentAct().id === 4) {
      const warpLvl = this.getUpgradeLevel('warp_conduit') + this.getUpgradeLevel('dark_siphon');
      const drag = Math.min(1.0, 0.45 + warpLvl * 0.045);
      mult = mult.mul(drag);
    }
    const sectorBonus = 1 + this.clearedSectorIds.size * 0.05;
    mult = mult.mul(sectorBonus);
    return mult;
  }

  getChainMultiplier() {
    if (this.chainCount <= 1 || this.chainTimer <= 0) return 1.0;
    return Math.min(2.2, 1 + (this.chainCount - 1) * 0.04);
  }

  registerHarvestChain() {
    this.chainCount = Math.min(50, (this.chainTimer > 0 ? this.chainCount : 0) + 1);
    this.chainTimer = 4.5;
    return this.chainCount;
  }

  triggerSlingshotBoost() {
    this.slingshotTimer = 6.0;
  }

  recordSectorCleared(sectorId) {
    if (!sectorId || this.clearedSectorIds.has(sectorId)) return false;
    this.clearedSectorIds.add(sectorId);
    this.save();
    return true;
  }

  getNextUnlockGoal() {
    const currentAct = this.getCurrentAct().id;
    const actCap = currentAct + (this.fullUniverseUnlocked ? 1 : 0);
    let best = null;
    const consider = (kind, name, costBn) => {
      if (!best || costBn.lt(best.cost)) best = { kind, name, cost: costBn };
    };
    for (const h of SHIP_HULLS) {
      if (this.unlockedShips.includes(h.id)) continue;
      if ((h.act || 1) > actCap) continue;
      consider('Hull', h.name, BigNum.from(h.cost));
    }
    for (const u of UPGRADES) {
      if (u.act > actCap) continue;
      if (u.act > 1 && !this.fullUniverseUnlocked) continue;
      const lvl = this.getUpgradeLevel(u.id);
      if (lvl >= u.maxLevel) continue;
      consider('Upgrade', `${u.name} Lv ${lvl + 1}`, this.getUpgradeCost(u));
    }
    if (!best) return null;
    const curLog = Math.max(0, this.stars.log10());
    const tgtLog = Math.max(0.01, best.cost.log10());
    const pct = this.stars.gte(best.cost) ? 100 : Math.min(99, Math.max(2, (this.stars.m / Math.max(1e-9, best.cost.m)) * Math.pow(10, this.stars.e - best.cost.e) * 100));
    return { ...best, pct: isFinite(pct) ? Math.min(100, Math.max(0, pct)) : Math.min(99, (curLog / tgtLog) * 100) };
  }

  // Active ship harvest per star/object — the core driver of Universe #1 progression
  getActivePowerPerStar() {
    const lensLvl = this.getUpgradeLevel('sweep_lens');
    const ampLvl = this.getUpgradeLevel('gas_siphon');
    const nurseryLvl = this.getUpgradeLevel('stellar_nursery');
    const tetherLvl = this.getUpgradeLevel('arm_tether');
    const forgeLvl = this.getUpgradeLevel('black_hole_forge');
    const conduitLvl = this.getUpgradeLevel('warp_conduit');
    const vaultLvl = this.getUpgradeLevel('horizon_vault');
    const lightLvl = this.primordialLevels.light_speed || 0;
    const ship = this.getActiveShip();

    let base = new BigNum(1, 0);
    base = base.mul(Math.pow(1.22, lensLvl));
    base = base.mul(1 + ampLvl * 0.35);
    if (nurseryLvl > 0) base = base.mul(Math.pow(1.65, nurseryLvl));
    if (tetherLvl > 0) base = base.mul(Math.pow(1.75, tetherLvl));
    if (forgeLvl > 0) base = base.mul(Math.pow(1.85, forgeLvl));
    if (conduitLvl > 0) base = base.mul(Math.pow(1.95, conduitLvl));
    const loomLvl = this.getUpgradeLevel('laniakea_loom');
    const planckLvl = this.getUpgradeLevel('planck_core');
    if (vaultLvl > 0) base = base.mul(Math.pow(2.05, vaultLvl));
    if (loomLvl > 0) base = base.mul(Math.pow(2.15, loomLvl));
    if (planckLvl > 0) base = base.mul(Math.pow(2.35, planckLvl));

    base = base.mul(this.getGlobalMultiplier());
    base = base.mul(1 + lightLvl * 1.0);
    base = base.mul(this.getEvolutionMastery().totalHarvestMult);
    base = base.mul(this.getCodexSetBonus('local'));
    base = base.mul(this.resonance);
    base = base.mul(this.getChainMultiplier());
    if (this.slingshotTimer > 0) base = base.mul(2.0);
    if (this.surgeTimer > 0) base = base.mul(2.5);
    if (this.overchargeActive && this.overchargeBank > 0) base = base.mul(1.75);
    return base;
  }

  // Collector per-object yield when physically clearing stars/gas/black holes in a selected sector
  getCollectorHarvestPower() {
    const ratio = this.getAutomationMirrorRatio();
    if (ratio <= 0) return new BigNum(0, 0);
    return this.getActivePowerPerStar().mul(ratio);
  }

  // Offline / Infinite-Mode passive baseline (never outperforms active engagement before Big Bang!)
  getBaseAutoRate() {
    const ratio = this.getAutomationMirrorRatio();
    if (ratio <= 0) return new BigNum(0, 0);
    // Calibrated to mirror active gliding cadence (~0.55 stars/s offline, capped <= 100% pre-Big Bang)
    const activeEquivalent = this.getActivePowerPerStar().mul(0.55 * ratio);
    return activeEquivalent.mul(this.getCodexSetBonus('milkyway'));
  }

  getPlayStateInfo() {
    const isInteractive = (Date.now() - this.lastActiveTime) < 4500;
    const ratio = this.getAutomationMirrorRatio();
    const mirrorPct = Math.round(ratio * 100);
    const offlineRate = this.getBaseAutoRate();
    // Pre-Big Bang: online collectors earn mass by PHYSICALLY clearing selected sectors (0 free passive printing!)
    // Post-Big Bang (Infinite Mode): unlocks continuous cosmic siphon on top of physical sector clearing.
    const onlinePassiveRate = this.isInfiniteMode() ? offlineRate.mul(1.5) : new BigNum(0, 0);
    let mult = 1.0;
    let label = this.isInfiniteMode()
      ? `Infinite Mode (Auto ${mirrorPct}% of Active)`
      : (isInteractive ? `Gliding Active (${this.resonance.toFixed(2)}×)` : `Sector Drift • Auto ${mirrorPct}% Mirror`);
    if (this.surgeTimer > 0) {
      mult *= 2.5;
      label = `Cosmic Surge (${mult.toFixed(1)}×)`;
    }
    return {
      isInteractive,
      label,
      mirrorPct,
      onlineRate: onlinePassiveRate,
      offlineRate,
      effectiveMultiplier: mult
    };
  }

  addStars(amount) {
    const amt = BigNum.from(amount);
    if (amt.m <= 0) return [];
    this.stars = this.stars.add(amt);
    this.lifetimeStars = this.lifetimeStars.add(amt);
    this.runStars = this.runStars.add(amt);
    if (!this.fullUniverseUnlocked && this.lifetimeStars.gte(1000)) {
      this.stars = BigNum.from(1000);
      this.lifetimeStars = BigNum.from(1000);
    }
    this.checkMassMilestones();
    return this.checkDiscoveries();
  }

  checkDiscoveries() {
    // Spatial-only Codex discovery: facts unlock and narrate ONLY when you physically fly
    // to a Codex landmark in the universe (never auto-playing passively from mass gain).
    return [];
  }

  discoverCodexLandmark(entryId) {
    if (!entryId || this.discoveredIds.includes(entryId)) return false;
    this.discoveredIds.push(entryId);
    return true;
  }

  registerActiveInput(boost = 0.06) {
    this.lastActiveTime = Date.now();
    this.resonance = Math.min(2.5, this.resonance + boost);
  }

  buyUpgrade(id) {
    const upg = UPGRADES.find((u) => u.id === id);
    if (!upg) return false;
    if (upg.act > 1 && !this.fullUniverseUnlocked) return false;
    const lvl = this.getUpgradeLevel(id);
    if (lvl >= upg.maxLevel) return false;
    const cost = this.getUpgradeCost(upg);
    if (this.stars.lt(cost)) return false;
    this.stars = this.stars.sub(cost);
    this.upgradeLevels[id] = lvl + 1;
    return true;
  }

  getPendingDarkMatter() {
    if (!this.fullUniverseUnlocked || this.runStars.lt(1e4)) return new BigNum(0, 0);
    const dampLvl = this.primordialLevels.dark_dampener || 0;
    const raw = this.runStars.div(2.5e4).pow(0.38).mul(2.0).mul(Math.pow(3.5, dampLvl)).mul(this.getCodexSetBonus('galaxies'));
    return raw.gte(1) ? raw : new BigNum(0, 0);
  }

  triggerSupernova() {
    const gain = this.getPendingDarkMatter();
    if (gain.lt(1)) return false;
    this.darkMatter = this.darkMatter.add(gain);
    this.stars = new BigNum(0, 0);
    this.runStars = new BigNum(0, 0);
    for (const u of UPGRADES) {
      if (u.act <= 2) this.upgradeLevels[u.id] = 0;
    }
    return true;
  }

  getPendingSpacetime() {
    if (!this.fullUniverseUnlocked || this.runStars.lt(1e11)) return new BigNum(0, 0);
    const dampLvl = this.primordialLevels.dark_dampener || 0;
    const raw = this.runStars.div(2e11).pow(0.34).mul(2.0).mul(Math.pow(3.5, dampLvl)).mul(this.getCodexSetBonus('galaxies'));
    return raw.gte(1) ? raw : new BigNum(0, 0);
  }

  triggerSingularity() {
    const gain = this.getPendingSpacetime();
    if (gain.lt(1)) return false;
    this.spacetime = this.spacetime.add(gain);
    this.stars = new BigNum(0, 0);
    this.runStars = new BigNum(0, 0);
    this.darkMatter = new BigNum(0, 0);
    this.upgradeLevels = {};
    return true;
  }

  canTriggerBigBang() {
    return this.fullUniverseUnlocked && this.lifetimeStars.gte(this.getUniverseTarget());
  }

  triggerBigBang() {
    if (!this.canTriggerBigBang()) return false;
    this.primordialConstants += 2 + this.universeCycle;
    this.universeCycle += 1;
    this.ruleIndex = (this.universeCycle - 1) % COSMOLOGICAL_RULES.length;
    this.stars = new BigNum(0, 0);
    this.runStars = new BigNum(0, 0);
    this.lifetimeStars = new BigNum(0, 0);
    this.darkMatter = new BigNum(0, 0);
    this.spacetime = new BigNum(0, 0);
    this.upgradeLevels = {};
    this.collectedStarIds = new Set();
    this.regionCounts = {};
    this.physicalStarsCount = 0;
    this.gasCloudsCount = 0;
    this.blackHolesCount = 0;
    this.observableFinaleShown = false;
    return true;
  }

  buyPrimordial(id) {
    const item = PRIMORDIAL_UPGRADES.find((p) => p.id === id);
    if (!item) return false;
    const lvl = this.primordialLevels[id] || 0;
    const cost = Math.floor(item.baseCost * Math.pow(item.scale, lvl));
    if (this.primordialConstants < cost) return false;
    this.primordialConstants -= cost;
    this.primordialLevels[id] = lvl + 1;
    return true;
  }

  unlockAutoPilot() {
    if (!this.fullUniverseUnlocked || this.autoPilotUnlocked) return false;
    const cost = BigNum.from('2.5e3');
    if (this.stars.lt(cost)) return false;
    this.stars = this.stars.sub(cost);
    this.autoPilotUnlocked = true;
    this.autoPilotEnabled = true;
    this.save();
    return true;
  }

  unlockAutoBuy() {
    if (!this.fullUniverseUnlocked || this.autoBuyUnlocked) return false;
    const cost = BigNum.from('2.5e4');
    if (this.stars.lt(cost)) return false;
    this.stars = this.stars.sub(cost);
    this.autoBuyUnlocked = true;
    this.autoBuyEnabled = true;
    this.save();
    return true;
  }

  autoBuyCheapestUpgrade() {
    if (!this.fullUniverseUnlocked || !this.autoBuyUnlocked) return null;
    const currentAct = this.getCurrentAct().id;
    const maxAct = currentAct + (this.fullUniverseUnlocked ? 1 : 0);
    let best = null;
    let bestCost = null;
    let bestIsShip = false;

    for (const u of UPGRADES) {
      if (u.act > maxAct) continue;
      if (u.act > 1 && !this.fullUniverseUnlocked) continue;
      const lvl = this.getUpgradeLevel(u.id);
      if (lvl >= u.maxLevel) continue;
      const cost = this.getUpgradeCost(u);
      if (this.stars.gte(cost) && (!bestCost || cost.lt(bestCost))) {
        best = u;
        bestCost = cost;
        bestIsShip = false;
      }
    }

    // Also allow Auto-Buy to evolve to the next affordable creature (triggers metamorphosis animation!)
    for (const h of SHIP_HULLS) {
      if ((h.act || 1) > maxAct) continue;
      if (this.unlockedShips.includes(h.id)) continue;
      const cost = BigNum.from(h.cost);
      if (this.stars.gte(cost) && (!bestCost || cost.lt(bestCost))) {
        best = h;
        bestCost = cost;
        bestIsShip = true;
      }
    }

    if (!best) return null;
    if (bestIsShip) {
      const res = this.unlockOrEquipShip(best.id);
      if (res.ok) return { ...best, _isEvolution: true, prevHullId: res.prevHullId };
      return null;
    }
    if (this.buyUpgrade(best.id)) return best;
    return null;
  }

  jumpToLayerPreset(presetId) {
    this.collectedStarIds.add('sol_origin');
    const presets = {
      act1: {
        name: 'Act 1: Orion Spur',
        stars: '35', lifetime: '60', dm: '0', st: '0', full: true,
        hull: 'crescent', ships: ['dart', 'crescent'],
        upgrades: { sweep_lens: 3, warp_thrusters: 2, solar_probe: 3 },
        pos: { x: 180, y: -120 }
      },
      act2: {
        name: 'Act 2: Milky Way Spiral Arms',
        stars: '2.5e5', lifetime: '5e5', dm: '0', st: '0', full: true,
        hull: 'manta', ships: ['dart', 'crescent', 'lantern', 'manta'],
        upgrades: { sweep_lens: 6, warp_thrusters: 5, solar_probe: 6, dyson_harvester: 4, von_neumann: 2 },
        pos: { x: -390, y: -880 }
      },
      act3: {
        name: 'Act 3: Supernova & Dark Matter',
        stars: '5e12', lifetime: '1e13', dm: '450', st: '0', full: true,
        hull: 'sovereign', ships: ['dart', 'crescent', 'lantern', 'manta', 'astrolabe', 'valkyrie', 'sovereign'],
        upgrades: { sweep_lens: 9, warp_thrusters: 7, solar_probe: 8, dyson_harvester: 7, von_neumann: 6, stellar_nursery: 5 },
        pos: { x: 1850, y: -2350 }
      },
      act4: {
        name: 'Act 4: Singularity & Spacetime',
        stars: '5e18', lifetime: '1e19', dm: '8e4', st: '250', full: true,
        hull: 'weaver', ships: ['dart', 'crescent', 'lantern', 'manta', 'astrolabe', 'valkyrie', 'sovereign', 'leviathan', 'weaver'],
        upgrades: { sweep_lens: 11, warp_thrusters: 9, solar_probe: 10, dyson_harvester: 9, von_neumann: 9, black_hole_forge: 6, warp_conduit: 5 },
        pos: { x: -2600, y: -3300 }
      },
      act5: {
        name: 'Act 5: Observable Horizon (Big Bang Ready)',
        stars: '8e22', lifetime: '8.2e22', dm: '5e7', st: '1.5e5', full: true,
        hull: 'singularity_ark', ships: ['dart', 'crescent', 'lantern', 'manta', 'astrolabe', 'valkyrie', 'sovereign', 'leviathan', 'weaver', 'singularity_ark'],
        upgrades: { sweep_lens: 12, warp_thrusters: 10, solar_probe: 10, dyson_harvester: 10, von_neumann: 12, horizon_vault: 8 },
        pos: { x: 3400, y: 2600 }
      }
    };
    const p = presets[presetId] || presets.act2;
    this.fullUniverseUnlocked = p.full;
    this.stars = BigNum.from(p.stars);
    this.lifetimeStars = BigNum.from(p.lifetime);
    this.runStars = BigNum.from(p.lifetime);
    this.darkMatter = BigNum.from(p.dm);
    this.spacetime = BigNum.from(p.st);
    this.unlockedShips = [...p.ships];
    this.activeShipId = p.hull;
    for (const [k, v] of Object.entries(p.upgrades)) {
      this.upgradeLevels[k] = Math.max(this.upgradeLevels[k] || 0, v);
    }
    this.autoPilotUnlocked = Boolean(p.full);
    this.autoBuyUnlocked = Boolean(p.full);
    this.autoPilotEnabled = Boolean(p.full);
    this.autoBuyEnabled = false;
    // Playtest jump helper: mark Codex entries up to the jumped Act as discovered (no auto-narration)
    const _actNum = this.getCurrentAct().id;
    for (const _e of CODEX_ENTRIES) {
      if ((_e.act || 1) <= _actNum && !this.discoveredIds.includes(_e.id)) {
        this.discoveredIds.push(_e.id);
      }
    }
    this.save();
    return p;
  }

  applyOfflineSeconds(seconds) {
    const capped = Math.min(seconds, 86400);
    if (capped <= 0) return { gained: new BigNum(0, 0), overchargeAdded: 0, seconds: 0 };
    const offlineRate = this.getBaseAutoRate();
    const gained = offlineRate.mul(capped);
    this.addStars(gained);
    const overchargeAdded = Math.min(1800 - this.overchargeBank, capped * 0.25);
    this.overchargeBank = Math.min(1800, this.overchargeBank + overchargeAdded);
    return { gained, overchargeAdded, seconds: capped };
  }

  tick(dt) {
    const scaledDt = dt * this.timeWarp;
    this.sessionSeconds += dt;
    if (Date.now() - this.lastActiveTime > 3000) {
      this.resonance = Math.max(1.0, this.resonance - dt * 0.1);
    }
    if (this.surgeTimer > 0) this.surgeTimer = Math.max(0, this.surgeTimer - dt);
    if (this.slingshotTimer > 0) this.slingshotTimer = Math.max(0, this.slingshotTimer - dt);
    if (this.chainTimer > 0) {
      this.chainTimer = Math.max(0, this.chainTimer - dt);
      if (this.chainTimer <= 0) this.chainCount = 0;
    }
    if (this.overchargeActive) {
      this.overchargeBank = Math.max(0, this.overchargeBank - dt);
      if (this.overchargeBank <= 0) this.overchargeActive = false;
    }
    const info = this.getPlayStateInfo();
    const earned = info.onlineRate.mul(scaledDt);
    return this.addStars(earned);
  }

  serialize(customName = null) {
    this.lastSaveTimestamp = Date.now();
    return {
      saveName: customName || this.saveName || 'Autosave Journey',
      stars: this.stars,
      lifetimeStars: this.lifetimeStars,
      runStars: this.runStars,
      darkMatter: this.darkMatter,
      spacetime: this.spacetime,
      primordialConstants: this.primordialConstants,
      universeCycle: this.universeCycle,
      ruleIndex: this.ruleIndex,
      primordialLevels: this.primordialLevels,
      fullUniverseUnlocked: this.fullUniverseUnlocked,
      upgradeLevels: this.upgradeLevels,
      discoveredIds: this.discoveredIds,
      narratedCodexIds: this.narratedCodexIds,
      reachedMilestones: this.reachedMilestones,
      collectedStarIds: Array.from(this.collectedStarIds),
      clearedSectorIds: Array.from(this.clearedSectorIds),
      regionCounts: this.regionCounts,
      physicalStarsCount: this.physicalStarsCount,
      gasCloudsCount: this.gasCloudsCount,
      blackHolesCount: this.blackHolesCount,
      distanceTraveledWorld: this.distanceTraveledWorld,
      unlockedShips: this.unlockedShips,
      activeShipId: this.activeShipId,
      autoPilotUnlocked: this.autoPilotUnlocked,
      autoBuyUnlocked: this.autoBuyUnlocked,
      autoPilotEnabled: this.autoPilotEnabled,
      autoBuyEnabled: this.autoBuyEnabled,
      offlineDestinationId: this.offlineDestinationId,
      collectorFocusMode: this.collectorFocusMode,
      collectorFocusTarget: this.collectorFocusTarget,
      overchargeBank: this.overchargeBank,
      lastSaveTimestamp: this.lastSaveTimestamp
    };
  }

  hydrate(data) {
    if (!data || typeof data !== 'object') return null;
    this.saveName = data.saveName || 'Loaded Journey';
    this.stars = BigNum.from(data.stars);
    this.lifetimeStars = BigNum.from(data.lifetimeStars);
    this.runStars = BigNum.from(data.runStars);
    this.darkMatter = BigNum.from(data.darkMatter);
    this.spacetime = BigNum.from(data.spacetime);
    this.primordialConstants = data.primordialConstants || 0;
    this.universeCycle = data.universeCycle || 1;
    this.ruleIndex = data.ruleIndex || 0;
    this.primordialLevels = data.primordialLevels || {};
    this.fullUniverseUnlocked = true;
    this.upgradeLevels = data.upgradeLevels || {};
    this.discoveredIds = Array.isArray(data.discoveredIds) ? data.discoveredIds : [];
    this.narratedCodexIds = Array.isArray(data.narratedCodexIds) ? data.narratedCodexIds : [...this.discoveredIds];
    this.reachedMilestones = Array.isArray(data.reachedMilestones) ? data.reachedMilestones : [];
    this.collectedStarIds = new Set(Array.isArray(data.collectedStarIds) ? data.collectedStarIds : []);
    this.clearedSectorIds = new Set(Array.isArray(data.clearedSectorIds) ? data.clearedSectorIds : []);
    this.regionCounts = data.regionCounts || {};
    this.physicalStarsCount = data.physicalStarsCount || this.collectedStarIds.size;
    this.gasCloudsCount = data.gasCloudsCount || 0;
    this.blackHolesCount = data.blackHolesCount || 0;
    this.distanceTraveledWorld = data.distanceTraveledWorld || 0;
    this.unlockedShips = Array.isArray(data.unlockedShips) && data.unlockedShips.length ? data.unlockedShips : ['dart'];
    this.activeShipId = data.activeShipId || 'dart';
    this.autoPilotUnlocked = Boolean(data.autoPilotUnlocked);
    this.autoBuyUnlocked = Boolean(data.autoBuyUnlocked);
    this.autoPilotEnabled = Boolean(data.autoPilotEnabled && this.autoPilotUnlocked && this.fullUniverseUnlocked);
    this.autoBuyEnabled = Boolean(data.autoBuyEnabled && this.autoBuyUnlocked && this.fullUniverseUnlocked);
    this.offlineDestinationId = data.offlineDestinationId || 'orion_nebula';
    this.collectorFocusMode = data.collectorFocusMode || 'escort';
    this.collectorFocusTarget = (data.collectorFocusTarget && typeof data.collectorFocusTarget.x === 'number')
      ? data.collectorFocusTarget
      : { x: 340, y: -210, label: 'Orion Nebula' };
    this.overchargeBank = data.overchargeBank || 0;
    const elapsedSec = Math.max(0, (Date.now() - (data.lastSaveTimestamp || Date.now())) / 1000);
    if (elapsedSec > 10 && this.getBaseAutoRate().gt(0)) {
      return this.applyOfflineSeconds(elapsedSec);
    }
    return null;
  }

  save() {
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(this.serialize())); } catch (_) {}
  }

  hasAutosave() {
    try { return Boolean(localStorage.getItem(AUTOSAVE_KEY)); } catch (_) { return false; }
  }

  load() {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return null;
      return this.hydrate(JSON.parse(raw));
    } catch (_) { return null; }
  }

  listNamedSaves() {
    try {
      const raw = localStorage.getItem(NAMED_SAVES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) { return []; }
  }

  saveNamedSlot(name) {
    const clean = (name || '').trim() || `Universe ${this.universeCycle} Save`;
    this.saveName = clean;
    const list = this.listNamedSaves().filter((s) => s.saveName.toLowerCase() !== clean.toLowerCase());
    const entry = this.serialize(clean);
    list.unshift(entry);
    try { localStorage.setItem(NAMED_SAVES_KEY, JSON.stringify(list.slice(0, 12))); } catch (_) {}
    this.save();
    return entry;
  }

  loadNamedSlot(name) {
    const found = this.listNamedSaves().find((s) => s.saveName === name);
    if (!found) return null;
    const report = this.hydrate(found);
    this.save();
    return { found, report };
  }

  deleteNamedSlot(name) {
    const list = this.listNamedSaves().filter((s) => s.saveName !== name);
    try { localStorage.setItem(NAMED_SAVES_KEY, JSON.stringify(list)); } catch (_) {}
  }
}
