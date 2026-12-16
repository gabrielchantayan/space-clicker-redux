export const phases = ['Backyard', 'Industry', 'Exploration', 'Colonization']
export const gates = ['industry', 'travel', 'settlement']

// Stock limits apply to physical goods only. A missing limit means unbounded.
export const resources = {
  ambition: ['Ambition', 0, 'Stare at sky'], dolans: ['Dolans', 0, 'Work'],
  scrap: ['Scrap', 0, 'Collect scrap', 200], bottles: ['Bottles', 0, 'Find bottles', 200],
  xp: ['Experience', 0], copper: ['Copper', 0, null, 100], circuits: ['Electronics', 0, null, 100],
  metal: ['Metal', 1, null, 1500], oil: ['Oil', 1, 'Extract oil', 1500],
  fuel: ['Fuel', 1, null, 1500], data: ['Data', 1], ship: ['Ships', 2, null, 20],
  minerals: ['Exotics', 2, null, 10000], dna: ['DNA fragments', 2],
  food: ['Food', 3, null, 10000], water: ['Water', 3, null, 10000], biomass: ['Biomass', 3, null, 10000],
}
export const resourceKeys = Object.keys(resources)
export const milestones = [10, 25, 50, 100, 200, 300, 500, 1000]

function rocket(name, icon, phase, cost, output, requires) {
  return { name, icon, phase, cost, output, requires }
}
export const rockets = {
  sling: rocket('Slingshot', 'slingshot', 0, { ambition: 10 }, { ambition: 0.2 }),
  bottle: rocket('Bottle Rocket', 'bottleRocket', 0, { bottles: 2, scrap: 3 }, { xp: 0.25, dolans: 0.15 }),
  pvc: rocket('PVC Rocket', 'pvc', 0, { scrap: 8, xp: 10 }, { dolans: 2, xp: 0.45 }),
  air: rocket('Compressed Air Rocket', 'air', 0, { dolans: 250, xp: 100 }, { ambition: 3, dolans: 4 }, 'better'),
  sim: rocket('Rocket Simulator 1999', 'sim', 0, { dolans: 800, ambition: 400 }, { xp: 12, ambition: 5 }, 'better'),
  sim2: rocket('Rocket Simulator 2000', 'sim', 0, { ambition: 2200, xp: 4500 }, { dolans: 15, xp: 18 }, 'calculus'),
  balloon: rocket('Weather Balloon', 'air', 1, { ambition: 15000, scrap: 50 }, { data: 4 }),
  spupnik: rocket('Спупник-1', 'satellite', 1, { metal: 350, xp: 30000 }, { data: 12 }),
  moon: rocket('Լուսին-4', 'probe', 1, { data: 2500, fuel: 800 }, { data: 20, metal: 3 }),
  apollo: rocket('A Paul-O', 'rocket', 1, { data: 50000, metal: 3500 }, { dolans: 2500, data: 65 }),
  boogaloo: rocket('A Paul-O 2 Electric Boogaloo', 'rocket', 1, { data: 350000, fuel: 8000 }, { data: 220 }),
  reusable: rocket('Reusable Booster', 'pvc', 1, { data: 50000, dolans: 3e6 }, { metal: 12, fuel: 12 }),
  freighter: rocket('Orbital Freighter', 'ship', 1, { data: 4e6, metal: 25000 }, { data: 1000 }),
  lander: rocket('Lunar Lander', 'probe', 2, { minerals: 50, fuel: 10000 }, { data: 2200 }),
  harvester: rocket('Asteroid Harvester', 'satellite', 2, { minerals: 75, data: 1e6 }, { minerals: 0.65 }),
  cruiser: rocket('Interplanetary Cruiser', 'ship', 2, { minerals: 2500, fuel: 30000 }, { minerals: 2, data: 5500 }),
  generation: rocket('Generation Ship', 'ship', 2, { minerals: 25000, dna: 50 }, { dna: 0.2, data: 20000 }),
  neumann: rocket('Von Neumann Probe', 'probe', 2, { minerals: 100000, data: 3e9 }, { minerals: 9, data: 45000 }),
  seed: rocket('Seedship', 'ship', 3, { minerals: 5e5, biomass: 1000 }, { water: 30, dna: 2 }),
  terra: rocket('Terraforming Array', 'satellite', 3, { biomass: 1e4, dna: 2000 }, { minerals: 200, biomass: 20 }),
  ark: rocket('Biosphere Ark', 'colony', 3, { dna: 1e5, biomass: 1e5 }, { dna: 100, biomass: 50 }),
  living: rocket('Living Starship', 'rocket', 3, { biomass: 1e6, dna: 5e6 }, { dna: 2000, minerals: 1e5 }),
}

