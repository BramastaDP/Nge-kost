import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { fireEvent } from '../src/engine/events/runtime';
import { allRooms, livingTenants } from '../src/engine/helpers';
import { createNewGame, SAVE_VERSION } from '../src/engine/newGame';
import type { GameState } from '../src/engine/types';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { EVENT_BY_ID } from '../src/data/events';
import { GATES, LEVEL_XP } from '../src/data/progress';
import { STORY_ARCS } from '../src/data/stories';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate, SaveManager, type StorageLike } from '../src/save';
import { LegacyStore } from '../src/save/legacy';
import { achievementStatuses } from '../src/systems/achievements';
import { addJournal, alumniSummary, MAX_JOURNAL } from '../src/systems/journal';
import { buildLegacyRecord, canRetire, juraganStyle } from '../src/systems/legacy';
import { storyStatuses } from '../src/systems/stories';
import { settleAndLeave } from '../src/systems/tenants';
import { game } from './helpers';

function memStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const rich = (g: GameState): GameState => {
  g.finance.cash = 1e9;
  return g;
};

const lvl = (g: GameState, level: number): GameState => {
  g.progress.xp = LEVEL_XP[level - 1]!;
  return g;
};

function nextMonth(g: GameState): void {
  let guard = 0;
  do advanceDay(g); while (g.clock.date.d !== 1 && guard++ < 40);
}

describe('Buku Catatan & Alumni', () => {
  it('mencatat pembukaan kost sejak awal dan membatasi maks 120 entri', () => {
    const g = game();
    expect(g.journal.entries.length).toBe(1);
    expect(g.journal.entries[0]!.textKey).toBe('journal.opened');

    for (let i = 0; i < MAX_JOURNAL + 25; i++) {
      addJournal(g, { kind: 'info' as never, textKey: 'journal.build_warung', params: {} });
    }
    expect(g.journal.entries.length).toBe(MAX_JOURNAL);
  });

  it('mencatat aksi penting (lahan, warung, pindah penghuni) dan merangkum alumni', () => {
    const g = rich(lvl(game({ difficulty: 'mudah' }), GATES.investasi));
    expect(applyCommand(g, { type: 'build_warung' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'upgrade_warung' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_belakang' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_belakang', kind: 'kontrakan' }).ok).toBe(true);

    const keys = g.journal.entries.map((e) => e.textKey);
    expect(keys).toContain('journal.build_warung');
    expect(keys).toContain('journal.upgrade_warung');
    expect(keys).toContain('journal.buy_lot');
    expect(keys).toContain('journal.build_on_lot');

    const [t1, t2] = livingTenants(g);
    t1!.status = 'pamit';
    t1!.leaveReason = 'lulus';
    t1!.leaveOn = { ...g.clock.date };
    advanceDay(g);

    expect(g.journal.entries.some((e) => e.textKey === 'journal.tenant_left_good')).toBe(true);
    settleAndLeave(g, t2!, 'kabur', false);
    const sum = alumniSummary(g);
    expect(sum.alumni).toBeGreaterThanOrEqual(2);
    expect(sum.goodLeaves).toBeGreaterThanOrEqual(1);
    expect(sum.badLeaves).toBeGreaterThanOrEqual(1);
  });
});

describe('Cerita Jangka Panjang', () => {
  it('semua 4 alur cerita punya kunci i18n dan kejadian valid', () => {
    expect(STORY_ARCS.length).toBe(4);
    for (const arc of STORY_ARCS) {
      expect(hasKey(`story.${arc.id}`), arc.id).toBe(true);
      expect(hasKey(`storydesc.${arc.id}`), arc.id).toBe(true);
      for (const ch of arc.chapters) expect(EVENT_BY_ID[ch], ch).toBeDefined();
      for (const end of arc.endings) expect(hasKey(`storyend.${arc.id}.${end.id}`), end.id).toBe(true);
    }
  });

  it('alur 3 bab skripsi_larut berjalan sampai selesai dan memberi XP + catatan', () => {
    const g = rich(game());
    const [t] = livingTenants(g);
    const ctx = makeCtx(g);
    const p1 = fireEvent(g, ctx, EVENT_BY_ID.cerita_skripsi_1!, { tenantId: t!.id, roomId: t!.roomId ?? undefined });
    expect(applyCommand(g, { type: 'choose_event', pendingId: p1.id, choice: 0 }).ok).toBe(true);
    advanceDay(g);
    expect(storyStatuses(g).find((s) => s.def.id === 'skripsi_larut')?.state).toBe('berjalan');

    // Majukan sampai bab 2 muncul dari antrean
    for (let i = 0; i < 15; i++) {
      advanceDay(g);
      const p2 = g.events.pending.find((p) => p.defId === 'cerita_skripsi_2');
      if (p2) {
        expect(applyCommand(g, { type: 'choose_event', pendingId: p2.id, choice: 0 }).ok).toBe(true);
        break;
      }
    }

    for (let i = 0; i < 15; i++) {
      advanceDay(g);
      const p3 = g.events.pending.find((p) => p.defId === 'cerita_skripsi_3');
      if (p3) {
        const xpBefore = g.progress.xp;
        expect(applyCommand(g, { type: 'choose_event', pendingId: p3.id, choice: 0 }).ok).toBe(true);
        advanceDay(g);
        const st = storyStatuses(g).find((s) => s.def.id === 'skripsi_larut')!;
        expect(st.state).toBe('selesai');
        expect(st.ending).toBe('syukuran');
        expect(g.progress.xp).toBeGreaterThan(xpBefore);
        expect(g.journal.entries.some((e) => e.textKey === 'journal.story_end')).toBe(true);
        return;
      }
    }
    throw new Error('Bab 3 skripsi tidak muncul tepat waktu');
  });

  it('jalur singkat liputan_media dan paguyuban_juragan langsung menuntaskan cerita', () => {
    const g = game();
    const pLip = fireEvent(g, makeCtx(g), EVENT_BY_ID.cerita_liputan_1!, {});
    applyCommand(g, { type: 'choose_event', pendingId: pLip.id, choice: 2 });
    const pPag = fireEvent(g, makeCtx(g), EVENT_BY_ID.cerita_paguyuban_1!, {});
    applyCommand(g, { type: 'choose_event', pendingId: pPag.id, choice: 2 });
    advanceDay(g);

    expect(g.stories.completed.liputan_media?.ending).toBe('privat');
    expect(g.stories.completed.paguyuban_juragan?.ending).toBe('mandiri');
    expect(g.achievements.unlocked.penulis_cerita).toBeDefined();
  });
});

