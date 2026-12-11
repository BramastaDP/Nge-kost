import {
  ANIMALS, DEFAULT_UPGRADES, ENDLESS_LEVEL, factoryUpgradeCost, GOODS, levelById, PROCESSOR_ORDER, PROCESSORS, VIP_BUYERS,
} from './catalog';
import type {
  Animal, AnimalKind, FarmState, GameMode, GoodId, LevelDef, LevelGoal, Medal, Pest, PestKind, ProcessorId, ProcessorState, UpgradesState,
} from './types';

export interface SimEvent {
  kind:
    | 'water'
    | 'well'
    | 'collect'
    | 'combo'
    | 'coin'
    | 'buy'
    | 'sell'
    | 'ayam'
    | 'bebek'
    | 'sapi'
    | 'pest_alert'
    | 'cage_tap'
    | 'cage_lock'
    | 'process'
    | 'rain'
    | 'vip'
    | 'trophy'
    | 'win'
    | 'warn';
}

function nextRand(state: FarmState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 0xffffffff;
}

function pushNotice(state: FarmState, text: string, x: number, y: number, color = '#fffbeb'): void {
  state.notices.push({ id: state.nextId++, text, x, y, age: 0, color });
  if (state.notices.length > 20) state.notices.shift();
}

export function warehouseUsed(state: Pick<FarmState, 'warehouse'>): number {
  let total = 0;
  for (const [k, qty] of Object.entries(state.warehouse)) {
    if (!qty || qty <= 0) continue;
    total += qty * GOODS[k as GoodId].size;
  }
  return total;
}

export function goalProgress(state: FarmState, goal: LevelGoal): number {
  if (goal.kind === 'coins') return state.coins;
  if (goal.kind === 'animal' && goal.animal) {
    return state.animals.filter((a) => a.kind === goal.animal).length;
  }
  if (goal.kind === 'good' && goal.good) {
    return state.collectedTotals[goal.good] ?? 0;
  }
  return 0;
}

export function allGoalsMet(state: FarmState, level: LevelDef = levelById(state.levelId)): boolean {
  if (state.mode === 'endless' || level.goals.length === 0) return false;
  return level.goals.every((g) => goalProgress(state, g) >= g.target);
}

function makeAnimal(state: FarmState, kind: AnimalKind, x?: number, y?: number): Animal {
  const def = ANIMALS[kind];
  const ang = nextRand(state) * Math.PI * 2;
  return {
    id: state.nextId++,
    kind,
    x: x ?? 20 + nextRand(state) * 60,
    y: y ?? 22 + nextRand(state) * 56,
    vx: Math.cos(ang) * def.speed,
    vy: Math.sin(ang) * def.speed,
    hunger: 88,
    produceTimer: def.produceSec * (0.45 + nextRand(state) * 0.45),
    eating: false,
    facing: Math.cos(ang) >= 0 ? 1 : -1,
    targetGrassId: null,
  };
}

