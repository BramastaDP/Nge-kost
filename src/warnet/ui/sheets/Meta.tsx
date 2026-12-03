import { useState } from 'preact/hooks';
import { Bar, Sheet, Stars, Tabs, Thumb, rupiah } from '../kit';
import { Icon } from '../Icon';
import { store, useStore } from '../store';
import { achievementProgress, titleView } from '../../engine/commands';
import { ACHIEVEMENTS, LEVEL_XP, TITLES } from '../../data/catalog';
import { level } from '../../engine/state';
import { OnlineRank } from './Akun';

export function ReviewSheet() {
  const s = useStore(); const g = s.state!;
  const t = g.reviewStats; const total = Math.max(1, t.puas + t.biasa + t.komplain);
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <Sheet title="Review Pelanggan" icon="star" coin={false}>
      <div class="card row" style="justify-content:space-between">
        <div><div class="h2"><Stars v={g.rating} /></div><div class="small muted">{g.reviewCount} ulasan</div></div>
        <div class="small" style="text-align:right"><b>{pct(t.puas)}% Puas</b> • {pct(t.biasa)}% Biasa • {pct(t.komplain)}% Komplain</div>
      </div>
      {!g.reviews.length && <div class="card muted small">Belum ada ulasan tertulis. Layani pelanggan dengan baik dan ulasan akan muncul di sini.</div>}
      {g.reviews.map((r) => (
        <article class="card upg">
          <div class="row"><div class="thumb" style="font-size:16px;background:var(--amber);font-family:var(--f-display);font-weight:700">{r.name.slice(0, 2).toUpperCase()}</div><div class="grow"><div class="title">{r.name}</div></div><span style="color:var(--amber-lip)"><Stars v={r.stars} /></span></div>
          <p class="small" style="margin:6px 0 0">"{r.text}"</p>
          {r.text.includes('dibersihkan') && <button type="button" class="btn sm cyan" style="margin-top:6px" onClick={() => store.act({ type: 'clean_all' }, 'Semua bilik dibersihkan')}><Icon n="broom" />Bersihkan Bilik</button>}
        </article>
      ))}
    </Sheet>
  );
}

export function ProfilSheet() {
  const s = useStore(); const g = s.state!;
  const [name, setName] = useState(g.name);
  const lv = level(g); const from = LEVEL_XP(lv); const to = LEVEL_XP(lv + 1);
  const stat = (label: string, val: string) => <div class="card"><div class="small muted">{label}</div><div class="title num">{val}</div></div>;
  const earned = ACHIEVEMENTS.filter((a) => achievementProgress(g, a.id) >= 1);
  return (
    <Sheet title="Profil & Statistik" icon="store" coin={false}>
      <div class="card col">
        <div class="row"><span class="chip lv">Lv.{lv}</span><input class="inp grow" value={name} maxLength={28} onInput={(e) => setName((e.target as HTMLInputElement).value)} aria-label="Nama warnet" />
          <button type="button" class="btn sm" disabled={name.trim() === g.name} onClick={() => store.act({ type: 'rename', name }, 'Nama warnet diganti')}>Simpan</button></div>
        <div class="small muted">Juragan: {g.juragan} • Berdiri sejak Hari 1 • {g.stations.length} bilik</div>
        <Bar pct={((g.xp - from) / (to - from)) * 100} />
        <div class="small muted">XP {Math.round(g.xp)} / {to}</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        {stat('Total Cuan', rupiah(g.stats.totalCuan))}{stat('Mi Terjual', `${g.stats.mie} Porsi`)}{stat('Pelanggan', `${g.stats.pelanggan} Orang`)}{stat('Lolos Razia', `${g.stats.raziaLolos} Kali`)}
      </div>
      <h3 class="title" style="margin:4px 0 0">Perjalanan Juragan</h3>
      <p class="small muted" style="margin:0">Gelar saat ini: <b>{[...TITLES].reverse().find((t) => g.titles.includes(t.id))?.name ?? 'Warnet Kampung'}</b> • {g.regulars.length} pelanggan langganan</p>
      {TITLES.map((t) => {
        const v = titleView(g); const done = g.titles.includes(t.id); const ok = t.needs.every((n) => n.ok(v));
        return (
          <article class="card col" style="gap:6px">
            <div class="row" style="justify-content:space-between"><span class="title">{t.name}</span><button type="button" class="btn sm green num" disabled={done || !ok} onClick={() => store.act({ type: 'claim_title', id: t.id }, `Gelar ${t.name}!`)}>{done ? 'Diraih' : `+${rupiah(t.reward)}`}</button></div>
            <div class="row" style="flex-wrap:wrap;gap:6px">{t.needs.map((n) => <span class={`chip ${n.ok(v) ? 'green' : ''}`}>{n.ok(v) ? '✓' : '○'} {n.text}</span>)}</div>
          </article>
        );
      })}
      <h3 class="title" style="margin:4px 0 0">Lencana Prestasi</h3>
      {earned.length ? <div class="row" style="flex-wrap:wrap;gap:8px">{earned.map((a) => <span class="chip lv" style="padding:6px 12px"><Icon n="trophy" /> {a.name}</span>)}</div> : <p class="small muted" style="margin:0">Belum ada lencana. Selesaikan pencapaian di menu Misi.</p>}
    </Sheet>
  );
}