// Each construction expands one capacity, adds output, or improves a rate.
export const buildings = {
  garage: { name: 'Garage', icon: 'garage', phase: 0, cost: { dolans: 60, scrap: 20 }, capacity: 5 },
  shed: { name: 'Storage Shed', icon: 'crate', phase: 0, cost: { dolans: 25 }, storage: { scrap: 500, bottles: 500, copper: 100, circuits: 100 } },
  telescope: { name: 'Telescope', icon: 'telescope', phase: 0, cost: { dolans: 150, scrap: 50 }, output: { ambition: 2 } },
  library: { name: 'Library', icon: 'book', phase: 0, requires: 'libraryCard', cost: { dolans: 160, scrap: 20 }, output: { xp: 1 } },
  clubhouse: { name: 'Clubhouse', icon: 'worker', phase: 0, requires: 'rocketClub', cost: { xp: 1200, ambition: 400 }, capacity: 10 },
  scrapyard: { name: 'Scrapyard', icon: 'scrap', phase: 0, requires: 'junkDealers', cost: { dolans: 600, copper: 5 }, output: { scrap: 0.8 } },
  kiosk: { name: 'Bottle Return', icon: 'bottles', phase: 0, requires: 'deposits', cost: { dolans: 750, circuits: 3 }, output: { bottles: 0.8 } },
  plant: { name: 'Processing Plant', icon: 'factory', phase: 1, cost: { dolans: 5000, xp: 1000 }, capacity: 25 },
  tanks: { name: 'Industrial Depot', icon: 'crate', phase: 1, cost: { dolans: 8000 }, storage: { metal: 10000, oil: 10000, fuel: 10000 } },
  mine: { name: 'Iron Mine', icon: 'metal', phase: 1, cost: { dolans: 10000, xp: 2500 }, output: { metal: 0.5 } },
  well: { name: 'Oil Well', icon: 'oil', phase: 1, cost: { dolans: 10000, xp: 2500 }, output: { oil: 1 } },
  observatory: { name: 'Observatory', icon: 'telescope', phase: 1, cost: { dolans: 1e5, metal: 400 }, output: { ambition: 200, data: 2 } },
  school: { name: 'Flight School', icon: 'sim', phase: 1, requires: 'flightTraining', cost: { dolans: 4e5, metal: 250 }, output: { xp: 250 } },
  station: { name: 'Tracking Station', icon: 'probe', phase: 1, requires: 'telemetry', cost: { xp: 2e5, circuits: 5 }, output: { data: 16 } },
  foundry: { name: 'Electric Foundry', icon: 'factory', phase: 1, requires: 'arcFurnace', cost: { dolans: 2e5, copper: 25 }, output: { metal: 4 } },
  synthesizer: { name: 'Fuel Synthesizer', icon: 'fuel', phase: 1, requires: 'synthetics', cost: { metal: 3500, data: 1e5 }, output: { fuel: 3 } },
  hangar: { name: 'Orbital Hangar', icon: 'garage', phase: 2, cost: { data: 5e6 }, storage: { ship: 100, minerals: 1e6 } },
  dock: { name: 'Dry Dock', icon: 'ship', phase: 2, cost: { dolans: 2e7, metal: 10000 }, output: { ship: 0.01 } },
  rig: { name: 'Orbital Mining Rig', icon: 'factory', phase: 2, requires: 'prospecting', cost: { ship: 40, xp: 2e8 }, output: { minerals: 0.8 } },
  archive: { name: 'Specimen Bank', icon: 'dna', phase: 2, requires: 'xenobiology', cost: { ship: 20, data: 5e8 }, output: { dna: 0.1 } },
  slipway: { name: 'Orbital Slipway', icon: 'ship', phase: 2, requires: 'fabrication', cost: { minerals: 4000, metal: 4e4 }, output: { ship: 0.035 } },
  detector: { name: 'Neutrino Detector', icon: 'probe', phase: 2, requires: 'neutrinos', cost: { minerals: 5e4, ship: 15 }, output: { data: 18000 } },
  vault: { name: 'Cryovault', icon: 'crate', phase: 3, cost: { minerals: 10000 }, storage: { food: 1e6, water: 1e6, biomass: 1e6 } },
  habitat: { name: 'Habitat', icon: 'colony', phase: 3, cost: { minerals: 20000 }, land: 2, housing: 50 },
  farm: { name: 'Vertical Farm', icon: 'food', phase: 3, cost: { dolans: 1e7 }, land: 1, output: { food: 5 } },
  pump: { name: 'Water Pump', icon: 'water', phase: 3, cost: { metal: 10000 }, land: 1, output: { water: 5 } },
  lab: { name: 'Genome Lab', icon: 'lab', phase: 3, cost: { biomass: 5000 }, land: 3, output: { dna: 1 } },
  greenhouse: { name: 'Greenhouse', icon: 'food', phase: 3, requires: 'aquaponics', cost: { minerals: 5e4, metal: 2e4 }, land: 1, output: { food: 20, water: 20 } },
  bioreactor: { name: 'Orbital Bioreactor', icon: 'lab', phase: 3, requires: 'cultures', cost: { ship: 100, data: 2e9 }, output: { biomass: 25 } },
  arcology: { name: 'Arcology', icon: 'colony', phase: 3, requires: 'urbanism', cost: { minerals: 2e5, biomass: 20000 }, land: 3, housing: 300 },
  estuary: { name: 'Artificial Estuary', icon: 'water', phase: 3, requires: 'mariculture', cost: { biomass: 50000, ship: 25 }, land: 2, output: { water: 65, food: 65 } },
}

