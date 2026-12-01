// Lanternwood — every tuning number and colour in one place.
//
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// fit the window, so no rule below depends on the screen size. A full day is
// DAY_SECONDS of daylight, DUSK_SECONDS of fading light, then NIGHT_SECONDS
// of dark, and the next dawn begins day N+1. Gathering feeds crafting, and
// crafting answers the night: torches widen the keeper's own light, campfires
// hold a circle of safe ground, walls stand between the keeper and the wisps.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const DAY = {
  /** Seconds of full daylight before the light starts to fade. */
  daySeconds: 55,
  /** Seconds of dusk between daylight and full night. */
  duskSeconds: 10,
  /** Seconds of full night before the next dawn. */
  nightSeconds: 25,
};

export const KEEPER = {
  radius: 16,
  speed: 240,
  /** How far the keeper can reach to gather or build, in pixels. */
  reach: 78,
  /** Seconds of invulnerability after a wisp touches the keeper. */
  invulnerable: 1.2,
  /** Seconds between one gather and the next. */
  gatherCooldown: 0.35,
  /** Light radius around the keeper by day is the whole field; at night this is the base. */
  nightLight: 130,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  /** Hunger lost per second in daylight. */
  hungerDay: 1.1,
  /** Hunger lost per second at night. */
  hungerNight: 1.6,
  /** Health lost per second once hunger has reached zero. */
  starveRate: 4,
  /** Hunger a single berry restores. */
  berryFood: 35,
  /** Health a wisp's touch takes. */
  wispDamage: 10,
};

export const GATHER = {
  /** Wood a tree gives when chopped. */
  woodPerTree: 2,
  /** Stone a rock gives when mined. */
  stonePerRock: 2,
  /** Berries a bush gives when picked. */
  berriesPerBush: 3,
};

export const CRAFT = {
  /** Wood a torch costs; a torch widens the keeper's night light. */
  torchWood: 2,
  /** Extra night-light radius one torch adds. */
  torchLight: 70,
  /** What a campfire costs; a fire holds a circle of safe ground. */
  fireWood: 4,
  fireStone: 2,
  /** Radius of a campfire's light at night. */
  fireLight: 230,
  /** How close a wisp may come to a burning fire. */
  fireRepel: 175,
  /** Wood a wall segment costs. */
  wallWood: 3,
  /** Hits a wall takes before it breaks. */
  wallHits: 3,
};

/** How many of each resource the wood holds at dawn, and how many wisps the night brings. */
export const WORLD = {
  trees: 14,
  rocks: 9,
  bushes: 8,
  /** Wisps on the first night; each later night adds this many. */
  wispsFirstNight: 3,
  wispsPerNight: 2,
  /** Most wisps that may hunt at once. */
  wispsMax: 14,
  /** How fast a wisp drifts toward the keeper. */
  wispSpeed: 58,
  /** How much faster wisps get with each passing night. */
  wispSpeedPerNight: 6,
};

/** Points: gathering and crafting pay a little, each dawn survived pays a lot. */
export const SCORE = {
  gather: 10,
  craft: 25,
  dawn: 100,
};

/** How many things of each kind the pools can hold at once; allocated once, at boot. */
export const POOL = { resources: 40, wisps: 16, walls: 12, fires: 3, floats: 24 };

export const PALETTE = {
  backdrop: '#0d1210',
  grassDay: '#5d8a4a',
  grassNight: '#1d2f22',
  grassDusk: '#4a6b3e',
  dirt: '#6b543a',
  pond: '#3f7d8c',
  pondNight: '#1d4250',
  treeTrunk: '#5a3d24',
  treeLeafDay: '#2f6b2a',
  treeLeafNight: '#16301c',
  rockDay: '#8a8f96',
  rockNight: '#3c4148',
  berryBush: '#2c5a26',
  berry: '#d94f6b',
  keeperCloak: '#e8b23a',
  keeperHood: '#7a4a1f',
  lanternGlow: '#ffd97a',
  fireCore: '#ffcf4d',
  fireEdge: '#e86a1f',
  wispBody: '#bfe9ff',
  wispEye: '#0b1c2c',
  wallWood: '#8a5f33',
  panel: '#141a16ee',
  text: '#f2efe4',
  muted: '#a8b09a',
  danger: '#e5534b',
  hunger: '#e8a13a',
  health: '#5ec96a',
  barBack: '#00000088',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lanternwood.best';
