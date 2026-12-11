export type AnimalKind = 'ayam' | 'bebek' | 'sapi';

export type GoodId =
  | 'telur'
  | 'telur_bebek'
  | 'susu'
  | 'telur_asin'
  | 'tepung_telur'
  | 'martabak'
  | 'mentega'
  | 'keju'
  | 'musang_kurung';

export type ProcessorId = 'pengasin' | 'adonan' | 'martabak_house' | 'pemisah_susu' | 'pabrik_keju';

export type UpgradeId = 'sumur' | 'gudang' | 'kendaraan' | 'kucing' | 'anjing' | 'pabrik';

export type PestKind = 'musang' | 'babi';

export type Medal = 'gold' | 'silver' | 'bronze';

export interface GrassPatch {
  id: number;
  x: number; // 0..100 dalam arena padang rumput
  y: number; // 0..100
  amount: number; // 0..1 (1 = rimbun penuh)
}

export interface Animal {
  id: number;
  kind: AnimalKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hunger: number; // 0..100 (makan saat < 65, mati saat <= 0)
  produceTimer: number; // hitung mundur detik menuju panen
  eating: boolean;
  facing: 1 | -1;
  targetGrassId: number | null;
}

export interface DropItem {
  id: number;
  good: GoodId;
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export interface Pest {
  id: number;
  kind: PestKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tapsNeeded: number;
  tapsDone: number;
  caged: boolean;
  cageTimer: number; // detik sebelum lepas dari kerangkeng bila tidak dipungut
  facing: 1 | -1;
}

export interface HelperPet {
  id: number;
  kind: 'kucing' | 'anjing';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  cooldown: number;
}

export interface ProcessorState {
  id: ProcessorId;
  built: boolean;
  queue: number; // jumlah bahan yang sedang menunggu/diproses
  progress: number; // 0..duration
  duration: number;
  outputReady: number; // hasil jadi menunggu diambil
}

export interface TruckState {
  status: 'idle' | 'going' | 'returning';
  progress: number; // 0..1
  tripDuration: number; // detik satu arah
  cargoValue: number;
  cargoCount: number;
}

export interface FloatNotice {
  id: number;
  text: string;
  x: number;
  y: number;
  age: number;
  color: string;
}

export interface WaterSplash {
  id: number;
  x: number;
  y: number;
  age: number;
}

export interface FlyingGood {
  id: number;
  good: GoodId;
  fromX: number;
  fromY: number;
  age: number;
}

export interface LevelGoal {
  kind: 'good' | 'animal' | 'coins';
  good?: GoodId;
  animal?: AnimalKind;
  target: number;
}

export interface PestWave {
  atSec: number;
  kind: PestKind;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  startCoins: number;
  startAnimals: AnimalKind[];
  unlockedProcessors: ProcessorId[];
  unlockedAnimals: AnimalKind[];
  goals: LevelGoal[];
  goldSec: number;
  silverSec: number;
  starsGold: number;
  starsSilver: number;
  starsBronze: number;
  pests: PestWave[];
  tip?: string;
}

export type UpgradesState = Record<UpgradeId, number>;

export interface FarmState {
  levelId: number;
  elapsed: number;
  coins: number;
  water: number;
  maxWater: number;
  wellRefillCost: number;
  wellAutoRate: number;
  warehouseCap: number;
  warehouse: Partial<Record<GoodId, number>>;
  collectedTotals: Partial<Record<GoodId, number>>;
  grass: GrassPatch[];
  animals: Animal[];
  drops: DropItem[];
  pests: Pest[];
  helpers: HelperPet[];
  processors: Record<ProcessorId, ProcessorState>;
  truck: TruckState;
  truckCapacity: number;
  notices: FloatNotice[];
  splashes: WaterSplash[];
  flyers: FlyingGood[];
  wellAnim: number;
  coinBurst: number;
  pestBanner: { kind: PestKind; timer: number } | null;
  status: 'playing' | 'won' | 'lost';
  medal: Medal | null;
  starsEarned: number;
  pestsCaught: number;
  coinsEarned: number;
  nextId: number;
  triggeredWaves: number[];
  rng: number;
  upgrades: UpgradesState;
}

export interface LevelRecord {
  medal: Medal;
  bestSec: number;
}

export interface TernakSave {
  v: 1;
  highestUnlocked: number;
  stars: number;
  totalStarsEarned: number;
  records: Record<number, LevelRecord>;
  upgrades: UpgradesState;
  muted: boolean;
  stats: {
    levelsCleared: number;
    totalCoinsEarned: number;
    pestsCaught: number;
  };
}
