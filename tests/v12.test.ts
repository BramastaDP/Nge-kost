import { SAVE_VERSION } from '../src/engine/newGame';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { worldOk } from '../src/engine/events/conditions';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { CITIES, CITY_BY_ID } from '../src/data/cities';
import { ALL_EVENTS } from '../src/data/events';
import { GATES, LEVEL_XP } from '../src/data/progress';
import { hasKey } from '../src/i18n';
import { migrate, type StorageLike } from '../src/save';
import { marketAverageRent } from '../src/systems/economy';
import { SoundEngine } from '../src/ui/audio';
import { game } from './helpers';

function memStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('v1.2: Pilihan Kota Awal', () => {
  it('semua 4 kota memiliki kunci i18n dan profil ekonomi berbeda', () => {
    expect(CITIES).toHaveLength(4);
    for (const c of CITIES) {
      expect(hasKey(`city.${c.id}`), c.id).toBe(true);
      expect(hasKey(`citydesc.${c.id}`), c.id).toBe(true);
    }
    expect(CITY_BY_ID.bandung.rentMult).toBe(1);

    const yogya = game({ cityId: 'yogyakarta' });
    const jkt = game({ cityId: 'jakarta' });
    expect(yogya.properties[0]!.city).toBe('Yogyakarta');
    expect(jkt.properties[0]!.city).toBe('Jakarta');
    expect(marketAverageRent(jkt)).toBeGreaterThan(marketAverageRent(yogya));
    expect(jkt.rivals[0]!.quality).toBeGreaterThan(yogya.rivals[0]!.quality);
    expect(jkt.properties[0]!.rooms[0]!.rent).toBeGreaterThan(yogya.properties[0]!.rooms[0]!.rent);
    expect(CITY_BY_ID.yogyakarta.difficulty).toBe('mudah');
    expect(CITY_BY_ID.bandung.difficulty).toBe('normal');
    expect(CITY_BY_ID.surabaya.difficulty).toBe('sulit');
    expect(CITY_BY_ID.jakarta.difficulty).toBe('sulit');
    const yogyaAuto = createNewGame({ seed: 'tes', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Tes', kostType: 'campur', cityId: 'yogyakarta' });
    expect(yogyaAuto.meta.difficulty).toBe('mudah');
  });
});

describe('v1.2: Event DSL & 36 Kejadian Ekspansi', () => {
  it('predikat WorldCond baru (minRooms, unlockedNorth, lowSupply, minStaff) bekerja akurat', () => {
    const g = game();
    expect(worldOk(g, { minRooms: 7 })).toBe(false);
    g.finance.cash = 1_000_000_000;
    g.progress.xp = LEVEL_XP[GATES.ekspansi - 1]!;
    applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' });
    expect(worldOk(g, { minRooms: 7 })).toBe(true);

    expect(worldOk(g, { unlockedNorth: true })).toBe(false);
    g.world.unlockedNorth = true;
    expect(worldOk(g, { unlockedNorth: true })).toBe(true);

    expect(worldOk(g, { lowSupply: true })).toBe(false);
    g.supplies.token = 20;
    expect(worldOk(g, { lowSupply: true })).toBe(true);

    expect(worldOk(g, { minStaff: 1 })).toBe(false);
    applyCommand(g, { type: 'hire_staff', candidateId: g.staffCandidates[0]!.id });
    expect(worldOk(g, { minStaff: 1 })).toBe(true);
  });

  it('total kejadian bertambah 36 kejadian ekspansi v1.2', () => {
    expect(ALL_EVENTS.length).toBeGreaterThanOrEqual(341);
    const ekp = ALL_EVENTS.filter((e) => e.id.startsWith('ekp_'));
    expect(ekp.length).toBe(36);
  });
});

describe('v1.2: Audio Ambience v2 & Migrasi v11 -> v12', () => {
  it('SoundEngine ambience toggle tersimpan di storage dan aman di lingkungan Node', () => {
    const st = memStorage();
    const audio = new SoundEngine(st);
    expect(audio.isAmbienceOn()).toBe(false);
    expect(audio.toggleAmbience()).toBe(true);
    expect(audio.isAmbienceOn()).toBe(true);
    audio.setAmbienceMood('rain');
    expect(audio.getAmbienceMood()).toBe('rain');
    audio.setMuted(true);
    audio.setMuted(false);

    const reloaded = new SoundEngine(st);
    expect(reloaded.isAmbienceOn()).toBe(true);
  });

  it('migrasi v11 -> v12 menambahkan meta.cityId dan simulasi kota berbeda tetap deterministik', () => {
    const g = game();
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete (old.meta as Record<string, unknown>).cityId;
    (old.properties as Record<string, unknown>[])[0]!.city = 'Kota Contoh';
    const migrated = migrate({ version: 11, state: old }).state;
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.meta.cityId).toBe('bandung');
    expect(migrated.properties[0]!.city).toBe('Bandung');

    const runCity = (cityId: 'jakarta' | 'yogyakarta') => {
      const s = createNewGame({
        seed: `city-${cityId}`,
        playerName: 'Bu Sri',
        playerGender: 'ibu',
        kostName: 'Kost Nusantara',
        kostType: 'campur',
        difficulty: 'normal',
        mode: 'bebas',
        cityId,
      });
      for (let i = 0; i < 365; i++) {
        advanceDay(s);
        for (const p of [...s.events.pending]) applyCommand(s, { type: 'choose_event', pendingId: p.id, choice: 0 });
        for (const p of [...s.prospects]) applyCommand(s, { type: 'accept_prospect', id: p.id });
      }
      return s;
    };

    const a1 = runCity('jakarta');
    const a2 = runCity('jakarta');
    expect(JSON.stringify(a1)).toBe(JSON.stringify(a2));
    const y = runCity('yogyakarta');
    expect(Number.isFinite(a1.finance.cash)).toBe(true);
    expect(Number.isFinite(y.finance.cash)).toBe(true);
  });
});
