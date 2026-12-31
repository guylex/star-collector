// Act-tiered cosmic mass upgrades, 10 Tiered Ship Hull Evolutions (Acts 1–5), and Big Bang Primordial Constants
// Calibrated so costScale > powerMult per level (~8–15 hours across Universe #1 to reach The Big Bang).

export const ACTS = [
  { id: 1, name: 'Act 1: Orion Spur', target: '1e3', desc: 'Collect 1,000 M☉ of stars, nebular gas & nearby remnants across the Orion Spur.' },
  { id: 2, name: 'Act 2: The Milky Way', target: '1e11', desc: 'Cross inter-arm voids into Perseus & Sagittarius arms and siphon Sagittarius A*.' },
  { id: 3, name: 'Act 3: Local Group & Clusters', target: '1e16', desc: 'Cross the Intergalactic Void to Andromeda (M31), Virgo (M87*) & Coma Cluster.' },
  { id: 4, name: 'Act 4: The Cosmic Web', target: '1e21', desc: 'Bridge immense Cosmic Voids across Laniakea & the Sloan Great Wall.' },
  { id: 5, name: 'Act 5: Observable Horizon', target: '7.5e22', desc: 'Gather all 7.5 × 10^22 M☉ of observable baryonic matter to unlock The Big Bang.' }
];

export const SHIP_HULLS = [
  { id: 'dart', act: 1, name: 'Moon Jellyfish', cost: '0', pullMult: 1.0, speedMult: 1.0, harvestMult: 1.0, desc: 'Delicate bioluminescent jellyfish pulsing gently through nearby starlight (Starter Form).' },
  { id: 'crescent', act: 1, name: 'Firefly Squid', cost: '180', pullMult: 1.2, speedMult: 1.15, harvestMult: 1.25, desc: 'Sleek luminous squid with fluttering mantle fins (+15% speed, +20% pull, ×1.25 harvest).' },
  { id: 'lantern', act: 1, name: 'Celestial Sea Turtle', cost: '750', pullMult: 1.35, speedMult: 1.3, harvestMult: 1.6, desc: 'Ancient star-shelled sea turtle with sweeping flippers & golden scute veins (+30% speed, ×1.6 harvest).' },
  { id: 'manta', act: 2, name: 'Spotted Eagle Ray', cost: '2.5e4', pullMult: 1.5, speedMult: 1.48, harvestMult: 2.4, desc: 'Graceful diamond-winged ray gliding on cosmic currents (+48% speed, ×2.4 harvest).' },
  { id: 'astrolabe', act: 2, name: 'Giant Manta Ray', cost: '8e7', pullMult: 1.68, speedMult: 1.68, harvestMult: 4.2, desc: 'Vast undulating wingspan funneling starlight into its luminous wake (+68% speed, ×4.2 harvest).' },
  { id: 'valkyrie', act: 3, name: 'Starlight Orca', cost: '2.5e11', pullMult: 1.88, speedMult: 1.9, harvestMult: 8.0, desc: 'Sculpted deep-space orca with glowing nebula saddle markings (+90% speed, ×8.0 harvest).' },
  { id: 'sovereign', act: 3, name: 'Celestial Whale Shark', cost: '8e13', pullMult: 2.1, speedMult: 2.12, harvestMult: 16.0, desc: 'Gentle filter-feeding giant patterned in glowing constellation spots (+112% speed, ×16 harvest).' },
  { id: 'leviathan', act: 4, name: 'Humpback Whale', cost: '4e16', pullMult: 2.35, speedMult: 2.35, harvestMult: 35.0, desc: 'Long sweeping pectoral fins carving tranquil arcs across cosmic supervoids (×35 harvest).' },
  { id: 'weaver', act: 4, name: 'Blue Whale', cost: '8e19', pullMult: 2.65, speedMult: 2.6, harvestMult: 80.0, desc: 'Immense cerulean titan gliding in slow-motion tail sweeps through galaxy clusters (×80 harvest).' },
  { id: 'singularity_ark', act: 5, name: 'Astral Leviathan', cost: '1.5e22', pullMult: 3.0, speedMult: 2.9, harvestMult: 200.0, desc: 'Ultimate celestial whale carrying a swirling spiral galaxy along its luminous spine (×200 harvest).' }
];

