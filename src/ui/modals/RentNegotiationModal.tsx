import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { diffDays } from '../../engine/calendar';
import { playerTitle } from '../../engine/helpers';
import { useStore, store } from '../store';
import type { NegotiationApproach } from '../../systems/billing';

const DIALOG_BY_OCCUPATION: Record<string, string> = {
  mahasiswa: 'Aduh {bu}, kiriman uang saku dari orang tua di kampung belum masuk nih... Dosen pembimbing juga lagi killer, tugas numpuk banget. Boleh minta kelonggaran tempo beberapa hari?',
  ojol: 'Sepi tarikan banget minggu ini {bu}... Mana kemarin motor sempat turun mesin di bengkel. Ini uang yang ada baru cukup buat makan sehari-hari doang.',
  karyawan: '{bu}, kantor lagi pending pencairan gaji sampai tanggal 10 karena invoice klien belum cair. Begitu gaji masuk saya langsung transfer lunas deh, sumpah!',
  pekerja_pabrik: 'Bulan ini jam lemburan lagi dipangkas manajemen pabrik {bu}, uang saku pas-pasan banget buat bertahan sampai akhir bulan...',
  freelancer: 'Klien saya belum transfer termin kedua {bu}, padahal revisi desain udah saya selesaikan semua. Mohon sabar sebentar ya {bu}...',
  guru_honorer: 'Honor triwulan dari sekolah belum cair dari dinas {bu}, saya mohon pengertiannya ya {bu}...',
};

