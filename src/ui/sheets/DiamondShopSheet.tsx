import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { allRooms } from '../../engine/helpers';
import {
  DIAMOND_SHOP,
  diamondCashAmount,
  diamondsOf,
  MAX_EXTRA_BUILDER_SLOTS,
  type DiamondShopItem,
} from '../../systems/diamonds';
import { builderCapacity } from '../../systems/expansion';
import { store, useStore } from '../store';

export function DiamondShopSheet({ open }: { open?: (sheet: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const bal = diamondsOf(g);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const extraSlots = g.world?.extraBuilderSlots ?? 0;
  const reserved = new Set(g.prospects.map((p) => p.roomId));
  const vacantCount = allRooms(g).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id)).length;

  const blockerOf = (item: DiamondShopItem): string | null => {
    if (item.id === 'rush_projects' && g.projects.length === 0) return 'Belum ada proyek tukang yang sedang berjalan';
    if (item.id === 'vip_prospects' && vacantCount === 0) return 'Belum ada kamar kosong tersedia';
    if (item.id === 'builder_slot' && extraSlots >= MAX_EXTRA_BUILDER_SLOTS) return 'Slot tukang berlian sudah maksimal (2/2)';
    if (bal < item.cost) return `Butuh ${item.cost} 💎 (kurang ${item.cost - bal} 💎)`;
    return null;
  };

  const buy = (item: DiamondShopItem) => {
    const res = store.dispatch({ type: 'redeem_diamond', itemId: item.id });
    if (!res.ok) {
      setNotice({ ok: false, text: t(res.error ?? 'err.generic') });
    } else {
      const cashNote = item.baseCash ? ` (+${formatRupiah(diamondCashAmount(g, item))})` : '';
      setNotice({ ok: true, text: `Berhasil menukar ${item.cost} 💎 untuk ${item.name}${cashNote}!` });
    }
  };

  return (
    <section class="stack">
      <div class="card active" style="background:linear-gradient(135deg,#ecfeff,#e0f2fe);border-color:#38bdf8;">
        <div class="row between">
          <div>
            <small class="hint" style="color:#0369a1;font-weight:800;">SALDO BERLIAN JURAGAN</small>
            <h2 style="margin:2px 0 0;color:#0c4a6e;">💎 {bal.toLocaleString('id-ID')} Berlian</h2>
          </div>
          {open && (
            <button type="button" onClick={() => open('misi')}>🎯 Cari di Misi</button>
          )}
        </div>
        <small class="hint" style="color:#075985;">
          Dapatkan 💎 gratis dari <b>Misi Utama (+3–25 💎)</b>, <b>Misi Mingguan (+3 💎)</b>, <b>Misi Bulanan (+8 💎)</b>, <b>Misi Musiman (+6 💎)</b>, <b>Momen Kota (+1 💎)</b>, dan setiap <b>Naik Level (+2 💎)</b>.
        </small>
      </div>

      {notice && (
        <div class="card" style={notice.ok ? 'background:#ecfdf5;border-color:#34d399;color:#065f46;' : 'background:#fef2f2;border-color:#fca5a5;color:#991b1b;'}>
          <b>{notice.ok ? '✓' : '⚠️'} {notice.text}</b>
        </div>
      )}

      <ul class="plain">
        {DIAMOND_SHOP.map((item) => {
          const block = blockerOf(item);
          const cashVal = item.baseCash ? diamondCashAmount(g, item) : 0;
          const extraMeta =
            item.id === 'rush_projects'
              ? `Proyek aktif: ${g.projects.length}`
              : item.id === 'vip_prospects'
                ? `Kamar kosong siap: ${vacantCount}`
                : item.id === 'builder_slot'
                  ? `Slot tambahan: ${extraSlots}/${MAX_EXTRA_BUILDER_SLOTS} (kapasitas kini: ${builderCapacity(g)} proyek)`
                  : null;
          return (
            <li key={item.id} class={`card ${!block ? 'active' : ''}`}>
              <div class="row between">
                <b>{item.icon} {item.name}</b>
                <span class="tag gold">{item.tag}</span>
              </div>
              <small class="hint">{item.desc}</small>
              {cashVal > 0 && <b style="color:#15803d;font-size:0.98rem;">+{formatRupiah(cashVal)} Kas Tunai</b>}
              {extraMeta && <small class="hint">ℹ️ {extraMeta}</small>}
              <button
                type="button"
                class="primary"
                disabled={!!block}
                title={block ?? undefined}
                onClick={() => buy(item)}
              >
                {block && bal >= item.cost ? block : `Tukar 💎 ${item.cost}`}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
