import { ENGINE_REV } from '../src/engine/rev';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame, type NewGameOptions } from '../src/engine/newGame';
import { netWorth } from '../src/systems/invest';
import { sanitizeGrants, type GrantTruth } from '../src/online/grants';
import { validateSubmission, verifyReplay, buildSubmissionFromState } from '../src/online/validator';
import type { ReplayAction, ReplayLog } from '../src/online/types';

const OPTS: NewGameOptions = { seed: 'GRANT-1', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Melati', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'bandung' };
const grant = (over: Record<string, unknown>) => ({ type: 'grant', source: 'daily', ref: '1', cash: 50_000, xp: 10, rep: 0, bless: false, clearLoans: false, ...over }) as ReplayAction['cmd'];
const TRUTH: GrantTruth = { dailyTotal: 2, visitTotal: 1, gifts: { g1: { cash: 5_000_000, xp: 0, bless: false, clearLoans: false } }, redeems: { PROMO: { cash: 1_000_000, xp: 50, bless: true } } };

/** Mainkan N hari sambil menjalankan aksi pada hari tertentu, lalu kembalikan state & log replay seperti store. */
function play(days: number, actions: ReplayAction[]) {
  const s = createNewGame(OPTS);
  const byDay = new Map<number, ReplayAction[]>();
  for (const a of actions) byDay.set(a.day, [...(byDay.get(a.day) ?? []), a]);
  for (const a of byDay.get(0) ?? []) applyCommand(s, a.cmd);
  for (let d = 1; d <= days; d++) { advanceDay(s); for (const a of byDay.get(d) ?? []) applyCommand(s, a.cmd); }
  const log: ReplayLog = { rev: ENGINE_REV, options: OPTS, targetDays: days, actions };
  return { s, log };
}

describe('hadiah luar-mesin sebagai perintah grant', () => {
  it('menambah kas/XP/reputasi dan menolak angka tak wajar', () => {
    const s = createNewGame(OPTS);
    const cash0 = s.finance.cash, xp0 = s.progress.xp;
    expect(applyCommand(s, grant({ cash: 100_000, xp: 20 })).ok).toBe(true);
    expect(s.finance.cash).toBe(cash0 + 100_000);
    expect(s.progress.xp).toBe(xp0 + 20);
    expect(applyCommand(s, grant({ cash: -5 })).ok).toBe(false);
    expect(applyCommand(s, grant({ cash: 2_000_000_000 })).ok).toBe(false);
    expect(applyCommand(s, grant({ source: 'hack' })).ok).toBe(false);
  });

  it('sanitizeGrants: angka diganti data resmi, hadiah palsu/ganda/berlebih ditolak', () => {
    const ok = sanitizeGrants([{ day: 5, cmd: grant({ source: 'gift', ref: 'g1', cash: 999_999_999 }) }], TRUTH)!;
    expect((ok[0]!.cmd as { cash: number }).cash).toBe(5_000_000); // klien tak bisa menaikkan angka hadiah admin
    expect(sanitizeGrants([{ day: 1, cmd: grant({ source: 'gift', ref: 'tidak-ada' }) }], TRUTH)).toBeNull();
    expect(sanitizeGrants([{ day: 1, cmd: grant({ source: 'redeem', ref: 'PROMO' }) }, { day: 2, cmd: grant({ source: 'redeem', ref: 'PROMO' }) }], TRUTH)).toBeNull();
    // absen: maks sebanyak klaim resmi (2) dan angka harus cocok tabel hadiah
    const d = (n: number) => ({ day: n, cmd: grant({ source: 'daily', ref: String(n) }) });
    expect(sanitizeGrants([d(1), d(2)], TRUTH)).not.toBeNull();
    expect(sanitizeGrants([d(1), d(2), d(3)], TRUTH)).toBeNull();
    expect(sanitizeGrants([{ day: 1, cmd: grant({ source: 'daily', ref: '1', cash: 5_000_000 }) }], TRUTH)).toBeNull();
    // kunjungan: angka tetap dan dibatasi total resmi
    expect(sanitizeGrants([{ day: 1, cmd: grant({ source: 'visit', ref: 'a', cash: 100_000, xp: 5 }) }], TRUTH)).not.toBeNull();
    expect(sanitizeGrants([{ day: 1, cmd: grant({ source: 'visit', ref: 'a', cash: 900_000, xp: 5 }) }], TRUTH)).toBeNull();
    // mode lokal (tanpa data resmi) diterima apa adanya
    expect(sanitizeGrants([{ day: 1, cmd: grant({ source: 'gift', ref: 'x' }) }])).toHaveLength(1);
  });

  it('skor dengan hadiah sah tetap TERVERIFIKASI; hadiah dipalsukan ditolak server', () => {
    const actions: ReplayAction[] = [
      { day: 3, cmd: grant({ source: 'daily', ref: '1' }) },
      { day: 10, cmd: grant({ source: 'gift', ref: 'g1', cash: 5_000_000, xp: 0 }) },
      { day: 20, cmd: grant({ source: 'redeem', ref: 'PROMO', cash: 1_000_000, xp: 50, bless: true }) },
    ];
    const { s, log } = play(60, actions);
    const req = { ...buildSubmissionFromState(s, 'net_worth', log), replay: log };
    const good = validateSubmission(req, TRUTH);
    expect(good).toMatchObject({ ok: true, verified: true });
    expect(Math.abs((good.computedScore ?? 0) - Math.round(netWorth(s)))).toBeLessThanOrEqual(5_000);

    // klien menaikkan angka hadiah di log tetapi skor mengikuti state hasil curang -> tidak cocok / ditolak
    const forged = actions.map((a, i) => (i === 1 ? { ...a, cmd: grant({ source: 'gift', ref: 'g1', cash: 900_000_000 }) } : a));
    const cheat = play(60, forged);
    const bad = verifyReplay({ ...buildSubmissionFromState(cheat.s, 'net_worth', cheat.log), replay: cheat.log }, TRUTH);
    expect(bad.ok).toBe(false);
  }, 60000);

  it('log replay yang ikut tersimpan di state tetap bisa diverifikasi setelah dimuat ulang (JSON)', () => {
    const { s, log } = play(40, [{ day: 5, cmd: grant({ source: 'daily', ref: '1' }) }]);
    s.replay = { options: log.options, actions: log.actions };
    const back = JSON.parse(JSON.stringify(s)) as typeof s;
    const rp = back.replay!;
    const req = { ...buildSubmissionFromState(back, 'net_worth', { rev: ENGINE_REV, options: rp.options as NewGameOptions, targetDays: back.clock.elapsedDays, actions: rp.actions as ReplayAction[] }) };
    expect(validateSubmission(req, TRUTH)).toMatchObject({ ok: true, verified: true });
  }, 60000);
});
