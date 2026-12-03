import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { SAVE_VERSION } from '../src/engine/newGame';
import { allRooms, livingTenants } from '../src/engine/helpers';
import { LEVEL_XP } from '../src/data/progress';
import { GATES } from '../src/data/progress';
import { SUPPLY_KINDS } from '../src/data/supplies';
import { addDays } from '../src/engine/calendar';
import { migrate } from '../src/save';
import { addFloorCost, addRoomCost, builderCapacity, districtUnlockCost, FLOOR2_LEVEL, FLOOR3_LEVEL, FLOOR_BUILD_DAYS, FLOOR_STARTER_ROOMS, floorLevel, MAX_FLOORS, MAX_ROOMS_PER_FLOOR, nextFloorNumber, NORTH_MIN_REP, ROOM_BUILD_DAYS } from '../src/systems/expansion';
import { claimableMissions, monthlyMissionStatus } from '../src/systems/progress';
import { isThrSeason, MAX_STAFF_SKILL, staffThrAmount, trainCooldownLeft, trainStaffCost } from '../src/systems/staff';
import { dailyBurn, lowSupplyCount, refillAllCost, refillCost, supplySatisfaction } from '../src/systems/supplies';
import { warungForecast } from '../src/systems/warung';
import { marketRentFor, satisfactionFactors } from '../src/systems/wellbeing';
import { kostFootprint } from '../src/ui/world/KostBuilding';
import { game } from './helpers';

const lvl = (g: ReturnType<typeof game>, level: number) => { g.progress.xp = LEVEL_XP[level - 1]!; return g; };
const rich = (g: ReturnType<typeof game>) => { g.finance.cash = 1_000_000_000; return g; };

const build = (g: ReturnType<typeof game>, days: number): void => { for (let i = 0; i < days; i++) advanceDay(g); };

