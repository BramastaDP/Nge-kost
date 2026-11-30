import { allRooms } from '../src/engine/helpers';
import { hasKey, t } from '../src/i18n';
import '../src/i18n/format';
import type { GameState } from '../src/engine/types';

/** Aturan yang harus selalu benar sepanjang permainan, apa pun yang dilakukan pemain. Kas minus akibat tagihan awal bulan itu wajar dan tidak dihitung. */
export const viol = new Map<string, { n: number; ex: string }>();
export const flag = (k: string, ex: string): void => { const v = viol.get(k); if (v) v.n++; else viol.set(k, { n: 1, ex }); };

export function check(g: GameState, tag: string): void {
  const d = g.clock.elapsedDays;
  if (!Number.isFinite(g.finance.cash)) flag('cash NaN', tag);
  const rooms = allRooms(g);
  for (const r of rooms) {
    if (!(r.cleanliness >= 0 && r.cleanliness <= 100)) flag('kebersihan di luar 0-100', `${r.id}=${r.cleanliness}`);
    if (!(r.condition >= 0 && r.condition <= 100)) flag('kondisi di luar 0-100', `${r.id}=${r.condition}`);
    if (!Number.isFinite(r.kwhMonth) || !Number.isFinite(r.waterMonth)) flag('pemakaian NaN', r.id);
    if (r.tenantId) {
      const t0 = g.tenants[r.tenantId];
      if (!t0) flag('kamar menunjuk penghuni tak ada', `${r.id}->${r.tenantId}`);
      else if (t0.roomId !== r.id) flag('kamar-penghuni tak sinkron (kamar→penghuni)', `${r.id} tenant.roomId=${t0.roomId}`);
      else if (t0.status === 'pindah') flag('kamar berisi penghuni berstatus pindah', `${r.id}`);
    }
  }
  for (const tn of Object.values(g.tenants)) {
    if (tn.roomId) {
      const r = rooms.find((x) => x.id === tn.roomId);
      if (!r) flag('penghuni menunjuk kamar tak ada', `${tn.id}->${tn.roomId}`);
      else if (r.tenantId !== tn.id) flag('kamar-penghuni tak sinkron (penghuni→kamar)', `${tn.id} room.tenantId=${r.tenantId}`);
    }
    if (tn.status === 'pindah' && tn.roomId) flag('penghuni pindah masih punya roomId', tn.id);
    for (const k of ['satisfaction', 'stress', 'health'] as const) {
      const v = tn[k];
      if (!(v >= 0 && v <= 100)) flag(`${k} di luar 0-100`, `${tn.id}=${v}`);
    }
    if (!Number.isFinite(tn.cash)) flag('cash penghuni NaN', tn.id);
    if (tn.cash < 0) flag('cash penghuni negatif', `${tn.id}=${tn.cash}`);
    if (tn.status === 'pamit' && !tn.leaveOn) flag('pamit tanpa tanggal', tn.id);
  }
  for (const inv of g.invoices) {
    const tn = g.tenants[inv.tenantId];
    if (!tn) flag('tagihan tanpa penghuni', inv.id);
    if (inv.paid > inv.amount) flag('tagihan terbayar > jumlah', `${inv.id} ${inv.paid}/${inv.amount}`);
    if (inv.amount < 0 || inv.paid < 0) flag('tagihan negatif', inv.id);
    if (inv.status === 'open' && tn?.status === 'pindah') flag('tagihan terbuka milik penghuni yang sudah pindah', `${inv.id}`);
  }
  const seenRoom = new Set<string>();
  for (const p of g.prospects) {
    const r = rooms.find((x) => x.id === p.roomId);
    if (!r) flag('calon menunjuk kamar tak ada', p.id);
    else if (r.tenantId) flag('calon untuk kamar yang sudah terisi', `${p.id}->${r.id}`);
    else if (r.renovation) flag('calon untuk kamar yang direnovasi', `${p.id}->${r.id}`);
    if (seenRoom.has(p.roomId)) flag('dua calon untuk kamar yang sama', p.roomId);
    seenRoom.add(p.roomId);
  }
  for (const rel of Object.values(g.relations)) {
    const a = g.tenants[rel.a], b = g.tenants[rel.b];
    if (!a || !b || a.status === 'pindah' || b.status === 'pindah') flag('relasi dengan penghuni yang sudah pergi', `${rel.a}|${rel.b}`);
  }
  if (!(g.reputation >= 0 && g.reputation <= 100)) flag('reputasi di luar 0-100', `${g.reputation}`);
  if (!(g.credit >= 0 && g.credit <= 100)) flag('kredit di luar 0-100', `${g.credit}`);
  for (const l of g.loans) if (!(l.remaining >= 0) || !Number.isFinite(l.remaining)) flag('pinjaman sisa tidak valid', l.id);
  const ids = new Set<string>();
  for (const m of g.inbox) {
    if (ids.has(m.id)) flag('pesan id ganda', m.id);
    ids.add(m.id);
    if (!hasKey(m.textKey)) flag('pesan kunci teks tak ada', m.textKey);
    else {
      const txt = t(m.textKey, m.params);
      if (/\{\w+(\|\w+)?\}/.test(txt)) flag('pesan placeholder tak terisi', `${m.textKey} -> ${txt.slice(0, 90)}`);
      if (/undefined|NaN|\[object/.test(txt)) flag('pesan berisi undefined/NaN', `${m.textKey} -> ${txt.slice(0, 90)}`);
    }
    if (m.ref?.type === 'tenant' && !g.tenants[m.ref.id]) flag('pesan merujuk penghuni tak ada', m.id);
  }
  for (const pe of g.events.pending) {
    if (pe.expiresDay < d - 1) flag('kejadian kedaluwarsa masih pending', `${pe.id}`);
    if (!g.inbox.some((m) => m.id === pe.msgId)) flag('kejadian pending tanpa pesan (sudah terpotong?)', pe.id);
  }
  for (const tn of Object.values(g.tenants)) {
    if (tn.status === 'pamit' && tn.leaveOn) {
      const late = (g.clock.date.y * 372 + g.clock.date.m * 31 + g.clock.date.d) - (tn.leaveOn.y * 372 + tn.leaveOn.m * 31 + tn.leaveOn.d);
      if (late > 3) flag('penghuni pamit tak kunjung pindah', `${tn.id} leaveOn=${JSON.stringify(tn.leaveOn)} now=${JSON.stringify(g.clock.date)}`);
    }
    if (tn.status === 'tinggal' && !tn.roomId) flag('penghuni tinggal tanpa kamar', tn.id);
  }
  for (const r of rooms) if (r.renovation && r.renovation.untilDay < d - 1) flag('renovasi macet', `${r.id}`);
  for (const q of g.events.queue) if (q.day < d - 1) flag('antrean kejadian macet', q.defId);
  if (g.supplies) for (const [k, v] of Object.entries(g.supplies as Record<string, any>)) { const n = typeof v === 'number' ? v : v?.stock; if (typeof n === 'number' && (!Number.isFinite(n) || n < 0)) flag('stok tidak valid', `${k}=${n}`); }
  // pesan yang sudah selesai ditangani seharusnya tidak lagi "belum dibaca"
  for (const m of g.inbox) {
    if (m.read) continue;
    if (m.ref?.type === 'event' && !g.events.pending.some((p) => p.id === m.ref!.id)) flag('pesan kejadian selesai masih belum dibaca', m.id);
    if (m.ref?.type === 'prospect' && !g.prospects.some((p) => p.id === m.ref!.id)) flag('pesan calon basi masih belum dibaca', m.id);
    if (m.ref?.type === 'invoice' && !g.invoices.some((i) => i.id === m.ref!.id && i.status === 'open')) flag('pesan tagihan selesai masih belum dibaca', m.id);
  }
  for (const e of g.finance.ledger) if (!(e.amount > 0) || !Number.isInteger(e.amount)) flag('buku kas jumlah tak valid', `${e.category} ${e.amount}`);
}