const RIVALS = [
  { name: 'Warnet Sultan Kemang', city: 'Jakarta', cuan: 48_500_000, bilik: 24, rate: 5.0 },
  { name: 'Dago Cyber Arena', city: 'Bandung', cuan: 32_100_000, bilik: 18, rate: 4.9 },
  { name: 'Net_Jogja_24Jam', city: 'Yogyakarta', cuan: 25_400_000, bilik: 16, rate: 4.9 },
  { name: 'Cyber Rakyat Medan', city: 'Medan', cuan: 8_200_000, bilik: 10, rate: 4.4 },
  { name: 'Warnet Gang Mawar', city: 'Surabaya', cuan: 2_600_000, bilik: 6, rate: 4.0 },
];
export function RankBody() {
  const s = useStore(); const g = s.state!;
  const me = { name: `${g.name} (Kamu)`, city: `Hari ${g.day}`, cuan: g.stats.totalCuan, bilik: g.stations.length, rate: g.rating, me: true };
  const list = [...RIVALS.map((r) => ({ ...r, me: false })), me].sort((a, b) => b.cuan - a.cuan);
  return (
    <>
      <p class="small muted" style="margin:0">Saingan fiktif untuk seru-seruan. Peringkat antar pemain nyata ada di tab Online.</p>
      {list.map((r, i) => (
        <article class="card" style={r.me ? 'background:#fef3c7' : ''}>
          <div class="row"><div class="thumb fd title" style="font-size:20px">{i + 1}</div><div class="grow"><div class="title">{r.name}</div><div class="small muted">{r.city} • {r.bilik} Bilik • {r.rate.toFixed(1)} ★</div></div><b class="num small">{rupiah(r.cuan)}</b></div>
        </article>
      ))}
    </>
  );
}

export function RankSheet() {
  const [tab, setTab] = useState<'online' | 'lokal'>('online');
  return (
    <Sheet title="Peringkat Juragan Nusantara" icon="chart" coin={false} tabs={<Tabs value={tab} onChange={setTab} items={[{ id: 'online', label: 'Online' }, { id: 'lokal', label: 'Saingan Lokal' }]} />}>
      {tab === 'online' ? <OnlineRank /> : <RankBody />}
    </Sheet>
  );
}

export function PanduanSheet() {
  const steps: [string, string][] = [
    ['Upgrade Bilik & PC', 'Tingkatkan monitor, keyboard, dan AC agar tarif per jam makin mahal dan bocil betah.'],
    ['Kelola Kantin & OP', 'Jaga stok Indomie & Es Teh tetap penuh, lalu rekrut OP supaya pesanan otomatis terantar.'],
    ['Hadapi Event Darurat', 'Waspada razia Satpol PP dan mati lampu! Ambil keputusan cepat biar reputasi tetap 4.8+ ★.'],
  ];
  return (
    <Sheet title="Panduan Juragan Warnet" icon="book" coin={false} onClose={() => { store.markGuide(); store.openSheet(null); }}>
      {steps.map(([t, d], i) => (
        <article class="card"><div class="row" style="align-items:flex-start"><div class="thumb fd title" style="background:var(--amber)">{i + 1}</div><div class="grow"><div class="title">{t}</div><div class="small muted">{d}</div></div></div></article>
      ))}
      <button type="button" class="btn block" onClick={() => { store.markGuide(); store.openSheet(null); }}>SIAP JADI JURAGAN!</button>
    </Sheet>
  );
}