describe('v1.1: Tambah kamar & lantai kost (proyek tukang)', () => {
  it('mulai 2 kamar di Lantai 1, beli kamar progresif sampai maks 5 kamar/lantai; tetangga terhubung ulang', () => {
    const g = rich(game());
    expect(g.properties[0]!.rooms).toHaveLength(2);
    expect(kostFootprint(g)).toMatchObject({ floors: MAX_FLOORS, cols: MAX_ROOMS_PER_FLOOR, w: MAX_ROOMS_PER_FLOOR, unlockedFloors: 1, unlockedCols: 2 });

    const beforeCash = g.finance.cash;
    const cost3 = addRoomCost(g, 'luar', 1);
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' }).ok).toBe(true);
    expect(g.finance.cash).toBe(beforeCash - cost3); // biaya dibayar di muka
    expect(g.properties[0]!.rooms.filter((r) => r.floor === 1)).toHaveLength(2); // belum jadi
    expect(g.projects).toHaveLength(1);
    // biaya slot ke-4 lebih mahal dari slot ke-3
    expect(addRoomCost(g, 'luar', 1)).toBeGreaterThan(cost3);
    // tukang hanya satu: proyek kedua ditolak sampai yang pertama selesai
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'dalam' })).toMatchObject({ ok: false, error: 'err.builders_busy' });
    build(g, ROOM_BUILD_DAYS);
    expect(g.projects).toHaveLength(0);
    expect(g.properties[0]!.rooms.filter((r) => r.floor === 1)).toHaveLength(3);

    // Tambah kamar ke-4 dan ke-5 di lantai 1, lalu tolak kamar ke-6 (juga yang sedang dikerjakan dihitung)
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' }).ok).toBe(true);
    build(g, ROOM_BUILD_DAYS);
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'dalam' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' })).toMatchObject({ ok: false, error: 'err.floor_full' });
    build(g, ROOM_BUILD_DAYS);
    const floor1 = g.properties[0]!.rooms.filter((r) => r.floor === 1);
    expect(floor1).toHaveLength(MAX_ROOMS_PER_FLOOR);
    expect(floor1[4]!.neighbors).toContain(floor1[3]!.id);
    expect(floor1[3]!.neighbors).toContain(floor1[4]!.id);
    expect(kostFootprint(g)).toMatchObject({ floors: MAX_FLOORS, cols: MAX_ROOMS_PER_FLOOR, w: MAX_ROOMS_PER_FLOOR, unlockedFloors: 1, unlockedCols: 5 });
  });

  it('karyawan tukang menambah satu proyek yang bisa berjalan bersamaan', () => {
    const g = rich(lvl(game(), FLOOR2_LEVEL));
    expect(builderCapacity(g)).toBe(1);
    // buka lantai 2 dulu agar bisa bangun di dua lantai bersamaan
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    build(g, FLOOR_BUILD_DAYS);
    g.staff.push({ id: 'st_t', name: 'Pak Tukang', role: 'tukang', skill: 1, wage: 550_000 } as never);
    expect(builderCapacity(g)).toBe(2);
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'add_room', floor: 2, bathroom: 'luar' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'add_room', floor: 2, bathroom: 'luar' })).toMatchObject({ ok: false, error: 'err.builders_busy' });
  });

  it('lantai 2-4 terkunci level 3/6/9, makin mahal, memakai 5 hari, menambah 2 kamar awal, dan menolak lantai 5', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'add_floor' })).toMatchObject({ ok: false, error: 'err.need_level' });
    expect(addFloorCost(g, 3)).toBeGreaterThan(addFloorCost(g, 2));
    expect(addFloorCost(g, 4)).toBeGreaterThan(addFloorCost(g, 3));

    lvl(g, FLOOR2_LEVEL);
    const beforeCash = g.finance.cash;
    const cost2 = addFloorCost(g, 2);
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    expect(g.finance.cash).toBe(beforeCash - cost2);
    expect(kostFootprint(g).unlockedFloors).toBe(1); // belum jadi
    build(g, FLOOR_BUILD_DAYS);
    const fl2 = g.properties[0]!.rooms.filter((r) => r.floor === 2);
    expect(fl2).toHaveLength(FLOOR_STARTER_ROOMS);
    expect(kostFootprint(g).unlockedFloors).toBe(2);

    // Kamar lantai 2 terhubung vertikal dengan kamar lantai 1
    const fl1 = g.properties[0]!.rooms.filter((r) => r.floor === 1);
    expect(fl2[0]!.neighbors).toContain(fl1[0]!.id);
    expect(fl1[0]!.neighbors).toContain(fl2[0]!.id);

    expect(applyCommand(g, { type: 'add_floor' })).toMatchObject({ ok: false, error: 'err.need_level' }); // lantai 3 butuh Lv 6
    lvl(g, FLOOR3_LEVEL);
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    build(g, FLOOR_BUILD_DAYS);
    expect(kostFootprint(g).unlockedFloors).toBe(3);

    expect(applyCommand(g, { type: 'add_floor' })).toMatchObject({ ok: false, error: 'err.need_level' }); // lantai 4 butuh Lv 9
    lvl(g, floorLevel(4));
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    build(g, FLOOR_BUILD_DAYS);
    expect(kostFootprint(g).unlockedFloors).toBe(MAX_FLOORS);
    expect(applyCommand(g, { type: 'add_floor' })).toMatchObject({ ok: false, error: 'err.max_floors' });
  });

  it('proyek yang sedang berjalan ikut dihitung: lantai kedua tak bisa dipesan dobel', () => {
    const g = rich(lvl(game(), floorLevel(4)));
    g.staff.push({ id: 'st_t', name: 'Pak Tukang', role: 'tukang', skill: 1, wage: 550_000 } as never);
    expect(applyCommand(g, { type: 'add_floor' }).ok).toBe(true);
    expect(nextFloorNumber(g)).toBe(3);
    expect(g.projects[0]!.floor).toBe(2);
  });
});

describe('v1.1: Buka Kawasan Baru', () => {
  it('butuh Level 7, reputasi >= 65, dan kas cukup; menaikkan sewa wajar dan omzet warung', () => {
    const g = rich(lvl(game(), GATES.warung));
    applyCommand(g, { type: 'build_warung' });
    g.reputation = 50;
    expect(applyCommand(g, { type: 'unlock_district' })).toMatchObject({ ok: false, error: 'err.need_level' });

    lvl(g, GATES.kawasan);
    expect(applyCommand(g, { type: 'unlock_district' })).toMatchObject({ ok: false, error: 'err.need_rep' });

    g.reputation = NORTH_MIN_REP;
    const baseMarketRent = marketRentFor(g, 9, false);
    const baseWarung = warungForecast(g);
    const cost = districtUnlockCost(g);
    const cash = g.finance.cash;

    expect(applyCommand(g, { type: 'unlock_district' }).ok).toBe(true);
    expect(g.world.unlockedNorth).toBe(true);
    expect(g.finance.cash).toBe(cash - cost);
    expect(marketRentFor(g, 9, false)).toBeGreaterThan(baseMarketRent);
    expect(warungForecast(g)).toBeGreaterThanOrEqual(baseWarung);
    expect(applyCommand(g, { type: 'unlock_district' })).toMatchObject({ ok: false, error: 'err.already_unlocked' });
  });
});

