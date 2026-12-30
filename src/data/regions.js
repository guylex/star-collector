// Scientifically grounded cosmic geography & realistic inhomogeneous mass distribution
// Includes Milky Way spiral arms, inter-arm gaps, intergalactic voids, Cosmic Web filaments,
// Stars, Nebular Gas Clouds, and Black Holes.

export const COSMIC_REGIONS = [
  {
    id: 'orion_spur',
    parent: 'Milky Way Galaxy',
    name: 'Orion Spur (Orion–Cygnus Arm)',
    minR: 0,
    maxR: 720,
    arc: 'all',
    color: 'rgba(125, 211, 252, 0.35)',
    note: 'Our Sun sits ~26,000 light-years from the galactic center in this minor arm between the Perseus and Sagittarius arms.'
  },
  {
    id: 'perseus_arm',
    parent: 'Milky Way Galaxy',
    name: 'Perseus Arm (Major Outer Arm)',
    minR: 720,
    maxR: 1580,
    arc: 'north',
    color: 'rgba(167, 139, 250, 0.32)',
    note: 'One of the Milky Way\'s two major spiral arms, rich in luminous blue stars, supernova remnants, and ionized nebulae.'
  },
  {
    id: 'sagittarius_arm',
    parent: 'Milky Way Galaxy',
    name: 'Sagittarius–Carina Arm',
    minR: 720,
    maxR: 1580,
    arc: 'south',
    color: 'rgba(251, 191, 36, 0.30)',
    note: 'An inner spiral arm curving toward the Galactic Core, home to the Eagle Nebula and vast molecular gas clouds.'
  },
  {
    id: 'norma_outer',
    parent: 'Milky Way Galaxy',
    name: 'Norma–Outer Arm',
    minR: 1580,
    maxR: 2450,
    arc: 'north',
    color: 'rgba(56, 189, 248, 0.26)',
    note: 'The quiet outer spiral rim of the Milky Way disk, where stellar density thins before the intergalactic void.'
  },
  {
    id: 'scutum_centaurus',
    parent: 'Milky Way Galaxy',
    name: 'Scutum–Centaurus Arm & Galactic Core',
    minR: 1580,
    maxR: 2450,
    arc: 'south',
    color: 'rgba(244, 114, 182, 0.28)',
    note: 'The Milky Way\'s second major spiral arm wrapping around the central bar and supermassive black hole Sagittarius A*.'
  },
  {
    id: 'local_group',
    parent: 'Local Group & Intergalactic Void',
    name: 'Andromeda Corridor (M31)',
    minR: 2450,
    maxR: 3650,
    arc: 'all',
    color: 'rgba(196, 181, 253, 0.28)',
    note: 'Vast empty intergalactic space punctuated by dwarf galaxies and the grand spiral of Andromeda, 2.5 million light-years away.'
  },
  {
    id: 'laniakea_supercluster',
    parent: 'Laniakea Supercluster',
    name: 'Virgo, Coma & Local Void',
    minR: 3650,
    maxR: 5000,
    arc: 'all',
    color: 'rgba(52, 211, 153, 0.24)',
    note: 'Massive galaxy clusters like Virgo (M87*) and Coma woven along gravitational rivers beside deep empty voids.'
  },
  {
    id: 'cosmic_web',
    parent: 'Deep Observable Universe',
    name: 'Sloan Great Wall & Cosmic Web',
    minR: 5000,
    maxR: Infinity,
    arc: 'all',
    color: 'rgba(253, 230, 138, 0.22)',
    note: 'Luminous galaxy filaments stretching over a billion light-years around immense cosmic voids across the observable horizon.'
  }
];

export function getRegionAt(x, y) {
  const r = Math.hypot(x, y);
  const isNorth = y <= 0;
  for (const reg of COSMIC_REGIONS) {
    if (r >= reg.minR && r < reg.maxR) {
      if (reg.arc === 'all') return reg;
      if (reg.arc === 'north' && isNorth) return reg;
      if (reg.arc === 'south' && !isNorth) return reg;
    }
  }
  return COSMIC_REGIONS[COSMIC_REGIONS.length - 1];
}

