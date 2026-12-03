import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from './Icon';
import { rupiah } from '../engine/selectors';
import { store, useStore } from './store';

export { rupiah };
export const img = (name: string): string => `/warnet/${name}.webp`;

/** Angka yang menghitung naik/turun menuju nilai baru (menghormati pengaturan gerak berkurang). */
export function useCountUp(target: number): number {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (from.current === target) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { from.current = target; setV(target); return; }
    const start = from.current; const t0 = performance.now(); let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 450);
      setV(Math.round(start + (target - start) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(step); else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = target; };
  }, [target]);
  return v;
}

export function Coin({ n }: { n: number }) {
  const v = useCountUp(n);
  return <span class="pill"><span style="color:var(--amber-lip)"><Icon n="coin" /></span><span class="num">{rupiah(v)}</span></span>;
}

export function Sheet({ title, icon, coin = true, children, onClose, tabs }: { title: string; icon?: IconName; coin?: boolean; children: ComponentChildren; onClose?: () => void; tabs?: ComponentChildren }) {
  const s = useStore();
  const [leaving, setLeaving] = useState(false);
  const real = onClose ?? (() => store.openSheet(null));
  const close = () => { if (leaving) return; setLeaving(true); setTimeout(real, 130); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  return (
    <div class={`scrim${leaving ? ' out' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section class={`sheet${leaving ? ' out' : ''}`} role="dialog" aria-label={title}>
        <div class="grab" />
        <header>
          <h1>{icon && <Icon n={icon} />}{title}</h1>
          <div class="row">
            {coin && s.state && <Coin n={s.state.cash} />}
            <button class="x" type="button" aria-label="Tutup" onClick={close}><Icon n="close" /></button>
          </div>
        </header>
        {tabs}
        <div class="body">{children}</div>
      </section>
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return <nav class="tabs">{items.map((t) => <button type="button" class={`tab${t.id === value ? ' on' : ''}`} onClick={() => onChange(t.id)}>{t.label}</button>)}</nav>;
}

export function Bar({ pct, tone }: { pct: number; tone?: 'warn' | 'bad' }) {
  const p = Math.max(0, Math.min(100, pct));
  return <div class={`bar${tone ? ' ' + tone : ''}`}><i style={`width:${p}%`} /></div>;
}
export const toneOf = (pct: number): 'warn' | 'bad' | undefined => (pct < 30 ? 'bad' : pct < 55 ? 'warn' : undefined);

export function Stars({ v }: { v: number }) {
  return <span style="color:var(--amber-lip)" class="row"><Icon n="star" /><b class="num">{v.toFixed(1)}</b></span>;
}

export function Thumb({ src, icon, lv, bg }: { src?: string; icon?: IconName; lv?: number; bg?: string }) {
  return (
    <div class="thumb" style={bg ? `background:${bg}` : ''}>
      {src ? <img src={src} alt="" loading="lazy" /> : icon ? <Icon n={icon} /> : null}
      {lv ? <span class="lvl">Lv.{lv}</span> : null}
    </div>
  );
}

/** Kartu item: gambar, judul, catatan, dan tombol aksi (harga). */
export function ItemCard({ thumb, title, note, badge, right, locked, lockText }: {
  thumb: ComponentChildren; title: string; note?: string; badge?: ComponentChildren; right: ComponentChildren; locked?: boolean; lockText?: string;
}) {
  return (
    <article class={`card upg${locked ? ' locked' : ''}`}>
      <div class="row">
        {thumb}
        <div class="grow">
          <div class="row" style="gap:6px;flex-wrap:wrap"><span class="title">{title}</span>{badge}</div>
          {note && <div class="small muted">{note}</div>}
          {locked && lockText && <div class="small" style="color:var(--amber-lip);font-weight:700">{lockText}</div>}
        </div>
        {right}
      </div>
    </article>
  );
}

export function BuyBtn({ cost, cash, onClick, label, disabled }: { cost: number; cash: number; onClick: () => void; label?: string; disabled?: boolean }) {
  return <button type="button" class="btn green sm num" disabled={disabled} onClick={onClick}>{label ?? rupiah(cost)}</button>;
}

/** Dialog konfirmasi bergaya game (pengganti window.confirm). */
export function ConfirmModal() {
  const s = useStore();
  const c = s.confirmBox;
  if (!c) return null;
  return (
    <div class="scrim" style="align-items:center;padding:16px;z-index:90" onClick={(e) => { if (e.target === e.currentTarget) store.answer(false); }}>
      <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);max-width:420px" role="alertdialog" aria-label={c.title}>
        <h2 class="h2 fd" style="margin:0">{c.title}</h2>
        <p style="margin:0;font-weight:500">{c.text}</p>
        <div class="row" style="gap:10px">
          <button type="button" class="btn white grow" onClick={() => store.answer(false)}>Batal</button>
          <button type="button" class={`btn grow ${c.danger ? 'red' : 'green'}`} onClick={() => store.answer(true)}>{c.yes}</button>
        </div>
      </section>
    </div>
  );
}

/** Ringkasan setelah pemain kembali dari jeda lama. */
export function WelcomeModal() {
  const s = useStore();
  const w = s.welcome;
  if (!w) return null;
  return (
    <div class="scrim" style="align-items:center;padding:16px;z-index:85">
      <section class="sheet" style="border-radius:22px;border-bottom:2px solid var(--ink);box-shadow:0 4px 0 var(--ink);max-width:420px" role="dialog" aria-label="Selamat datang kembali">
        <h2 class="h2 fd" style="margin:0">Selamat datang kembali, Juragan!</h2>
        <p class="muted" style="margin:0;font-weight:500">Selama kamu pergi, warnet jalan sendiri sekitar {w.hours} jam permainan{w.day > 0 ? ` (${w.day} hari berganti)` : ''}.</p>
        <div class="card col" style="gap:6px">
          <div class="row" style="justify-content:space-between"><span>Pelanggan dilayani</span><b class="num">{w.served}</b></div>
          <div class="row" style="justify-content:space-between"><span>Perubahan kas</span><b class="num" style={`color:${w.cash >= 0 ? 'var(--green-lip)' : 'var(--red)'}`}>{w.cash >= 0 ? '+' : '-'}{rupiah(Math.abs(w.cash))}</b></div>
        </div>
        <p class="small muted" style="margin:0">Pesanan kantin yang tidak sempat diantar akan hangus kalau tidak ada OP.</p>
        <button type="button" class="btn block" onClick={() => store.closeWelcome()}>LANJUT MAIN</button>
      </section>
    </div>
  );
}