describe('Pencapaian Bermedali', () => {
  it('semua 14 medali punya teks i18n lengkap dan unik', () => {
    expect(ACHIEVEMENTS.length).toBe(14);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(14);
    for (const a of ACHIEVEMENTS) {
      expect(hasKey(`ach.${a.id}`), a.id).toBe(true);
      expect(hasKey(`achdesc.${a.id}`), a.id).toBe(true);
    }
  });

  it('terbuka otomatis saat syarat terpenuhi, hanya sekali, dan mencatat di buku catatan', () => {
    const g = rich(lvl(game(), GATES.warung));
    for (const r of allRooms(g)) if (!r.tenantId) r.tenantId = 'ten_fake';
    applyCommand(g, { type: 'build_warung' });
    applyCommand(g, { type: 'upgrade_warung' });
    applyCommand(g, { type: 'upgrade_warung' });

    const xpBefore = g.progress.xp;
    advanceDay(g);
    const unlocked = achievementStatuses(g).filter((a) => a.unlocked).map((a) => a.def.id);
    expect(unlocked).toContain('penuh_pertama');
    expect(unlocked).toContain('warung_laris');
    expect(g.progress.xp).toBeGreaterThan(xpBefore);

    const countBefore = g.journal.entries.filter((e) => e.textKey === 'journal.achievement').length;
    advanceDay(g);
    const countAfter = g.journal.entries.filter((e) => e.textKey === 'journal.achievement').length;
    expect(countAfter).toBe(countBefore);
  });

  it('medali tahan_badai terbuka bila untung di tengah resesi', () => {
    const g = rich(game());
    g.market.regime = 'resesi';
    g.market.regimeUntilDay = 999;
    nextMonth(g);
    // Pastikan bulan lalu untung dengan memberi pemasukan sewa
    g.finance.reports.push({
      period: '2026-02',
      income: { sewa: 5_000_000 },
      expense: { listrik: 500_000 },
      totalIncome: 5_000_000,
      totalExpense: 500_000,
      net: 4_500_000,
      occupancyPct: 100,
      cashEnd: g.finance.cash,
    });
    g.market.history.push({ period: '2026-02', rentIndex: 0.9, regime: 'resesi' });
    // Simulasikan awal bulan pada hari 1
    while (g.clock.date.d !== 1) advanceDay(g);
    expect(g.stats.resesiProfit ?? 0).toBeGreaterThanOrEqual(0);
    // Panggil langsung kondisi onMonthStart untuk memastikan resesi untung terdeteksi
    g.clock.date = { y: 2026, m: 3, d: 31 };
    g.finance.ledger.push({ date: { y: 2026, m: 3, d: 10 }, period: '2026-03', kind: 'income', category: 'sewa', amount: 10_000_000 });
    g.market.regime = 'resesi';
    g.market.regimeUntilDay = 999;
    advanceDay(g);
    expect(g.achievements.unlocked.tahan_badai).toBeDefined();
  });
});

