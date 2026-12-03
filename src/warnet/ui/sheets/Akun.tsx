import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../Icon';
import { Sheet, Tabs, rupiah } from '../kit';
import { online, type RankRow, type CloudMeta } from '../../online/client-ref';
import { store, useStore } from '../store';

type Mode = 'masuk' | 'daftar';

export function AkunSheet() {
  const s = useStore();
  const u = online.user();
  const [mode, setMode] = useState<Mode>('masuk');
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [saves, setSaves] = useState<CloudMeta[] | null>(null); const [saveErr, setSaveErr] = useState('');

  useEffect(() => {
    if (!u) { setSaves(null); return; }
    void online.listSaves().then((r) => { if (r.ok) { setSaves(r.data!); setSaveErr(''); } else setSaveErr(r.error ?? ''); });
  }, [u?.id, s.cloud.at]);

  const go = async () => {
    setBusy(true); setErr('');
    const r = mode === 'masuk' ? await online.signIn(email, pass) : await online.signUp(email, pass, name);
    setBusy(false);
    if (!r.ok) setErr(r.error ?? 'Gagal'); else { store.say(`Halo, ${r.data!.username}!`); setPass(''); }
  };

  if (!online.configured) {
    return <Sheet title="Akun & Cloud" icon="user" coin={false}><div class="card muted small">Fitur online belum dikonfigurasi di versi ini. Progres tetap tersimpan di perangkatmu.</div></Sheet>;
  }
  if (online.restoring) return <Sheet title="Akun & Cloud" icon="user" coin={false}><div class="card">Menyambungkan akun…</div></Sheet>;

  if (!u) {
    return (
      <Sheet title="Masuk / Daftar" icon="user" coin={false} tabs={<Tabs value={mode} onChange={setMode} items={[{ id: 'masuk', label: 'Masuk' }, { id: 'daftar', label: 'Daftar' }]} />}>
        <p class="small muted" style="margin:0">Satu akun untuk Nge-Kost dan Nge-Warnet. Dengan akun, progres tersimpan di Cloud dan skor ikut peringkat online.</p>
        <button type="button" class="btn block white" onClick={() => online.signInGoogle()}><Icon n="user" />Masuk dengan Google</button>
        <div class="col">
          {mode === 'daftar' && <input class="inp" placeholder="Nama juragan (2–24 huruf)" value={name} maxLength={24} onInput={(e) => setName((e.target as HTMLInputElement).value)} />}
          <input class="inp" type="email" placeholder="Email" value={email} autoComplete="email" onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
          <input class="inp" type="password" placeholder="Kata sandi (min. 6 karakter)" value={pass} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} onInput={(e) => setPass((e.target as HTMLInputElement).value)} />
        </div>
        {err && <div class="small" style="color:var(--red);font-weight:700">{err}</div>}
        <button type="button" class="btn block green" disabled={busy || !email || !pass} onClick={go}>{busy ? 'Memproses…' : mode === 'masuk' ? 'MASUK' : 'DAFTAR'}</button>
      </Sheet>
    );
  }

  const stateText = { idle: 'Belum disimpan', saving: 'Menyimpan…', ok: 'Tersimpan ✓', err: s.cloud.msg ?? 'Gagal', conflict: s.cloud.msg ?? 'Bentrok' }[s.cloud.state];
  return (
    <Sheet title="Akun & Cloud" icon="user" coin={false}>
      <article class="card row"><div class="thumb"><Icon n="user" /></div><div class="grow"><div class="title">{u.username}</div><div class="small muted">{u.email ?? 'akun Google'}</div></div><button type="button" class="btn sm white" onClick={() => store.ask({ title: 'Keluar dari akun?', text: 'Progres di perangkat ini tetap ada.', yes: 'Keluar', onYes: () => void online.signOut() })}>Keluar</button></article>
      {s.state && (
        <article class="card col">
          <div class="row" style="justify-content:space-between"><b>Cloud Save</b><span class={`chip ${s.cloud.state === 'ok' ? 'green' : s.cloud.state === 'err' || s.cloud.state === 'conflict' ? 'red' : ''}`}>{stateText}</span></div>
          <p class="small muted" style="margin:0">Tersimpan otomatis tiap pergantian hari dan tiap 3 menit.</p>
          <button type="button" class="btn block" disabled={s.cloud.state === 'saving'} onClick={() => void store.cloudSave(s.cloud.state === 'conflict')}>{s.cloud.state === 'conflict' ? 'TIMPA CLOUD DENGAN PROGRES INI' : 'SIMPAN SEKARANG'}</button>
        </article>
      )}
      <h3 class="title" style="margin:2px 0 0">Simpanan di Cloud</h3>
      {saveErr && <div class="card small" style="color:var(--red)">{saveErr}</div>}
      {saves && !saves.length && <div class="card muted small">Belum ada simpanan di Cloud.</div>}
      {saves?.map((m) => (
        <article class="card row"><div class="grow"><div class="title">{m.name}</div><div class="small muted">Hari {m.day} • {rupiah(m.cash)} • {new Date(m.updatedAt).toLocaleString('id-ID')}</div></div>
          <button type="button" class="btn sm green" onClick={() => store.ask({ title: 'Muat dari Cloud?', text: s.state ? 'Progres di perangkat ini akan ditimpa.' : 'Lanjutkan permainan dari Cloud.', yes: 'Muat', danger: !!s.state, onYes: () => void store.cloudLoad(m.slot).then((r) => { if (!r.ok) store.say(r.err, true); }) })}>Muat</button></article>
      ))}
    </Sheet>
  );
}

export function OnlineRank() {
  const s = useStore(); const g = s.state!;
  const [rows, setRows] = useState<RankRow[] | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const u = online.user();
  const load = () => { void online.ranking().then((r) => { if (r.ok) { setRows(r.data!); setErr(''); } else setErr(r.error ?? ''); }); };
  useEffect(load, []);
  const send = async () => {
    setBusy(true); const r = await online.submit(g); setBusy(false);
    if (r.ok) { store.say('Skor terkirim dan terverifikasi!'); load(); } else store.say(r.error ?? 'Gagal', true);
  };
  return (
    <>
      <p class="small muted" style="margin:0">Peringkat berdasarkan total cuan. Skor diverifikasi server dengan memutar ulang seluruh permainanmu.</p>
      {u ? <button type="button" class="btn block green" disabled={busy} onClick={send}><Icon n="trophy" />{busy ? 'Memverifikasi…' : `KIRIM SKORKU (${rupiah(g.stats.totalCuan)})`}</button>
        : <button type="button" class="btn block cyan" onClick={() => store.openSheet('akun')}><Icon n="user" />Masuk untuk ikut peringkat</button>}
      {err && <div class="card small" style="color:var(--red)">{err}</div>}
      {rows && !rows.length && <div class="card muted small">Belum ada yang mengirim skor. Jadilah yang pertama!</div>}
      {rows?.map((r, i) => (
        <article class="card" style={u && r.userId === u.id ? 'background:#fef3c7' : ''}>
          <div class="row"><div class="thumb fd title" style="font-size:20px">{i + 1}</div><div class="grow"><div class="title">{r.name}</div><div class="small muted">{r.username} • {r.day} hari {r.verified ? '• terverifikasi' : ''}</div></div><b class="num small">{rupiah(r.score)}</b></div>
        </article>
      ))}
    </>
  );
}