// Smooth value noise for organic spiral-arm clumping and Cosmic Web filaments
function hash2(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function seededRand(gx, gy, idx, salt = 0) {
  let h = (gx * 374761393 + gy * 668265263 + idx * 1442695041 + salt * 2246822519) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  h = h ^ (h >> 16);
  return (h >>> 0) / 4294967296;
}

// Returns astrophysical density in [0, 1] and whether this coordinate lies in an empty cosmic void
export function getCosmicDensity(wx, wy) {
  const r = Math.hypot(wx, wy);

  // Welcoming Orion Spur local neighborhood right around Sol (0, 0)
  if (r < 340) {
    const localN = valueNoise(wx * 0.004, wy * 0.004);
    return 0.62 + localN * 0.35;
  }

  // Milky Way Disk: logarithmic spiral arms with real empty inter-arm gaps
  if (r < 2450) {
    const theta = Math.atan2(wy, wx);
    const logR = Math.log(Math.max(220, r) / 220);
    // 2 major arms + 2 minor arms (4-arm logarithmic spiral)
    const spiralPhase = 2 * theta - 3.35 * logR;
    const majorArm = 0.5 + 0.5 * Math.cos(spiralPhase);
    const minorArm = 0.5 + 0.5 * Math.cos(spiralPhase * 2 + 1.1);
    const armSignal = Math.max(Math.pow(majorArm, 2.2), Math.pow(minorArm, 3.0) * 0.78);
    // Local Orion Spur bridge near (0,0) -> (550, -280)
    const spurDist = Math.hypot(wx - 220, wy + 120);
    const spurBoost = spurDist < 420 ? (1 - spurDist / 420) * 0.55 : 0;
    // Galactic core cluster around Sagittarius A* at (120, 1850)
    const coreDist = Math.hypot(wx - 120, wy - 1850);
    const coreBoost = coreDist < 480 ? (1 - coreDist / 480) * 0.85 : 0;
    const clump = valueNoise(wx * 0.0028, wy * 0.0028);
    const d = armSignal * (0.55 + clump * 0.55) + spurBoost + coreBoost - 0.24;
    return Math.max(0, Math.min(1, d));
  }

  // Local Group & Intergalactic Void (2450..3650): mostly empty dark space with galaxy islands!
  if (r < 3650) {
    const islands = [
      { x: 1850, y: -2350, rad: 560, str: 1.0 },  // Andromeda (M31)
      { x: -1650, y: 2450, rad: 340, str: 0.78 }, // Large Magellanic Cloud
      { x: -2450, y: -1550, rad: 360, str: 0.75 },// Triangulum (M33)
      { x: 2650, y: 1250, rad: 300, str: 0.65 }   // Dwarf galaxy pocket
    ];
    let best = 0;
    for (const isl of islands) {
      const dist = Math.hypot(wx - isl.x, wy - isl.y);
      if (dist < isl.rad) {
        best = Math.max(best, (1 - dist / isl.rad) * isl.str);
      }
    }
    const faintBridge = valueNoise(wx * 0.0018, wy * 0.0018);
    if (best > 0.1) return Math.min(1, best * (0.7 + faintBridge * 0.4));
    // True intergalactic void!
    return faintBridge > 0.86 ? 0.16 : 0;
  }

  // Deep Universe (Laniakea & Cosmic Web): ridged filament noise creating glowing filaments & vast empty voids
  const n1 = valueNoise(wx * 0.0011, wy * 0.0011);
  const n2 = valueNoise(wx * 0.0024 + 17.3, wy * 0.0024 - 9.1);
  const ridge1 = 1 - Math.abs(n1 * 2 - 1);
  const ridge2 = 1 - Math.abs(n2 * 2 - 1);
  const filament = Math.pow(ridge1, 3.4) * 0.82 + Math.pow(ridge2, 4.0) * 0.35;
  // M87* Virgo Cluster boost at (-2600, -3300)
  const virgoDist = Math.hypot(wx + 2600, wy + 3300);
  const virgoBoost = virgoDist < 620 ? (1 - virgoDist / 620) * 0.85 : 0;
  const total = filament + virgoBoost;
  return total < 0.24 ? 0 : Math.min(1, (total - 0.18) * 1.25);
}

export function isVoidAt(wx, wy) {
  return getCosmicDensity(wx, wy) < 0.12;
}

export const CELL_SIZE = 320;

const STAR_PALETTE = [
  { core: '#fffbeb', glow: 'rgba(253, 224, 71, 0.56)', spike: true, mass: 1.0 },   // G-type (Sun-like)
  { core: '#e0f2fe', glow: 'rgba(125, 211, 252, 0.58)', spike: true, mass: 2.6 },  // B/A blue-white giant
  { core: '#fff1f2', glow: 'rgba(251, 146, 60, 0.52)', spike: false, mass: 0.7 },  // K orange dwarf
  { core: '#fee2e2', glow: 'rgba(248, 113, 113, 0.48)', spike: false, mass: 0.4 }, // M red dwarf
  { core: '#f5f3ff', glow: 'rgba(196, 181, 253, 0.52)', spike: false, mass: 1.5 }  // F-type bright
];

const GAS_PALETTE = [
  { inner: 'rgba(244, 114, 182, 0.34)', outer: 'rgba(167, 139, 250, 0.04)', tint: '#f472b6', name: 'H-Alpha Emission Cloud' },
  { inner: 'rgba(56, 189, 248, 0.30)', outer: 'rgba(45, 212, 191, 0.04)', tint: '#38bdf8', name: 'O-III Ionized Nebula' },
  { inner: 'rgba(251, 191, 36, 0.28)', outer: 'rgba(249, 115, 22, 0.04)', tint: '#fbbf24', name: 'Molecular Dust Pillar' }
];

// Deterministic cell generator producing Stars, Nebular Gas Clouds, and Black Holes
// with organic non-grid placement and genuine empty voids.
export function getObjectsInCell(gx, gy) {
  const cx = (gx + 0.5) * CELL_SIZE;
  const cy = (gy + 0.5) * CELL_SIZE;
  const density = getCosmicDensity(cx, cy);
  if (density < 0.12) return { stars: [], gas: [], blackHoles: [] };

  const stars = [];
  const gas = [];
  const blackHoles = [];

  // Organic star count driven by real local astrophysical density (0 in voids, up to 11 in dense spiral arms)
  const rawCount = Math.floor(density * 11 + seededRand(gx, gy, 99, 7) * 2.5 - 1);
  const starCount = Math.max(0, Math.min(11, rawCount));

  for (let i = 0; i < starCount; i++) {
    const rx = seededRand(gx, gy, i, 1);
    const ry = seededRand(gx, gy, i, 2);
    const rr = seededRand(gx, gy, i, 3);
    const rp = seededRand(gx, gy, i, 4);
    const rs = seededRand(gx, gy, i, 5);
    // Allow organic overlap slightly across cell edges to eliminate any grid seams
    const wx = gx * CELL_SIZE + (rx * 1.06 - 0.03) * CELL_SIZE;
    const wy = gy * CELL_SIZE + (ry * 1.06 - 0.03) * CELL_SIZE;
    if (getCosmicDensity(wx, wy) < 0.1) continue;
    const pal = STAR_PALETTE[Math.floor(rp * STAR_PALETTE.length)];
    stars.push({
      id: `s:${gx}:${gy}:${i}`,
      kind: 'star',
      x: wx,
      y: wy,
      r: 2.0 + rr * 3.2,
      core: pal.core,
      glow: pal.glow,
      massMult: pal.mass,
      spike: pal.spike && rs < 0.36,
      twinkleOffset: rs * Math.PI * 2
    });
  }

  // Nebular Gas Clouds in star-forming spiral arms & filaments
  const gasRoll = seededRand(gx, gy, 200, 11);
  if (density > 0.38 && gasRoll < 0.34) {
    const gpal = GAS_PALETTE[Math.floor(seededRand(gx, gy, 201, 12) * GAS_PALETTE.length)];
    const wx = gx * CELL_SIZE + (0.15 + seededRand(gx, gy, 202, 13) * 0.7) * CELL_SIZE;
    const wy = gy * CELL_SIZE + (0.15 + seededRand(gx, gy, 203, 14) * 0.7) * CELL_SIZE;
    gas.push({
      id: `g:${gx}:${gy}`,
      kind: 'gas',
      x: wx,
      y: wy,
      r: 46 + seededRand(gx, gy, 204, 15) * 42,
      inner: gpal.inner,
      outer: gpal.outer,
      tint: gpal.tint,
      name: gpal.name,
      massMult: 3.8,
      driftPhase: seededRand(gx, gy, 205, 16) * Math.PI * 2
    });
  }

  // Black Holes (stellar-mass & intermediate-mass singularities) in denser regions, away from spawn (0,0)
  const bhRoll = seededRand(gx, gy, 300, 21);
  const distFromSol = Math.hypot(cx, cy);
  if (distFromSol > 280 && density > 0.35 && bhRoll < 0.14) {
    const wx = gx * CELL_SIZE + (0.2 + seededRand(gx, gy, 301, 22) * 0.6) * CELL_SIZE;
    const wy = gy * CELL_SIZE + (0.2 + seededRand(gx, gy, 302, 23) * 0.6) * CELL_SIZE;
    const isSuper = distFromSol > 1500 && seededRand(gx, gy, 303, 24) < 0.28;
    blackHoles.push({
      id: `bh:${gx}:${gy}`,
      kind: 'blackhole',
      x: wx,
      y: wy,
      r: isSuper ? 21 : 14,
      supermassive: isSuper,
      massMult: isSuper ? 28 : 12,
      spin: (seededRand(gx, gy, 304, 25) > 0.5 ? 1 : -1) * (1.2 + seededRand(gx, gy, 305, 26) * 1.4)
    });
  }

  return { stars, gas, blackHoles };
}

export function getStarsInCell(gx, gy) {
  return getObjectsInCell(gx, gy).stars;
}

export const SECTOR_CELLS = 3;
export const SECTOR_SIZE = CELL_SIZE * SECTOR_CELLS;

const REGION_PREFIX = {
  orion_spur: 'OS',
  perseus_arm: 'PA',
  sagittarius_arm: 'SA',
  scutum_arm: 'SC',
  galactic_core: 'GC',
  intergalactic_void: 'IV',
  andromeda_bridge: 'AB',
  cosmic_web: 'CW'
};

export function getSectorCoords(wx, wy) {
  return {
    sx: Math.floor(wx / SECTOR_SIZE),
    sy: Math.floor(wy / SECTOR_SIZE)
  };
}

export function getSectorStats(sx, sy, collectedSet) {
  let total = 0;
  let collected = 0;
  const startGx = sx * SECTOR_CELLS;
  const startGy = sy * SECTOR_CELLS;
  for (let gx = startGx; gx < startGx + SECTOR_CELLS; gx++) {
    for (let gy = startGy; gy < startGy + SECTOR_CELLS; gy++) {
      const objs = getObjectsInCell(gx, gy);
      for (const list of [objs.stars, objs.gas, objs.blackHoles]) {
        for (const o of list) {
          total++;
          if (collectedSet && collectedSet.has(o.id)) collected++;
        }
      }
    }
  }
  const cx = (sx + 0.5) * SECTOR_SIZE;
  const cy = (sy + 0.5) * SECTOR_SIZE;
  const reg = getRegionAt(cx, cy);
  const pref = REGION_PREFIX[reg.id] || 'CS';
  const id = `${sx}:${sy}`;
  const code = `${pref} ${sx >= 0 ? '+' : ''}${sx},${sy >= 0 ? '+' : ''}${sy}`;
  const pct = total > 0 ? Math.round((collected / total) * 100) : 100;
  const cleared = total > 0 && collected >= total;
  return { id, code, sx, sy, total, collected, pct, cleared, empty: total === 0 };
}

export const OFFLINE_DESTINATIONS = [
  { id: 'stay', name: 'Drift in Current Sector', x: null, y: null, note: 'Gather mass locally while away' },
  { id: 'waypoint', name: 'Final Plotted Waypoint', x: null, y: null, note: 'Land at the end of your plotted route' },
  { id: 'orion_nebula', name: 'Orion Nebula (Orion Spur)', x: 340, y: -210, note: 'Stellar nursery ~1,344 ly away' },
  { id: 'crab_nebula', name: 'Crab Nebula (Perseus Arm)', x: -390, y: -880, note: 'Supernova remnant in outer arm' },
  { id: 'pillars', name: 'Pillars of Creation (Sagittarius Arm)', x: 260, y: 940, note: 'Eagle Nebula gas towers' },
  { id: 'sgra', name: 'Sagittarius A* (Galactic Core)', x: 120, y: 1850, note: 'Supermassive Milky Way core' },
  { id: 'andromeda', name: 'Andromeda Bridge (M31)', x: 1850, y: -2350, note: 'Spiral neighbor across the void' },
  { id: 'm87', name: 'Virgo Cluster (M87* / Pōwehi)', x: -2600, y: -3300, note: 'Giant elliptical galaxy core' },
  { id: 'cosmic_web', name: 'Cosmic Web Deep Field', x: 3400, y: 2600, note: 'Supercluster filament nexus' }
];