describe('v1.1: Stok Operasional & Token Listrik', () => {
  it('berkurang setiap hari, memberi bonus saat terjaga & penalti saat habis, serta isi ulang bekerja', () => {
    const g = rich(game());
    const startSupplies = { ...g.supplies };
    const burn = dailyBurn(g);
    expect(burn.token).toBeGreaterThan(1);
    expect(supplySatisfaction(g)).toBe(2);

    advanceDay(g);
    for (const k of SUPPLY_KINDS) expect(g.supplies[k]).toBeLessThan(startSupplies[k]);

    // Paksa habis -> kepuasan turun dan pesan peringatan muncul
    g.supplies.token = 0.2;
    g.supplies.galon = 0.2;
    g.supplies.gas = 0.2;
    advanceDay(g);
    expect(g.supplies.token).toBe(0);
    expect(supplySatisfaction(g)).toBe(-18);
    expect(lowSupplyCount(g)).toBe(3);
    const ten = livingTenants(g)[0]!;
    expect(satisfactionFactors(g, ten).factors.some((f) => f.key === 'sat.supplies' && f.value === -18)).toBe(true);
    expect(g.inbox.some((m) => m.textKey === 'msg.supply_low')).toBe(true);

    const allCost = refillAllCost(g);
    expect(allCost).toBeGreaterThan(0);
    expect(refillCost(g, 'token')).toBeGreaterThan(0);
    expect(applyCommand(g, { type: 'refill_supply', kind: 'all' }).ok).toBe(true);
    expect(g.supplies.token).toBe(100);
    expect(g.supplies.galon).toBe(100);
    expect(g.supplies.gas).toBe(100);
    expect(applyCommand(g, { type: 'refill_supply', kind: 'token' })).toMatchObject({ ok: false, error: 'err.supply_full' });
  });

  it('pengelola otomatis mengisi ulang stok di bawah 15%', () => {
    const g = rich(game());
    const mgr = g.staffCandidates.find((c) => c.role === 'pengelola')!;
    applyCommand(g, { type: 'hire_staff', candidateId: mgr.id });
    g.supplies.token = 10;
    advanceDay(g);
    expect(g.supplies.token).toBe(100);
  });
});

