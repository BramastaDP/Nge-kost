import { expect, it } from 'vitest';
import { applyCommand, type Command } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame } from '../src/engine/newGame';
import { allRooms } from '../src/engine/helpers';
import { Rng, createRngState } from '../src/engine/rng';
import type { GameState } from '../src/engine/types';
import { MISSIONS } from '../src/systems/progress';
import { DECOR_ITEMS, FACADES, SIGNS } from '../src/data/decor';
import { LOTS } from '../src/data/world';

import { check, flag, viol } from './invariants_check';

function randomCmd(g: GameState, rng: Rng): Command | null {
  const rooms = allRooms(g);
  const tenants = Object.values(g.tenants).filter((x) => x.status !== 'pindah');
  const pick = <T,>(a: T[]): T | undefined => (a.length ? rng.pick(a) : undefined);
  const w = rng.int(0, 99);
  const room = pick(rooms);
  const ten = pick(tenants);
  const inv = pick(g.invoices.filter((i) => i.status === 'open'));
  const pro = pick(g.prospects);
  const pend = pick(g.events.pending);
  if (w < 9 && room) return { type: 'clean_room', roomId: room.id };
  if (w < 18 && room) return { type: 'repair_room', roomId: room.id };
  if (w < 24 && room) return { type: 'set_rent', roomId: room.id, rent: rng.int(2, 25) * 100_000 };
  if (w < 30 && inv) return { type: 'collect', invoiceId: inv.id };
  if (w < 34 && inv) return { type: 'defer', invoiceId: inv.id, days: 7 };
  if (w < 37 && inv) return { type: 'relief', invoiceId: inv.id, pct: 0.5 };
  if (w < 44 && pro) return { type: rng.chance(0.7) ? 'accept_prospect' : 'reject_prospect', id: pro.id };
  if (w < 46 && pro) return { type: 'screen_prospect', id: pro.id };
  if (w < 54 && pend) return { type: 'choose_event', pendingId: pend.id, choice: rng.int(0, Math.max(0, 2)) };
  if (w < 56 && ten) return { type: 'evict', tenantId: ten.id };
  if (w < 59 && ten && room) return { type: 'move_tenant', tenantId: ten.id, roomId: room.id };
  if (w < 62 && ten) return { type: 'raise_rent', tenantId: ten.id, pct: 0.1 };
  if (w < 64 && ten) return { type: 'warn_tenant', tenantId: ten.id };
  if (w < 67 && room) return { type: 'buy_upgrade', roomId: room.id, upgrade: rng.pick(['ac', 'kipas', 'cat_ulang', 'led', 'kamar_mandi_dalam', 'jendela']) };
  if (w < 69) return { type: 'build_common', id: rng.pick(['cctv', 'wifi_cepat', 'parkir', 'taman', 'jemuran']) };
  if (w < 71) return { type: 'collect_all' };
  if (w < 73 && g.staffCandidates.length) return { type: 'hire_staff', candidateId: rng.pick(g.staffCandidates).id };
  if (w < 75 && g.staff.length) return { type: 'fire_staff', staffId: rng.pick(g.staff).id };
  if (w < 77) return { type: 'take_loan', kind: rng.pick(['bank', 'koperasi', 'pinjol'] as const), amount: 5_000_000, months: 1 };
  if (w < 79 && g.loans.length) return { type: 'repay_loan', id: g.loans[0]!.id, amount: 2_000_000 };
  if (w < 81) return { type: 'host_gathering', id: rng.pick(['makan_bersama', 'arisan', 'nonton_bareng', 'kerja_bakti', 'pengajian']) };
  if (w < 83) return { type: 'start_campaign', channel: rng.pick(['spanduk', 'marketplace', 'grup_kerja', 'brosur_kampus']) };
  if (w < 85) return { type: 'refill_supply', kind: 'all' };
  if (w < 88) return { type: 'read_all' };
  if (w < 90) return { type: 'add_room', floor: 1, bathroom: 'luar' };
  // fitur lanjutan: misi, warung, hias, lahan, staf, negosiasi, aturan
  if (w < 91) return { type: 'claim_mission', id: rng.pick(MISSIONS).id };
  if (w < 92) return { type: 'claim_monthly_mission' };
  if (w < 93) return rng.chance(0.5) ? { type: 'build_warung' } : { type: 'upgrade_warung' };
  if (w < 94) return { type: 'buy_decor', id: rng.pick(DECOR_ITEMS).id };
  if (w < 95) return rng.chance(0.5) ? { type: 'set_facade', color: rng.pick(FACADES).id } : { type: 'set_sign', style: rng.pick(SIGNS).id };
  if (w < 96) return { type: rng.pick(['buy_lot', 'sell_lot'] as const), lotId: rng.pick(LOTS).id };
  if (w < 97 && g.holdings.length) return { type: 'build_on_lot', lotId: rng.pick(g.holdings).lotId, kind: rng.pick(['kontrakan', 'cabang'] as const) };
  if (w < 98 && g.staff.length) return { type: rng.pick(['train_staff', 'raise_wage'] as const), staffId: rng.pick(g.staff).id };
  if (w < 99 && inv) return { type: 'negotiate_rent', invoiceId: inv.id, approach: rng.pick(['coffee', 'strict', 'gembok', 'barter'] as const) };
  if (w < 100 && rng.chance(0.3)) return rng.chance(0.5) ? { type: rng.pick(['upgrade_branch', 'branch_manager'] as const), cityId: rng.pick(['yogyakarta', 'bandung', 'surabaya'] as const), hire: rng.chance(0.5) } as Command : { type: 'open_branch', cityId: rng.pick(['yogyakarta', 'bandung', 'surabaya', 'jakarta'] as const) };
  if (w < 100 && rng.chance(0.25)) return rng.chance(0.5) ? { type: 'upgrade_building' } : { type: 'set_room_theme', roomId: rng.pick(allRooms(g)).id, theme: rng.pick(['polos', 'hangat', 'laut', 'hijau', 'ungu']) };
  if (w < 100) return rng.chance(0.4) ? { type: 'pay_thr' } : rng.chance(0.5) ? { type: 'add_floor' } : { type: 'unlock_district' };
  return null;
}

