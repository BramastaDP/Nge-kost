import { render } from 'preact';
import { store } from '../ui/store';
import { allLots, lotCityId } from '../data/world';
import { installErrorLog } from '../ui/errorLog';
import { applyContrast, applyTextSize, loadContrast, loadTextSize } from '../ui/textSize';
import { App } from '../ui/App';
import '../ui/fonts.css';
import '../ui/styles.css';

try { installErrorLog(window.localStorage); applyTextSize(loadTextSize(window.localStorage)); applyContrast(loadContrast(window.localStorage)); } catch { /* penyimpanan tak tersedia */ }

/**
 * Jalan pintas pengembangan (hanya `npm run dev`):
 *   ?mulai=1&hari=60&seed=ABC&jenis=putri|putra|campur&sheet=calon&jam=21&event=ac_bocor
 * Langsung memulai game dan memajukan N hari (calon penghuni diterima otomatis).
 */
if (import.meta.env.DEV) {
  const q = new URLSearchParams(window.location.search);
  if (q.get('mulai')) {
    void Promise.all([
      import('../engine/commands'),
      import('../engine/game'),
      import('../engine/events/runtime'),
      import('../data/events'),
    ]).then(([{ applyCommand }, { advanceDay, makeCtx }, { fireEvent, resolveSubjects }, { EVENT_BY_ID }]) => {
      store.newGame({
        seed: q.get('seed') ?? 'DEMO',
        playerName: 'Bu Sri',
        playerGender: 'ibu',
        kostName: 'Kost Melati',
        kostType: (q.get('jenis') as 'putra' | 'putri' | 'campur') ?? 'putri',
        difficulty: 'normal',
        mode: 'bebas',
        ...(q.get('kota') ? { cityId: q.get('kota') as never } : {}),
      });
      if (q.get('jam')) store.debugHour(Number(q.get('jam')));
      const s = store.state!;
      for (let i = 0; i < Number(q.get('hari') ?? 0); i++) {
        advanceDay(s);
        for (const p of [...s.prospects]) applyCommand(s, { type: 'accept_prospect', id: p.id });
        s.events.pending = []; // jalan pintas: kejadian acak diabaikan agar tampilan bersih
      }
      if (q.get('bangun') || q.get('ac') || q.get('promo')) {
        s.finance.cash += 5e8;
        s.progress.xp = 9999;
        for (const id of (q.get('bangun') ?? '').split(',').filter(Boolean)) applyCommand(s, { type: 'build_common', id });
        if (q.get('ac')) for (const r of s.properties[0]!.rooms) applyCommand(s, { type: 'buy_upgrade', roomId: r.id, upgrade: 'ac' });
        if (q.get('promo')) for (const r of s.rivals) r.promoUntilDay = s.clock.elapsedDays + 30;
        if (q.get('ac')) for (let i = 0; i < 3; i++) advanceDay(s);
      }
      for (const role of (q.get('staff') ?? '').split(',').filter(Boolean)) {
        s.staff.push({ id: `st_${role}`, name: `Karyawan ${role}`, role: role as never, skill: 1, wage: 500_000, hiredDay: 0, loyalty: 80 });
      }
      // Hanya untuk memeriksa tampilan: ?cabang=yogyakarta membuka cabang, ?peta=yogyakarta menampilkan peta kota itu, ?usaha=angkringan,burjo membeli kavling dan membangun usaha di kota itu.
      if (q.get('dekor')) { for (const id of q.get('dekor')!.split(',')) if (!s.decor.owned.includes(id)) s.decor.owned.push(id); }
      if (q.get('landmark')) { s.world.landmarks = { ...(s.world.landmarks ?? {}), ...Object.fromEntries(q.get('landmark')!.split(',').map((x) => [x, true])) }; }
      if (q.get('cabang')) { s.finance.cash += 5e9; s.progress.xp = 9999; applyCommand(s, { type: 'open_branch', cityId: q.get('cabang') as never }); }
      if (q.get('peta')) store.showMap(q.get('peta') as never);
      if (q.get('usaha')) {
        s.finance.cash += 5e9; s.progress.xp = 9999; s.reputation = 90;
        const city = q.get('peta') ?? 'jakarta';
        const kinds = q.get('usaha')!.split(',');
        allLots().filter((l) => lotCityId(l.id) === city).slice(0, kinds.length).forEach((l, i) => { applyCommand(s, { type: 'buy_lot', lotId: l.id }); applyCommand(s, { type: 'build_on_lot', lotId: l.id, kind: kinds[i] as never }); });
      }
      if (q.get('lantai')) { s.finance.cash += 5e8; s.progress.xp = 9999; applyCommand(s, { type: 'add_floor' }); for (let i = 0; i < 12; i++) advanceDay(s); s.events.pending = []; for (const id of (q.get('bangun2') ?? '').split(',').filter(Boolean)) applyCommand(s, { type: 'build_common', id }); }
      if (q.get('proyek')) { s.finance.cash += 5e8; s.progress.xp = 9999; applyCommand(s, { type: 'add_room', floor: 1, bathroom: 'luar' }); }
      if (q.get('tier')) s.properties[0]!.tier = Number(q.get('tier'));
      if (q.get('tema')) for (const r of s.properties[0]!.rooms) r.theme = q.get('tema')!;
      if (q.get('fasad')) s.decor.facade = q.get('fasad')!;
      const ev = q.get('event');
      if (ev && EVENT_BY_ID[ev]) {
        const ctx = makeCtx(s);
        const subj = resolveSubjects(s, ctx.rng, EVENT_BY_ID[ev]!);
        if (subj) store.focusEvent = fireEvent(s, ctx, EVENT_BY_ID[ev]!, subj).id;
      }
    });
  }
}

export function mountKost(root: HTMLElement): void {
  render(<App />, root);
}