describe('Gaya Juragan & Warisan', () => {
  it('gaya juragan mencerminkan cara bermain', () => {
    const g = rich(lvl(game(), GATES.cabang));
    g.clock.elapsedDays = 90;
    applyCommand(g, { type: 'build_warung' });
    applyCommand(g, { type: 'upgrade_warung' });
    applyCommand(g, { type: 'upgrade_warung' });
    applyCommand(g, { type: 'buy_lot', lotId: 'lot_belakang' });
    applyCommand(g, { type: 'build_on_lot', lotId: 'lot_belakang', kind: 'kontrakan' });
    expect(juraganStyle(g).id).toBe('pebisnis_ulung');

    const gTegas = game();
    gTegas.clock.elapsedDays = 90;
    for (const rule of ['tamu', 'jam_malam', 'rokok', 'hewan', 'masak'] as const) {
      applyCommand(gTegas, { type: 'set_rule', rule, option: 'dilarang' in (rule === 'rokok' || rule === 'hewan' ? { dilarang: 1 } : {}) ? 'dilarang' : rule === 'tamu' ? 'ketat' : rule === 'jam_malam' ? 'ketat' : 'terbatas' });
    }
    for (const t of livingTenants(gTegas)) {
      t.compliance = 95;
      t.satisfaction = 40;
      t.openViolations = [];
    }
    expect(juraganStyle(gTegas).id).toBe('juragan_tegas');
  });

  it('pensiun menolak sebelum syarat dan berhasil sesudahnya; LegacyStore menyimpan & membuka bekal', () => {
    const g = game();
    expect(canRetire(g)).toBe(false);
    expect(applyCommand(g, { type: 'retire_kost' })).toMatchObject({ ok: false, error: 'err.cant_retire' });

    g.clock.elapsedDays = 365;
    g.reputation = 75;
    g.finance.cash = 70_000_000;
    g.credit = 70;
    for (let i = 0; i < 4; i++) g.achievements.unlocked[`a_${i}`] = { ...g.clock.date };
    expect(canRetire(g)).toBe(true);
    expect(applyCommand(g, { type: 'retire_kost' }).ok).toBe(true);
    expect(g.legacy.retired).toBe(true);
    expect(g.legacy.record).not.toBeNull();
    expect(applyCommand(g, { type: 'retire_kost' })).toMatchObject({ ok: false, error: 'err.already_retired' });

    const ls = new LegacyStore(memStorage());
    const archive = ls.record(g.legacy.record!, g);
    expect(archive.generations).toBe(1);
    expect(archive.unlockedPerks).toEqual(
      expect.arrayContaining(['nama_harum', 'modal_warisan', 'kredit_keluarga', 'langganan_tukang']),
    );

    const g2 = createNewGame({
      seed: 'gen-2',
      playerName: 'Pak Budi',
      playerGender: 'bapak',
      kostName: 'Kost Melati II',
      kostType: 'campur',
      difficulty: 'normal',
      mode: 'cerita',
      generation: 2,
      legacyPerks: archive.unlockedPerks,
    });
    const base = createNewGame({
      seed: 'gen-2',
      playerName: 'Pak Budi',
      playerGender: 'bapak',
      kostName: 'Kost Melati II',
      kostType: 'campur',
      difficulty: 'normal',
      mode: 'cerita',
    });
    expect(g2.reputation).toBe(base.reputation + 10);
    expect(g2.finance.cash).toBe(base.finance.cash + 5_000_000);
    expect(g2.credit).toBe(base.credit + 15);
    expect(g2.properties[0]!.rooms[0]!.condition).toBe(base.properties[0]!.rooms[0]!.condition + 15);
    // RNG deterministik tidak terpengaruh perk warisan
    expect(g2.rng).toEqual(base.rng);
    expect(buildLegacyRecord(g).score).toBeGreaterThan(0);
  });
});

describe('Save v8 → v9 & Simulasi Panjang', () => {
  it('migrasi v8 ke v9 mengisi journal, achievements, stories, legacy dengan benar', () => {
    const g = game();
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    for (const k of ['journal', 'achievements', 'stories', 'legacy']) delete old[k];
    const out = migrate({ version: 8, state: old }).state;
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.journal).toEqual({ entries: [] });
    expect(out.achievements).toEqual({ unlocked: {} });
    expect(out.stories).toEqual({ completed: {} });
    expect(out.legacy).toEqual({ generation: 1, perks: [], retired: false, record: null });
    for (let i = 0; i < 30; i++) advanceDay(out);
  });

  it('save dan muat v9 mempertahankan determinisme 100%', () => {
    const sm = new SaveManager(memStorage());
    const a = game({ seed: 'det-v9' });
    for (let i = 0; i < 45; i++) advanceDay(a);
    sm.save('1', a);
    const b = sm.load('1')!;
    for (let i = 0; i < 60; i++) {
      advanceDay(a);
      advanceDay(b);
    }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('simulasi 2 tahun dengan M8 penuh berjalan sehat tanpa NaN', () => {
    const g = game({ seed: 'm8-full-2yr' });
    for (let i = 0; i < 730; i++) {
      advanceDay(g);
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    expect(Number.isFinite(g.finance.cash)).toBe(true);
    expect(Number.isFinite(g.reputation)).toBe(true);
    expect(g.journal.entries.length).toBeGreaterThan(0);
    expect(Object.keys(g.achievements.unlocked).length).toBeGreaterThanOrEqual(1);
  });
});