export const salvage = {
  scrap: { component: 'copper', amount: 25 },
  bottles: { component: 'circuits', amount: 40 },
}

// Levels add percentage points to one another, then multiply research bonuses.
export const workshop = {
  coils: { name: 'Induction Coils', icon: 'copper', phase: 0, cost: { copper: 4 }, boost: { ambition: 5 } },
  logger: { name: 'Flight Recorder', icon: 'circuits', phase: 0, cost: { circuits: 3 }, boost: { xp: 5 } },
  drives: { name: 'Servo Motors', icon: 'factory', phase: 1, cost: { copper: 75, circuits: 15 }, boost: { metal: 10, fuel: 10 } },
  relays: { name: 'Signal Relays', icon: 'probe', phase: 1, cost: { copper: 20, circuits: 80 }, boost: { data: 5 } },
  catapult: { name: 'Magnetic Launch Rail', icon: 'ship', phase: 2, cost: { copper: 500, circuits: 125 }, boost: { ship: 10 } },
  spectrometer: { name: 'Ore Spectrometer', icon: 'minerals', phase: 2, cost: { copper: 125, circuits: 500 }, boost: { minerals: 5 } },
  incubator: { name: 'Heated Culture Tanks', icon: 'biomass', phase: 3, cost: { copper: 2000, circuits: 500 }, boost: { biomass: 10 } },
  splicer: { name: 'Gene Splicer', icon: 'dna', phase: 3, cost: { copper: 500, circuits: 2000 }, boost: { dna: 5 } },
}
export const markets = { rockets, buildings, workshop }

