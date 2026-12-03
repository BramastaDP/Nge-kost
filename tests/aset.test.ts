import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { allRooms } from '../src/engine/helpers';
import { COMMON_LEVEL_COST, COMMON_MAX_LEVEL } from '../src/data/common';
import { appealTotal, commonBlocker, commonEffects, commonLevelOf, commonUpgradeCost, commonCost } from '../src/systems/facilities';
import { buildingRentPremium } from '../src/systems/market';
import { bulkLines, careSummary } from '../src/systems/bulk';
import { UPGRADE_BY_ID } from '../src/data/upgrades';
import { upgradeCost } from '../src/systems/facilities';
import { game } from './helpers';

const rich = () => { const g = game(); g.finance.cash = 999_000_000; g.progress.xp = 99_999; return g; };

describe('fasilitas bersama bertingkat', () => {
  it('syarat level dan jumlah lantai untuk fasilitas besar', () => {
    const g = game(); g.progress.xp = 0;
    expect(commonBlocker(g, 'lift')).toBe('err.need_level');
    expect(commonBlocker(g, 'wifi_cepat')).toBeNull();
    g.progress.xp = 99_999;
    const floors = new Set(allRooms(g).map((r) => r.floor)).size;
    expect(commonBlocker(g, 'lift')).toBe(floors >= 2 ? null : 'err.need_floors');
    expect(applyCommand(game(), { type: 'build_common', id: 'lift' }).ok).toBe(false);
  });

  it('naik level: biaya 0,9× lalu 1,6× biaya bangun, efek bertambah 50% per level, maksimal level 3', () => {
    const g = rich();
    expect(applyCommand(g, { type: 'build_common', id: 'wifi_cepat' }).ok).toBe(true);
    expect(commonLevelOf(g, 'wifi_cepat')).toBe(1);
    const base = commonCost(g, 'wifi_cepat');
    const e1 = commonEffects(g); const a1 = appealTotal(g); const p1 = buildingRentPremium(g);
    const c2 = commonUpgradeCost(g, 'wifi_cepat')!;
    expect(c2).toBeGreaterThanOrEqual(Math.round(base * COMMON_LEVEL_COST[2]! / 1000) * 1000 - 1000);
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'upgrade_common', id: 'wifi_cepat' }).ok).toBe(true);
    expect(cash - g.finance.cash).toBe(c2);
    expect(commonLevelOf(g, 'wifi_cepat')).toBe(2);
    const e2 = commonEffects(g);
    expect(e2.prospectMult).toBeGreaterThan(e1.prospectMult);
    expect(e2.upkeep).toBeGreaterThan(e1.upkeep);
    expect(appealTotal(g)).toBeGreaterThan(a1);
    expect(buildingRentPremium(g)).toBeCloseTo(p1 + 0.015, 3); // wifi 3% → 4,5% di level 2
    expect(applyCommand(g, { type: 'upgrade_common', id: 'wifi_cepat' }).ok).toBe(true);
    expect(commonLevelOf(g, 'wifi_cepat')).toBe(COMMON_MAX_LEVEL);
    expect(commonUpgradeCost(g, 'wifi_cepat')).toBeNull();
    expect(applyCommand(g, { type: 'upgrade_common', id: 'wifi_cepat' }).ok).toBe(false);
    expect(applyCommand(g, { type: 'upgrade_common', id: 'taman' }).ok).toBe(false); // belum dibangun
  });

  it('naik level ikut menaikkan harga pasang semua kamar', () => {
    const g = rich();
    for (const r of allRooms(g)) r.rent = 600_000;
    applyCommand(g, { type: 'build_common', id: 'wifi_cepat' });
    for (const r of allRooms(g)) r.rent = 1_000_000;
    applyCommand(g, { type: 'upgrade_common', id: 'wifi_cepat' });
    expect(allRooms(g).every((r) => r.rent > 1_000_000)).toBe(true);
  });
});

describe('rawat semua kamar', () => {
  it('membersihkan dan memperbaiki semua kamar yang perlu dengan satu biaya total', () => {
    const g = rich();
    const rooms = allRooms(g);
    rooms[0]!.cleanliness = 10; rooms[1]!.condition = 20; rooms[2]!.cleanliness = 30; rooms[2]!.condition = 30;
    const sum = careSummary(g);
    expect(sum.rooms.length).toBeGreaterThanOrEqual(3);
    expect(sum.cost).toBeGreaterThan(0);
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'care_all' }).ok).toBe(true);
    expect(cash - g.finance.cash).toBe(sum.cost);
    expect(careSummary(g).rooms).toHaveLength(0);
    expect(applyCommand(g, { type: 'care_all' }).ok).toBe(false);
  });

  it('uang kurang: tidak ada kamar yang dikerjakan sebagian', () => {
    const g = game(); g.finance.cash = 1000;
    const rooms = allRooms(g); for (const r of rooms) r.cleanliness = 5;
    expect(applyCommand(g, { type: 'care_all' }).ok).toBe(false);
    expect(rooms.every((r) => r.cleanliness === 5)).toBe(true);
  });
});

describe('upgrade massal', () => {
  it('memasang di semua kamar yang memenuhi syarat; biaya = jumlah kamar × harga; semua atau tidak', () => {
    const g = rich();
    for (const r of allRooms(g)) r.facilities = r.facilities.filter((f) => f !== 'led' && f !== 'meja');
    const lines = bulkLines(g);
    const led = lines.find((l) => l.up.id === 'led')!;
    expect(led.rooms).toBe(allRooms(g).length);
    expect(led.cost).toBe(led.rooms * upgradeCost(g, UPGRADE_BY_ID.led!));
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'bulk_upgrade', upgrades: ['led', 'meja'] }).ok).toBe(true);
    const meja = lines.find((l) => l.up.id === 'meja')!;
    expect(cash - g.finance.cash).toBe(led.cost + meja.cost);
    expect(allRooms(g).every((r) => r.facilities.includes('led') && r.facilities.includes('meja'))).toBe(true);
    expect(applyCommand(g, { type: 'bulk_upgrade', upgrades: ['led'] }).ok).toBe(false); // tak ada yang tersisa
  });

  it('uang kurang atau id ngawur: ditolak dan tidak ada yang berubah', () => {
    const g = game(); g.finance.cash = 10_000;
    for (const r of allRooms(g)) r.facilities = [];
    expect(applyCommand(g, { type: 'bulk_upgrade', upgrades: ['ac'] }).ok).toBe(false);
    expect(allRooms(g).every((r) => r.facilities.length === 0)).toBe(true);
    expect(applyCommand(g, { type: 'bulk_upgrade', upgrades: ['nggak_ada'] }).ok).toBe(false);
    expect(applyCommand(g, { type: 'bulk_upgrade', upgrades: [] }).ok).toBe(false);
  });
});
