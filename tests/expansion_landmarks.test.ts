import { describe, expect, it } from 'vitest';
import { createNewGame } from '../src/engine/newGame';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { CITY_PROJECTS, hasLandmark, landmarkMultipliers } from '../src/systems/expansion';
import { BUILDINGS, buildGrid } from '../src/data/world';
import { doorTile, findPath } from '../src/ui/world/pathfind';
import { kostDoor, tripBlocked } from '../src/ui/world/trips';

describe('proyek landmark kota & jembatan pejalan kaki', () => {
  it('akuisisi Bioskop membutuhkan level & kas yang cukup, lalu menaikkan reputasi dan pendapatan bulanan', () => {
    const g = createNewGame({ seed: 'lm-1', playerName: 'Budi', playerGender: 'bapak', kostName: 'Kost Melati', kostType: 'campur' });
    // Level masih 1 → ditolak
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(false);

    // Naikkan level ke >= 10 tapi kas belum cukup → ditolak
    g.progress.xp = 3000;
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(false);

    // Beri kas cukup → berhasil
    g.finance.cash = CITY_PROJECTS.bioskop.cost + 5_000_000;
    const repBefore = g.reputation;
    const res = applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' });
    expect(res.ok).toBe(true);
    expect(hasLandmark(g, 'bioskop')).toBe(true);
    expect(g.reputation).toBeGreaterThan(repBefore);
    expect(landmarkMultipliers(g).prospectMult).toBeCloseTo(CITY_PROJECTS.bioskop.prospectMult);

    // Tidak bisa diakuisisi dua kali
    expect(applyCommand(g, { type: 'acquire_landmark', id: 'bioskop' }).ok).toBe(false);

    // Lewati ganti bulan → masuk pendapatan pasif landmark_bioskop
    for (let i = 0; i < 35; i++) advanceDay(g);
    expect(g.finance.ledger.some((e) => e.category === 'sewa_investasi' && e.note === 'landmark_bioskop')).toBe(true);
  });

  it('pejalan kaki dapat melintasi jembatan menuju Tebet & SCBD namun air kanal tetap terblokir', () => {
    const grid = buildGrid();
    const blocked = tripBlocked();
    const door = kostDoor({ x: 11, y: 9, w: 3, d: 2 });

    const tebetMarket = BUILDINGS.find((b) => b.id === 'shop_tebet')!;
    const scbdMall = BUILDINGS.find((b) => b.id === 'mall2')!;

    const toTebet = findPath(grid, blocked, door, doorTile(grid, blocked, tebetMarket)!);
    const toScbd = findPath(grid, blocked, door, doorTile(grid, blocked, scbdMall)!);
    const intoWater = findPath(grid, blocked, door, [12, 28]);

    expect(toTebet).not.toBeNull();
    expect(toScbd).not.toBeNull();
    expect(intoWater).toBeNull();
  });
});
