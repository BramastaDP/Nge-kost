import { describe, expect, it } from 'vitest';
import { SEASON_IDS } from '../src/data/calendar';
import { ALL_EVENTS, EVENT_BY_ID } from '../src/data/events';
import { isValidFlag } from '../src/data/flags';
import { OCCUPATION_BY_ID, REGION_BY_ID } from '../src/data/people';
import { HABITS, TRAITS } from '../src/data/personality';
import { RULE_BY_ID } from '../src/data/rules';
import { EVENT_CATEGORIES, type Effect, type RegisteredEvent, type TenantCond } from '../src/engine/events/types';
import { hasKey } from '../src/i18n';

const ALLOWED_PLACEHOLDERS = new Set(['name', 'room', 'other', 'bu', 'sorry', 'kost']);
const FACILITIES = ['ac', 'kipas', 'kasur', 'lemari', 'meja', 'jendela', 'ventilasi'];
const REASONS = ['lulus', 'pindah_kerja', 'menikah', 'pulang_kampung', 'tidak_betah', 'diusir', 'kabur'];
const RELIGIONS = ['islam', 'kristen', 'katolik', 'hindu', 'buddha', 'konghucu'];

const allTexts = (e: RegisteredEvent): string[] => [
  e.text, e.ignore.result,
  ...e.choices.flatMap((c) => [c.label, ...c.outcomes.map((o) => o.result)]),
];
const allEffects = (e: RegisteredEvent): Effect[] => [
  ...e.ignore.fx, ...e.choices.flatMap((c) => c.outcomes.flatMap((o) => o.fx)),
];
const placeholders = (s: string): string[] => [...s.matchAll(/\{(\w+)(?:\|\w+)?\}/g)].map((m) => m[1]!);

/** Induk dari kejadian lanjutan (yang memanggilnya lewat efek chain). */
const parentsOf = (id: string): RegisteredEvent[] =>
  ALL_EVENTS.filter((e) => allEffects(e).some((f) => f.t === 'chain' && f.id === id));

function tenantCondOk(c: TenantCond | true | undefined, where: string): void {
  if (!c || c === true) return;
  if (c.trait) expect(c.trait in TRAITS, `${where}: trait ${c.trait}`).toBe(true);
  if (c.noTrait) expect(c.noTrait in TRAITS, `${where}: noTrait`).toBe(true);
  if (c.habit) expect(c.habit in HABITS, `${where}: habit ${c.habit}`).toBe(true);
  for (const o of c.occupation ?? []) expect(o in OCCUPATION_BY_ID, `${where}: occupation ${o}`).toBe(true);
  for (const r of c.religion ?? []) expect(RELIGIONS.includes(r), `${where}: religion ${r}`).toBe(true);
  for (const r of c.region ?? []) expect(r in REGION_BY_ID, `${where}: region ${r}`).toBe(true);
}

