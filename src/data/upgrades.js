// Act-tiered upgrades, generators, and Big Bang Primordial Constants

export const ACTS = [
  { id: 1, name: 'Act 1: Local Neighborhood', target: '1e3', desc: 'Free 25-Min Section — Harvest nearby stars & build your first Dyson Harvester.' },
  { id: 2, name: 'Act 2: The Milky Way', target: '1e11', desc: 'Deploy self-replicating Von Neumann fleets & unlock Supernova Collapse.' },
  { id: 3, name: 'Act 3: Local Group & Clusters', target: '1e16', desc: 'Harvest whole galaxies with Black Hole Forges & Singularity resets.' },
  { id: 4, name: 'Act 4: The Cosmic Web', target: '1e21', desc: 'Counter cosmic expansion drag with Warp Conduits & Dark Energy Siphons.' },
  { id: 5, name: 'Act 5: Observable Horizon', target: '1e24', desc: 'Pull the final septillionth star into the Cosmic Vault to trigger The Big Bang.' }
];

export const UPGRADES = [
  // ACT 1 (Free 25-min section: 1 -> 1,000 stars)
  {
    id: 'sweep_lens',
    act: 1,
    kind: 'active',
    name: 'Gravitational Lens',
    desc: '+1.5 stars per active sweep & wider pull radius',
    baseCost: '5',
    costScale: 1.32,
    basePower: '1.5',
    maxLevel: 25
  },
  {
    id: 'solar_probe',
    act: 1,
    kind: 'auto',
    name: 'Solar-Sail Probe',
    desc: 'Automated collector orbiting nearby stars',
    baseCost: '12',
    costScale: 1.18,
    basePower: '0.45',
    maxLevel: 50
  },
  {
    id: 'resonance_amp',
    act: 1,
    kind: 'multiplier',
    name: 'Resonance Amplifier',
    desc: '+30% active sweep & transient event rewards',
    baseCost: '45',
    costScale: 1.65,
    basePower: '0.3',
    maxLevel: 15
  },
  {
    id: 'dyson_harvester',
    act: 1,
    kind: 'auto',
    name: 'Dyson Harvester',
    desc: 'Wraps a star in collector mirrors for heavy automated yield',
    baseCost: '180',
    costScale: 1.24,
    basePower: '4.2',
    maxLevel: 50
  },
  // ACT 2 (Milky Way: 1e3 -> 1e11)
  {
    id: 'von_neumann',
    act: 2,
    kind: 'auto',
    name: 'Von Neumann Fleet',
    desc: 'Self-replicating probes sweeping entire spiral arms',
    baseCost: '1.2e3',
    costScale: 1.22,
    basePower: '85',
    maxLevel: 100
  },
  {
    id: 'stellar_nursery',
    act: 2,
    kind: 'auto',
    name: 'Nebula Condenser',
    desc: 'Compresses molecular clouds directly into harvestable stars',
    baseCost: '5e5',
    costScale: 1.26,
    basePower: '4.5e4',
    maxLevel: 100
  },
  {
    id: 'arm_tether',
    act: 2,
    kind: 'auto',
    name: 'Spiral Arm Tether',
    desc: 'Links thousands of star clusters into one galactic siphon',
    baseCost: '2e8',
    costScale: 1.28,
    basePower: '3.2e7',
    maxLevel: 100
  },
  // ACT 3 (Local Group & Clusters: 1e11 -> 1e16)
  {
    id: 'black_hole_forge',
    act: 3,
    kind: 'auto',
    name: 'Black Hole Forge',
    desc: 'Converts supermassive accretion disks into galactic pull',
    baseCost: '1e11',
    costScale: 1.28,
    basePower: '2.5e10',
    maxLevel: 100
  },
  {
    id: 'cluster_anchor',
    act: 3,
    kind: 'auto',
    name: 'Cluster Gravity Anchor',
    desc: 'Reels in entire galaxy clusters simultaneously',
    baseCost: '5e13',
    costScale: 1.3,
    basePower: '1.8e13',
    maxLevel: 100
  },
  // ACT 4 (Cosmic Web: 1e16 -> 1e21)
  {
    id: 'warp_conduit',
    act: 4,
    kind: 'auto',
    name: 'Warp Conduit',
    desc: 'Bridges cosmic voids and counters Dark Energy expansion drag',
    baseCost: '1e16',
    costScale: 1.3,
    basePower: '6e15',
    maxLevel: 100
  },
  {
    id: 'dark_siphon',
    act: 4,
    kind: 'auto',
    name: 'Dark Energy Siphon',
    desc: 'Turns accelerating cosmic expansion into harvest velocity',
    baseCost: '2e18',
    costScale: 1.32,
    basePower: '2.2e18',
    maxLevel: 100
  },
  // ACT 5 (Observable Horizon: 1e21 -> 1e24+)
  {
    id: 'horizon_vault',
    act: 5,
    kind: 'auto',
    name: 'Cosmic Horizon Vault',
    desc: 'Folds the observable horizon inward toward 10^24 stars',
    baseCost: '1e21',
    costScale: 1.35,
    basePower: '8e20',
    maxLevel: 150
  }
];

export const COSMOLOGICAL_RULES = [
  { name: 'Standard Cosmos', desc: 'Balanced stellar distribution across the observable horizon.', mult: 1.0 },
  { name: 'High-Metallicity Cosmos', desc: 'Dense giant stars boost all star harvesting by 2.5×.', mult: 2.5 },
  { name: 'Primordial Nursery', desc: 'Rapid star formation grants 3.5× automated output.', mult: 3.5 },
  { name: 'Hyper-Inflation Epoch', desc: 'Stronger expansion pressure, but 5× total cosmic yield.', mult: 5.0 }
];

export const PRIMORDIAL_UPGRADES = [
  { id: 'star_density', name: 'Star Density Constant', desc: '×4 all star harvesting per level', baseCost: 1, scale: 2 },
  { id: 'light_speed', name: 'Speed of Light Constant', desc: '+100% active resonance & event power per level', baseCost: 1, scale: 2 },
  { id: 'dark_dampener', name: 'Dark Energy Dampener', desc: '×5 Dark Matter & Singularity prestige yields per level', baseCost: 2, scale: 3 }
];
