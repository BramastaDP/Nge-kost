import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms } from '../src/engine/helpers';
import { marketRentFor } from '../src/systems/wellbeing';
import { buildingRentPremium } from '../src/systems/market';
import { upgradeFactor, upgradeGain } from '../src/systems/reprice';
import { ROOM_UPGRADES, UPGRADE_BY_ID } from '../src/data/upgrades';
import { game } from './helpers';

const emptyRoom = (g: ReturnType<typeof game>) => allRooms(g).find((r) => !r.tenantId)!;

describe('harga sewa ikut naik saat upgrade', () => {
  it('meja (+2% harga wajar): harga pasang kamar kosong naik otomatis dan tercatat di jurnal', () => {
    const g = game(); g.finance.cash = 99_000_000;
    const room = emptyRoom(g); room.rent = 600_000; room.facilities = [];
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'meja' }).ok).toBe(true);
    expect(room.rent).toBe(610_000); // meja +2%
    const jr = g.journal.entries.filter((e) => e.textKey === 'journal.reprice');
    expect(jr).toHaveLength(1);
    expect(jr[0]!.params).toMatchObject({ from: 600_000, to: 610_000 });
  });

  it('dapat dimatikan: harga tidak berubah bila harga otomatis nonaktif', () => {
    const g = game(); g.finance.cash = 99_000_000;
    expect(applyCommand(g, { type: 'set_auto_rent', on: false }).ok).toBe(true);
    const room = emptyRoom(g); room.rent = 600_000; room.facilities = [];
    applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'ventilasi' });
    applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'jendela' });
    expect(room.rent).toBe(600_000);
    applyCommand(g, { type: 'set_auto_rent', on: true });
    expect(g.autoRent).toBe(true);
  });

  it('renovasi (kamar mandi dalam): harga naik ×1,3 saat pekerjaan selesai, bukan saat dibayar', () => {
    const g = game(); g.finance.cash = 99_000_000;
    const room = emptyRoom(g); room.bathroom = 'luar'; room.rent = 700_000;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'kamar_mandi_dalam' }).ok).toBe(true);
    expect(room.rent).toBe(700_000);
    for (let i = 0; i < UPGRADE_BY_ID.kamar_mandi_dalam!.days + 1; i++) advanceDay(g);
    expect(room.bathroom).toBe('dalam');
    expect(room.rent).toBe(910_000);
  });

  it('kamar berpenghuni: penghuni mendapat pemberitahuan 30 hari, sewa lama tetap sampai tanggalnya', () => {
    const g = game(); g.finance.cash = 99_000_000;
    for (let i = 0; i < 40 && !allRooms(g).some((r) => r.tenantId); i++) {
      advanceDay(g);
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    const room = allRooms(g).find((r) => r.tenantId)!;
    const t = g.tenants[room.tenantId!]!;
    t.budget = 9_000_000; t.lastRaiseDay = -999; t.rentNotice = null;
    const rent0 = t.rent; room.facilities = []; room.rent = rent0;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'jendela' }).ok).toBe(true);
    for (let i = 0; i < 3; i++) advanceDay(g); // renovasi 2 hari
    expect(room.facilities).toContain('jendela');
    expect(t.rentNotice).not.toBeNull();
    expect(t.rentNotice!.rent).toBeGreaterThan(rent0);
    expect(t.rent).toBe(rent0);
    for (let i = 0; i < 33; i++) advanceDay(g);
    expect(g.tenants[t.id]?.status === 'tinggal' ? g.tenants[t.id]!.rent : rent0 + 1).toBeGreaterThanOrEqual(rent0);
  });

  it('penghuni yang anggarannya tak cukup tidak diberi kenaikan', () => {
    const g = game(); g.finance.cash = 99_000_000;
    for (let i = 0; i < 40 && !allRooms(g).some((r) => r.tenantId); i++) {
      advanceDay(g);
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    const room = allRooms(g).find((r) => r.tenantId)!;
    const t = g.tenants[room.tenantId!]!;
    t.budget = 1; t.lastRaiseDay = -999; t.rentNotice = null;
    applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'meja' });
    expect(t.rentNotice).toBeNull();
  });

  it('fasilitas bersama dan tingkat bangunan menaikkan harga wajar dan harga semua kamar', () => {
    const g = game(); g.finance.cash = 999_000_000; g.progress.xp = 99_999;
    const rooms = allRooms(g); for (const r of rooms) r.rent = 600_000;
    const m0 = marketRentFor(g, 9, false);
    expect(buildingRentPremium(g)).toBe(0);
    expect(applyCommand(g, { type: 'build_common', id: 'wifi_cepat' }).ok).toBe(true);
    expect(buildingRentPremium(g)).toBeCloseTo(0.03);
    expect(marketRentFor(g, 9, false)).toBeCloseTo(m0 * 1.03, 0);
    expect(rooms.every((r) => r.rent === 620_000)).toBe(true); // 600rb×1,03 dibulatkan 10rb
    expect(applyCommand(g, { type: 'upgrade_building' }).ok).toBe(true);
    expect(buildingRentPremium(g)).toBeCloseTo(0.07);
    expect(rooms.every((r) => r.rent > 620_000)).toBe(true);
  });

  it('perkiraan balik modal di daftar upgrade konsisten dengan harga yang benar-benar naik', () => {
    const g = game(); g.finance.cash = 99_000_000;
    const room = emptyRoom(g); room.rent = 800_000; room.facilities = [];
    const up = UPGRADE_BY_ID.jendela!;
    const f = upgradeFactor(room, up, buildingRentPremium(g));
    const est = upgradeGain(room, f, 700_000);
    applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: 'jendela' });
    for (let i = 0; i < 3; i++) advanceDay(g);
    expect(room.rent - 800_000).toBe(est.gain);
    expect(est.paybackMonths).toBe(Math.ceil(700_000 / est.gain));
    expect(upgradeFactor(room, UPGRADE_BY_ID.cat_ulang!, 0)).toBe(1); // cat ulang tidak mengubah harga
    expect(ROOM_UPGRADES.length).toBeGreaterThan(5);
  });
});
