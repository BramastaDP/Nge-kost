import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from './Icon';
import { rupiah } from '../engine/selectors';
import { store, useStore } from './store';

export { rupiah };
export const img = (name: string): string => `/warnet/${name}.webp`;

export function Coin({ n }: { n: number }) {
  return <span class="pill"><span style="color:var(--amber-lip)"><Icon n="coin" /></span><span class="num">{rupiah(n)}</span></span>;
}

export function Sheet({ title, icon, coin = true, children, onClose, tabs }: { title: string; icon?: IconName; coin?: boolean; children: ComponentChildren; onClose?: () => void; tabs?: ComponentChildren }) {
  const s = useStore();
  const close = onClose ?? (() => store.openSheet(null));
  return (
    <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section class="sheet" role="dialog" aria-label={title}>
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