export const UPGRADES = [
  { id: 'sweep_lens', act: 1, kind: 'active', name: 'Gravitational Lantern', desc: '+22% active harvest power & visibly widens your golden attraction aura (+8 px)', baseCost: '22', costScale: 2.15, basePower: '0.22', maxLevel: 12 },
  { id: 'warp_thrusters', act: 1, kind: 'speed', name: 'Ion-Warp Thrusters', desc: '+14% vessel cruise & void-crossing speed per level + multi-stage plasma plumes', baseCost: '30', costScale: 2.1, basePower: '0.14', maxLevel: 10 },
  { id: 'solar_probe', act: 1, kind: 'auto', name: 'Solar-Sail Collectors', desc: 'Deploys autonomous sector-clearing drones (grows mirror efficiency up to 100% of active)', baseCost: '45', costScale: 2.1, basePower: '0.07', maxLevel: 10 },
  { id: 'gas_siphon', act: 1, kind: 'multiplier', name: 'Nebular Gas Scoop', desc: '+35% mass from active gliding, nebular gas clouds & black holes', baseCost: '110', costScale: 2.4, basePower: '0.35', maxLevel: 10 },
  { id: 'dyson_harvester', act: 1, kind: 'auto', name: 'Dyson Collector Wing', desc: 'Expands collector drone fleet (+2 drones/lv) & speeds up physical sector clearing', baseCost: '450', costScale: 2.3, basePower: '0.08', maxLevel: 10 },
  { id: 'von_neumann', act: 2, kind: 'auto', name: 'Von Neumann Probes', desc: 'Long-range autonomous probes that clear distant spiral-arm sectors on the map', baseCost: '6e3', costScale: 2.5, basePower: '3.2', maxLevel: 12 },
  { id: 'stellar_nursery', act: 2, kind: 'active', name: 'Nebula Condenser', desc: '×1.65 active stellar & nebular mass extraction per level across spiral arms', baseCost: '2.5e4', costScale: 2.8, basePower: '1.65', maxLevel: 12 },
  { id: 'arm_tether', act: 2, kind: 'active', name: 'Hawking Singularity Tether', desc: '×1.75 rotational mass yield from stellar and galactic-core black holes', baseCost: '5e7', costScale: 3.0, basePower: '1.75', maxLevel: 12 },
  { id: 'black_hole_forge', act: 3, kind: 'active', name: 'Quasar Accretion Forge', desc: 'Channels supermassive black hole disks into ×1.85 active & drone-mirrored harvest', baseCost: '2e11', costScale: 3.1, basePower: '1.85', maxLevel: 12 },
  { id: 'cluster_anchor', act: 3, kind: 'auto', name: 'Cluster Gravity Anchor', desc: 'Extends collector sector-clearing reach across Andromeda & Virgo clusters', baseCost: '8e12', costScale: 2.8, basePower: '1.8e10', maxLevel: 10 },
  { id: 'warp_conduit', act: 4, kind: 'active', name: 'Void Warp Conduit', desc: 'Bridges Cosmic Voids (×1.95 harvest) and counters Dark Energy expansion drag', baseCost: '1.5e16', costScale: 3.2, basePower: '1.95', maxLevel: 12 },
  { id: 'dark_siphon', act: 4, kind: 'auto', name: 'Dark Energy Siphon', desc: 'Feeds collector fleets during deep Cosmic Web sweeps & Infinite Mode scaling', baseCost: '8e17', costScale: 3.0, basePower: '4e14', maxLevel: 10 },
  { id: 'horizon_vault', act: 5, kind: 'active', name: 'Cosmic Horizon Vault', desc: 'Folds the observable horizon inward (×2.05 harvest per level) toward 7.5 × 10^22 M☉', baseCost: '4e20', costScale: 3.3, basePower: '2.05', maxLevel: 10 },
  { id: 'laniakea_loom', act: 5, kind: 'active', name: 'Laniakea Gravity Loom', desc: 'Endgame megastructure weaving supercluster tides into ×2.15 mass harvest per level', baseCost: '2.5e21', costScale: 3.5, basePower: '2.15', maxLevel: 8 },
  { id: 'planck_core', act: 5, kind: 'active', name: 'Planck Singularity Core', desc: 'Sought-after final-tier harmonic core (×2.35 harvest per level) preparing the Big Bang', baseCost: '1.8e22', costScale: 3.8, basePower: '2.35', maxLevel: 6 }
];

export const COSMOLOGICAL_RULES = [
  { name: 'Standard Cosmos', desc: 'Balanced stars, nebular gas & black holes across the observable horizon.', mult: 1.0 },
  { name: 'High-Metallicity Cosmos', desc: 'Dense golden giant stars & rich dust clouds boost all mass yield by 2.5×.', mult: 2.5 },
  { name: 'Primordial Nursery', desc: 'Lush ionized gas filaments unlock 4× Infinite Mode collector efficiency.', mult: 4.0 },
  { name: 'Singularity Epoch', desc: 'Abundant supermassive black holes reward 6× total cosmic mass yield.', mult: 6.0 }
];

export const PRIMORDIAL_UPGRADES = [
  { id: 'star_density', name: 'Baryonic Density Constant', desc: '×4 all cosmic mass harvesting per level (Infinite Mode)', baseCost: 1, scale: 2 },
  { id: 'light_speed', name: 'Speed of Light Constant', desc: '+100% active gliding, gas & black hole harvest per level', baseCost: 1, scale: 2 },
  { id: 'dark_dampener', name: 'Dark Energy Dampener', desc: '×3.5 Dark Matter & Singularity prestige yields per level', baseCost: 2, scale: 3 }
];