export function SettingSheet() {
  const s = useStore(); const g = s.state!;
  const tog = (k: 'sfx' | 'music' | 'notif', icon: 'volume' | 'music' | 'bell', title: string, sub: string) => (
    <article class="card"><div class="row"><div class="thumb"><Icon n={icon} /></div><div class="grow"><div class="title">{title}</div><div class="small muted">{sub}</div></div>
      <button type="button" class={`btn sm ${s.settings[k] ? 'green' : 'white'}`} onClick={() => store.setSetting(k, !s.settings[k])}>{s.settings[k] ? 'ON' : 'OFF'}</button></div></article>
  );
  return (
    <Sheet title="Pengaturan Game" icon="gear" coin={false}>
      {tog('sfx', 'volume', 'Efek Suara (SFX)', 'Suara klik PC, koin, dan bel kantin')}
      {tog('music', 'music', 'Musik Latar Warnet', 'Alunan musik santai saat melayani')}
      {tog('notif', 'bell', 'Notifikasi Pesanan Kantin', 'Tampilkan strip pengingat di atas layar')}
      <article class="card col" style="gap:8px">
        <div class="title">Tampilan & Aksesibilitas</div>
        <div class="row" style="gap:6px"><span class="small grow">Ukuran teks</span>{(['s', 'm', 'l'] as const).map((t) => <button type="button" class={`btn sm ${s.settings.text === t ? '' : 'white'}`} onClick={() => store.setSetting('text', t)}>{t === 's' ? 'Kecil' : t === 'm' ? 'Sedang' : 'Besar'}</button>)}</div>
        <div class="row"><span class="small grow">Kontras tinggi</span><button type="button" class={`btn sm ${s.settings.contrast ? 'green' : 'white'}`} onClick={() => store.setSetting('contrast', !s.settings.contrast)}>{s.settings.contrast ? 'ON' : 'OFF'}</button></div>
        <div class="row"><span class="small grow">Mode hemat (kurangi animasi){s.batteryLow ? ' • aktif otomatis, baterai rendah' : ''}</span><button type="button" class={`btn sm ${s.settings.lite ? 'green' : 'white'}`} onClick={() => store.setSetting('lite', !s.settings.lite)}>{s.settings.lite ? 'ON' : 'OFF'}</button></div>
      </article>
      <button type="button" class="btn block cyan" onClick={() => store.openSheet('akun')}><Icon n="user" />Akun & Cloud Save</button>
      <button type="button" class="btn block white" onClick={() => store.openSheet('panduan')}><Icon n="book" />Panduan Juragan</button>
      <button type="button" class="btn block white" onClick={() => store.openSheet('kabar')}><Icon n="bell" />Kabar Warnet</button>
      <button type="button" class="btn block white" onClick={() => store.openSheet('keuangan')}><Icon n="chart" />Keuangan & Grafik</button>
      <button type="button" class="btn block white" onClick={() => store.openSheet('kode')}><Icon n="refresh" />Kode Simpan & Info Masalah</button>
      <button type="button" class="btn block white" disabled={!g.lastReport} onClick={() => { store.report = g.lastReport; store.openSheet(null); }}><Icon n="receipt" />Laporan Harian Terakhir</button>
      <button type="button" class="btn block white" onClick={() => store.openSheet('profil')}><Icon n="store" />Profil & Statistik</button>
      <button type="button" class="btn block cyan" onClick={() => store.exitToStart()}><Icon n="exit" />Keluar ke Start</button>
      <button type="button" class="btn block red" onClick={() => store.ask({ title: 'Reset progres?', text: 'Semua data warnet akan hilang dan tidak bisa dikembalikan.', yes: 'Ya, reset', danger: true, onYes: () => store.resetProgress() })}><Icon n="refresh" />Reset Progres</button>
      <button type="button" class="btn block green" onClick={() => { store.save(); store.openSheet(null); }}>SIMPAN & KEMBALI</button>
    </Sheet>
  );
}
export { Thumb };