function job(name, phase, key, rate, input) {
  return { name, phase, key, rate, input }
}
export const jobs = {
  dreamers: job('Dreamers', 0, 'ambition', 0.5),
  tinkerers: job('Tinkerers', 0, 'xp', 0.25),
  scavengers: job('Scavengers', 0, 'scrap', 1),
  collectors: job('Collectors', 0, 'bottles', 1),
  sellers: job('Kit sellers', 0, 'dolans', 4, { scrap: 1, bottles: 1 }),
  smelters: job('Smelters', 1, 'metal', 1, { scrap: 2 }),
  drillers: job('Drillers', 1, 'oil', 2),
  refiners: job('Refiners', 1, 'fuel', 1, { oil: 2 }),
  scientists: job('Scientists', 1, 'data', 2),
  analysts: job('Prospectors', 2, 'minerals', 0.01),
  biologists: job('Biologists', 3, 'biomass', 1, { food: 2, water: 2 }),
  geneticists: job('Geneticists', 3, 'dna', 0.05),
}
export const careers = [
  ['Lawn Mowing', 1, {}], ['McDoodles', 3, { xp: 10 }], ['StoopBucks', 10, { xp: 100, ambition: 150 }],
  ['Macrohard Internship', 50, { xp: 1500, ambition: 700 }], ['Engineering Intern', 200, { xp: 1e4, ambition: 5000 }],
  ['Aerospace Engineer', 1500, { xp: 2e5, data: 5000 }], ['Government Contractor', 1e4, { data: 5e5, dolans: 1e6 }],
  ['Space Agency Director', 1e5, { data: 2e8, minerals: 2500 }], ['Interplanetary Industrialist', 1e7, { biomass: 5000, dna: 5000 }],
]

