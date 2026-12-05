import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms, livingTenants } from '../src/engine/helpers';
import { createNewGame } from '../src/engine/newGame';
import { COMMON } from '../src/data/common';
import { LEVEL_XP } from '../src/data/progress';
import { ROOM_UPGRADES, UPGRADE_BY_ID } from '../src/data/upgrades';
import { bulkLines } from '../src/systems/bulk';
import { repriceAll, repriceRoom } from '../src/systems/reprice';
import { MAX_ROOM_RENT, MIN_ROOM_RENT } from '../src/systems/rooms';
import { marketRentFor } from '../src/systems/wellbeing';
import type { GameState } from '../src/engine/types';

const mk = (seed = 'RENT4M'): GameState =>
  createNewGame({
    seed,
    playerName: 'Bu Sri',
    playerGender: 'ibu',
    kostName: 'Kost Sultan',
    kostType: 'campur',
    difficulty: 'normal',
    mode: 'cerita',
    cityId: 'jakarta',
  });

describe('batas sewa Rp 4 juta, profil penghuni mampu bayar, cat ulang 1x, dan hapus renovasi total', () => {
  it('harga sewa kamar dibatasi maksimal Rp 4.000.000 di set_rent, reprice, dan raise_rent', () => {
    const g = mk();
    const r = allRooms(g)[0]!;
    expect(MAX_ROOM_RENT).toBe(4_000_000);
    expect(MIN_ROOM_RENT).toBe(200_000);

    // set_rent dibatasi di Rp 4 juta
    expect(applyCommand(g, { type: 'set_rent', roomId: r.id, rent: 6_500_000 }).ok).toBe(true);
    expect(r.rent).toBe(MAX_ROOM_RENT);
    expect(applyCommand(g, { type: 'set_rent', roomId: r.id, rent: 5_000_000 })).toMatchObject({ ok: false, error: 'err.no_change' });

    // repriceRoom & repriceAll tidak pernah menembus Rp 4 juta
    r.rent = 3_900_000;
    repriceRoom(g, r, 1.5);
    expect(r.rent).toBe(MAX_ROOM_RENT);
    repriceAll(g, 2.0);
    for (const rm of allRooms(g)) expect(rm.rent).toBeLessThanOrEqual(MAX_ROOM_RENT);

    // raise_rent penghuni lama juga dibatasi maksimal Rp 4 juta
    const t = livingTenants(g)[0]!;
    t.rent = 3_900_000;
    t.lastRaiseDay = -999;
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.15 }).ok).toBe(true);
    if (t.rentNotice) expect(t.rentNotice.rent).toBe(MAX_ROOM_RENT);
    t.rent = MAX_ROOM_RENT;
    t.rentNotice = null;
    t.status = 'tinggal';
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.1 })).toMatchObject({ ok: false, error: 'err.no_change' });
  });

  it('cat ulang hanya bisa 1x per kamar (dan hilang dari upgrade massal setelah dipakai); renovasi_total sudah dihapus', () => {
    expect(UPGRADE_BY_ID.renovasi_total).toBeUndefined();
    expect(ROOM_UPGRADES.some((u) => u.id === 'renovasi_total')).toBe(false);

    const g = mk();
    g.finance.cash = 100_000_000;
    const rooms = allRooms(g);
    expect(bulkLines(g).some((l) => l.up.id === 'cat_ulang')).toBe(true);

    for (const r of rooms) {
      expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'cat_ulang' }).ok).toBe(true);
      expect(r.painted).toBe(true);
      expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'cat_ulang' })).toMatchObject({ ok: false, error: 'err.already_has' });
    }
    expect(bulkLines(g).some((l) => l.up.id === 'cat_ulang')).toBe(false);
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: rooms[0]!.id, upgrade: 'renovasi_total' })).toMatchObject({ ok: false, error: 'err.bad_upgrade' });
  });

  it('kamar mewah Rp 4 juta menarik calon penghuni mapan yang mau & sanggup membayar Rp 4 juta secara rutin', () => {
    const g = mk('LUX4M');
    g.finance.cash = 500_000_000;
    g.reputation = 95;
    g.progress.xp = LEVEL_XP[11]!;
    g.properties[0]!.tier = 2;
    g.properties[0]!.common = COMMON.map((c) => c.id);
    g.properties[0]!.commonLevel = Object.fromEntries(COMMON.map((c) => [c.id, 3]));
    g.world.unlockedNorth = true;

    const r = allRooms(g).find((x) => !x.tenantId)!;
    r.sizeM2 = 12;
    r.bathroom = 'dalam';
    r.facilities = ['kasur', 'ac', 'water_heater', 'jendela', 'meja', 'lemari', 'kipas', 'ventilasi', 'led', 'keran_hemat'];
    r.painted = true;
    r.rent = MAX_ROOM_RENT;

    // Harga pasaran wajar kamar mewah mentok mencapai Rp 3,6–4,0 juta
    const fair = marketRentFor(g, r.sizeM2, true, r.facilities, true);
    expect(fair).toBeGreaterThanOrEqual(3_500_000);
    expect(fair).toBeLessThanOrEqual(MAX_ROOM_RENT);

    // Simulasikan hari sampai datang calon penghuni yang menawarkan Rp 4.000.000
    let matchedOffer = 0;
    let matchedIncome = 0;
    for (let d = 0; d < 60 && matchedOffer < MAX_ROOM_RENT; d++) {
      advanceDay(g);
      const hit = g.prospects.find((p) => p.roomId === r.id && p.offer === MAX_ROOM_RENT);
      if (hit) {
        matchedOffer = hit.offer;
        matchedIncome = hit.profile.monthlyIncome;
        expect(applyCommand(g, { type: 'accept_prospect', id: hit.id }).ok).toBe(true);
        break;
      }
      g.prospects = [];
    }
    expect(matchedOffer).toBe(MAX_ROOM_RENT);
    expect(matchedIncome).toBeGreaterThanOrEqual(8_500_000);

    // Penghuni baru yang masuk kamar Rp 4 juta sanggup membayar tagihan bulan berikutnya
    const tenantId = r.tenantId!;
    expect(tenantId).toBeTruthy();
    const ten = g.tenants[tenantId]!;
    expect(ten.rent).toBe(MAX_ROOM_RENT);
    for (let d = 0; d < 45; d++) advanceDay(g);
    expect(ten.record.onTime + ten.record.late).toBeGreaterThanOrEqual(1);
  });
});
