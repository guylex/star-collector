// 40 Grounded NASA / ESO / ESA astronomy discoveries evenly distributed across Acts 1–5 (8 per Act)

export const TELESCOPE_IMAGES = {
  backdrop: 'assets/jwst_backdrop.jpg',
  pillars: 'assets/pillars_nebula.jpg',
  andromeda: 'assets/andromeda_m31.jpg',
  crab: 'assets/crab_nebula.jpg',
  helix: 'assets/helix_nebula.jpg',
  sombrero: 'assets/sombrero_galaxy.jpg',
  horsehead: 'assets/horsehead_nebula.jpg',
  cosmic_web: 'assets/cosmic_web_field.jpg',
  carina_cliffs: 'assets/carina_cliffs.jpg',
  tarantula_nebula: 'assets/tarantula_nebula.jpg',
  southern_ring: 'assets/southern_ring.jpg',
  stephans_quintet: 'assets/stephans_quintet.jpg',
  cartwheel_galaxy: 'assets/cartwheel_galaxy.jpg',
  lagoon_nebula: 'assets/lagoon_nebula.jpg',
  butterfly_nebula: 'assets/butterfly_nebula.jpg',
  deep_field_jwst: 'assets/deep_field_jwst.jpg',
  whirlpool_m51: 'assets/whirlpool_m51.jpg',
  orion_nebula_nasa: 'assets/orion_nebula_nasa.jpg',
  ring_nebula_m57: 'assets/ring_nebula_m57.jpg',
  antennae_galaxies: 'assets/antennae_galaxies.jpg',
  centaurus_a: 'assets/centaurus_a.jpg',
  hubble_deep_field: 'assets/hubble_deep_field.jpg',
  veil_nebula: 'assets/veil_nebula.jpg'
};

export const PHYSICS_SOURCES = [
  { name: 'NASA Sun Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html' },
  { name: 'NASA Earth Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html' },
  { name: 'NASA Voyager 1 Mission', url: 'https://science.nasa.gov/mission/voyager/voyager-1/' },
  { name: 'NASA Voyager 1 Light-Day (2026)', url: 'https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/' },
  { name: 'Observable Universe Mass (Planck/Wiki)', url: 'https://en.wikipedia.org/wiki/Observable_universe' }
];

