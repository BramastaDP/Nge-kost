import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { worldOk } from '../src/engine/events/conditions';
import { advanceDay } from '../src/engine/game';
import { allRooms, livingTenants } from '../src/engine/helpers';
import { createNewGame, SAVE_VERSION } from '../src/engine/newGame';
import { CHALLENGES } from '../src/data/challenges';
import { ALL_EVENTS } from '../src/data/events';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate, SaveManager, type StorageLike } from '../src/save';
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

describe('M9: Konten kejadian 300+ & syarat rule', () => {
  it('total kejadian mencapai minimal 300 dan memuat kejadian berbasis aturan', () => {
    expect(ALL_EVENTS.length).toBeGreaterThanOrEqual(300);
    const ruleEvents = ALL_EVENTS.filter((e) => !!e.world?.rule);
    expect(ruleEvents.length).toBeGreaterThanOrEqual(10);
  });

  it('worldOk menyaring berdasarkan tingkat keketatan aturan kost', () => {
    const g = game();
    applyCommand(g, { type: 'set_rule', rule: 'tamu', option: 'bebas' });
    expect(worldOk(g, { rule: { id: 'tamu', maxLevel: 0 } })).toBe(true);
    expect(worldOk(g, { rule: { id: 'tamu', minLevel: 2 } })).toBe(false);

    applyCommand(g, { type: 'set_rule', rule: 'tamu', option: 'dilarang_menginap' });
    expect(worldOk(g, { rule: { id: 'tamu', minLevel: 2 } })).toBe(true);
    expect(worldOk(g, { rule: { id: 'tamu', maxLevel: 0 } })).toBe(false);
  });
});

describe('M9: Balancing simulasi (D11)', () => {
  it('pemain yang merawat kost & harga wajar jauh mengungguli pemain lalai berharga mahal', () => {
    const good = game({ seed: 'bal-good' });
    good.finance.cash = 50_000_000;
    const bad = game({ seed: 'bal-bad' });
    for (const r of allRooms(bad)) r.rent = Math.round(r.rent * 1.5);

    for (let i = 0; i < 365; i++) {
      advanceDay(good);
      for (const p of [...good.prospects]) applyCommand(good, { type: 'accept_prospect', id: p.id });
      for (const p of [...good.events.pending]) applyCommand(good, { type: 'choose_event', pendingId: p.id, choice: 0 });
      if (i % 30 === 0) {
        for (const r of allRooms(good)) {
          if (r.cleanliness < 75) applyCommand(good, { type: 'clean_room', roomId: r.id });
          if (r.condition < 70) applyCommand(good, { type: 'repair_room', roomId: r.id });
        }
      }

      advanceDay(bad);
      for (const p of [...bad.prospects]) applyCommand(bad, { type: 'accept_prospect', id: p.id });
    }

    const avgSat = (s: typeof good) => {
      const ts = livingTenants(s);
      return ts.length ? ts.reduce((a, t) => a + t.satisfaction, 0) / ts.length : 0;
    };
    expect(avgSat(good)).toBeGreaterThan(avgSat(bad) + 10);
    expect(good.reputation).toBeGreaterThan(bad.reputation + 10);
  });
});

describe('M9: Mode Tantangan', () => {
  it('semua 3 skenario punya kunci i18n lengkap', () => {
    expect(CHALLENGES.length).toBe(3);
    for (const c of CHALLENGES) {
      expect(hasKey(`challenge.${c.id}`), c.id).toBe(true);
      expect(hasKey(`challengedesc.${c.id}`), c.id).toBe(true);
      expect(hasKey(`challengegoal.${c.id}`), c.id).toBe(true);
    }
  });

  it('setup awal skenario diterapkan dengan benar dan status menang/kalah bekerja', () => {
    const g1 = createNewGame({
      seed: 'ch-sepi',
      playerName: 'Bu Sri',
      playerGender: 'ibu',
      kostName: 'Kost Sepi',
      kostType: 'putri',
      difficulty: 'normal',
      mode: 'tantangan',
      challengeId: 'kost_sepi',
    });
    expect(g1.challenge?.id).toBe('kost_sepi');
    expect(g1.challenge?.status).toBe('active');
    expect(livingTenants(g1).length).toBeLessThanOrEqual(1);
    expect(g1.reputation).toBe(35);
    expect(g1.finance.cash).toBe(5_000_000);

    // Penuhi syarat menang kost_sepi
    for (const r of allRooms(g1)) if (!r.tenantId) r.tenantId = 'ten_win';
    g1.reputation = 75;
    const xpBefore = g1.progress.xp;
    advanceDay(g1);
    expect(g1.challenge?.status).toBe('won');
    expect(g1.progress.xp).toBeGreaterThanOrEqual(xpBefore + 200);
    expect(g1.journal.entries.some((e) => e.textKey === 'journal.challenge_won')).toBe(true);

    // Uji kalah saat tenggat lewat
    const g2 = createNewGame({
      seed: 'ch-utang',
      playerName: 'Pak Budi',
      playerGender: 'bapak',
      kostName: 'Kost Utang',
      kostType: 'campur',
      difficulty: 'normal',
      mode: 'tantangan',
      challengeId: 'utang_menumpuk',
    });
    expect(g2.loans.length).toBe(1);
    expect(g2.finance.cash).toBe(3_000_000);
    g2.clock.elapsedDays = g2.challenge!.deadlineDay;
    advanceDay(g2);
    expect(g2.challenge?.status).toBe('lost');
    expect(g2.journal.entries.some((e) => e.textKey === 'journal.challenge_lost')).toBe(true);
  });
});

describe('M9: Audio & Save v9 → v10', () => {
  it('SoundEngine aman di lingkungan Node dan menyimpan status bisu', () => {
    const st = memStorage();
    const audio = new SoundEngine(st);
    expect(audio.isMuted()).toBe(false);
    expect(() => audio.play('coin')).not.toThrow();
    expect(audio.toggleMute()).toBe(true);
    expect(new SoundEngine(st).isMuted()).toBe(true);
  });

  it('migrasi v9 ke v10 menambah challenge null dan menjaga determinisme', () => {
    const g = game({ seed: 'v10-det' });
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete old.challenge;
    const out = migrate({ version: 9, state: old }).state;
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.challenge).toBeNull();

    const sm = new SaveManager(memStorage());
    for (let i = 0; i < 30; i++) advanceDay(g);
    sm.save('1', g);
    const loaded = sm.load('1')!;
    for (let i = 0; i < 30; i++) {
      advanceDay(g);
      advanceDay(loaded);
    }
    expect(JSON.stringify(loaded)).toBe(JSON.stringify(g));
  });
});
