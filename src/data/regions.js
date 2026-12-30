// Scientifically grounded cosmic geography radiating outward from the Sun in the Orion Spur

export const COSMIC_REGIONS = [
  {
    id: 'orion_spur',
    parent: 'Milky Way Galaxy',
    name: 'Orion Spur (Orion–Cygnus Arm)',
    minR: 0,
    maxR: 680,
    arc: 'all',
    color: 'rgba(125, 211, 252, 0.35)',
    note: 'Our Sun sits ~26,000 light-years from the galactic center in this minor arm between the Perseus and Sagittarius arms.'
  },
  {
    id: 'perseus_arm',
    parent: 'Milky Way Galaxy',
    name: 'Perseus Arm (Major Outer Arm)',
    minR: 680,
    maxR: 1480,
    arc: 'north',
    color: 'rgba(167, 139, 250, 0.32)',
    note: 'One of the Milky Way\'s two major spiral arms, dense with young luminous stars and giant star-forming nebulae.'
  },
  {
    id: 'sagittarius_arm',
    parent: 'Milky Way Galaxy',
    name: 'Sagittarius–Carina Arm',
    minR: 680,
    maxR: 1480,
    arc: 'south',
    color: 'rgba(251, 191, 36, 0.3)',
    note: 'An inner minor spiral arm curving inward from our Orion Spur, home to the Eagle Nebula and Pillars of Creation.'
  },
  {
    id: 'norma_outer',
    parent: 'Milky Way Galaxy',
    name: 'Norma–Outer Arm',
    minR: 1480,
    maxR: 2350,
    arc: 'north',
    color: 'rgba(56, 189, 248, 0.26)',
    note: 'The distant outer spiral rim of the Milky Way disk before stars thin out into the galactic halo.'
  },
  {
    id: 'scutum_centaurus',
    parent: 'Milky Way Galaxy',
    name: 'Scutum–Centaurus Arm (Major Inner Arm)',
    minR: 1480,
    maxR: 2350,
    arc: 'south',
    color: 'rgba(244, 114, 182, 0.28)',
    note: 'The Milky Way\'s second major spiral arm, wrapping tightly around the central bar and rich in red supergiants.'
  },
  {
    id: 'local_group',
    parent: 'Local Group',
    name: 'Andromeda Corridor (M31)',
    minR: 2350,
    maxR: 3400,
    arc: 'all',
    color: 'rgba(196, 181, 253, 0.28)',
    note: 'Intergalactic space connecting the Milky Way, Andromeda (2.5 million light-years away), and over 50 neighboring galaxies.'
  },
  {
    id: 'laniakea_supercluster',
    parent: 'Laniakea Supercluster',
    name: 'Virgo & Coma Filaments',
    minR: 3400,
    maxR: 4600,
    arc: 'all',
    color: 'rgba(52, 211, 153, 0.24)',
    note: 'Massive galaxy clusters like Coma (1,000+ galaxies) woven along the outer flows of the Laniakea Supercluster.'
  },
  {
    id: 'cosmic_web',
    parent: 'Deep Observable Universe',
    name: 'Sloan Great Wall & Cosmic Web',
    minR: 4600,
    maxR: Infinity,
    arc: 'all',
    color: 'rgba(253, 230, 138, 0.22)',
    note: 'Galactic walls spanning over a billion light-years across the grand scaffolding of the observable universe.'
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

// Deterministic hash for persistent spatial star cells
export function seededRand(gx, gy, idx, salt = 0) {
  let h = (gx * 374761393 + gy * 668265263 + idx * 1442695041 + salt * 2246822519) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  h = h ^ (h >> 16);
  return (h >>> 0) / 4294967296;
}

export const CELL_SIZE = 300;
export const STARS_PER_CELL = 7;

export function getStarsInCell(gx, gy) {
  const palette = [
    { core: '#fffbeb', glow: 'rgba(253, 224, 71, 0.55)', spike: true },
    { core: '#e0f2fe', glow: 'rgba(125, 211, 252, 0.55)', spike: true },
    { core: '#fff1f2', glow: 'rgba(251, 146, 60, 0.52)', spike: false },
    { core: '#f5f3ff', glow: 'rgba(196, 181, 253, 0.5)', spike: false },
    { core: '#ffffff', glow: 'rgba(255, 255, 255, 0.45)', spike: false }
  ];
  const stars = [];
  for (let i = 0; i < STARS_PER_CELL; i++) {
    const rx = seededRand(gx, gy, i, 1);
    const ry = seededRand(gx, gy, i, 2);
    const rr = seededRand(gx, gy, i, 3);
    const rp = seededRand(gx, gy, i, 4);
    const rs = seededRand(gx, gy, i, 5);
    const pal = palette[Math.floor(rp * palette.length)];
    const wx = gx * CELL_SIZE + 24 + rx * (CELL_SIZE - 48);
    const wy = gy * CELL_SIZE + 24 + ry * (CELL_SIZE - 48);
    stars.push({
      id: `${gx}:${gy}:${i}`,
      x: wx,
      y: wy,
      r: 2.1 + rr * 3.1,
      core: pal.core,
      glow: pal.glow,
      spike: pal.spike && rs < 0.36,
      twinkleOffset: rs * Math.PI * 2
    });
  }
  return stars;
}