describe('v1.1: Misi Bulanan Bergilir & Karyawan v2', () => {
  it('misi bulanan dibuat deterministik, dilacak progresnya, bisa diklaim, dan berganti awal bulan', () => {
    const g = rich(game({ seed: 'misi-v11' }));
    const initial = g.missions.monthly!;
    expect(initial).toBeTruthy();
    expect(initial.claimed).toBe(false);

    // Paksa kondisi selesai sesuai jenis misi agar bisa uji klaim
    g.missions.monthly = { period: initial.period, kind: 'occupancy', goal: 75, baseline: 0, cash: 650_000, xp: 30, claimed: false };
    for (const r of allRooms(g)) if (!r.tenantId) r.tenantId = 'ten_fill';
    const st = monthlyMissionStatus(g)!;
    expect(st.done).toBe(true);
    expect(claimableMissions(g)).toBeGreaterThanOrEqual(1);

    const cash = g.finance.cash;
    const xp = g.progress.xp;
    expect(applyCommand(g, { type: 'claim_monthly_mission' }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash + 650_000);
    expect(g.progress.xp).toBe(xp + 30);
    expect(applyCommand(g, { type: 'claim_monthly_mission' })).toMatchObject({ ok: false, error: 'err.already_claimed' });

    // Maju ke bulan berikutnya -> misi baru terbit
    while (g.clock.date.d !== 1) advanceDay(g);
    expect(g.missions.monthly!.period).toBe('2026-02');
    expect(g.missions.monthly!.claimed).toBe(false);
  });

  it('pelatihan karyawan menambah kecakapan dan kesetiaan dengan jeda 30 hari, serta THR saat Lebaran', () => {
    const g = rich(game());
    const cand = g.staffCandidates[0]!;
    applyCommand(g, { type: 'hire_staff', candidateId: cand.id });
    const stf = g.staff[0]!;
    stf.skill = 0.8;
    stf.loyalty = 60;

    const cost = trainStaffCost(g);
    const cashBefore = g.finance.cash;
    expect(applyCommand(g, { type: 'train_staff', staffId: stf.id }).ok).toBe(true);
    expect(stf.skill).toBe(0.95);
    expect(stf.loyalty).toBe(68);
    expect(g.finance.cash).toBe(cashBefore - cost);
    expect(trainCooldownLeft(g, stf)).toBe(30);
    expect(applyCommand(g, { type: 'train_staff', staffId: stf.id })).toMatchObject({ ok: false, error: 'err.train_cooldown' });

    // Max skill check
    stf.skill = MAX_STAFF_SKILL;
    stf.lastTrainedDay = -999;
    expect(applyCommand(g, { type: 'train_staff', staffId: stf.id })).toMatchObject({ ok: false, error: 'err.maxed' });

    // Di luar musim Ramadan/Lebaran -> tolak THR
    g.clock.date = { y: 2026, m: 7, d: 10 };
    expect(isThrSeason(g.clock.date)).toBe(false);
    expect(applyCommand(g, { type: 'pay_thr' })).toMatchObject({ ok: false, error: 'err.thr_not_season' });

    // Saat Idul Fitri 2026 (20 Maret) -> bagikan THR berhasil dan naikkan kesetiaan
    g.clock.date = { y: 2026, m: 3, d: 19 };
    expect(isThrSeason(g.clock.date)).toBe(true);
    const expectedThr = staffThrAmount(g, stf);
    expect(expectedThr).toBeGreaterThan(0);
    const loyBefore = stf.loyalty;
    expect(applyCommand(g, { type: 'pay_thr' }).ok).toBe(true);
    expect(stf.loyalty).toBe(Math.min(100, loyBefore + 18));
    expect(applyCommand(g, { type: 'pay_thr' })).toMatchObject({ ok: false, error: 'err.thr_done' });
    // Helper unused check guard
    expect(addDays(g.clock.date, 1).d).toBe(20);
    expect(makeCtx(g).out).toEqual([]);
  });
});

describe('v1.1: Migrasi v10 -> v11 & Determinisme 2 Tahun', () => {
  it('migrasi dari v10 menambahkan world, supplies, missions.monthly, dan kolom staf', () => {
    const g = game();
    const cand = g.staffCandidates[0]!;
    applyCommand(g, { type: 'hire_staff', candidateId: cand.id });
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete old.world;
    delete old.supplies;
    delete (old.missions as Record<string, unknown>).monthly;
    const out = migrate({ version: 10, state: old }).state;
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.world).toEqual({ unlockedNorth: false });
    expect(out.supplies.token).toBe(100);
    expect(out.missions.monthly).toBeNull();
    expect(out.staff[0]!.lastThrYear).toBe(0);
    advanceDay(out);
    expect(out.supplies.token).toBeLessThan(100);
  });

  it('simulasi dua tahun penuh tetap deterministik 100% dan bebas NaN', () => {
    const run = () => {
      const s = game({ seed: 'det-v11' });
      for (let d = 0; d < 730; d++) {
        advanceDay(s);
        for (const p of [...s.events.pending]) applyCommand(s, { type: 'choose_event', pendingId: p.id, choice: 0 });
        for (const p of [...s.prospects]) applyCommand(s, { type: 'accept_prospect', id: p.id });
        if (s.supplies.token < 25) applyCommand(s, { type: 'refill_supply', kind: 'all' });
        const ms = monthlyMissionStatus(s);
        if (ms?.done && !ms.claimed) applyCommand(s, { type: 'claim_monthly_mission' });
      }
      return s;
    };
    const a = run();
    const b = run();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(Number.isFinite(a.finance.cash)).toBe(true);
    expect(Number.isFinite(a.supplies.token)).toBe(true);
    expect(a.missions.monthly).not.toBeNull();
  });
});