it('simulasi acak: semua invarian terjaga (kamar-penghuni, tagihan, pesan, uang, dll.)', () => {
  const seeds = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
  for (const seed of seeds) {
    for (const difficulty of ['mudah', 'sulit'] as const) {
      const g = createNewGame({ seed: `${seed}${difficulty}`, playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: seed < 'f5' ? 'campur' : 'putri', difficulty, mode: 'bebas' });
      g.progress.xp = 4000;
      g.finance.cash += seed >= 'f4' ? 8e8 : 3e7; // sebagian simulasi kaya raya supaya fitur mahal (lahan, warung, ekspansi) ikut teruji
      const rng = new Rng(createRngState(`act${seed}${difficulty}`));
      for (let d = 0; d < 400; d++) {
        const tag = `${seed}/${difficulty}`;
        for (let k = 0; k < 3; k++) {
          const c = randomCmd(g, rng);
          if (!c) continue;
          const before = g.finance.cash;
          const lenBefore = g.finance.ledger.length;
          const loansBefore = g.loans.length;
          const r0 = applyCommand(g, c);
          const exempt = ['take_loan', 'repay_loan', 'buy_lot', 'sell_lot', 'build_on_lot', 'open_branch'].includes(c.type) || (c.type === 'choose_event' && g.loans.length > loansBefore); // pinjaman dari kejadian: kas masuk bukan pendapatan
          if (!exempt) {
            const added = g.finance.ledger.slice(lenBefore);
            const net = added.reduce((a, e) => a + (e.kind === 'income' ? e.amount : -e.amount), 0);
            const dc = g.finance.cash - before;
            if (dc !== net) flag(`kas berubah tidak sesuai buku kas pada aksi: ${c.type}`, `${tag} d${d} Δkas=${dc} Σbuku=${net} ok=${r0.ok} ${JSON.stringify(c).slice(0, 90)}`);
          }
          void loansBefore;
          if (g.finance.cash < 0 && before >= 0 && c.type !== 'choose_event') flag(`aksi pemain membuat kas minus: ${c.type}`, `${tag} d${d} ${JSON.stringify(c)} ${before}->${g.finance.cash}`);
        }
        const cashBefore = g.finance.cash;
        const ledgerBefore = g.finance.ledger.length;
        const hadLoans = g.loans.length > 0;
        advanceDay(g);
        if (g.finance.ledger.length >= ledgerBefore && !hadLoans && g.clock.date.d !== 1) {
          const added = g.finance.ledger.slice(ledgerBefore);
          const net = added.reduce((a, e) => a + (e.kind === 'income' ? e.amount : -e.amount), 0);
          const dc = g.finance.cash - cashBefore;
          if (dc !== net) flag('kas berubah tidak sesuai buku kas pada pergantian hari', `${tag} d${d} Δkas=${dc} Σbuku=${net} [${added.map((e) => e.category + ':' + e.amount).join(',')}]`);
        }
        check(g, tag);
      }
    }
  }
  const lines = [...viol.entries()].map(([k, v]) => `${v.n} × ${k} — contoh: ${v.ex}`);
  expect(lines).toEqual([]);
}, 300000);