export function RentNegotiationModal({
  invoiceId,
  onClose,
}: {
  invoiceId: string;
  onClose: () => void;
}) {
  const s = useStore();
  const g = s.state;
  const [result, setResult] = useState<{ approach: NegotiationApproach; text: string } | null>(null);

  if (!g) return null;
  const inv = g.invoices.find((i) => i.id === invoiceId);
  if (!inv || inv.status !== 'open') {
    return (
      <div class="online-modal-backdrop" onClick={onClose}>
        <div class="juragan-profile-card" onClick={(e) => e.stopPropagation()}>
          <b style="font-size:1.1rem;color:#0f172a;">Tagihan Sudah Selesai</b>
          <p style="color:#64748b;margin:0.5rem 0 1rem;">Tagihan sewa ini sudah lunas atau diperbarui.</p>
          <button class="primary" style="width:100%;min-height:44px;" onClick={onClose}>Tutup</button>
        </div>
      </div>
    );
  }

  const tenant = g.tenants[inv.tenantId];
  const room = g.properties[0]?.rooms.find((r) => r.id === inv.roomId);
  const owed = inv.amount - inv.paid;
  const daysLate = Math.max(0, diffDays(g.clock.date, inv.due));
  const bu = playerTitle(g);

  const defaultDialog = 'Maaf banget ya {bu}, uang simpanan saya lagi terpakai untuk keperluan mendadak keluarga di kampung minggu lalu.';
  const rawDialog = (tenant ? DIALOG_BY_OCCUPATION[tenant.occupation] : null) ?? defaultDialog;
  const speechDialog = rawDialog.replace(/\{bu\}/g, bu);

  const handleApproach = (approach: NegotiationApproach) => {
    if (!tenant) return;
    const canPayHalf = tenant.cash >= Math.round(owed / 2);
    const canPayFull = tenant.cash >= owed;

    // Eksekusi aksi ke state game
    store.dispatch({ type: 'negotiate_rent', invoiceId, approach });

    if (approach === 'coffee') {
      setResult({
        approach,
        text: canPayHalf
          ? `Obrolan santai sambil ngopi membuahkan hasil! ${tenant.name} merasa dihargai dan membayar cicilan 50% (${formatRupiah(Math.round(owed / 2))}) saat ini juga. Sisa tunggakan diberi kelonggaran 4 hari.`
          : `${tenant.name} sangat terharu juragan mau mendengarkan masalahnya dengan sabar. Diberi tenggat waktu 5 hari dan hubungan kalian semakin akrab!`,
      });
    } else if (approach === 'strict') {
      setResult({
        approach,
        text: canPayFull
          ? `Surat peringatan resmi diteken! ${tenant.name} tersentak oleh ketegasan juragan dan langsung melunasi seluruh tunggakan sewa (${formatRupiah(owed)})!`
          : `${tenant.name} menandatangani surat peringatan resmi dan berjanji wajib melunasi dalam 3 hari. Kepatuhan bayarnya meningkat!`,
      });
    } else if (approach === 'gembok') {
      setResult({
        approach,
        text: canPayFull
          ? `Gertakan berhasil telak! ${tenant.name} panik kamarnya akan digembok dan langsung mengeluarkan simpanan daruratnya untuk membayar lunas!`
          : `${tenant.name} menangis ketakutan karena memang benar-benar tidak punya uang sepeser pun. Hubungan memburuk drastis (-18 Kepuasan).`,
      });
    } else if (approach === 'barter') {
      setResult({
        approach,
        text: `${tenant.name} sangat bersyukur dan langsung membersihkan seluruh lorong, teras, dan jemuran kosan! Sewa dipotong Rp 100.000 dan seluruh kosan kini bersih mengkilap (100% Kebersihan)!`,
      });
    }
  };

  return (
    <div class="online-modal-backdrop" onClick={onClose} style="z-index:1200;background:rgba(15,23,42,0.82);">
      <div class="juragan-profile-card" onClick={(e) => e.stopPropagation()} style="max-width:460px;">
        <button
          type="button"
          class="online-modal-close"
          onClick={onClose}
          aria-label={t('ui.close')}
        >
          ✕
        </button>

        {/* Header Tagihan */}
        <div class="row" style="justify-content:center;gap:6px;align-items:center;margin-bottom:2px;">
          <span style="font-size:1.5rem;line-height:1;">⚡</span>
          <b style="font-size:1.25rem;color:#0f172a;">Negosiasi Tagihan Sewa</b>
        </div>
        <small style="color:#64748b;font-size:0.8rem;display:block;margin-bottom:12px;">
          Hadapi anak kos yang menunggak sewa dengan taktik yang tepat!
        </small>

        {/* Kartu Profil Anak Kos & Tunggakan */}
        <div class="online-card" style="text-align:left;margin-bottom:12px;background:#fef2f2;border:1.5px solid #fecaca;">
          <div class="row between">
            <div>
              <b style="font-size:1.05rem;color:#991b1b;">
                {tenant?.name ?? 'Anak Kos'}
              </b>
              <div style="font-size:0.8rem;color:#b91c1c;margin-top:2px;">
                Kamar {room?.name ?? '-'} · {tenant ? t(`occupation.${tenant.occupation}`) : '-'}
              </div>
            </div>
            <div style="text-align:right;">
              <b style="font-size:1.15rem;color:#dc2626;white-space:nowrap;">
                {formatRupiah(owed)}
              </b>
              <small style="font-size:0.75rem;color:#b91c1c;display:block;">
                {daysLate === 0 ? 'Jatuh tempo hari ini' : `Terlambat ${daysLate} hari`}
              </small>
            </div>
          </div>
        </div>

        {/* Balon Bicara Anak Kos */}
        {!result && (
          <div style="position:relative;background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:16px;padding:14px;text-align:left;margin-bottom:16px;">
            <div style="font-size:0.75rem;font-weight:700;color:#64748b;margin-bottom:4px;">
              💬 Alasan {tenant?.name}:
            </div>
            <p style="font-size:0.88rem;color:#334155;line-height:1.5;margin:0;font-style:italic;">
              "{speechDialog}"
            </p>
          </div>
        )}

        {/* Hasil Negosiasi */}
        {result ? (
          <div style="animation:fadeIn 0.15s ease;">
            <div
              class="online-snapshot-box"
              style={{
                background: result.approach === 'gembok' ? '#fef2f2' : '#f0fdfa',
                borderColor: result.approach === 'gembok' ? '#fecaca' : '#ccfbf1',
                padding: '16px',
                textAlign: 'left',
              }}
            >
              <b style="font-size:0.95rem;color:#0f172a;display:block;margin-bottom:6px;">
                📢 Hasil Keputusan Juragan:
              </b>
              <p style="font-size:0.88rem;color:#334155;line-height:1.55;margin:0;">
                {result.text}
              </p>
            </div>
            <button
              type="button"
              class="primary"
              style="width:100%;min-height:46px;font-weight:700;margin-top:14px;"
              onClick={onClose}
            >
              ✓ Selesai & Kembali
            </button>
          </div>
        ) : (
          /* Pilihan Strategi Juragan */
          <div class="stack" style="gap:8px;">
            <b style="font-size:0.88rem;color:#475569;text-align:left;display:block;">
              Pilih Pendekatan Juragan:
            </b>

            {/* Opsi 1: Ajak Ngopi */}
            <button
              type="button"
              class="online-choice-btn"
              onClick={() => handleApproach('coffee')}
            >
              <span style="font-size:1.4rem;">☕</span>
              <div style="text-align:left;">
                <b>Ajak Ngopi Santai & Dengar Curhat</b>
                <small>Pendekatan hangat. Minta cicil 50% atau beri tempo. Kepuasan & hubungan naik!</small>
              </div>
            </button>

            {/* Opsi 2: Surat Peringatan */}
            <button
              type="button"
              class="online-choice-btn"
              onClick={() => handleApproach('strict')}
            >
              <span style="font-size:1.4rem;">💼</span>
              <div style="text-align:left;">
                <b>Tegas Beri Surat Peringatan</b>
                <small>Beri tenggat resmi 3 hari. Tingkatkan kedisiplinan bayar jangka panjang.</small>
              </div>
            </button>

            {/* Opsi 3: Gertak Gembok */}
            <button
              type="button"
              class="online-choice-btn danger"
              onClick={() => handleApproach('gembok')}
            >
              <span style="font-size:1.4rem;">⚡</span>
              <div style="text-align:left;">
                <b style="color:#b91c1c;">Gertak & Ancam Pasang Gembok</b>
                <small>Jika punya simpanan dia akan bayar seketika, tapi berisiko merusak hubungan!</small>
              </div>
            </button>

            {/* Opsi 4: Barter Bersih Kost */}
            <button
              type="button"
              class="online-choice-btn"
              onClick={() => handleApproach('barter')}
            >
              <span style="font-size:1.4rem;">🤝</span>
              <div style="text-align:left;">
                <b>Barter Jasa: Bersihkan Kost</b>
                <small>Potong sewa Rp 100.000 jika bantu bersihkan kosan. Seluruh kost jadi 100% bersih!</small>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
