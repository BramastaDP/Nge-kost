import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay, makeCtx } from '../src/engine/game';
import { allRooms, findRoom } from '../src/engine/helpers';
import { applyEffects } from '../src/engine/events/effects';
import { eventParams, fireEvent } from '../src/engine/events/runtime';
import { EVENT_CATEGORIES } from '../src/engine/events/types';
import type { GameState } from '../src/engine/types';
import { ALL_EVENTS, EVENT_BY_ID } from '../src/data/events';
import { isValidFlag } from '../src/data/flags';
import { t } from '../src/i18n';
import { game } from './helpers';

function invariants(s: GameState, where: string): void {
  expect(Number.isFinite(s.finance.cash), `${where}: kas`).toBe(true);
  expect(s.reputation, `${where}: reputasi`).toBeGreaterThanOrEqual(0);
  expect(s.reputation, `${where}: reputasi`).toBeLessThanOrEqual(100);
  for (const tn of Object.values(s.tenants)) {
    for (const v of [tn.satisfaction, tn.stress, tn.health]) {
      expect(Number.isFinite(v) && v >= 0 && v <= 100, `${where}: statistik ${tn.name}`).toBe(true);
    }
    expect(tn.cash, `${where}: uang penghuni`).toBeGreaterThanOrEqual(0);
  }
  for (const r of allRooms(s)) {
    expect(r.condition >= 0 && r.condition <= 100, `${where}: kondisi`).toBe(true);
    expect(r.cleanliness >= 0 && r.cleanliness <= 100, `${where}: kebersihan`).toBe(true);
  }
  for (const k of Object.keys(s.events.flags)) expect(isValidFlag(k), `${where}: flag ${k}`).toBe(true);
}

/** Kost dengan dua penghuni bertetangga (kamar 1 dan 2) sebagai subjek dan pihak lain. */
function stage(): { s: GameState; subj: { tenantId: string; otherId: string; roomId: string } } {
  const s = game({ seed: 'panggung', difficulty: 'mudah' });
  const a = findRoom(s, 'room_1')!.tenantId;
  const b = findRoom(s, 'room_2')!.tenantId;
  const tenants = Object.values(s.tenants);
  const ta = a ? s.tenants[a]! : tenants[0]!;
  const tb = b && b !== ta.id ? s.tenants[b]! : tenants.find((x) => x.id !== ta.id)!;
  return { s, subj: { tenantId: ta.id, otherId: tb.id, roomId: ta.roomId! } };
}

describe('menjalankan seluruh konten kejadian', () => {
  it('setiap hasil dari setiap pilihan (dan "ignore") berjalan tanpa merusak state', () => {
    let ran = 0;
    for (const def of ALL_EVENTS) {
      const { s, subj } = stage();
      const ctx = makeCtx(s);
      const outs = [...def.choices.flatMap((c, ci) => c.outcomes.map((o, oi) => ({ o, tag: `c${ci}.o${oi}` }))), { o: def.ignore, tag: 'ignore' }];
      for (const { o, tag } of outs) {
        const copy = structuredClone(s);
        applyEffects(copy, makeCtx(copy), o.fx, subj, def.id);
        invariants(copy, `${def.id}.${tag}`);
        ran++;
      }
      // rantai: kejadian lanjutan bisa dimunculkan dengan subjek induk
      for (const f of outs.flatMap(({ o }) => o.fx)) {
        if (f.t !== 'chain') continue;
        const child = EVENT_BY_ID[f.id]!;
        const copy = structuredClone(s);
        fireEvent(copy, makeCtx(copy), child, subj);
        expect(copy.events.pending.some((p) => p.defId === child.id)).toBe(true);
      }
      void ctx;
    }
    expect(ran).toBeGreaterThan(0);
  });

  it('semua teks tampil lengkap: tidak ada {placeholder} yang tersisa', () => {
    const { s, subj } = stage();
    const p = eventParams(s, subj);
    for (const def of ALL_EVENTS) {
      const texts = [def.textKey, def.ignoreKey, ...def.choiceKeys.flatMap((c) => [c.label, ...c.outcomes])];
      for (const k of texts) expect(t(k, p), `${def.id}: ${k}`).not.toMatch(/[{}]/);
    }
  });
});

describe('simulasi 2 tahun dengan pemain yang menjawab kejadian', () => {
  it('kejadian muncul wajar, beragam, dan tidak menumpuk', () => {
    const seen = new Map<string, number>();
    const cats = new Set<string>();
    let total = 0;
    let maxPending = 0;
    for (const seed of ['alfa', 'beta', 'gama']) {
      const s = game({ seed, difficulty: 'normal' });
      for (let i = 0; i < 730; i++) {
        advanceDay(s);
        maxPending = Math.max(maxPending, s.events.pending.length);
        for (const p of [...s.events.pending]) {
          const def = EVENT_BY_ID[p.defId]!;
          // jawab dengan pilihan pertama yang terjangkau; kadang sengaja dibiarkan
          if (i % 7 === 0) continue;
          const idx = def.choices.findIndex((c) => !c.cost || c.cost * 1.5 < s.finance.cash);
          if (idx >= 0) applyCommand(s, { type: 'choose_event', pendingId: p.id, choice: idx });
        }
        for (const p of [...s.prospects]) applyCommand(s, { type: 'accept_prospect', id: p.id });
      }
      invariants(s, `seed ${seed}`);
      for (const h of s.events.history) {
        seen.set(h.defId, (seen.get(h.defId) ?? 0) + 1);
        cats.add(h.cat);
        total++;
      }
    }
    const perMonth = total / (3 * 24);
    expect(perMonth, 'kejadian per bulan').toBeGreaterThan(2);
    expect(perMonth, 'kejadian per bulan').toBeLessThan(12);
    expect(maxPending).toBeLessThanOrEqual(8);
    // variasi: bila konten sudah lengkap, banyak kejadian berbeda muncul dan tidak ada yang mendominasi
    if (ALL_EVENTS.length >= 100) {
      expect(seen.size, 'jumlah kejadian berbeda').toBeGreaterThan(40);
      expect(cats.size, 'kategori yang muncul').toBeGreaterThanOrEqual(EVENT_CATEGORIES.length - 1);
      const top = Math.max(...seen.values());
      expect(top / total, 'dominasi satu kejadian').toBeLessThan(0.08);
    }
  }, 60_000);
});
