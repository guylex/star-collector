// Grounded NASA / astronomy discoveries paired with high-resolution telescope plates

export const TELESCOPE_IMAGES = {
  backdrop: 'assets/jwst_backdrop.jpg',
  pillars: 'assets/pillars_nebula.jpg',
  andromeda: 'assets/andromeda_m31.jpg',
  crab: 'assets/crab_nebula.jpg'
};

export const CODEX_SETS = [
  { id: 'local', name: 'Local Neighborhood', bonusText: '+25% Active Harvest Power', mult: 1.25 },
  { id: 'milkyway', name: 'Milky Way Landmarks', bonusText: '+35% Automated Fleet Output', mult: 1.35 },
  { id: 'galaxies', name: 'Local Group & Clusters', bonusText: '+40% Prestige Yield', mult: 1.4 },
  { id: 'cosmic', name: 'Cosmic Mega-Structures', bonusText: '+50% All Star Production', mult: 1.5 }
];

export const CODEX_ENTRIES = [
  {
    id: 'proxima',
    set: 'local',
    act: 1,
    unlockStars: '1',
    name: 'Proxima Centauri',
    category: 'Red Dwarf Star',
    distance: '~4.25 light-years',
    photoKey: 'backdrop',
    fact: 'The closest known star to our Sun. Traveling at Voyager\'s speed, a spacecraft would take over 73,000 years to reach it.'
  },
  {
    id: 'alpha_centauri',
    set: 'local',
    act: 1,
    unlockStars: '15',
    name: 'Alpha Centauri A & B',
    category: 'Binary Star System',
    distance: '~4.35 light-years',
    photoKey: 'backdrop',
    fact: 'A bright binary pair orbiting alongside Proxima Centauri, forming our nearest stellar neighborhood.'
  },
  {
    id: 'betelgeuse',
    set: 'local',
    act: 1,
    unlockStars: '75',
    name: 'Betelgeuse',
    category: 'Red Supergiant',
    distance: 'Orion Constellation',
    photoKey: 'crab',
    fact: 'A massive red supergiant and future supernova candidate—at peak brightness its explosion could shine as brightly as the full Moon for days.'
  },
  {
    id: 'orion_nebula',
    set: 'local',
    act: 1,
    unlockStars: '250',
    name: 'Orion Nebula (M42)',
    category: 'Star-Forming Nebula',
    distance: '~1,500 light-years',
    photoKey: 'pillars',
    fact: 'A glowing stellar nursery visible to the naked eye on clear nights just below the three bright stars of Orion\'s belt.'
  },
  {
    id: 'crab_nebula',
    set: 'local',
    act: 1,
    unlockStars: '600',
    name: 'Crab Nebula',
    category: 'Pulsar Wind Nebula',
    distance: '~6,500 light-years',
    photoKey: 'crab',
    fact: 'Left behind by the historic 1054 supernova. At its heart sits a dense pulsar spinning 30 times every second.'
  },
  {
    id: 'pillars_creation',
    set: 'milkyway',
    act: 2,
    unlockStars: '1e4',
    name: 'Pillars of Creation (M16)',
    category: 'Stellar Nursery',
    distance: 'Eagle Nebula',
    photoKey: 'pillars',
    fact: 'Towering columns of interstellar gas and dust inside the Eagle Nebula that shelter newborn stars from surrounding radiation.'
  },
  {
    id: 'milky_way',
    set: 'milkyway',
    act: 2,
    unlockStars: '1e8',
    name: 'The Milky Way Disk',
    category: 'Spiral Galaxy',
    distance: 'Home Galaxy (>100,000 ly wide)',
    photoKey: 'andromeda',
    fact: 'Our home spiral galaxy holds more than 100 billion stars. The Solar System takes about 240 million years to complete a single orbit.'
  },
  {
    id: 'andromeda',
    set: 'galaxies',
    act: 3,
    unlockStars: '1e11',
    name: 'Andromeda Galaxy (M31)',
    category: 'Spiral Galaxy',
    distance: '2.5 million light-years',
    photoKey: 'andromeda',
    fact: 'Our nearest major spiral neighbor. In angular size across Earth\'s sky, it spans six times the apparent width of the full Moon.'
  },
  {
    id: 'local_group',
    set: 'galaxies',
    act: 3,
    unlockStars: '1e13',
    name: 'The Local Group',
    category: 'Galaxy Group',
    distance: 'Local Galactic Neighborhood',
    photoKey: 'andromeda',
    fact: 'A gravitationally linked neighborhood containing the Milky Way, Andromeda, and more than 50 smaller galaxies.'
  },
  {
    id: 'coma_cluster',
    set: 'galaxies',
    act: 3,
    unlockStars: '1e15',
    name: 'Coma Cluster',
    category: 'Galaxy Cluster',
    distance: '>20 million ly across',
    photoKey: 'backdrop',
    fact: 'Houses over 1,000 individual galaxies immersed in tens-of-millions-of-degrees gas and vast reservoirs of dark matter.'
  },
  {
    id: 'laniakea',
    set: 'cosmic',
    act: 4,
    unlockStars: '1e17',
    name: 'Laniakea Supercluster',
    category: 'Supercluster',
    distance: 'Outer Edges Host Milky Way',
    photoKey: 'backdrop',
    fact: 'A colossal supercluster of galaxy groups and clusters whose outer rim is home to our entire Local Group.'
  },
  {
    id: 'sloan_wall',
    set: 'cosmic',
    act: 4,
    unlockStars: '1e19',
    name: 'Sloan Great Wall',
    category: 'Galactic Wall',
    distance: '~1.4 billion ly span',
    photoKey: 'backdrop',
    fact: 'One of the largest known walls of galaxies, stretching roughly 1.4 billion light-years across the deep universe.'
  },
  {
    id: 'cosmic_web',
    set: 'cosmic',
    act: 5,
    unlockStars: '1e21',
    name: 'The Cosmic Web',
    category: 'Large-Scale Structure',
    distance: 'Universe-Wide',
    photoKey: 'backdrop',
    fact: 'The grand scaffolding of luminous galaxy filaments and vast empty voids that cradles everything in the cosmos.'
  },
  {
    id: 'observable_universe',
    set: 'cosmic',
    act: 5,
    unlockStars: '1e24',
    name: 'Observable Universe',
    category: 'Cosmic Horizon',
    distance: '1 Septillion Stars',
    photoKey: 'backdrop',
    fact: 'Astronomers estimate the observable universe holds up to one septillion (10^24) stars—now gathered inside your Cosmic Vault.'
  }
];
