// Act-tiered upgrades, Ship Hull Evolutions, and Big Bang Primordial Constants

export const ACTS = [
  { id: 1, name: 'Act 1: Local Neighborhood', target: '1e3', desc: 'Free 25-Min Section — Drift through the Orion Spur & build your first Dyson Harvester.' },
  { id: 2, name: 'Act 2: The Milky Way', target: '1e11', desc: 'Explore the Perseus, Sagittarius & Scutum–Centaurus arms with Von Neumann fleets.' },
  { id: 3, name: 'Act 3: Local Group & Clusters', target: '1e16', desc: 'Cross into the Andromeda Corridor & Coma Cluster with Black Hole Forges.' },
  { id: 4, name: 'Act 4: The Cosmic Web', target: '1e21', desc: 'Counter cosmic expansion drag across Laniakea & the Sloan Great Wall.' },
  { id: 5, name: 'Act 5: Observable Horizon', target: '1e24', desc: 'Pull the final septillionth star into the Cosmic Vault to trigger The Big Bang.' }
];

export const SHIP_HULLS = [
  { id: 'dart', name: 'Voyager Dart', cost: '0', pullMult: 1.0, speedMult: 1.0, harvestMult: 1.0, desc: 'Minimalist deep-space diamond probe (Starter Hull).' },
  { id: 'crescent', name: 'Solar-Sail Crescent', cost: '40', pullMult: 1.2, speedMult: 1.08, harvestMult: 1.1, desc: 'Luminous curved solar wings (+20% pull radius, +8% glide speed).' },
  { id: 'lantern', name: 'Astral Lantern Ring', cost: '250', pullMult: 1.32, speedMult: 1.18, harvestMult: 1.25, desc: 'Floating geometric halo craft (+32% pull radius, +25% harvest).' },
  { id: 'manta', name: 'Nebula Manta', cost: '1.2e3', pullMult: 1.48, speedMult: 1.28, harvestMult: 1.5, desc: 'Sweeping cosmic manta with twin plasma wakes (+50% harvest).' },
  { id: 'astrolabe', name: 'Celestial Astrolabe', cost: '5e4', pullMult: 1.65, speedMult: 1.4, harvestMult: 2.0, desc: 'Crystalline core with orbiting golden rings (×2 active harvest).' }
];

export const UPGRADES = [
  { id: 'sweep_lens', act: 1, kind: 'active', name: 'Gravitational Lantern', desc: '+1.5 stars per drift harvest & wider gentle attraction aura', baseCost: '5', costScale: 1.32, basePower: '1.5', maxLevel: 25 },
  { id: 'solar_probe', act: 1, kind: 'auto', name: 'Solar-Sail Companion', desc: 'Peaceful automated glider orbiting your vessel and gathering stardust', baseCost: '12', costScale: 1.18, basePower: '0.45', maxLevel: 50 },
  { id: 'resonance_amp', act: 1, kind: 'multiplier', name: 'Harmonic Resonance', desc: '+30% active gliding & cosmic anomaly rewards', baseCost: '45', costScale: 1.65, basePower: '0.3', maxLevel: 15 },
  { id: 'dyson_harvester', act: 1, kind: 'auto', name: 'Dyson Harvester', desc: 'Wraps a star in golden collector rings for steady automated yield', baseCost: '180', costScale: 1.24, basePower: '4.2', maxLevel: 50 },
  { id: 'von_neumann', act: 2, kind: 'auto', name: 'Von Neumann Fleet', desc: 'Self-replicating probes drifting across spiral arms', baseCost: '1.2e3', costScale: 1.22, basePower: '85', maxLevel: 100 },
  { id: 'stellar_nursery', act: 2, kind: 'auto', name: 'Nebula Condenser', desc: 'Gently gathers molecular clouds into luminous newborn stars', baseCost: '5e5', costScale: 1.26, basePower: '4.5e4', maxLevel: 100 },
  { id: 'arm_tether', act: 2, kind: 'auto', name: 'Spiral Arm Tether', desc: 'Weaves thousands of star clusters into a serene galactic stream', baseCost: '2e8', costScale: 1.28, basePower: '3.2e7', maxLevel: 100 },
  { id: 'black_hole_forge', act: 3, kind: 'auto', name: 'Black Hole Forge', desc: 'Channels supermassive accretion disks into galactic pull', baseCost: '1e11', costScale: 1.28, basePower: '2.5e10', maxLevel: 100 },
  { id: 'cluster_anchor', act: 3, kind: 'auto', name: 'Cluster Gravity Anchor', desc: 'Draws entire galaxy clusters into your quiet cosmic wake', baseCost: '5e13', costScale: 1.3, basePower: '1.8e13', maxLevel: 100 },
  { id: 'warp_conduit', act: 4, kind: 'auto', name: 'Warp Conduit', desc: 'Bridges cosmic voids and eases Dark Energy expansion drag', baseCost: '1e16', costScale: 1.3, basePower: '6e15', maxLevel: 100 },
  { id: 'dark_siphon', act: 4, kind: 'auto', name: 'Dark Energy Siphon', desc: 'Turns accelerating cosmic expansion into harvest velocity', baseCost: '2e18', costScale: 1.32, basePower: '2.2e18', maxLevel: 100 },
  { id: 'horizon_vault', act: 5, kind: 'auto', name: 'Cosmic Horizon Vault', desc: 'Folds the observable horizon inward toward 10^24 stars', baseCost: '1e21', costScale: 1.35, basePower: '8e20', maxLevel: 150 }
];

export const COSMOLOGICAL_RULES = [
  { name: 'Standard Cosmos', desc: 'Balanced stellar distribution across the observable horizon.', mult: 1.0 },
  { name: 'High-Metallicity Cosmos', desc: 'Dense golden giant stars boost all star harvesting by 2.5×.', mult: 2.5 },
  { name: 'Primordial Nursery', desc: 'Lush star-forming clouds grant 3.5× automated output.', mult: 3.5 },
  { name: 'Hyper-Inflation Epoch', desc: 'Deeper expansion currents, rewarded with 5× total cosmic yield.', mult: 5.0 }
];

export const PRIMORDIAL_UPGRADES = [
  { id: 'star_density', name: 'Star Density Constant', desc: '×4 all star harvesting per level', baseCost: 1, scale: 2 },
  { id: 'light_speed', name: 'Speed of Light Constant', desc: '+100% active resonance & anomaly power per level', baseCost: 1, scale: 2 },
  { id: 'dark_dampener', name: 'Dark Energy Dampener', desc: '×5 Dark Matter & Singularity prestige yields per level', baseCost: 2, scale: 3 }
];