function initFarmState(levelId: number, mode: GameMode, upgrades: UpgradesState = DEFAULT_UPGRADES): FarmState {
  const lv = mode === 'endless' ? ENDLESS_LEVEL : levelById(levelId);
  const u: UpgradesState = { ...DEFAULT_UPGRADES, ...upgrades };
  const maxWater = u.sumur >= 4 ? 14 : 4 + u.sumur * 2;
  const wellRefillCost = Math.max(8, 22 - u.sumur * 4);
  const wellAutoRate = u.sumur >= 4 ? 0.55 : 0;
  const warehouseCap = [10, 16, 24, 36][u.gudang - 1] ?? 10;
  const truckCapacity = [6, 10, 15, 22][u.kendaraan - 1] ?? 6;
  const tripDuration = [6.5, 4.8, 3.6, 2.6][u.kendaraan - 1] ?? 6.5;
  const procSpeed = [1, 1.3, 1.65][u.pabrik - 1] ?? 1;

  const processors = {} as Record<ProcessorId, ProcessorState>;
  for (const pid of PROCESSOR_ORDER) {
    const def = PROCESSORS[pid];
    processors[pid] = {
      id: pid,
      built: false,
      level: 1,
      queue: 0,
      batch: 0,
      progress: 0,
      duration: Math.max(2.2, def.duration / procSpeed),
      outputReady: 0,
    };
  }

  const state: FarmState = {
    mode,
    levelId: lv.id,
    elapsed: 0,
    coins: lv.startCoins,
    score: 0,
    water: maxWater,
    maxWater,
    wellRefillCost,
    wellAutoRate,
    warehouseCap,
    warehouse: {},
    collectedTotals: {},
    grass: [],
    animals: [],
    drops: [],
    pests: [],
    helpers: [],
    processors,
    truck: { status: 'idle', progress: 0, tripDuration, cargoValue: 0, cargoCount: 0 },
    truckCapacity,
    notices: [],
    splashes: [],
    flyers: [],
    wellAnim: 0,
    coinBurst: 0,
    shakeTimer: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    rainTimer: 0,
    nextRainAt: mode === 'endless' ? 38 : lv.id >= 4 ? 46 : 9999,
    vipOrder: null,
    nextVipAt: mode === 'endless' ? 24 : lv.id >= 3 ? 30 : 9999,
    vipCompleted: 0,
    factoriesUpgraded: 0,
    animalsLost: 0,
    endlessWave: 0,
    nextEndlessPestAt: 22,
    pestBanner: null,
    status: 'playing',
    medal: null,
    starsEarned: 0,
    pestsCaught: 0,
    coinsEarned: 0,
    nextId: 1,
    triggeredWaves: [],
    rng: ((mode === 'endless' ? 9973 : levelId) * 2654435761 + 1337) >>> 0,
    upgrades: u,
  };

  for (let i = 0; i < 4; i++) {
    state.grass.push({
      id: state.nextId++,
      x: 24 + (i % 2) * 44 + (nextRand(state) - 0.5) * 14,
      y: 30 + Math.floor(i / 2) * 34 + (nextRand(state) - 0.5) * 10,
      amount: 1,
    });
  }

  for (const kind of lv.startAnimals) {
    state.animals.push(makeAnimal(state, kind));
  }

  for (let i = 0; i < u.kucing; i++) {
    state.helpers.push({
      id: state.nextId++,
      kind: 'kucing',
      x: 32 + i * 32,
      y: 72,
      vx: 0,
      vy: 0,
      facing: 1,
      cooldown: 0,
    });
  }
  for (let i = 0; i < u.anjing; i++) {
    state.helpers.push({
      id: state.nextId++,
      kind: 'anjing',
      x: 42 + i * 24,
      y: 26,
      vx: 0,
      vy: 0,
      facing: -1,
      cooldown: 0,
    });
  }

  return state;
}

export function createLevelState(levelId: number, upgrades: UpgradesState = DEFAULT_UPGRADES): FarmState {
  return initFarmState(levelId, 'campaign', upgrades);
}

export function createEndlessState(upgrades: UpgradesState = DEFAULT_UPGRADES): FarmState {
  return initFarmState(0, 'endless', upgrades);
}

