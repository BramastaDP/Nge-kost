/** Jalan pintas pengembangan (hanya `npm run dev`): /warnet?mulai=1&hari=6&jam=21&sheet=upgrade&uang=5000000&bintang=4.8 */
import { applyCommand } from './engine/commands';
import { advanceHour } from './engine/sim';
import { store } from './ui/store';

export function devStart(q: URLSearchParams): void {
  if (!q.get('mulai')) return;
  store.newGame({ seed: q.get('seed') ?? 'DEMO', juragan: 'Boss Rizal', name: 'NGE-WARNET JAYA' });
  const s = store.state!;
  store.sheet = null;
  s.rp.broken = true; // jalan pintas dev mengubah state langsung: tidak untuk peringkat
  const hours = Number(q.get('hari') ?? 0) * 24;
  for (let i = 0; i < hours; i++) {
    for (const o of [...s.orders]) applyCommand(s, { type: 'deliver', orderId: o.id });
    applyCommand(s, { type: 'clean_all' });
    for (const st of s.stations) if (st.status === 'rusak') applyCommand(s, { type: 'repair', stationId: st.id });
    if (s.hour === 8) { applyCommand(s, { type: 'restock_all' }); if (s.cash > 900_000) applyCommand(s, { type: 'expand' }); }
    s.pendingEvent = null;
    advanceHour(s);
  }
  store.report = null;
  if (q.get('uang')) s.cash = Number(q.get('uang'));
  if (q.get('bintang')) s.rating = Number(q.get('bintang'));
  if (q.get('jam')) s.hour = Number(q.get('jam'));
  if (q.get('lantai2')) { s.rating = 5; s.cash += 9e6; applyCommand(s, { type: 'build_floor2' }); }
  if (q.get('ops')) { s.cash += 5e6; for (const c of [...s.candidates]) applyCommand(s, { type: 'hire', candidateId: c.id }); }
  if (q.get('laporan')) store.report = s.lastReport;
  if (q.get('event') === 'razia') s.pendingEvent = { type: 'razia', count: 3 };
  if (q.get('event')?.startsWith('misc:')) s.pendingEvent = { type: 'misc', id: q.get('event')!.slice(5) };
  if (q.get('ending')) { s.titles.push('kecamatan', 'kota'); store.ending = true; }
  if (!q.get('daily')) store.daily = null;
  if (q.get('event') === 'lampu') s.pendingEvent = { type: 'matilampu' };
  if (q.get('cctv')) { s.cash += 2e6; applyCommand(s, { type: 'buy_facility', id: 'cctv' }); s.incidents.push({ id: 'i1', type: 'kabur', stationId: s.stations[1]!.id, amount: 25_000, age: 0 }, { id: 'i2', type: 'casing', stationId: s.stations[3]!.id, amount: 120_000, age: 0 }); }
  if (q.get('ops') === '2') s.ops.forEach((o, i) => { o.shift = i === 0 ? 'pagi' : 'malam'; });
  if (q.get('welcome')) store.welcome = { hours: 12, cash: 340_000, served: 18, day: 1 };
  if (q.get('tipsreset')) { try { window.localStorage.removeItem('warnet:tips'); } catch { /* abaikan */ } }
  if (q.get('season')) s.season = { id: q.get('season') as never, until: s.day + 2 };
  if (q.get('view') === 'dalam') store.view = 'dalam';
  if (q.get('sheet')) store.openSheet(q.get('sheet')!);
  store.speed = 1;
}