export const MASS_MILESTONES = [
  { id: 'ms_sun', mass: '1', name: 'Our Sun (1 M☉)', comparison: '1.99 × 10^30 kg — equal to 332,900 Earths combined.', sourceUrl: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html' },
  { id: 'ms_betelgeuse', mass: '18', name: 'Betelgeuse (~18 M☉)', comparison: 'A red supergiant in Orion roughly 16.5 to 19 times the mass of our Sun.', sourceUrl: 'https://science.nasa.gov/universe/stars/' },
  { id: 'ms_cluster', mass: '1e3', name: 'Open Star Cluster (1,000 M☉)', comparison: 'Comparable to a young stellar cluster like the Pleiades in the Orion Spur.', sourceUrl: 'https://science.nasa.gov/universe/stars/' },
  { id: 'ms_globular', mass: '1e5', name: 'Globular Cluster (100,000 M☉)', comparison: 'A tightly packed ancient sphere of hundreds of thousands of stars orbiting our galaxy.', sourceUrl: 'https://science.nasa.gov/universe/stars/' },
  { id: 'ms_sgra', mass: '4.3e6', name: 'Sagittarius A* (4.3M M☉)', comparison: 'The supermassive black hole at the heart of the Milky Way, smaller across than Mercury\'s orbit.', sourceUrl: 'https://en.wikipedia.org/wiki/Sagittarius_A*' },
  { id: 'ms_m87', mass: '6.5e9', name: 'Messier 87* / Pōwehi (6.5B M☉)', comparison: 'The first black hole ever directly imaged by the Event Horizon Telescope.', sourceUrl: 'https://www.eso.org/public/science/EHT-MilkyWay/' },
  { id: 'ms_milkyway', mass: '1e11', name: 'Milky Way Stellar Mass (100B M☉)', comparison: 'More than 100 billion stars rotating across our home spiral galaxy.', sourceUrl: 'https://science.nasa.gov/universe/galaxies/' },
  { id: 'ms_andromeda', mass: '1e12', name: 'Andromeda Galaxy M31 (1T M☉)', comparison: 'Our giant spiral neighbor on a 4.5-billion-year rendezvous with the Milky Way.', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/' },
  { id: 'ms_coma', mass: '1e15', name: 'Coma Galaxy Cluster (10^15 M☉)', comparison: 'Over 1,000 galaxies bound in a colossal gravitational basin.', sourceUrl: 'https://science.nasa.gov/universe/galaxies/' },
  { id: 'ms_laniakea', mass: '1e17', name: 'Laniakea Supercluster (10^17 M☉)', comparison: 'Our home supercluster of 100,000 galaxies spanning 520 million light-years.', sourceUrl: 'https://science.nasa.gov/universe/galaxies/' },
  { id: 'ms_universe', mass: '7.5e22', name: 'Observable Universe Matter (7.5 × 10^22 M☉)', comparison: 'Roughly 2 trillion galaxies of luminous baryonic matter across a 93-billion-light-year horizon.', sourceUrl: 'https://en.wikipedia.org/wiki/Observable_universe' }
];

export const CODEX_SETS = [
  { id: 'local', name: 'Act 1 • Local Neighborhood (8)', bonusText: '+25% Active Mass Harvest', mult: 1.25 },
  { id: 'milkyway', name: 'Act 2 • Milky Way Spiral Arms (8)', bonusText: '+35% Automated Fleet Output', mult: 1.35 },
  { id: 'galaxies', name: 'Act 3 • Local Group & Clusters (8)', bonusText: '+40% Prestige Yield', mult: 1.40 },
  { id: 'superclusters', name: 'Act 4 • Superclusters & Voids (8)', bonusText: '+45% All Cosmic Mass Yield', mult: 1.45 },
  { id: 'horizon', name: 'Act 5 • Cosmological Horizon (8)', bonusText: '+60% Endgame & Infinite Yield', mult: 1.60 }
];

export const CODEX_ENTRIES = [
  // ================= ACT 1: LOCAL NEIGHBORHOOD & ORION SPUR (8 entries, 1 -> 1,000 M☉) =================
  {
    id: 'proxima', set: 'local', act: 1, unlockMass: '1', photoKey: 'backdrop', audioKey: 'proxima',
    name: 'Proxima Centauri', category: 'Red Dwarf Star', distance: '4.24 light-years',
    fact: 'The closest known star to our Sun. Because red dwarfs burn hydrogen so gently, Proxima will shine for roughly 4 trillion years.',
    history: 'Discovered in 1915 by Robert Innes in South Africa; it hosts the temperate rocky exoplanet Proxima Centauri b.',
    sourceName: 'NASA Exoplanet Catalog', sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/proxima-centauri-b/'
  },
  {
    id: 'alpha_centauri', set: 'local', act: 1, unlockMass: '22', photoKey: 'backdrop', audioKey: 'alpha_centauri',
    name: 'Alpha Centauri AB', category: 'Binary Star System', distance: '4.37 light-years',
    fact: 'A luminous twin-sun pair orbiting their common center of mass every 79.9 years, shining as the third-brightest star in Earth\'s night sky.',
    history: 'Known to ancient navigators as Rigil Kentaurus; modern radial-velocity surveys continue searching its habitable zones.',
    sourceName: 'NASA Science', sourceUrl: 'https://science.nasa.gov/universe/stars/'
  },
  {
    id: 'sirius', set: 'local', act: 1, unlockMass: '85', photoKey: 'ring_nebula_m57', audioKey: 'sirius',
    name: 'Sirius A & B', category: 'Main-Sequence & White Dwarf Pair', distance: '8.60 light-years',
    fact: 'The brightest star in Earth\'s night sky, paired with Sirius B—a city-sized white dwarf packing nearly a full Solar Mass into Earth\'s volume.',
    history: 'Its heliacal rising marked the annual Nile flood in ancient Egypt; Sirius B became the first white dwarf ever identified in 1862.',
    sourceName: 'NASA Hubble — Sirius', sourceUrl: 'https://science.nasa.gov/asset/hubble/the-dog-star-sirius-a-and-its-tiny-companion/'
  },
  {
    id: 'betelgeuse', set: 'local', act: 1, unlockMass: '210', photoKey: 'horsehead', audioKey: 'betelgeuse',
    name: 'Betelgeuse', category: 'Red Supergiant', distance: '548 light-years',
    fact: 'A colossal red supergiant so wide that if placed at the center of our Solar System, its surface would engulf the orbit of Mars and reach toward Jupiter.',
    history: 'Its dramatic 2019–2020 "Great Dimming" was traced by Hubble to a giant surface mass ejection that condensed into dust.',
    sourceName: 'NASA Hubble — Betelgeuse', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/science-highlights/betelgeuse/'
  },
  {
    id: 'pleiades', set: 'local', act: 1, unlockMass: '390', photoKey: 'veil_nebula', audioKey: 'pleiades',
    name: 'The Pleiades (M45)', category: 'Open Star Cluster', distance: '444 light-years',
    fact: 'Over 1,000 hot blue sibling stars born together ~100 million years ago, currently gliding through a wispy interstellar reflection dust cloud.',
    history: 'Recorded by nearly every human culture from ancient Mesopotamia to the Maori (Matariki) and Japanese (Subaru).',
    sourceName: 'NASA Messier 45', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-45/'
  },
  {
    id: 'helix_nebula', set: 'local', act: 1, unlockMass: '600', photoKey: 'southern_ring', audioKey: 'helix_nebula',
    name: 'Helix Nebula (NGC 7293)', category: 'Planetary Nebula', distance: '655 light-years',
    fact: 'One of the closest planetary nebulae to Earth—a glowing 2.5-light-year shell of ionized gas shed by a dying Sun-like star.',
    history: 'Discovered by Karl Ludwig Harding before 1824; its teal-and-crimson ring previews the fate of our own Sun in ~5 billion years.',
    sourceName: 'NASA Hubble — Helix Nebula', sourceUrl: 'https://science.nasa.gov/universe/nebulae/'
  },
  {
    id: 'horsehead_nebula', set: 'local', act: 1, unlockMass: '820', photoKey: 'horsehead', audioKey: 'horsehead_nebula',
    name: 'Horsehead Nebula (Barnard 33)', category: 'Dark Molecular Cloud', distance: '1,375 light-years',
    fact: 'A dense tower of cold interstellar dust silhouetted against glowing crimson hydrogen gas energized by the nearby star Sigma Orionis.',
    history: 'First spotted on photographic plates in 1888 by Scottish astronomer Williamina Fleming at Harvard College Observatory.',
    sourceName: 'NASA Webb — Horsehead', sourceUrl: 'https://science.nasa.gov/missions/webb/webb-captures-top-of-iconic-horsehead-nebula-in-unprecedented-detail/'
  },
  {
    id: 'orion_nebula', set: 'local', act: 1, unlockMass: '980', photoKey: 'orion_nebula_nasa', audioKey: 'orion_nebula',
    name: 'Orion Nebula (M42)', category: 'Stellar Nursery', distance: '1,344 light-years',
    fact: 'The closest region of massive star formation to Earth, cradling over 2,000 newborn stars and protoplanetary disks.',
    history: 'Cataloged by Nicolas-Claude Fabri de Peiresc in 1610; JWST revealed dozens of free-floating Jupiter-mass objects inside its glowing heart.',
    sourceName: 'NASA Messier 42', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-42/'
  },

  // ================= ACT 2: MILKY WAY SPIRAL ARMS & CORE (8 entries, 1e3 -> 1e11 M☉) =================
  {
    id: 'crab_nebula', set: 'milkyway', act: 2, unlockMass: '2.5e3', photoKey: 'crab', audioKey: 'crab_nebula',
    name: 'Crab Nebula (M1)', category: 'Supernova Remnant & Pulsar', distance: '6,500 light-years',
    fact: 'An expanding web of supernova filaments powered by a neutron star spinning 30 times every second at its core.',
    history: 'Witnessed as a daytime "guest star" by Chinese astronomers in 1054 CE, remaining visible to the naked eye for nearly two years.',
    sourceName: 'NASA Messier 1', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/'
  },
  {
    id: 'lagoon_nebula', set: 'milkyway', act: 2, unlockMass: '2.5e4', photoKey: 'lagoon_nebula', audioKey: 'lagoon_nebula',
    name: 'Lagoon Nebula (M8)', category: 'Giant H II Region', distance: '4,100 light-years',
    fact: 'A turbulent 110-light-year cloud of ionized hydrogen sculpted by blisteringly hot O-type stars in the Sagittarius–Carina Arm.',
    history: 'Observed by Giovanni Battista Hodierna before 1654 and charted by Charles Messier in 1764.',
    sourceName: 'NASA Messier 8', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-8/'
  },
  {
    id: 'pillars_creation', set: 'milkyway', act: 2, unlockMass: '2.5e5', photoKey: 'pillars', audioKey: 'pillars_creation',
    name: 'Pillars of Creation (M16)', category: 'Star-Forming Dust Towers', distance: '6,500 light-years',
    fact: 'Towering trunks of cool molecular hydrogen and dust five light-years tall inside the Eagle Nebula, actively sculpting embryonic stars.',
    history: 'Made iconic by Hubble in 1995 and unveiled in penetrating infrared by JWST in 2022.',
    sourceName: 'NASA Webb — Pillars', sourceUrl: 'https://science.nasa.gov/missions/webb/nasas-webb-takes-star-filled-portrait-of-pillars-of-creation/'
  },
  {
    id: 'cygnus_x1', set: 'milkyway', act: 2, unlockMass: '2e6', photoKey: 'crab', audioKey: 'cygnus_x1',
    name: 'Cygnus X-1', category: 'Stellar-Mass Black Hole', distance: '7,200 light-years',
    fact: 'A 21-solar-mass black hole siphoning superheated stellar wind from a blue supergiant companion, blazing brightly in X-rays.',
    history: 'Discovered in 1964 and the subject of a famous 1974 wager between Stephen Hawking and Kip Thorne over whether it truly was a black hole.',
    sourceName: 'NASA Chandra — Cygnus X-1', sourceUrl: 'https://chandra.harvard.edu/photo/2011/cygx1/'
  },
  {
    id: 'eta_carinae', set: 'milkyway', act: 2, unlockMass: '2.5e7', photoKey: 'carina_cliffs', audioKey: 'eta_carinae',
    name: 'Eta Carinae', category: 'Luminous Blue Variable Binary', distance: '7,500 light-years',
    fact: 'A hypergiant star system shining 5 million times brighter than our Sun, wrapped in the twin-lobed Homunculus Nebula.',
    history: 'During its 1843 "Great Eruption," it briefly became the second-brightest star in Earth\'s sky while ejecting over 10 Solar Masses of gas.',
    sourceName: 'NASA Hubble — Eta Carinae', sourceUrl: 'https://science.nasa.gov/universe/stars/'
  },
  {
    id: 'omega_centauri', set: 'milkyway', act: 2, unlockMass: '3e8', photoKey: 'backdrop', audioKey: 'omega_centauri',
    name: 'Omega Centauri (NGC 5139)', category: 'Giant Globular Cluster', distance: '17,000 light-years',
    fact: 'A dense sphere of 10 million ancient stars totaling 4 million Solar Masses—likely the stripped core of a dwarf galaxy absorbed by the Milky Way.',
    history: 'Cataloged by Ptolemy 2,000 years ago as a single star before Edmond Halley recognized its fuzzy nebulous nature in 1677.',
    sourceName: 'NASA Hubble — Omega Centauri', sourceUrl: 'https://science.nasa.gov/universe/stars/'
  },
  {
    id: 'sagittarius_a', set: 'milkyway', act: 2, unlockMass: '4.3e9', photoKey: 'crab', audioKey: 'sagittarius_a',
    name: 'Sagittarius A*', category: 'Supermassive Black Hole', distance: '26,670 light-years',
    fact: 'The 4.3-million-solar-mass gravitational anchor at the heart of the Milky Way, with an event horizon smaller than Mercury\'s orbit.',
    history: 'Inferred by Andrea Ghez and Reinhard Genzel (2020 Nobel Prize) from stars whipping around it at 7,600 km/s, and directly imaged by the EHT in 2022.',
    sourceName: 'ESO Event Horizon Telescope', sourceUrl: 'https://www.eso.org/public/science/EHT-MilkyWay/'
  },
  {
    id: 'milky_way', set: 'milkyway', act: 2, unlockMass: '6e10', photoKey: 'sombrero', audioKey: 'milky_way',
    name: 'The Milky Way Galaxy', category: 'Barred Spiral Galaxy', distance: '105,700 ly diameter',
    fact: 'Our home galaxy of 100 to 400 billion stars and at least as many planets, taking ~230 million years to complete one galactic rotation.',
    history: 'Galileo\'s 1610 telescope resolved its pale band into countless stars; Harlow Shapley later placed our Sun far out on a quiet spiral spur.',
    sourceName: 'NASA Galaxies', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },

  // ================= ACT 3: LOCAL GROUP & GALAXY CLUSTERS (8 entries, 1e11 -> 1e16 M☉) =================
  {
    id: 'lmc', set: 'galaxies', act: 3, unlockMass: '2e11', photoKey: 'tarantula_nebula', audioKey: 'lmc',
    name: 'Large Magellanic Cloud', category: 'Satellite Dwarf Galaxy', distance: '163,000 light-years',
    fact: 'The largest satellite galaxy orbiting the Milky Way, home to the Tarantula Nebula—the most vigorous starburst region in our Local Group.',
    history: 'Documented by Persian astronomer Al-Sufi in 964 CE and later named during Magellan\'s 1519 circumnavigation; hosted Supernova 1987A.',
    sourceName: 'NASA Webb — Tarantula', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },
  {
    id: 'triangulum', set: 'galaxies', act: 3, unlockMass: '6e11', photoKey: 'andromeda', audioKey: 'triangulum',
    name: 'Triangulum Galaxy (M33)', category: 'Spiral Galaxy', distance: '2.73 million light-years',
    fact: 'The third-largest member of the Local Group, containing roughly 40 billion stars and forming new stars faster per unit area than Andromeda.',
    history: 'Likely first observed by Giovanni Battista Hodierna before 1654; it is one of the farthest objects visible to keen unaided eyes.',
    sourceName: 'NASA Messier 33', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33/'
  },
  {
    id: 'andromeda', set: 'galaxies', act: 3, unlockMass: '2.5e12', photoKey: 'andromeda', audioKey: 'andromeda',
    name: 'Andromeda Galaxy (M31)', category: 'Giant Spiral Galaxy', distance: '2.54 million light-years',
    fact: 'A grand spiral of ~1 trillion stars approaching the Milky Way at 110 km/s, destined to merge with us in ~4.5 billion years.',
    history: 'Edwin Hubble\'s 1923 Cepheid variable measurements in M31 proved galaxies exist far beyond the Milky Way.',
    sourceName: 'NASA Messier 31', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/'
  },
  {
    id: 'local_group', set: 'galaxies', act: 3, unlockMass: '1.5e13', photoKey: 'stephans_quintet', audioKey: 'local_group',
    name: 'The Local Group', category: 'Gravitationally Bound Galaxy Group', distance: '10 million ly span',
    fact: 'Over 80 galaxies bound in two primary gravitational hubs around the Milky Way and Andromeda, isolated inside a quiet intergalactic neighborhood.',
    history: 'Named by Edwin Hubble in 1936; because gravity binds the group tightly, cosmic expansion will never pull its members apart.',
    sourceName: 'NASA Galaxies', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },
  {
    id: 'whirlpool', set: 'galaxies', act: 3, unlockMass: '8e13', photoKey: 'whirlpool_m51', audioKey: 'whirlpool',
    name: 'Whirlpool Galaxy (M51)', category: 'Grand-Design Spiral Galaxy', distance: '31 million light-years',
    fact: 'A textbook spiral galaxy whose sweeping arms are amplified by gravitational tides from its smaller companion galaxy NGC 5195.',
    history: 'In 1845, Lord Rosse\'s 72-inch Leviathan telescope revealed M51 as the very first "spiral nebula" ever sketched by human eyes.',
    sourceName: 'NASA Messier 51', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/'
  },
  {
    id: 'sombrero_galaxy', set: 'galaxies', act: 3, unlockMass: '4e14', photoKey: 'sombrero', audioKey: 'sombrero_galaxy',
    name: 'Sombrero Galaxy (M104)', category: 'Unbarred Edge-On Spiral', distance: '31.1 million light-years',
    fact: 'Crowned by a razor-sharp symmetric dust ring and a luminous central bulge hosting a 1-billion-solar-mass black hole and ~2,000 globular clusters.',
    history: 'Discovered by Pierre Méchain in 1781; Vesto Slipher measured its huge redshift in 1912, offering the first hint of an expanding universe.',
    sourceName: 'NASA Messier 104', sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-104/'
  },
  {
    id: 'm87_powehi', set: 'galaxies', act: 3, unlockMass: '1.8e15', photoKey: 'centaurus_a', audioKey: 'm87_powehi',
    name: 'Messier 87* (Pōwehi)', category: 'Supermassive Black Hole & Relativistic Jet', distance: '53.5 million light-years',
    fact: 'A 6.5-billion-solar-mass behemoth launching a plasma jet 5,000 light-years long at nearly the speed of light from the heart of the Virgo Cluster.',
    history: 'In April 2019, the Event Horizon Telescope released humanity\'s first direct shadow image of a black hole, named Pōwehi in Hawaiian.',
    sourceName: 'ESO — M87*', sourceUrl: 'https://www.eso.org/public/news/eso1907/'
  },
  {
    id: 'coma_cluster', set: 'galaxies', act: 3, unlockMass: '7e15', photoKey: 'cartwheel_galaxy', audioKey: 'coma_cluster',
    name: 'Coma Galaxy Cluster', category: 'Rich Galaxy Cluster', distance: '321 million light-years',
    fact: 'More than 1,000 galaxies swarming inside a 10^15-solar-mass halo of superheated X-ray plasma and unseen dark matter.',
    history: 'In 1933, Fritz Zwicky noticed Coma\'s galaxies moved far too fast to stay bound by visible stars alone—giving birth to the concept of Dark Matter.',
    sourceName: 'NASA Dark Matter', sourceUrl: 'https://science.nasa.gov/dark-matter/'
  },

  // ================= ACT 4: SUPERCLUSTERS, FILAMENTS & VOIDS (8 entries, 1e16 -> 1e21 M☉) =================
  {
    id: 'virgo_supercluster', set: 'superclusters', act: 4, unlockMass: '2.5e16', photoKey: 'cosmic_web', audioKey: 'virgo_supercluster',
    name: 'Virgo Supercluster', category: 'Local Supercluster Lobe', distance: '110 million ly span',
    fact: 'A flattened cosmic metropolis of over 100 galaxy groups and clusters containing ~10^15 Solar Masses, with our Local Group perched near its quiet rim.',
    history: 'First mapped by Gérard de Vaucouleurs in 1953, revealing that galaxies organize into vast hierarchical superstructures.',
    sourceName: 'NASA Universe', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },
  {
    id: 'great_attractor', set: 'superclusters', act: 4, unlockMass: '9e16', photoKey: 'sombrero', audioKey: 'great_attractor',
    name: 'The Great Attractor', category: 'Gravitational Basin', distance: '220 million light-years',
    fact: 'A deep gravitational valley hidden behind the Milky Way\'s dusty plane, pulling tens of thousands of galaxies toward it at ~600 km/s.',
    history: 'Inferred in 1986 by the "Seven Samurai" astronomers studying subtle collective flows of elliptical galaxies across the southern sky.',
    sourceName: 'NASA Hubble — Great Attractor', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },
  {
    id: 'bootes_void', set: 'superclusters', act: 4, unlockMass: '3.5e17', photoKey: 'backdrop', audioKey: 'bootes_void',
    name: 'The Boötes Void', category: 'Cosmic Supervoid', distance: '700 million light-years',
    fact: 'A cavernous 330-million-light-year sphere containing only ~60 galaxies where thousands would normally shine—one of the loneliest expanses in space.',
    history: 'Discovered by Robert Kirshner and colleagues in 1981; if the Milky Way sat at its center, humanity wouldn\'t have seen another galaxy until the 1960s.',
    sourceName: 'NASA Universe', sourceUrl: 'https://science.nasa.gov/universe/overview/'
  },
  {
    id: 'laniakea', set: 'superclusters', act: 4, unlockMass: '1.5e18', photoKey: 'cosmic_web', audioKey: 'laniakea',
    name: 'Laniakea Supercluster', category: 'Home Supercluster', distance: '520 million ly span',
    fact: 'Our home cosmic watershed of ~100,000 galaxies totaling 10^17 Solar Masses, flowing like rivers of light toward the Great Attractor.',
    history: 'Defined in 2014 by R. Brent Tully and Hélène Courtois; "Laniakea" means "immeasurable heaven" in Hawaiian.',
    sourceName: 'Nature / NASA Laniakea', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },
  {
    id: 'shapley', set: 'superclusters', act: 4, unlockMass: '7e18', photoKey: 'cosmic_web', audioKey: 'shapley',
    name: 'Shapley Supercluster', category: 'Massive Supercluster', distance: '650 million light-years',
    fact: 'The densest concentration of galaxies in our billion-light-year neighborhood, containing over 8,000 galaxies and exerting a vast pull beyond the Great Attractor.',
    history: 'First noted by Harlow Shapley in 1930 as a rich cloud of nebulae in Centaurus.',
    sourceName: 'NASA Universe', sourceUrl: 'https://science.nasa.gov/universe/galaxies/'
  },
  {
    id: 'sloan_wall', set: 'superclusters', act: 4, unlockMass: '3.5e19', photoKey: 'cosmic_web', audioKey: 'sloan_wall',
    name: 'Sloan Great Wall', category: 'Galaxy Filament Mega-Structure', distance: '1.38 billion ly long',
    fact: 'A colossal ribbon of galaxy superclusters stretching 1.38 billion light-years across the cosmos—nearly 1.5% of the observable universe\'s diameter.',
    history: 'Discovered in 2003 by J. Richard Gott III and Mario Jurić using data from the Sloan Digital Sky Survey.',
    sourceName: 'SDSS / NASA', sourceUrl: 'https://science.nasa.gov/universe/overview/'
  },
  {
    id: 'hercules_wall', set: 'superclusters', act: 4, unlockMass: '1.8e20', photoKey: 'cosmic_web', audioKey: 'hercules_wall',
    name: 'Hercules–Corona Borealis Wall', category: 'Gamma-Ray Burst Superstructure', distance: '10 billion ly span',
    fact: 'A vast overdensity of gamma-ray bursts spanning roughly 10 billion light-years—challenging models of large-scale cosmic uniformity.',
    history: 'Identified in 2013 by István Horváth, Jon Hakkila, and Zsolt Bagoly from Swift and Fermi space telescope catalogs.',
    sourceName: 'NASA Fermi / Swift', sourceUrl: 'https://science.nasa.gov/universe/overview/'
  },
  {
    id: 'cosmic_web', set: 'superclusters', act: 4, unlockMass: '7.5e20', photoKey: 'cosmic_web', audioKey: 'cosmic_web',
    name: 'The Cosmic Web', category: 'Large-Scale Spacetime Architecture', distance: 'Billions of light-years',
    fact: 'On the grandest scale, dark matter and luminous galaxies weave a glowing neural-like lattice of filaments surrounding vast dark voids.',
    history: 'Seeded by tiny quantum fluctuations stretched during cosmic inflation in the first trillionth of a trillionth of a second after the Big Bang.',
    sourceName: 'NASA — Cosmic Web', sourceUrl: 'https://science.nasa.gov/universe/overview/'
  },

  // ================= ACT 5: COSMOLOGICAL HORIZON & DEEP TIME (8 entries, 1e21 -> 7.5e22 M☉) =================
  {
    id: 'ton_618', set: 'horizon', act: 5, unlockMass: '1.8e21', photoKey: 'sombrero', audioKey: 'ton_618',
    name: 'TON 618', category: 'Ultramassive Quasar', distance: '10.4 billion light-years',
    fact: 'One of the most massive black holes known (~40–66 billion Solar Masses), shining as brightly as 140 trillion Suns across deep cosmic time.',
    history: 'First cataloged in 1957 at Tonantzintla Observatory in Mexico; its event horizon could swallow over 40 Solar Systems side by side.',
    sourceName: 'NASA Black Holes', sourceUrl: 'https://science.nasa.gov/universe/black-holes/'
  },
  {
    id: 'bullet_cluster', set: 'horizon', act: 5, unlockMass: '4.5e21', photoKey: 'antennae_galaxies', audioKey: 'bullet_cluster',
    name: 'The Bullet Cluster (1E 0657-56)', category: 'Colliding Galaxy Clusters', distance: '3.7 billion light-years',
    fact: 'Two giant galaxy clusters colliding at 4,500 km/s—gravitational lensing proves most of their mass passed straight through as collisionless Dark Matter.',
    history: 'Combined Chandra X-ray and Hubble lensing maps in 2006 provided the strongest direct empirical proof of dark matter\'s existence.',
    sourceName: 'NASA Chandra — Bullet Cluster', sourceUrl: 'https://chandra.harvard.edu/photo/2006/1e0657/'
  },
  {
    id: 'reionization', set: 'horizon', act: 5, unlockMass: '1.1e22', photoKey: 'butterfly_nebula', audioKey: 'reionization',
    name: 'Epoch of Reionization', category: 'Cosmological Phase Transition', distance: '12.8–13.4 billion years ago',
    fact: 'The cosmic dawn when ultraviolet light from the universe\'s first stars and quasars burned away the primordial fog of neutral hydrogen gas.',
    history: 'JWST spectroscopy is now directly observing the faint dwarf galaxies whose ionizing photons turned the universe transparent.',
    sourceName: 'NASA Webb — Early Universe', sourceUrl: 'https://science.nasa.gov/mission/webb/'
  },
  {
    id: 'gn_z11', set: 'horizon', act: 5, unlockMass: '2.2e22', photoKey: 'deep_field_jwst', audioKey: 'gn_z11',
    name: 'GN-z11', category: 'Primordial Galaxy (z = 10.6)', distance: '32 billion ly (proper)',
    fact: 'A compact, fiercely luminous galaxy seen just 430 million years after the Big Bang, already harboring a rapidly feeding million-solar-mass black hole.',
    history: 'Discovered by Hubble in 2016 and confirmed spectroscopically by JWST in 2023, revealing how swiftly the earliest galaxies assembled.',
    sourceName: 'NASA Webb — GN-z11', sourceUrl: 'https://science.nasa.gov/missions/webb/nasas-webb-unlocks-secrets-of-one-of-the-most-distant-galaxies-ever-seen/'
  },
  {
    id: 'jades_z14', set: 'horizon', act: 5, unlockMass: '3.6e22', photoKey: 'hubble_deep_field', audioKey: 'jades_z14',
    name: 'JADES-GS-z14-0', category: 'Record Cosmic Dawn Galaxy', distance: '33.8 billion ly (proper)',
    fact: 'Observed only ~290 million years after the Big Bang—stretching 1,600 light-years across and already containing hundreds of millions of Solar Masses of stars.',
    history: 'Confirmed by JWST in 2024 as the most distant spectroscopically verified galaxy, demonstrating unexpectedly luminous early star formation.',
    sourceName: 'NASA Webb — JADES-GS-z14-0', sourceUrl: 'https://blogs.nasa.gov/webb/2024/05/30/nasas-james-webb-space-telescope-finds-most-distant-known-galaxy/'
  },
  {
    id: 'cmb', set: 'horizon', act: 5, unlockMass: '5.0e22', photoKey: 'helix', audioKey: 'cmb',
    name: 'Cosmic Microwave Background', category: 'Afterglow of the Big Bang', distance: '46.0 billion ly (surface)',
    fact: 'The oldest light in the universe—released 380,000 years after the Big Bang and stretched by 1,100× cosmic expansion into a faint 2.725 K microwave glow.',
    history: 'Accidentally detected in 1964 by Arno Penzias and Robert Wilson (1978 Nobel Prize) and mapped in exquisite precision by COBE, WMAP, and Planck.',
    sourceName: 'NASA — CMB Overview', sourceUrl: 'https://science.nasa.gov/universe/overview/'
  },
  {
    id: 'dark_energy_horizon', set: 'horizon', act: 5, unlockMass: '6.4e22', photoKey: 'backdrop', audioKey: 'dark_energy_horizon',
    name: 'Dark Energy Cosmological Horizon', category: 'Accelerating Expansion Boundary', distance: '93 billion ly diameter',
    fact: 'Roughly 68% of the cosmos\'s energy budget is Dark Energy, accelerating expansion so distant galaxies beyond ~16 billion light-years are already receding faster than light can bridge.',
    history: 'Discovered in 1998 from Type Ia supernovae (2011 Nobel Prize), revealing that the universe\'s expansion is speeding up rather than slowing down.',
    sourceName: 'NASA Dark Energy', sourceUrl: 'https://science.nasa.gov/dark-energy/'
  },
  {
    id: 'observable_universe', set: 'horizon', act: 5, unlockMass: '7.5e22', photoKey: 'cosmic_web', audioKey: 'observable_universe',
    name: 'The Observable Universe', category: 'Cosmological Horizon', distance: '93 billion ly diameter',
    fact: 'Roughly 2 trillion galaxies containing ~7.5 × 10^22 Solar Masses of ordinary baryonic matter—everything whose light has had 13.8 billion years to reach us.',
    history: 'Collecting every star, nebula, and black hole across this horizon completes Universe #1 and unlocks The Big Bang into Infinite Mode.',
    sourceName: 'Observable Universe (Planck/Wiki)', sourceUrl: 'https://en.wikipedia.org/wiki/Observable_universe'
  }
];

export const PLANET_IMAGES = {
  earth: 'assets/planets/earth.png',
  moon: 'assets/planets/moon.png',
  venus: 'assets/planets/venus.png',
  mercury: 'assets/planets/mercury.png',
  sun: 'assets/planets/sun.png'
};