export function waterAt(state: FarmState, x: number, y: number, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  if (state.water < 1) {
    pushNotice(state, 'Sumur kosong! Klik Sumur 🪣', x, y, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  const cx = Math.max(10, Math.min(90, x));
  const cy = Math.max(12, Math.min(88, y));
  state.water = Math.max(0, state.water - 1);
  const existing = state.grass.find((g) => Math.hypot(g.x - cx, g.y - cy) < 10);
  if (existing) {
    existing.amount = 1;
  } else {
    state.grass.push({ id: state.nextId++, x: cx, y: cy, amount: 1 });
    if (state.grass.length > 26) state.grass.shift();
  }
  state.splashes.push({ id: state.nextId++, x: cx, y: cy, age: 0 });
  if (state.splashes.length > 12) state.splashes.shift();
  pushNotice(state, '💧', cx, cy - 3, '#bae6fd');
  events?.push({ kind: 'water' });
  return true;
}

export function refillWell(state: FarmState, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  if (state.water >= state.maxWater - 0.1) return false;
  if (state.coins < state.wellRefillCost) {
    pushNotice(state, `Butuh ${state.wellRefillCost} koin!`, 50, 8, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  state.coins -= state.wellRefillCost;
  state.water = state.maxWater;
  state.wellAnim = 0.9;
  pushNotice(state, '🪣 Sumur Penuh!', 50, 10, '#7dd3fc');
  events?.push({ kind: 'well' });
  return true;
}

export function buyAnimal(state: FarmState, kind: AnimalKind, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  const lv = levelById(state.levelId);
  if (!lv.unlockedAnimals.includes(kind)) return false;
  const def = ANIMALS[kind];
  if (state.coins < def.cost) {
    pushNotice(state, `Butuh ${def.cost} koin!`, 50, 20, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  state.coins -= def.cost;
  const a = makeAnimal(state, kind, 35 + nextRand(state) * 30, 32 + nextRand(state) * 32);
  state.animals.push(a);
  pushNotice(state, `+1 ${def.icon}`, a.x, a.y - 6, '#fde68a');
  events?.push({ kind: 'buy' });
  events?.push({ kind });
  checkVictory(state, events);
  return true;
}

/** Jual ternak darurat (60% harga beli) saat butuh modal cepat atau menghemat rumput. */
export function sellAnimal(state: FarmState, animalId: number, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  const idx = state.animals.findIndex((a) => a.id === animalId);
  if (idx < 0) return false;
  const a = state.animals[idx]!;
  const refund = Math.round(ANIMALS[a.kind].cost * 0.6);
  state.animals.splice(idx, 1);
  state.coins += refund;
  state.coinsEarned += refund;
  state.score += Math.round(refund * 0.5);
  pushNotice(state, `💰 Jual +${refund}`, a.x, a.y - 5, '#fde047');
  events?.push({ kind: 'sell' });
  checkVictory(state, events);
  return true;
}

function addGoodToWarehouse(state: FarmState, good: GoodId, x: number, y: number, events?: SimEvent[], countCombo = false): boolean {
  const def = GOODS[good];
  if (warehouseUsed(state) + def.size > state.warehouseCap) {
    pushNotice(state, 'Gudang penuh! Jual dulu 🚚', x, y, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  state.warehouse[good] = (state.warehouse[good] ?? 0) + 1;
  state.collectedTotals[good] = (state.collectedTotals[good] ?? 0) + 1;
  state.score += Math.round(def.price * 0.6);
  state.flyers.push({ id: state.nextId++, good, fromX: x, fromY: y, age: 0 });
  if (state.flyers.length > 14) state.flyers.shift();

  if (countCombo) {
    state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
    state.comboTimer = 2.3;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    if (state.combo >= 2) {
      const bonus = Math.min(40, (state.combo - 1) * 5);
      state.coins += bonus;
      state.coinsEarned += bonus;
      state.score += bonus * 2;
      pushNotice(state, `⚡ KOMBO ×${state.combo}! +${bonus}`, x, y - 8, '#fde047');
      events?.push({ kind: 'combo' });
    } else {
      pushNotice(state, `${def.icon} +1`, x, y - 4, '#fef08a');
      events?.push({ kind: 'collect' });
    }
  } else {
    pushNotice(state, `${def.icon} +1`, x, y - 4, '#fef08a');
    events?.push({ kind: 'collect' });
  }
  checkVictory(state, events);
  return true;
}

export function collectDrop(state: FarmState, dropId: number, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  const idx = state.drops.findIndex((d) => d.id === dropId);
  if (idx < 0) return false;
  const drop = state.drops[idx]!;
  if (!addGoodToWarehouse(state, drop.good, drop.x, drop.y, events, true)) return false;
  state.drops.splice(idx, 1);
  return true;
}

export function tapPest(state: FarmState, pestId: number, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  const idx = state.pests.findIndex((p) => p.id === pestId);
  if (idx < 0) return false;
  const pest = state.pests[idx]!;
  if (pest.caged) {
    if (!addGoodToWarehouse(state, 'musang_kurung', pest.x, pest.y, events)) return false;
    state.pests.splice(idx, 1);
    state.pestsCaught += 1;
    state.score += 120;
    return true;
  }
  pest.tapsDone += 1;
  state.shakeTimer = Math.max(state.shakeTimer, 0.14);
  if (pest.tapsDone >= pest.tapsNeeded) {
    pest.caged = true;
    pest.cageTimer = 9;
    pest.vx = 0;
    pest.vy = 0;
    if (!pest.struck) {
      state.coins += 40;
      state.coinsEarned += 40;
      state.score += 90;
      pushNotice(state, '🪤 PAWANG! +40 · Tap simpan', pest.x, pest.y - 6, '#86efac');
    } else {
      pushNotice(state, '🪤 Terkurung! Tap simpan', pest.x, pest.y - 6, '#86efac');
    }
    events?.push({ kind: 'cage_lock' });
  } else {
    pushNotice(state, `🪤 ${pest.tapsDone}/${pest.tapsNeeded}`, pest.x, pest.y - 5, '#fed7aa');
    events?.push({ kind: 'cage_tap' });
  }
  return true;
}

/** Upgrade pabrik di dalam level (Lv 1 → Lv 2 → Lv 3) agar bisa mengolah 2–3 bahan sekaligus per siklus! */
export function upgradeProcessor(state: FarmState, procId: ProcessorId, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  const lv = levelById(state.levelId);
  if (!lv.unlockedProcessors.includes(procId)) return false;
  const proc = state.processors[procId];
  if (!proc.built || proc.level >= 3) return false;
  const nextLv = proc.level + 1;
  const cost = factoryUpgradeCost(procId, nextLv);
  const def = PROCESSORS[procId];
  const px = def.side === 'left' ? 12 : 88;
  const py = 26 + def.slot * 26;
  if (state.coins < cost) {
    pushNotice(state, `Upgrade Lv ${nextLv}: butuh ${cost}`, px, py, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  state.coins -= cost;
  proc.level = nextLv;
  const procSpeed = [1, 1.3, 1.65][state.upgrades.pabrik - 1] ?? 1;
  proc.duration = Math.max(2.0, def.duration / (procSpeed * (1 + (proc.level - 1) * 0.14)));
  state.factoriesUpgraded += 1;
  state.score += 100;
  pushNotice(state, `⬆️ ${def.shortName} Lv ${nextLv} (${nextLv}× olah!)`, px, py - 4, '#fde047');
  events?.push({ kind: 'buy' });
  return true;
}

export function interactProcessor(state: FarmState, procId: ProcessorId, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  const lv = levelById(state.levelId);
  if (!lv.unlockedProcessors.includes(procId)) return false;
  const def = PROCESSORS[procId];
  const proc = state.processors[procId];
  const px = def.side === 'left' ? 12 : 88;
  const py = 26 + def.slot * 26;

  // 1) Bangun pabrik bila belum dibangun
  if (!proc.built) {
    if (state.coins < def.cost) {
      pushNotice(state, `Butuh ${def.cost} koin`, px, py, '#fca5a5');
      events?.push({ kind: 'warn' });
      return false;
    }
    state.coins -= def.cost;
    proc.built = true;
    pushNotice(state, `🏗️ ${def.shortName} siap!`, px, py - 4, '#bbf7d0');
    events?.push({ kind: 'buy' });
    return true;
  }

  // 2) Ambil hasil jadi dulu bila ada
  if (proc.outputReady > 0) {
    let taken = 0;
    while (proc.outputReady > 0) {
      if (!addGoodToWarehouse(state, def.output, px, py, events)) break;
      proc.outputReady -= 1;
      taken += 1;
    }
    if (taken > 0) return true;
  }

  // 3) Masukkan bahan dari gudang ke antrean mesin (sebanyak kapasitas batch pabrik jika tersedia!)
  const maxQueue = (state.upgrades.pabrik + 1) * proc.level;
  const room = maxQueue - proc.queue;
  if (room <= 0) {
    pushNotice(state, 'Mesin penuh antrean', px, py, '#fde68a');
    return false;
  }
  const have = state.warehouse[def.input] ?? 0;
  if (have <= 0) {
    pushNotice(state, `Butuh ${GOODS[def.input].icon} ${GOODS[def.input].name}`, px, py, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  const load = Math.min(have, proc.level, room);
  const left = have - load;
  if (left <= 0) delete state.warehouse[def.input];
  else state.warehouse[def.input] = left;
  proc.queue += load;
  pushNotice(state, `⚙️ Olah ${load}× ${GOODS[def.output].icon}`, px, py - 3, '#bae6fd');
  events?.push({ kind: 'process' });
  return true;
}

/** Penuhi Pesanan Kilat (VIP Order) langsung dari stok gudang untuk bonus koin besar! */
export function fulfillVipOrder(state: FarmState, events?: SimEvent[]): boolean {
  if (state.status !== 'playing' || !state.vipOrder) return false;
  const ord = state.vipOrder;
  const have = state.warehouse[ord.good] ?? 0;
  if (have < ord.qty) {
    pushNotice(state, `Butuh ${ord.qty}× ${GOODS[ord.good].name}`, 50, 18, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  const left = have - ord.qty;
  if (left <= 0) delete state.warehouse[ord.good];
  else state.warehouse[ord.good] = left;
  state.coins += ord.reward;
  state.coinsEarned += ord.reward;
  state.score += ord.reward * 2;
  state.vipCompleted += 1;
  state.coinBurst = 1.1;
  pushNotice(state, `⚡ ${ord.buyer} puas! +${ord.reward} koin`, 50, 22, '#fde047');
  state.vipOrder = null;
  state.nextVipAt = state.elapsed + 36 + nextRand(state) * 16;
  events?.push({ kind: 'coin' });
  checkVictory(state, events);
  return true;
}

/** Kirim barang pilihan ke pasar dengan kendaraan (mengembalikan true bila berangkat). */
export function sendTruck(state: FarmState, cargo: Partial<Record<GoodId, number>>, events?: SimEvent[]): boolean {
  if (state.status !== 'playing') return false;
  if (state.truck.status !== 'idle') {
    pushNotice(state, 'Kendaraan sedang di jalan 🚚', 80, 90, '#fde68a');
    events?.push({ kind: 'warn' });
    return false;
  }
  let used = 0;
  let value = 0;
  let count = 0;
  const toDeduct: [GoodId, number][] = [];
  for (const [k, rawQty] of Object.entries(cargo)) {
    const id = k as GoodId;
    const qty = Math.min(Math.floor(rawQty ?? 0), state.warehouse[id] ?? 0);
    if (qty <= 0) continue;
    const def = GOODS[id];
    const maxFit = Math.floor((state.truckCapacity - used) / def.size);
    const take = Math.min(qty, maxFit);
    if (take <= 0) continue;
    used += take * def.size;
    value += take * def.price;
    count += take;
    toDeduct.push([id, take]);
  }
  if (count <= 0) {
    pushNotice(state, 'Gudang kosong!', 78, 90, '#fca5a5');
    events?.push({ kind: 'warn' });
    return false;
  }
  for (const [id, take] of toDeduct) {
    const left = (state.warehouse[id] ?? 0) - take;
    if (left <= 0) delete state.warehouse[id];
    else state.warehouse[id] = left;
  }
  state.truck.status = 'going';
  state.truck.progress = 0;
  state.truck.cargoValue = value;
  state.truck.cargoCount = count;
  pushNotice(state, `🚚 Kirim (${value} koin)`, 80, 88, '#fde047');
  events?.push({ kind: 'process' });
  return true;
}

/** Jual cepat: muat barang paling bernilai dari gudang ke kendaraan (1-tap!). */
export function sellAllWarehouse(state: FarmState, events?: SimEvent[]): boolean {
  const sorted = (Object.keys(state.warehouse) as GoodId[])
    .filter((k) => (state.warehouse[k] ?? 0) > 0)
    .sort((a, b) => GOODS[b].price / GOODS[b].size - GOODS[a].price / GOODS[a].size);
  const cargo: Partial<Record<GoodId, number>> = {};
  let rem = state.truckCapacity;
  for (const id of sorted) {
    const qty = state.warehouse[id] ?? 0;
    const fit = Math.min(qty, Math.floor(rem / GOODS[id].size));
    if (fit > 0) {
      cargo[id] = fit;
      rem -= fit * GOODS[id].size;
    }
  }
  return sendTruck(state, cargo, events);
}

function spawnPest(state: FarmState, kind: PestKind, events?: SimEvent[]): void {
  const ang = nextRand(state) * Math.PI * 2;
  const speed = kind === 'babi' ? 13 : 16;
  const p: Pest = {
    id: state.nextId++,
    kind,
    x: 20 + nextRand(state) * 60,
    y: 16 + nextRand(state) * 20,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    tapsNeeded: kind === 'babi' ? 6 : 4,
    tapsDone: 0,
    caged: false,
    cageTimer: 0,
    facing: Math.cos(ang) >= 0 ? 1 : -1,
    struck: false,
  };
  state.pests.push(p);
  state.pestBanner = { kind, timer: 3.2 };
  pushNotice(state, kind === 'babi' ? '🐗 Babi Hutan Masuk!' : '🦊 Awas Musang!', p.x, p.y - 4, '#fecaca');
  events?.push({ kind: 'pest_alert' });
}

function spawnVipOrder(state: FarmState, lv: LevelDef, events?: SimEvent[]): void {
  const candidates: GoodId[] = [];
  for (const ak of lv.unlockedAnimals) candidates.push(ANIMALS[ak].product);
  for (const pid of lv.unlockedProcessors) {
    if (state.processors[pid].built) candidates.push(PROCESSORS[pid].output);
  }
  if (candidates.length === 0) return;
  const good = candidates[Math.floor(nextRand(state) * candidates.length)]!;
  const def = GOODS[good];
  const qty = def.price >= 240 ? 1 : def.price >= 60 ? 2 : 3;
  const reward = Math.round(def.price * qty * 2.2);
  const buyer = VIP_BUYERS[Math.floor(nextRand(state) * VIP_BUYERS.length)]!;
  state.vipOrder = {
    id: state.nextId++,
    buyer,
    good,
    qty,
    reward,
    timeLeft: 28,
    maxTime: 28,
  };
  pushNotice(state, `⚡ Pesanan ${buyer}: ${qty}× ${def.icon}!`, 50, 16, '#fde047');
  events?.push({ kind: 'vip' });
}

function checkVictory(state: FarmState, events?: SimEvent[]): void {
  if (state.status !== 'playing' || state.mode === 'endless') return;
  const lv = levelById(state.levelId);
  if (!allGoalsMet(state, lv)) return;
  state.status = 'won';
  const medal: Medal = state.elapsed <= lv.goldSec ? 'gold' : state.elapsed <= lv.silverSec ? 'silver' : 'bronze';
  state.medal = medal;
  state.starsEarned = medal === 'gold' ? lv.starsGold : medal === 'silver' ? lv.starsSilver : lv.starsBronze;
  events?.push({ kind: 'win' });
}

/** Majukan simulasi 1 langkah waktu (`dt` detik, dibatasi <= 0.1 agar selalu stabil). */
export function stepFarm(state: FarmState, dtRaw: number, events?: SimEvent[]): void {
  if (state.status !== 'playing') return;
  const dt = Math.min(0.1, Math.max(0, dtRaw));
  if (dt === 0) return;

  const lv = levelById(state.levelId);
  state.elapsed += dt;
  if (state.mode === 'endless') state.score += dt * 3;

  // 1) Sumur auto-refill (Sumur Lv 4) & Hujan Berkah
  if (state.wellAutoRate > 0 && state.water < state.maxWater) {
    state.water = Math.min(state.maxWater, state.water + state.wellAutoRate * dt);
  }
  if (state.rainTimer > 0) {
    state.rainTimer = Math.max(0, state.rainTimer - dt);
    state.water = Math.min(state.maxWater, state.water + 1.4 * dt);
    if (nextRand(state) < dt * 0.85 && state.grass.length < 22) {
      const gx = 14 + nextRand(state) * 72;
      const gy = 16 + nextRand(state) * 68;
      state.grass.push({ id: state.nextId++, x: gx, y: gy, amount: 1 });
      state.splashes.push({ id: state.nextId++, x: gx, y: gy, age: 0 });
    }
  } else if (state.elapsed >= state.nextRainAt) {
    state.rainTimer = 8;
    state.nextRainAt = state.elapsed + 52 + nextRand(state) * 18;
    pushNotice(state, '🌧️ Hujan Berkah! Rumput & Sumur Terisi', 50, 14, '#7dd3fc');
    events?.push({ kind: 'rain' });
  }

  // 1b) Pesanan Kilat (VIP Order)
  if (state.vipOrder) {
    state.vipOrder.timeLeft -= dt;
    if (state.vipOrder.timeLeft <= 0) {
      pushNotice(state, `Pesanan ${state.vipOrder.buyer} habis waktu`, 50, 18, '#cbd5e1');
      state.vipOrder = null;
      state.nextVipAt = state.elapsed + 36 + nextRand(state) * 16;
    }
  } else if (state.elapsed >= state.nextVipAt) {
    spawnVipOrder(state, lv, events);
  }

  // 2) Gelombang hama sesuai jadwal level atau eskalasi Mode Endless
  if (state.mode === 'campaign') {
    lv.pests.forEach((wave, idx) => {
      if (state.elapsed >= wave.atSec && !state.triggeredWaves.includes(idx)) {
        state.triggeredWaves.push(idx);
        spawnPest(state, wave.kind, events);
      }
    });
  } else if (state.elapsed >= state.nextEndlessPestAt) {
    state.endlessWave += 1;
    const isBabi = state.endlessWave >= 3 && nextRand(state) < Math.min(0.65, 0.25 + state.endlessWave * 0.05);
    spawnPest(state, isBabi ? 'babi' : 'musang', events);
    if (state.endlessWave >= 6 && state.endlessWave % 3 === 0) {
      spawnPest(state, 'musang', events);
    }
    state.nextEndlessPestAt = state.elapsed + Math.max(11, 24 - state.endlessWave * 1.1);
  }

  // 3) Rumput sedikit melayu pelan sekali bila dibiarkan lama
  for (let i = state.grass.length - 1; i >= 0; i--) {
    const g = state.grass[i]!;
    g.amount -= dt * 0.008;
    if (g.amount <= 0.05) state.grass.splice(i, 1);
  }

  // 4) Perilaku Hewan Ternak (mencari rumput saat lapar, makan, menghasilkan panen)
  for (let i = state.animals.length - 1; i >= 0; i--) {
    const a = state.animals[i]!;
    const def = ANIMALS[a.kind];
    a.hunger -= def.hungerRate * dt;
    if (a.hunger <= 0) {
      pushNotice(state, `${def.icon} Kelaparan!`, a.x, a.y, '#fca5a5');
      state.animals.splice(i, 1);
      state.animalsLost += 1;
      continue;
    }

    a.eating = false;
    if (a.hunger < 68 && state.grass.length > 0) {
      let nearest = state.grass[0]!;
      let bestDist = Math.hypot(nearest.x - a.x, nearest.y - a.y);
      for (let k = 1; k < state.grass.length; k++) {
        const g = state.grass[k]!;
        const d = Math.hypot(g.x - a.x, g.y - a.y);
        if (d < bestDist) { bestDist = d; nearest = g; }
      }
      if (bestDist < 5.5) {
        a.eating = true;
        a.hunger = Math.min(100, a.hunger + 26 * dt);
        nearest.amount -= 0.24 * dt;
        if (nearest.amount <= 0.05) {
          const gi = state.grass.indexOf(nearest);
          if (gi >= 0) state.grass.splice(gi, 1);
        }
      } else {
        const dx = nearest.x - a.x;
        const dy = nearest.y - a.y;
        const inv = 1 / bestDist;
        a.vx = dx * inv * def.speed * 1.25;
        a.vy = dy * inv * def.speed * 1.25;
      }
    } else if (nextRand(state) < dt * 0.65) {
      const ang = nextRand(state) * Math.PI * 2;
      a.vx = Math.cos(ang) * def.speed;
      a.vy = Math.sin(ang) * def.speed;
    }

    if (!a.eating) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.x < 10) { a.x = 10; a.vx = Math.abs(a.vx); }
      if (a.x > 90) { a.x = 90; a.vx = -Math.abs(a.vx); }
      if (a.y < 14) { a.y = 14; a.vy = Math.abs(a.vy); }
      if (a.y > 86) { a.y = 86; a.vy = -Math.abs(a.vy); }
      if (Math.abs(a.vx) > 0.5) a.facing = a.vx >= 0 ? 1 : -1;
    }

    // Produksi (hanya bila cukup kenyang > 35)
    if (a.hunger > 35) {
      a.produceTimer -= dt;
      if (a.produceTimer <= 0) {
        a.produceTimer = def.produceSec;
        state.drops.push({
          id: state.nextId++,
          good: def.product,
          x: Math.max(10, Math.min(90, a.x + (nextRand(state) - 0.5) * 4)),
          y: Math.max(14, Math.min(86, a.y + 3)),
          age: 0,
          maxAge: 16,
        });
        if (nextRand(state) < 0.35) events?.push({ kind: a.kind });
      }
    }
  }

  // 5) Item Jatuh (hilang bila dibiarkan > 16 detik)
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i]!;
    d.age += dt;
    if (d.age >= d.maxAge) state.drops.splice(i, 1);
  }

  // 6) Hama (Musang & Babi Hutan)
  for (let i = state.pests.length - 1; i >= 0; i--) {
    const p = state.pests[i]!;
    if (p.caged) {
      p.cageTimer -= dt;
      if (p.cageTimer <= 0) {
        p.caged = false;
        p.tapsDone = 0;
        const ang = nextRand(state) * Math.PI * 2;
        p.vx = Math.cos(ang) * 14;
        p.vy = Math.sin(ang) * 14;
        pushNotice(state, 'Lepas lagi!', p.x, p.y - 5, '#fca5a5');
      }
      continue;
    }

    if (state.animals.length > 0) {
      let target = state.animals[0]!;
      let best = Math.hypot(target.x - p.x, target.y - p.y);
      for (let k = 1; k < state.animals.length; k++) {
        const a = state.animals[k]!;
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d < best) { best = d; target = a; }
      }
      if (best < 6.5) {
        const ai = state.animals.indexOf(target);
        if (ai >= 0) {
          p.struck = true;
          state.animalsLost += 1;
          state.shakeTimer = Math.max(state.shakeTimer, 0.28);
          pushNotice(state, `💥 ${ANIMALS[target.kind].icon} Terusir!`, target.x, target.y - 4, '#f87171');
          state.animals.splice(ai, 1);
          events?.push({ kind: 'warn' });
        }
      } else {
        const spd = p.kind === 'babi' ? 12.5 : 15.5;
        p.vx = ((target.x - p.x) / best) * spd;
        p.vy = ((target.y - p.y) / best) * spd;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 8) { p.x = 8; p.vx = Math.abs(p.vx); }
    if (p.x > 92) { p.x = 92; p.vx = -Math.abs(p.vx); }
    if (p.y < 12) { p.y = 12; p.vy = Math.abs(p.vy); }
    if (p.y > 88) { p.y = 88; p.vy = -Math.abs(p.vy); }
    if (Math.abs(p.vx) > 0.4) p.facing = p.vx >= 0 ? 1 : -1;
  }

  // 7) Hewan Pembantu: Kucing Oren & Anjing Penjaga
  for (const h of state.helpers) {
    h.cooldown = Math.max(0, h.cooldown - dt);
    if (h.kind === 'kucing') {
      const target = state.drops[0];
      if (target) {
        const dist = Math.hypot(target.x - h.x, target.y - h.y);
        if (dist < 5 && h.cooldown <= 0) {
          if (collectDrop(state, target.id, events)) h.cooldown = 0.45;
        } else if (dist > 0.5) {
          const spd = 24 + state.upgrades.kucing * 4;
          h.vx = ((target.x - h.x) / dist) * spd;
          h.vy = ((target.y - h.y) / dist) * spd;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.facing = h.vx >= 0 ? 1 : -1;
        }
      }
    } else if (h.kind === 'anjing') {
      const pest = state.pests.find((p) => !p.caged);
      if (pest) {
        const dist = Math.hypot(pest.x - h.x, pest.y - h.y);
        if (dist < 6.5 && h.cooldown <= 0) {
          tapPest(state, pest.id, events);
          h.cooldown = 0.85;
        } else if (dist > 0.5) {
          const spd = 25 + state.upgrades.anjing * 4;
          h.vx = ((pest.x - h.x) / dist) * spd;
          h.vy = ((pest.y - h.y) / dist) * spd;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.facing = h.vx >= 0 ? 1 : -1;
        }
      }
    }
  }

  // 8) Pabrik Pengolahan (mendukung batch multi-item sesuai level pabrik 1..3!)
  for (const pid of PROCESSOR_ORDER) {
    const proc = state.processors[pid];
    if (!proc.built) continue;
    if (proc.batch === 0 && proc.queue > 0) {
      proc.batch = Math.min(proc.level, proc.queue);
    }
    if (proc.batch <= 0) continue;
    proc.progress += dt;
    if (proc.progress >= proc.duration) {
      proc.progress -= proc.duration;
      const doneCount = proc.batch;
      proc.queue = Math.max(0, proc.queue - doneCount);
      proc.batch = 0;
      proc.outputReady += doneCount;
      const def = PROCESSORS[pid];
      const px = def.side === 'left' ? 12 : 88;
      const py = 26 + def.slot * 26;
      while (proc.outputReady > 0 && warehouseUsed(state) + GOODS[def.output].size <= state.warehouseCap) {
        addGoodToWarehouse(state, def.output, px, py, events);
        proc.outputReady -= 1;
      }
      if (proc.outputReady > 0) {
        pushNotice(state, `${GOODS[def.output].icon} ×${proc.outputReady} Siap!`, px, py - 4, '#fde047');
      }
      if (proc.queue > 0) proc.batch = Math.min(proc.level, proc.queue);
    }
  }

  // 9) Kendaraan Pengantar ke Pasar
  if (state.truck.status !== 'idle') {
    state.truck.progress += dt / state.truck.tripDuration;
    if (state.truck.progress >= 1) {
      if (state.truck.status === 'going') {
        state.truck.status = 'returning';
        state.truck.progress = 0;
      } else {
        const earned = state.truck.cargoValue;
        state.coins += earned;
        state.coinsEarned += earned;
        state.score += earned;
        state.truck.status = 'idle';
        state.truck.progress = 0;
        state.truck.cargoValue = 0;
        state.truck.cargoCount = 0;
        state.coinBurst = 1.25;
        pushNotice(state, `💰 +${earned} koin!`, 82, 86, '#fde047');
        events?.push({ kind: 'coin' });
        checkVictory(state, events);
      }
    }
  }

  // 10) Teks mengambang & efek visual
  for (let i = state.notices.length - 1; i >= 0; i--) {
    const n = state.notices[i]!;
    n.age += dt;
    if (n.age >= 1.35) state.notices.splice(i, 1);
  }
  for (let i = state.splashes.length - 1; i >= 0; i--) {
    state.splashes[i]!.age += dt;
    if (state.splashes[i]!.age >= 0.55) state.splashes.splice(i, 1);
  }
  for (let i = state.flyers.length - 1; i >= 0; i--) {
    state.flyers[i]!.age += dt;
    if (state.flyers[i]!.age >= 0.48) state.flyers.splice(i, 1);
  }
  if (state.wellAnim > 0) state.wellAnim = Math.max(0, state.wellAnim - dt);
  if (state.coinBurst > 0) state.coinBurst = Math.max(0, state.coinBurst - dt);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;
  }
  if (state.pestBanner) {
    state.pestBanner.timer -= dt;
    if (state.pestBanner.timer <= 0) state.pestBanner = null;
  }

  // 11) Cek kalah
  const warehouseVal = Object.entries(state.warehouse).reduce((s, [k, q]) => s + (q ?? 0) * GOODS[k as GoodId].price, 0);
  const dropVal = state.drops.reduce((s, d) => s + GOODS[d.good].price, 0);
  const potentialCoins = state.coins + warehouseVal + dropVal + state.truck.cargoValue;
  if (state.animals.length === 0 && potentialCoins < ANIMALS.ayam.cost && !allGoalsMet(state, lv)) {
    state.status = 'lost';
  }
}