function upgrade(name, icon, phase, cost, mult, requires, effect) {
  return { name, icon, phase, cost, mult, requires, effect }
}
export const upgrades = {
  bed: upgrade('A New Bed', 'bed', 0, { dolans: 40 }, { ambition: 2 }),
  notes: upgrade('A Pen and Notebook', 'book', 0, { dolans: 60, ambition: 25 }, { xp: 2 }),
  libraryCard: upgrade('Library Card', 'book', 0, { dolans: 100, ambition: 45 }, null, 'notes'),
  algebra: upgrade('Learn Algebra', 'book', 0, { xp: 80 }, { dolans: 2 }),
  recycling: upgrade('Neighborhood Recycling', 'scrap', 0, { copper: 4, dolans: 150 }, { scrap: 5, bottles: 5 }),
  geometry: upgrade('Learn Geometry', 'book', 0, { xp: 300, dolans: 400 }, { xp: 2 }, 'algebra'),
  studyGroup: upgrade('Study Group', 'worker', 0, { dolans: 8000, ambition: 800 }, { xp: 2 }, 'libraryCard'),
  better: upgrade('Better Rockets', 'rocket', 0, { xp: 1200, ambition: 500, dolans: 1100 }, null, 'geometry', 'Unlock air rockets and Rocket Simulator 1999'),
  rocketClub: upgrade('Model Rocket Club', 'rocket', 0, { xp: 6000, ambition: 500 }, null, 'better'),
  calculus: upgrade('Learn Calculus', 'book', 0, { xp: 24000, ambition: 11000, dolans: 20000 }, { ambition: 2 }, 'better', 'Unlock Rocket Simulator 2000'),
  royalties: upgrade('Kit Royalties', 'dolans', 0, { xp: 75000, dolans: 15000 }, { dolans: 2 }, 'calculus'),
  charts: upgrade('Star Charts', 'telescope', 0, { ambition: 35, dolans: 20 }, null, null, '×2 Ambition per click'),
  overtime: upgrade('Weekend Shifts', 'worker', 0, { dolans: 80, xp: 25 }, null, 'algebra', '×2 Dolans per Work click'),
  magnet: upgrade('Salvage Magnet', 'scrap', 0, { scrap: 50, copper: 2 }, null, null, '×2 Scrap and Bottles per click'),
  junkDealers: upgrade('Scrap Contracts', 'factory', 0, { dolans: 450, xp: 160 }, null, 'magnet'),
  deposits: upgrade('Bottle Deposits', 'bottles', 0, { bottles: 90, dolans: 350 }, null, 'magnet'),
  optics: upgrade('Mirror Grinding', 'telescope', 0, { xp: 2500, copper: 20 }, { ambition: 1.2 }, 'charts'),
  tutoring: upgrade('Peer Tutoring', 'book', 0, { xp: 5000, dolans: 2500 }, { xp: 1.15 }, 'studyGroup'),
  wholesale: upgrade('Wholesale Kits', 'crate', 0, { xp: 18000, bottles: 600, scrap: 600 }, { dolans: 1.2 }, 'rocketClub'),
  sorting: upgrade('Parts Sorting', 'circuits', 0, { dolans: 15000, circuits: 25 }, null, 'recycling', 'Workshop salvage costs 20% less Scrap and Bottles'),
  industry: upgrade('Even Better Rockets', 'rocket', 0, { dolans: 450000, xp: 2500000, ambition: 780000 }, null, 'calculus', 'Unlock industry'),
  subsidies: upgrade('Questionable Government Subsidies', 'dolans', 1, { data: 2500, circuits: 5 }, { dolans: 8 }),
  recyclingPlant: upgrade('Curbside Pickup', 'scrap', 1, { copper: 100, dolans: 150000 }, { scrap: 3, bottles: 3 }),
  flightTraining: upgrade('Pilot Training', 'sim', 1, { dolans: 1.2e6, data: 6000 }, { xp: 3 }),
  telemetry: upgrade('Radio Telemetry', 'probe', 1, { xp: 1e6, data: 3000 }, null),
  automation: upgrade('Industrial Automation', 'factory', 1, { data: 25000, metal: 2000 }, { metal: 5, oil: 5, fuel: 5 }),
  engineering: upgrade('Construction Engineering', 'factory', 1, { xp: 1e7, data: 1e7, metal: 50000 }, null, 'automation', '+20% construction speed · Kept on prestige'),
  nightOps: upgrade('Night Operations', 'bed', 1, { data: 2e6, xp: 5e6 }, null, 'automation', '65% production after an hour away'),
  autonomy: upgrade('Autonomous Operations', 'factory', 2, { data: 5e10, minerals: 2e6, ship: 100 }, null, 'nightOps', 'Full production while away'),
  comms: upgrade('Deep Space Network', 'satellite', 1, { data: 2e6, fuel: 10000 }, { data: 5 }),
  compression: upgrade('Signal Compression', 'data', 1, { xp: 5e7, data: 1e8 }, { data: 2 }, 'comms'),
  derricks: upgrade('Rotary Drilling', 'oil', 1, { metal: 500, oil: 750 }, { oil: 1.25 }),
  cracking: upgrade('Catalytic Cracking', 'fuel', 1, { oil: 4000, data: 12000 }, null, 'derricks', 'Refiners use 1 Oil/s instead of 2'),
  synthetics: upgrade('Synthetic Fuels', 'lab', 1, { metal: 8000, data: 3e5 }, null, 'cracking'),
  arcFurnace: upgrade('Arc Smelting', 'metal', 1, { data: 5000, copper: 50 }, null),
  alloys: upgrade('High-Strength Alloys', 'metal', 1, { metal: 15000, xp: 2e6 }, { metal: 1.2 }, 'arcFurnace'),
  combustion: upgrade('Staged Combustion', 'rocket', 1, { fuel: 30000, data: 3e6 }, { fuel: 1.2 }, 'synthetics'),
  radio: upgrade('Radio Interferometry', 'satellite', 1, { data: 8e5, circuits: 120 }, { data: 1.15 }, 'telemetry'),
  airMail: upgrade('Orbital Mail', 'dolans', 1, { data: 8e6, fuel: 25000 }, { dolans: 1.25 }, 'flightTraining'),
  guidance: upgrade('Inertial Guidance', 'sim', 1, { data: 4e7, xp: 5e6 }, { xp: 1.25 }, 'radio'),
  travel: upgrade('Interplanetary Travel', 'ship', 1, { data: 1e9, fuel: 60000, metal: 60000, dolans: 5e8 }, null, 'comms', 'Expeditions · +3 ships'),
  prospecting: upgrade('Orbital Prospecting', 'minerals', 2, { data: 5e7, xp: 5e8 }, null),
  modular: upgrade('Modular Hulls', 'ship', 2, { metal: 1e5, xp: 1e9 }, { ship: 3 }),
  xenobiology: upgrade('Xenobiology', 'dna', 2, { dna: 100, data: 5e8 }, null),
  extraction: upgrade('Autonomous Mining', 'minerals', 2, { minerals: 5e4, data: 1e9 }, { minerals: 5 }),
  drills: upgrade('Plasma Drills', 'metal', 2, { xp: 5e9, data: 2e10 }, { minerals: 2 }, 'extraction'),
  trajectories: upgrade('Gravity Assists', 'probe', 2, { data: 1e7, fuel: 15000 }, null, null, 'New expeditions take 20% less time'),
  cores: upgrade('Core Sampling', 'minerals', 2, { minerals: 75, data: 2e7 }, null, 'trajectories', '+50% expedition Exotics'),
  sterile: upgrade('Sterile Sample Tubes', 'lab', 2, { dna: 10, minerals: 1200 }, null, 'cores', '×2 expedition DNA'),
  fabrication: upgrade('Vacuum Welding', 'ship', 2, { metal: 50000, data: 2e8 }, null),
  scaffolds: upgrade('Modular Scaffolds', 'garage', 2, { ship: 25, xp: 2e8 }, { ship: 1.25 }, 'fabrication'),
  neutrinos: upgrade('Neutrino Astronomy', 'telescope', 2, { data: 8e8, minerals: 15000 }, null, 'prospecting'),
  parallax: upgrade('Stellar Parallax', 'data', 2, { data: 5e9, ship: 60 }, { data: 1.25 }, 'neutrinos'),
  cryonics: upgrade('Cryopreservation', 'dna', 2, { dna: 500, data: 5e9 }, { dna: 1.25 }, 'xenobiology'),
  leaching: upgrade('Asteroid Leaching', 'minerals', 2, { minerals: 1e6, fuel: 1e5 }, { minerals: 1.2 }, 'drills'),
  settlement: upgrade('Extrasolar Settlement', 'colony', 2, { data: 1e11, minerals: 1.6e7, dna: 5000 }, null, 'extraction', 'Promote outposts to colonies · Unlock trade routes · +1 Garden World'),
  aquaponics: upgrade('Aquaponics', 'water', 3, { minerals: 1e5, data: 1e9 }, null),
  recyclingLoop: upgrade('Closed Ecosystem', 'food', 3, { biomass: 1e4, dna: 2000 }, { food: 3, water: 3 }, 'aquaponics'),
  cultures: upgrade('Tissue Culture', 'biomass', 3, { dna: 5000, xp: 4e9 }, { biomass: 2 }),
  sequencing: upgrade('Parallel Sequencing', 'dna', 3, { biomass: 2e5, data: 2.5e10 }, { dna: 2 }, 'cultures'),
  filtration: upgrade('Greywater Recovery', 'water', 3, { water: 2000, metal: 3e4 }, null, null, 'Population growth uses 10 Water instead of 20'),
  urbanism: upgrade('Vertical Urbanism', 'colony', 3, { minerals: 350000, biomass: 5000 }, null, 'filtration'),
  mariculture: upgrade('Mariculture', 'food', 3, { food: 30000, water: 30000, dna: 4000 }, null, 'aquaponics'),
  desalination: upgrade('Solar Desalination', 'water', 3, { minerals: 2e6, data: 5e10 }, { water: 1.5 }, 'filtration'),
  pollination: upgrade('Drone Pollination', 'food', 3, { food: 1e5, circuits: 1000 }, { food: 1.5 }, 'mariculture'),
  fermentation: upgrade('Precision Fermentation', 'biomass', 3, { biomass: 75000, dna: 30000 }, { biomass: 1.25 }, 'cultures'),
  epigenetics: upgrade('Epigenetics', 'dna', 3, { biomass: 5e5, dna: 5e5 }, { dna: 1.25 }, 'sequencing'),
  biohulls: upgrade('Organic Hulls', 'ship', 3, { biomass: 8e5, ship: 500 }, { ship: 1.5 }, 'fermentation'),
  neural: upgrade('Neural Archives', 'data', 3, { dna: 1e7, data: 2e12 }, { data: 1.25 }, 'epigenetics'),
}
export const evolution = {
  skin: upgrade('Photosynthetic Skin', 'food', 3, { dna: 250 }, null, null, 'Halve food costs for growth and biologists'),
  radiation: upgrade('Radiation Resistance', 'land', 3, { dna: 1000, biomass: 100 }, null, null, 'Double habitable land'),
  limbs: upgrade('Additional Limbs', 'worker', 3, { dna: 2000, biomass: 1000 }, null, null, '×10 worker output'),
  growth: upgrade('Accelerated Maturation', 'biomass', 3, { dna: 5000, biomass: 5000 }, null, 'skin', '×5 population growth per purchase'),
  silicon: upgrade('Silicon-Based Biology', 'metal', 3, { dna: 1e4, metal: 5e4 }, null, 'radiation', 'Biologists use metal instead of food and water'),
  hive: upgrade('Distributed Consciousness', 'circuits', 3, { dna: 5e4, biomass: 2e5 }, { data: 100, xp: 100 }, 'limbs'),
  liquid: upgrade('Amorphous Physiology', 'dna', 3, { biomass: 1e6, dna: 1e6 }, null, 'growth', 'Remove population housing limits'),
  beyond: upgrade('Abandon Biological Limitations', 'dna', 3, { dna: 1e8, data: 1e13 }, { dna: 1000, biomass: 1000 }, 'liquid'),
}
export const projects = {
  elevator: upgrade('Space Elevator', 'rocket', 1, { metal: 1e5, fuel: 1e5, dolans: 1e9 }, { metal: 25, fuel: 25 }),
  ring: upgrade('Orbital Habitat', 'colony', 2, { minerals: 1e6, ship: 100, data: 1e10 }, null, null, '+500 worker capacity and 100 land'),
  swarm: upgrade('Dyson Swarm', 'satellite', 3, { minerals: 1e8, ship: 500, dna: 5e7 }, { data: 1000, minerals: 100, dolans: 1000 }),
}
export const research = { ...upgrades, ...evolution, ...projects }
export const missions = {
  moon: { name: 'Lunar Survey', ships: 1, crew: 2, duration: 60, minerals: 100, dna: 2 },
  belt: { name: 'Asteroid Belt', ships: 3, crew: 5, duration: 300, minerals: 2000, dna: 20 },
  europa: { name: 'Europa Expedition', ships: 10, crew: 20, duration: 1800, minerals: 40000, dna: 200 },
}
export const worlds = {
  ocean: { name: 'Ocean World', icon: 'water', land: 20, output: { water: 10 } },
  garden: { name: 'Garden World', icon: 'food', land: 25, output: { food: 10 } },
  desert: { name: 'Desert World', icon: 'minerals', land: 40, output: { minerals: 100 } },
}
export const offers = [
  { cost: { scrap: 50 }, reward: { dolans: 200 } }, { cost: { bottles: 50 }, reward: { circuits: 5 } },
  { cost: { dolans: 200 }, reward: { copper: 10 } }, { cost: { copper: 5 }, reward: { xp: 1000 } },
  { cost: { dolans: 50000 }, reward: { fuel: 5000 }, phase: 1 }, { cost: { data: 1e6 }, reward: { minerals: 500 }, phase: 2 },
  { cost: { minerals: 1e5 }, reward: { dna: 2000 }, phase: 3 },
]
