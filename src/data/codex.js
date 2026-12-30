// Grounded NASA / astronomy discoveries paired with discovery history, myths, and high-res telescope plates

export const TELESCOPE_IMAGES = {
  backdrop: 'assets/jwst_backdrop.jpg',
  pillars: 'assets/pillars_nebula.jpg',
  andromeda: 'assets/andromeda_m31.jpg',
  crab: 'assets/crab_nebula.jpg'
};

export const CODEX_SETS = [
  { id: 'local', name: 'Local Neighborhood', bonusText: '+25% Active Mass Harvest', mult: 1.25 },
  { id: 'milkyway', name: 'Milky Way & Black Holes', bonusText: '+35% Automated Fleet Output', mult: 1.35 },
  { id: 'galaxies', name: 'Local Group & Clusters', bonusText: '+40% Prestige Yield', mult: 1.4 },
  { id: 'cosmic', name: 'Cosmic Mega-Structures', bonusText: '+50% All Cosmic Mass Yield', mult: 1.5 }
];

export const CODEX_ENTRIES = [
  {
    id: 'proxima', set: 'local', act: 1, unlockMass: '1',
    name: 'Proxima Centauri', category: 'Red Dwarf Star', distance: '~4.25 light-years', photoKey: 'backdrop',
    fact: 'The closest known star to our Sun. Traveling at Voyager\'s speed, a spacecraft would take over 73,000 years to reach it.',
    history: 'Discovered in October 1915 by Scottish-born, self-taught astronomer Robert Innes at the Union Observatory in Johannesburg, who named it Proxima—Latin for "nearest."'
  },
  {
    id: 'alpha_centauri', set: 'local', act: 1, unlockMass: '15',
    name: 'Alpha Centauri A & B', category: 'Binary Star System', distance: '~4.35 light-years', photoKey: 'backdrop',
    fact: 'A luminous Sun-like binary pair orbiting alongside Proxima Centauri, anchoring our nearest stellar neighborhood.',
    history: 'Known in Arabic astronomy as Rigil Kentaurus ("Foot of the Centaur"), honoring Chiron—the wise centaur mentor of Greek mythology. Its binary nature was first noted in 1689 by Jean Richaud.'
  },
  {
    id: 'betelgeuse', set: 'local', act: 1, unlockMass: '75',
    name: 'Betelgeuse', category: 'Red Supergiant', distance: '~550 light-years (Orion)', photoKey: 'crab',
    fact: 'A massive red supergiant roughly 16 to 19 times the mass of our Sun and a future supernova candidate. Recent Gemini North and ESO observations revealed strong evidence of a long-theorized close companion star.',
    history: 'Marks the shoulder of Orion the Hunter in Greek myth; its name stems from Arabic Yad al-Jauza ("Hand of the Central One").'
  },
  {
    id: 'orion_nebula', set: 'local', act: 1, unlockMass: '220',
    name: 'Orion Nebula (M42)', category: 'Ionized Gas & Stellar Nursery', distance: '~1,500 light-years', photoKey: 'pillars',
    fact: 'A vast glowing cloud of hydrogen and ionized gas visible to the naked eye just below Orion\'s belt, actively forging newborn stars.',
    history: 'First recorded through a telescope by Nicolas-Claude Fabri de Peiresc in 1610. In traditional Maya cosmology, its misty glow represents the smoke of the cosmic hearthfire between the Three Hearthstones of Creation.'
  },
  {
    id: 'crab_nebula', set: 'local', act: 1, unlockMass: '550',
    name: 'Crab Nebula (M1)', category: 'Pulsar Wind Nebula', distance: '~6,500 light-years', photoKey: 'crab',
    fact: 'An expanding cloud of supernova gas 10 light-years across, powered by a central pulsar spinning 30 times every second.',
    history: 'Born from the bright "guest star" supernova recorded by Song dynasty Chinese astronomers in July 1054 AD, visible in daylight for 23 days. Rediscovered by John Bevis in 1731, cataloged as M1 by Charles Messier in 1758, and named by Lord Rosse in 1844.'
  },
  {
    id: 'pillars_creation', set: 'milkyway', act: 2, unlockMass: '1e4',
    name: 'Pillars of Creation (M16)', category: 'Molecular Gas Pillars', distance: 'Eagle Nebula (~6,500 ly)', photoKey: 'pillars',
    fact: 'Towering columns of cool interstellar hydrogen gas and dust inside the Eagle Nebula that shelter newborn stars from fierce radiation.',
    history: 'The surrounding Eagle Nebula was discovered by Jean-Philippe Loys de Chéseaux in 1745 and cataloged by Charles Messier in 1764; its iconic pillars became world-famous after the Hubble Space Telescope imaged them in 1995.'
  },
  {
    id: 'sagittarius_a', set: 'milkyway', act: 2, unlockMass: '2e6',
    name: 'Sagittarius A*', category: 'Supermassive Black Hole', distance: 'Milky Way Core (~26,000 ly)', photoKey: 'crab',
    fact: 'Our galaxy\'s central supermassive black hole, packing roughly 4.3 million Solar Masses into a region smaller than Mercury\'s orbit.',
    history: 'Detected as a compact radio source by Bruce Balick and Robert Brown in 1974; its black hole mass was proven by Nobel laureates Andrea Ghez and Reinhard Genzel, and directly imaged by the Event Horizon Telescope in May 2022.'
  },
  {
    id: 'milky_way', set: 'milkyway', act: 2, unlockMass: '1e8',
    name: 'The Milky Way Disk', category: 'Barred Spiral Galaxy', distance: '>100,000 light-years wide', photoKey: 'andromeda',
    fact: 'Our home spiral galaxy holds over 100 billion stars and immense reservoirs of interstellar gas. The Solar System takes ~240 million years per orbit.',
    history: 'Named from the Greek Galaxias Kyklos ("Milky Circle") from the myth of Hera\'s spilled milk; Galileo Galilei first resolved its misty band into countless faint stars with his telescope in 1610.'
  },
  {
    id: 'andromeda', set: 'galaxies', act: 3, unlockMass: '1e11',
    name: 'Andromeda Galaxy (M31)', category: 'Spiral Galaxy', distance: '2.5 million light-years', photoKey: 'andromeda',
    fact: 'Our nearest major spiral neighbor, spanning six times the apparent width of the full Moon across Earth\'s sky and holding roughly a trillion stars.',
    history: 'Named after the chained princess of Greek mythology. First recorded in writing as "the small cloud" by Persian astronomer Abd al-Rahman al-Sufi in 964 AD, and proven to be a separate galaxy by Edwin Hubble in 1923–1925.'
  },
  {
    id: 'local_group', set: 'galaxies', act: 3, unlockMass: '1e13',
    name: 'The Local Group', category: 'Galaxy Group', distance: '~10 million ly across', photoKey: 'andromeda',
    fact: 'A gravitationally bound island of over 50 galaxies—anchored by the Milky Way and Andromeda—surrounded by vast empty intergalactic voids.',
    history: 'First recognized as a distinct local family of galaxies by Edwin Hubble in his 1936 book The Realm of the Nebulae.'
  },
  {
    id: 'm87_powehi', set: 'galaxies', act: 3, unlockMass: '4e14',
    name: 'Messier 87* (Pōwehi)', category: 'Supermassive Black Hole', distance: 'Virgo Cluster (~55M ly)', photoKey: 'crab',
    fact: 'A titanic supermassive black hole billions of times the mass of our Sun, launching a relativistic plasma jet thousands of light-years into space.',
    history: 'Host galaxy M87 was cataloged by Charles Messier in 1781. In April 2019, the Event Horizon Telescope released the first-ever direct image of a black hole\'s shadow, given the Hawaiian name Pōwehi ("embellished dark source of unending creation").'
  },
  {
    id: 'coma_cluster', set: 'galaxies', act: 3, unlockMass: '1e15',
    name: 'Coma Cluster', category: 'Galaxy Cluster', distance: '>20 million ly across', photoKey: 'backdrop',
    fact: 'Houses over 1,000 galaxies bathed in superheated X-ray gas and bound together by vast halos of invisible dark matter.',
    history: 'Named for Coma Berenices—the legendary tresses of Queen Berenice II of Egypt. In 1933, Fritz Zwicky studied galaxy speeds here and coined the concept of dark matter.'
  },
  {
    id: 'laniakea', set: 'cosmic', act: 4, unlockMass: '1e17',
    name: 'Laniakea Supercluster', category: 'Galaxy Supercluster', distance: '~520 million ly across', photoKey: 'backdrop',
    fact: 'A colossal gravitational watershed of roughly 100,000 galaxies flowing inward toward the Great Attractor, bordered by the Local Void.',
    history: 'Defined in September 2014 by R. Brent Tully and colleagues at the University of Hawaiʻi. Named Laniākea ("immense heaven" in Hawaiian) by professor Nawaʻa Napoleon to honor Polynesian star navigators.'
  },
  {
    id: 'sloan_wall', set: 'cosmic', act: 4, unlockMass: '1e19',
    name: 'Sloan Great Wall', category: 'Galactic Filament Wall', distance: '~1.4 billion ly span', photoKey: 'backdrop',
    fact: 'One of the largest known walls of galaxies in the cosmos, stretching roughly 1.4 billion light-years between enormous cosmic voids.',
    history: 'Discovered in October 2003 by J. Richard Gott III, Mario Jurić, and colleagues using data from the Sloan Digital Sky Survey.'
  },
  {
    id: 'cosmic_web', set: 'cosmic', act: 5, unlockMass: '1e21',
    name: 'The Cosmic Web', category: 'Large-Scale Structure', distance: 'Universe-Wide', photoKey: 'backdrop',
    fact: 'The grand scaffolding of luminous galaxy filaments, superheated gas streams, and vast dark voids that shapes the entire universe.',
    history: 'First glimpsed in the late 1980s when Margaret Geller and John Huchra mapped galaxy redshifts and uncovered great sheets and empty bubbles across space.'
  },
  {
    id: 'observable_universe', set: 'cosmic', act: 5, unlockMass: '7.5e22',
    name: 'Observable Universe Mass', category: 'Cosmic Horizon', distance: '93 Billion ly Diameter', photoKey: 'backdrop',
    fact: 'Ordinary baryonic matter across the 93-billion-light-year observable universe totals roughly 1.5 × 10^53 kg—about 7.5 × 10^22 Solar Masses of stars, nebular gas, and black holes.',
    history: 'Estimated from the European Space Agency\'s Planck mission measurements of cosmic microwave background density and Hubble expansion.'
  }
];
