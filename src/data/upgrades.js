// Act-tiered cosmic mass upgrades, Ship Hull Evolutions, and Big Bang Primordial Constants

export const ACTS = [
  { id: 1, name: 'Act 1: Orion Spur', target: '1e3', desc: 'Free 25-Min Section — Collect 1,000 M☉ of stars, nebular gas & nearby remnants.' },
  { id: 2, name: 'Act 2: The Milky Way', target: '1e11', desc: 'Cross inter-arm voids into Perseus & Sagittarius arms and siphon Sagittarius A*.' },
  { id: 3, name: 'Act 3: Local Group & Clusters', target: '1e16', desc: 'Cross the Intergalactic Void to Andromeda (M31), Virgo (M87*) & Coma Cluster.' },
  { id: 4, name: 'Act 4: The Cosmic Web', target: '1e21', desc: 'Bridge immense Cosmic Voids across Laniakea & the Sloan Great Wall.' },
  { id: 5, name: 'Act 5: Observable Horizon', target: '7.5e22', desc: 'Gather all 7.5 × 10^22 M☉ of observable baryonic matter to trigger The Big Bang.' }
];

export const SHIP_HULLS = [
  { id: 'dart', name: 'Voyager Dart', cost: '0', pullMult: 1.0, speedMult: 1.0, harvestMult: 1.0, desc: 'Minimalist deep-space diamond probe (Starter Hull).' },
  { id: 'crescent', name: 'Solar-Sail Crescent', cost: '40', pullMult: 1.2, speedMult: 1.15, harvestMult: 1.15, desc: 'Luminous curved solar wings (+15% cruise speed, +20% pull radius, +15% harvest).' },
  { id: 'lantern', name: 'Astral Lantern Ring', cost: '250', pullMult: 1.35, speedMult: 1.3, harvestMult: 1.35, desc: 'Floating geometric halo craft (+30% cruise speed, +35% pull radius, +35% harvest).' },
  { id: 'manta', name: 'Nebula Manta', cost: '1.2e3', pullMult: 1.5, speedMult: 1.48, harvestMult: 1.6, desc: 'Sweeping cosmic manta with twin plasma wakes (+48% speed, +60% harvest).' },
  { id: 'astrolabe', name: 'Celestial Astrolabe', cost: '5e4', pullMult: 1.72, speedMult: 1.72, harvestMult: 2.2, desc: 'Crystalline core with orbiting golden rings (+72% speed, ×2.2 active mass siphon).' }
];

export const UPGRADES = [
  { id: 'sweep_lens', act: 1, kind: 'active', name: 'Gravitational Lantern', desc: '+1.5 M☉ per harvest & visibly widens your golden attraction aura (+6 px)', baseCost: '5', costScale: 1.32, basePower: '1.5', maxLevel: 25 },
  { id: 'warp_thrusters', act: 1, kind: 'speed', name: 'Ion-Warp Thrusters', desc: '+12% vessel cruise & void-crossing speed per level + brighter plasma wake', baseCost: '10', costScale: 1.42, basePower: '0.12', maxLevel: 15 },
  { id: 'solar_probe', act: 1, kind: 'auto', name: 'Solar-Sail Companion', desc: 'Adds a visible orbiting glider gathering stellar mass around your ship', baseCost: '12', costScale: 1.18, basePower: '0.45', maxLevel: 50 },
  { id: 'gas_siphon', act: 1, kind: 'multiplier', name: 'Nebular Gas Scoop', desc: '+35% mass from nebular gas clouds, active gliding & anomalies', baseCost: '40', costScale: 1.62, basePower: '0.35', maxLevel: 15 },
  { id: 'dyson_harvester', act: 1, kind: 'auto', name: 'Dyson Harvester', desc: 'Wraps stars in golden collector rings for steady automated Solar Mass', baseCost: '180', costScale: 1.24, basePower: '4.2', maxLevel: 50 },
  { id: 'von_neumann', act: 2, kind: 'auto', name: 'Von Neumann Fleet', desc: 'Self-replicating probes drifting across spiral arms and inter-arm voids', baseCost: '1.2e3', costScale: 1.22, basePower: '85', maxLevel: 100 },
  { id: 'stellar_nursery', act: 2, kind: 'auto', name: 'Nebula Condenser', desc: 'Siphons vast H-alpha and molecular gas clouds across the galaxy', baseCost: '5e5', costScale: 1.26, basePower: '4.5e4', maxLevel: 100 },
  { id: 'arm_tether', act: 2, kind: 'auto', name: 'Hawking Singularity Tether', desc: 'Extracts rotational mass from stellar-mass and core black holes', baseCost: '2e8', costScale: 1.28, basePower: '3.2e7', maxLevel: 100 },
  { id: 'black_hole_forge', act: 3, kind: 'auto', name: 'Quasar Accretion Forge', desc: 'Channels supermassive black hole disks into galactic-scale mass pull', baseCost: '1e11', costScale: 1.28, basePower: '2.5e10', maxLevel: 100 },
  { id: 'cluster_anchor', act: 3, kind: 'auto', name: 'Cluster Gravity Anchor', desc: 'Draws entire galaxy clusters across intergalactic voids', baseCost: '5e13', costScale: 1.3, basePower: '1.8e13', maxLevel: 100 },
  { id: 'warp_conduit', act: 4, kind: 'auto', name: 'Void Warp Conduit', desc: 'Bridges immense Cosmic Voids and eases Dark Energy expansion drag', baseCost: '1e16', costScale: 1.3, basePower: '6e15', maxLevel: 100 },
  { id: 'dark_siphon', act: 4, kind: 'auto', name: 'Dark Energy Siphon', desc: 'Turns accelerating cosmic expansion into mass-harvesting velocity', baseCost: '2e18', costScale: 1.32, basePower: '2.2e18', maxLevel: 100 },
  { id: 'horizon_vault', act: 5, kind: 'auto', name: 'Cosmic Horizon Vault', desc: 'Folds the observable horizon inward toward 7.5 × 10^22 M☉', baseCost: '5e20', costScale: 1.35, basePower: '4e20', maxLevel: 150 }
];

export const COSMOLOGICAL_RULES = [
  { name: 'Standard Cosmos', desc: 'Balanced stars, nebular gas & black holes across the observable horizon.', mult: 1.0 },
  { name: 'High-Metallicity Cosmos', desc: 'Dense golden giant stars & rich dust clouds boost all mass yield by 2.5×.', mult: 2.5 },
  { name: 'Primordial Nursery', desc: 'Lush ionized gas filaments grant 3.5× automated output.', mult: 3.5 },
  { name: 'Singularity Epoch', desc: 'Abundant supermassive black holes reward 5× total cosmic mass yield.', mult: 5.0 }
];

export const PRIMORDIAL_UPGRADES = [
  { id: 'star_density', name: 'Baryonic Density Constant', desc: '×4 all cosmic mass harvesting per level', baseCost: 1, scale: 2 },
  { id: 'light_speed', name: 'Speed of Light Constant', desc: '+100% active gliding, gas & black hole harvest per level', baseCost: 1, scale: 2 },
  { id: 'dark_dampener', name: 'Dark Energy Dampener', desc: '×5 Dark Matter & Singularity prestige yields per level', baseCost: 2, scale: 3 }
];
