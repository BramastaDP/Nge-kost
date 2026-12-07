import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { bizCompetition, bizPromoCost, MAX_BIZ_RIVALS, playerStrength, promoActive } from '../src/systems/competition';
import { buildingIncome } from '../src/systems/invest';
import { hasKey } from '../src/i18n';
import { LOTS } from '../src/data/world';
import type { GameState, Holding } from '../src/engine/types';

const fresh = (seed = 'COMP') => {
  const g = createNewGame({ seed, playerName: 'A', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'bandung' });
  g.finance.cash = 900_000_000; g.progress.xp = 9999; g.reputation = 70;
  const lot = LOTS.find((l) => !l.requiresNorth)!;
  expect(applyCommand(g, { type: 'buy_lot', lotId: lot.id }).ok).toBe(true);
  expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'minimarket' }).ok).toBe(true);
  return { g, lot, h: g.holdings[0]! as Holding };
};

function run(g: GameState, days: number): void {
  for (let d = 0; d < days; d++) { advanceDay(g); g.events.pending = []; g.prospects = []; g.finance.cash = Math.max(g.finance.cash, 500_000_000); }
}

describe('persaingan usaha kavling', () => {
  it('tanpa pesaing pangsa penuh (×1,00); pesaing menurunkan pangsa dan pendapatan, tetap dalam batas 0,6-1', () => {
    const { g, h } = fresh();
    expect(bizCompetition(g, h)).toMatchObject({ share: 1, mult: 1 });
    const base = buildingIncome(g, 'minimarket', 0, 1, h).revenue;
    h.rivals = [{ id: 'r1', name: 'Pesaing A', strength: 50, sinceDay: 0 }, { id: 'r2', name: 'Pesaing B', strength: 50, sinceDay: 0 }];
    const c = bizCompetition(g, h);
    expect(c.share).toBeLessThan(1);
    expect(c.mult).toBeGreaterThanOrEqual(0.6);
    expect(c.mult).toBeLessThan(1);
    expect(buildingIncome(g, 'minimarket', 0, 1, h).revenue).toBeLessThan(base);
    // tanpa memberi usaha (hitungan lama) tidak berubah
    expect(buildingIncome(g, 'minimarket', 0, 1).revenue).toBe(base);
  });

  it('promo menambah kekuatan, memotong kas, dan tidak bisa ditumpuk', () => {
    const { g, lot, h } = fresh();
    const p0 = playerStrength(g, h);
    const cost = bizPromoCost(g, h);
    const cash0 = g.finance.cash;
    expect(applyCommand(g, { type: 'biz_promo', lotId: lot.id }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash0 - cost);
    expect(promoActive(g, h)).toBe(true);
    expect(playerStrength(g, h)).toBeGreaterThan(p0);
    expect(applyCommand(g, { type: 'biz_promo', lotId: lot.id })).toMatchObject({ ok: false, error: 'err.promo_active' });
    g.finance.cash = 0;
    run(g, 31);
    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'biz_promo', lotId: lot.id })).toMatchObject({ ok: false, error: 'err.no_cash' });
  });

  it('seiring waktu pesaing datang dan pergi (maks. 3), pesan masuk ke inbox, dan hasilnya deterministik', () => {
    const a = fresh('DET'), b = fresh('DET');
    run(a.g, 540); run(b.g, 540);
    expect(JSON.stringify(a.h.rivals)).toBe(JSON.stringify(b.h.rivals));
    const msgs = a.g.inbox.filter((m) => m.textKey.startsWith('msg.biz_rival_'));
    expect(msgs.length).toBeGreaterThan(0);
    expect((a.h.rivals ?? []).length).toBeLessThanOrEqual(MAX_BIZ_RIVALS);
    for (const m of msgs) expect(hasKey(m.textKey), m.textKey).toBe(true);
  }, 60000);

  it('usaha baru tidak langsung kedatangan pesaing (masa tenang 45 hari)', () => {
    const { g, h } = fresh('GRACE');
    run(g, 40);
    expect(h.rivals ?? []).toHaveLength(0);
  });

  it('save lama tanpa bidang pesaing tetap aman', () => {
    const { g, h } = fresh();
    delete (h as { rivals?: unknown }).rivals;
    delete (h as { promoUntilDay?: unknown }).promoUntilDay;
    expect(() => run(g, 120)).not.toThrow();
    expect(hasKey('err.promo_active')).toBe(true);
  });
});