describe('validasi kejadian', () => {
  it('id unik dan berformat huruf_kecil_garis_bawah', () => {
    const ids = ALL_EVENTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id, id).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it('struktur dasar: kategori, bobot, pilihan, teks', () => {
    for (const e of ALL_EVENTS) {
      expect(EVENT_CATEGORIES.includes(e.cat), `${e.id}: kategori`).toBe(true);
      expect(e.weight, `${e.id}: weight`).toBeGreaterThan(0);
      expect(e.weight, `${e.id}: weight`).toBeLessThanOrEqual(12);
      if (e.cooldown !== undefined) expect(e.cooldown, `${e.id}: cooldown`).toBeGreaterThanOrEqual(1);
      expect(e.choices.length, `${e.id}: jumlah pilihan`).toBeGreaterThanOrEqual(2);
      expect(e.choices.length, `${e.id}: jumlah pilihan`).toBeLessThanOrEqual(4);
      expect(e.text.length, `${e.id}: teks`).toBeGreaterThan(20);
      expect(e.text.length, `${e.id}: teks`).toBeLessThanOrEqual(450);
      for (const c of e.choices) {
        expect(c.label.length, `${e.id}: label`).toBeGreaterThan(3);
        expect(c.label.length, `${e.id}: label`).toBeLessThanOrEqual(80);
        expect(c.outcomes.length, `${e.id}: outcome`).toBeGreaterThanOrEqual(1);
        if (c.cost !== undefined) {
          expect(c.cost, `${e.id}: cost`).toBeGreaterThan(0);
          expect(c.cost, `${e.id}: cost`).toBeLessThanOrEqual(20_000_000);
        }
        for (const o of c.outcomes) {
          expect(o.result.length, `${e.id}: hasil`).toBeGreaterThan(10);
          expect(o.result.length, `${e.id}: hasil`).toBeLessThanOrEqual(420);
          expect(o.fx.length, `${e.id}: hasil tanpa efek`).toBeGreaterThan(0);
          if (o.w !== undefined) expect(o.w).toBeGreaterThan(0);
        }
      }
      expect(e.ignore.result.length, `${e.id}: ignore`).toBeGreaterThan(10);
    }
  });

  it('semua pilihan punya akibat yang berbeda', () => {
    for (const e of ALL_EVENTS) {
      const sigs = e.choices.map((c) => JSON.stringify([c.cost ?? 0, c.outcomes.map((o) => o.fx)]));
      expect(new Set(sigs).size, `${e.id}: ada pilihan kembar`).toBe(sigs.length);
    }
  });

  it('efek dalam batas wajar dan id/bendera valid', () => {
    for (const e of ALL_EVENTS) {
      for (const f of allEffects(e)) {
        const w = `${e.id}: ${f.t}`;
        switch (f.t) {
          case 'money': expect(Math.abs(f.v), w).toBeLessThanOrEqual(50_000_000); expect(f.v, w).not.toBe(0); break;
          case 'rep': expect(Math.abs(f.v), w).toBeLessThanOrEqual(5); break;
          case 'sat': expect(Math.abs(f.v), w).toBeLessThanOrEqual(25); break;
          case 'stress': expect(Math.abs(f.v), w).toBeLessThanOrEqual(25); break;
          case 'bond': expect(Math.abs(f.v), w).toBeLessThanOrEqual(30); expect(f.kind, w).toMatch(/^[a-z_]+$/); break;
          case 'room': expect(Math.abs(f.v), w).toBeLessThanOrEqual(60); break;
          case 'tenantCash': expect(Math.abs(f.v), w).toBeLessThanOrEqual(10_000_000); break;
          case 'sick': expect(f.days, w).toBeGreaterThanOrEqual(1); expect(f.days, w).toBeLessThanOrEqual(14); break;
          case 'leave': expect(REASONS.includes(f.reason), w).toBe(true); break;
          case 'flag': expect(isValidFlag(f.key), `${w} ${f.key}`).toBe(true); expect(f.days === -1 || (f.days >= 1 && f.days <= 365), w).toBe(true); break;
          case 'clearFlag': expect(isValidFlag(f.key), w).toBe(true); break;
          case 'chain': {
            const target = EVENT_BY_ID[f.id];
            expect(target, `${w} → ${f.id} tidak ada`).toBeDefined();
            expect(target?.chain, `${w} → ${f.id} harus chain: true`).toBe(true);
            expect(f.days, w).toBeGreaterThanOrEqual(1);
            break;
          }
          case 'promise': expect(f.days, w).toBeGreaterThanOrEqual(1); expect(f.days, w).toBeLessThanOrEqual(30); break;
          case 'habit': expect(f.habit in HABITS, w).toBe(true); break;
          case 'rift': expect(Math.abs(f.v), w).toBeLessThanOrEqual(30); break;
          case 'evict': break;
        }
      }
    }
  });

  it('syarat kondisi valid', () => {
    for (const e of ALL_EVENTS) {
      const w = e.world;
      for (const m of w?.months ?? []) expect(m >= 1 && m <= 12, `${e.id}: bulan`).toBe(true);
      for (const s of ([] as string[]).concat(w?.season ?? [])) expect(SEASON_IDS.includes(s as never), `${e.id}: musim ${s}`).toBe(true);
      if (w?.flag) expect(isValidFlag(w.flag), `${e.id}: flag`).toBe(true);
      if (w?.noFlag) expect(isValidFlag(w.noFlag), `${e.id}: noFlag`).toBe(true);
      if (w?.rule) expect(w.rule.id in RULE_BY_ID, `${e.id}: rule ${w.rule.id}`).toBe(true);
      tenantCondOk(e.subject?.tenant, `${e.id}.tenant`);
      tenantCondOk(e.subject?.other, `${e.id}.other`);
      if (e.subject?.room?.facility) expect(FACILITIES.includes(e.subject.room.facility), `${e.id}: fasilitas`).toBe(true);
      for (const b of e.boost ?? []) {
        expect(b.mult, `${e.id}: boost`).toBeGreaterThan(0);
        tenantCondOk(b.tenant, `${e.id}.boost`);
        if (b.world?.flag) expect(isValidFlag(b.world.flag)).toBe(true);
      }
    }
  });

  it('placeholder dikenal dan subjeknya tersedia', () => {
    for (const e of ALL_EVENTS) {
      const parents = e.chain ? parentsOf(e.id) : [];
      const hasTenant = (d: RegisteredEvent): boolean => !!d.subject?.tenant || (!!d.subject?.room && d.subject.room.occupied !== false);
      const hasOther = (d: RegisteredEvent): boolean => !!d.subject?.other || !!d.subject?.neighbor;
      const sourceTenant = e.chain ? parents.length > 0 && parents.every(hasTenant) : hasTenant(e);
      const sourceOther = e.chain ? parents.length > 0 && parents.every(hasOther) : hasOther(e);
      const sourceRoom = e.chain ? parents.length > 0 && parents.every((p) => hasTenant(p) || !!p.subject?.room) : hasTenant(e) || !!e.subject?.room;
      for (const txt of allTexts(e)) {
        for (const p of placeholders(txt)) {
          expect(ALLOWED_PLACEHOLDERS.has(p), `${e.id}: placeholder {${p}} tidak dikenal`).toBe(true);
          if (p === 'name') expect(sourceTenant, `${e.id}: {name} butuh subject.tenant`).toBe(true);
          if (p === 'other') expect(sourceOther, `${e.id}: {other} butuh subject.other atau neighbor`).toBe(true);
          if (p === 'room') expect(sourceRoom, `${e.id}: {room} butuh subject.room atau tenant`).toBe(true);
        }
      }
      for (const f of allEffects(e)) {
        const to = 'to' in f ? f.to : undefined;
        if (to === 'subject' && f.t !== 'room') expect(sourceTenant, `${e.id}: efek ${f.t} ke subject tanpa tenant`).toBe(true);
        if (to === 'subject' && f.t === 'room') expect(sourceRoom, `${e.id}: efek room ke subject tanpa kamar`).toBe(true);
        if (to === 'other') expect(sourceOther, `${e.id}: efek ${f.t} ke other tanpa other`).toBe(true);
        if (to === 'neighbors') expect(sourceTenant, `${e.id}: efek ke neighbors tanpa tenant`).toBe(true);
        if (f.t === 'promise') expect(sourceTenant && sourceRoom, `${e.id}: promise butuh tenant`).toBe(true);
      }
    }
  });

  it('kejadian lanjutan punya induk, dan tidak yatim', () => {
    for (const e of ALL_EVENTS.filter((x) => x.chain)) expect(parentsOf(e.id).length, `${e.id}: tidak ada yang memanggil`).toBeGreaterThan(0);
  });

  it('semua teks terdaftar di kamus', () => {
    for (const e of ALL_EVENTS) {
      expect(hasKey(e.textKey)).toBe(true);
      expect(hasKey(e.ignoreKey)).toBe(true);
      for (const c of e.choiceKeys) { expect(hasKey(c.label)).toBe(true); for (const k of c.outcomes) expect(hasKey(k)).toBe(true); }
    }
  });
});
