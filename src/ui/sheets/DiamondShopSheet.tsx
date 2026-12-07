import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { allRooms, findRoom, livingTenants } from '../../engine/helpers';
import { containsProfanity } from '../../online/profanity';
import {
  DIAMOND_SHOP,
  diamondsOf,
  formatDiamonds,
  MAX_EXTRA_BUILDER_SLOTS,
  ownsDiamondItem,
  roundDiamonds,
  SAWERIA_PACKAGES,
  type DiamondShopItem,
} from '../../systems/diamonds';
import { builderCapacity } from '../../systems/expansion';
import { Tabs } from '../Tabs';
import { store, useStore } from '../store';

export function DiamondShopSheet({ open }: { open?: (sheet: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const bal = diamondsOf(g);
  const [tab, setTab] = useState<string>('eksklusif');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [leaseTenantId, setLeaseTenantId] = useState<string>('');
  const [newKostName, setNewKostName] = useState<string>(g.properties[0]?.name ?? '');
  const [newPlayerName, setNewPlayerName] = useState<string>(g.player.name ?? '');

  const extraSlots = g.world?.extraBuilderSlots ?? 0;
  const reserved = new Set(g.prospects.map((p) => p.roomId));
  const vacantCount = allRooms(g).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id)).length;
  const activeTenants = livingTenants(g).filter((tn) => tn.status !== 'pindah');
  const pickedTenant = activeTenants.find((tn) => tn.id === leaseTenantId) ?? activeTenants[0] ?? null;
  const antiSialLeft = Math.max(0, (g.events.flags.anti_sial ?? 0) - g.clock.elapsedDays);
  const onlineUser = store.online.currentUser();
  const isLoggedIn = !!onlineUser && !onlineUser.isGuest && !!onlineUser.username;
  const saweriaCode = isLoggedIn ? `NK-${onlineUser.username}` : '';

  const renameKostTrim = newKostName.trim();
  const renamePlayerTrim = newPlayerName.trim();
  const renameChanged =
    (renameKostTrim.length >= 3 && renameKostTrim.length <= 30 && renameKostTrim !== (g.properties[0]?.name ?? '')) ||
    (renamePlayerTrim.length >= 2 && renamePlayerTrim.length <= 24 && renamePlayerTrim !== g.player.name);
  const renameProfane = containsProfanity(renameKostTrim) || containsProfanity(renamePlayerTrim);

  const blockerOf = (item: DiamondShopItem): string | null => {
    if (item.oneTime && ownsDiamondItem(g, item.id)) return '✓ Sudah Dimiliki';
    if (item.id === 'rush_projects' && g.projects.length === 0) return 'Belum ada proyek tukang berjalan';
    if (item.id === 'vip_prospects' && vacantCount === 0) return 'Belum ada kamar kosong tersedia';
    if (item.id === 'builder_slot' && extraSlots >= MAX_EXTRA_BUILDER_SLOTS) return 'Slot tukang berlian sudah maksimal (2/2)';
    if (item.id === 'anti_sial_30d' && antiSialLeft >= 90) return 'Perlindungan sudah maksimal (90 hari)';
    if (item.id === 'golden_lease' && activeTenants.length === 0) return 'Belum ada penghuni aktif';
    if (item.id === 'rename_voucher' && renameProfane) return 'Nama mengandung kata tidak pantas';
    if (item.id === 'rename_voucher' && !renameChanged) return 'Ubah nama kost (3-30 huruf) atau juragan (2-24 huruf)';
    if (bal < item.cost) return `Butuh ${formatDiamonds(item.cost)} 💎 (kurang ${formatDiamonds(roundDiamonds(item.cost - bal))} 💎)`;
    return null;
  };

  const buy = (item: DiamondShopItem) => {
    const extra =
      item.id === 'golden_lease' && pickedTenant
        ? { tenantId: pickedTenant.id }
        : item.id === 'rename_voucher'
          ? { kostName: renameKostTrim, playerName: renamePlayerTrim }
          : {};
    const res = store.dispatch({ type: 'redeem_diamond', itemId: item.id, ...extra });
    if (!res.ok) {
      setNotice({ ok: false, text: t(res.error ?? 'err.generic') });
    } else {
      setNotice({ ok: true, text: `Berhasil menggunakan ${item.name} (${formatDiamonds(item.cost)} 💎)!` });
    }
  };

  const copyCode = async () => {
    if (!saweriaCode) return;
    try {
      await navigator.clipboard.writeText(saweriaCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setNotice({ ok: false, text: `Salin manual kode ini: ${saweriaCode}` });
    }
  };

  const checkSaweria = async () => {
    setChecking(true);
    setNotice(null);
    const r = await store.checkPendingGifts();
    setChecking(false);
    if (!r.ok) {
      setNotice({ ok: false, text: r.error ?? 'Gagal mengecek kiriman.' });
    } else if (r.count > 0) {
      setNotice({ ok: true, text: r.diamonds > 0 ? `🎉 +${r.diamonds} 💎 Berlian berhasil masuk ke akunmu!` : `🎉 ${r.count} kiriman hadiah berhasil diterima!` });
    } else {
      setNotice({ ok: false, text: 'Belum ada kiriman Berlian baru. Jika baru saja transfer di Saweria, tunggu ±10 detik lalu cek lagi.' });
    }
  };

  const renderItems = (items: readonly DiamondShopItem[]) => (
    <ul class="plain">
      {items.map((item) => {
        const owned = !!item.oneTime && ownsDiamondItem(g, item.id);
        const block = blockerOf(item);
        const extraMeta =
          item.id === 'rush_projects'
            ? `Proyek aktif: ${g.projects.length}`
            : item.id === 'vip_prospects'
              ? `Kamar kosong siap: ${vacantCount}`
              : item.id === 'builder_slot'
                ? `Slot tambahan: ${extraSlots}/${MAX_EXTRA_BUILDER_SLOTS} (kapasitas kini: ${builderCapacity(g)} proyek)`
                : item.id === 'anti_sial_30d'
                  ? antiSialLeft > 0
                    ? `🛡️ Aktif: sisa ${antiSialLeft} hari (bisa ditumpuk maks. 90 hari)`
                    : 'Belum aktif — melindungi dari event kerusakan & keamanan'
                  : null;
        return (
          <li key={item.id} class={`card ${owned ? 'active' : !block ? 'active' : ''}`}>
            <div class="row between">
              <b>{item.icon} {item.name}</b>
              <span class={`tag ${owned ? 'alt' : 'gold'}`}>{owned ? '✓ Dimiliki' : item.tag}</span>
            </div>
            <small class="hint">{item.desc}</small>
            {extraMeta && <small class="hint">ℹ️ {extraMeta}</small>}
            {item.id === 'golden_lease' && activeTenants.length > 0 && (
              <label class="stack-label" style="margin-top:4px;">
                <small>Pilih penghuni penerima Kontrak Emas:</small>
                <select value={pickedTenant?.id ?? ''} onChange={(e) => setLeaseTenantId((e.target as HTMLSelectElement).value)}>
                  {activeTenants.map((tn) => {
                    const rm = tn.roomId ? findRoom(g, tn.roomId) : undefined;
                    const activeG = tn.goldenLeaseUntilDay && tn.goldenLeaseUntilDay > g.clock.elapsedDays;
                    return (
                      <option key={tn.id} value={tn.id}>
                        {tn.name} ({rm?.name ?? '-'} · Puas {Math.round(tn.satisfaction)}%{activeG ? ' · ✨ Emas' : ''})
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            {item.id === 'rename_voucher' && (
              <div class="stack" style="gap:6px;margin-top:4px;">
                <input
                  type="text"
                  maxLength={30}
                  value={newKostName}
                  placeholder="Nama Kost Baru (3–30 huruf)"
                  onInput={(e) => setNewKostName((e.target as HTMLInputElement).value)}
                />
                <input
                  type="text"
                  maxLength={24}
                  value={newPlayerName}
                  placeholder="Nama Juragan Baru (2–24 huruf)"
                  onInput={(e) => setNewPlayerName((e.target as HTMLInputElement).value)}
                />
              </div>
            )}
            {!owned && (
              <button
                type="button"
                class="primary"
                disabled={!!block}
                title={block ?? undefined}
                onClick={() => buy(item)}
              >
                {block && bal >= item.cost ? block : `Tukar 💎 ${formatDiamonds(item.cost)}`}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <section class="stack">
      <div class="card active" style="background:linear-gradient(135deg,#ecfeff,#e0f2fe);border-color:#38bdf8;">
        <div class="row between">
          <div>
            <small class="hint" style="color:#0369a1;font-weight:800;">SALDO BERLIAN EKSKLUSIF</small>
            <h2 style="margin:2px 0 0;color:#0c4a6e;">💎 {formatDiamonds(bal)} Berlian</h2>
          </div>
          {open && (
            <button type="button" onClick={() => open('misi')}>🎯 Misi</button>
          )}
        </div>
        <small class="hint" style="color:#075985;">
          Item di sini <b>100% eksklusif Berlian</b> (tidak bisa dibeli dengan Rupiah biasa). Kumpulkan gratis dari <b>Misi, Momen Kota, & Naik Level</b>, atau lewat <b>Dukungan Saweria</b>.
        </small>
      </div>

      {notice && (
        <div class="card" style={notice.ok ? 'background:#ecfdf5;border-color:#34d399;color:#065f46;' : 'background:#fef2f2;border-color:#fca5a5;color:#991b1b;'}>
          <b>{notice.ok ? '✓' : 'ℹ️'} {notice.text}</b>
        </div>
      )}

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'eksklusif', label: '✨ Eksklusif' },
          { id: 'qol', label: '🤖 QoL' },
          { id: 'utilitas', label: '⚡ Konsumabel' },
          { id: 'topup', label: '💛 Saweria' },
        ]}
      >
        {tab === 'eksklusif' && renderItems(DIAMOND_SHOP.filter((x) => x.category === 'eksklusif'))}
        {tab === 'qol' && renderItems(DIAMOND_SHOP.filter((x) => x.category === 'qol'))}
        {tab === 'utilitas' && renderItems(DIAMOND_SHOP.filter((x) => x.category === 'utilitas'))}
        {tab === 'topup' && (
          <div class="stack">
            <div class="card active" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border-color:#f59e0b;">
              <div class="row between">
                <b>💛 Dukungan Kreator via Saweria</b>
                <span class="tag gold">QRIS · E-Wallet</span>
              </div>
              <p style="margin:4px 0;">
                Dukung pengembangan <b>Nge-kost</b> lewat Saweria dan dapatkan <b>bonus apresiasi Berlian (💎)</b> otomatis ke akunmu!
              </p>
              {isLoggedIn ? (
                <div class="stack" style="gap:6px;">
                  <small style="color:#78350f;font-weight:700;">
                    1️⃣ Salin & tempel kode ini di kolom <b>Pesan</b> Saweria:
                  </small>
                  <div class="row" style="gap:8px;align-items:center;">
                    <code style="flex:1;padding:8px 12px;border-radius:8px;background:#fff;border:1.5px solid #f59e0b;font-weight:900;font-size:1rem;color:#78350f;text-align:center;">
                      {saweriaCode}
                    </code>
                    <button type="button" class="primary" onClick={() => void copyCode()}>
                      {copied ? '✓ Tersalin!' : '📋 Salin'}
                    </button>
                  </div>
                  <small style="color:#78350f;">
                    2️⃣ Klik tombol Saweria di bawah, pilih nominal, tempel <b>{saweriaCode}</b> di kolom Pesan, lalu bayar via QRIS/GoPay/OVO/DANA.
                  </small>
                  <div class="row wrap" style="gap:8px;margin-top:4px;">
                    <a
                      href={store.saweriaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="primary"
                      style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 14px;border-radius:10px;text-decoration:none;font-weight:800;flex:1;"
                    >
                      💛 Buka Saweria
                    </a>
                    <button type="button" disabled={checking} onClick={() => void checkSaweria()}>
                      {checking ? '⏳ Mengecek...' : '🔄 Cek Berlian Masuk'}
                    </button>
                  </div>
                </div>
              ) : (
                <div class="stack" style="gap:6px;">
                  <p class="neg" style="margin:2px 0;">⚠️ Kamu sedang bermain sebagai Tamu. Masuk ke akun online terlebih dahulu agar Berlian otomatis terkirim ke akunmu.</p>
                  {open && <button type="button" class="primary" onClick={() => open('online')}>🔐 Masuk / Daftar Akun</button>}
                </div>
              )}
            </div>

            <h3>Daftar Paket Apresiasi</h3>
            <ul class="plain">
              {SAWERIA_PACKAGES.map((pkg) => (
                <li key={pkg.id} class="card">
                  <div class="row between">
                    <b>💎 {pkg.diamonds} Berlian</b>
                    <span class="tag gold">{pkg.bonus ?? pkg.label}</span>
                  </div>
                  <div class="row between">
                    <small class="hint">{pkg.label}</small>
                    <b>{formatRupiah(pkg.amount)}</b>
                  </div>
                </li>
              ))}
            </ul>
            <small class="hint">
              ℹ️ Nominal bebas juga tetap dihitung otomatis (kelipatan Rp 5.000 = +10 💎). Lupa tulis kode akun? Hubungi admin lewat <b>Kotak Masukan</b> dengan bukti transaksi agar langsung dibantu.
            </small>
          </div>
        )}
      </Tabs>
    </section>
  );
}
