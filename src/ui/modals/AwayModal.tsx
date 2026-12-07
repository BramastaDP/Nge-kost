import { formatRupiah } from '../../i18n/format';
import type { AwayReport } from '../../systems/awaySummary';

/** "Selamat datang kembali": ringkasan selagi pemain pergi dan apa yang menunggu tindakan. */
export function AwayModal({ r, onClose, open }: { r: AwayReport; onClose: () => void; open: (sheet: string) => void }) {
  const go = (sheet: string): void => { onClose(); open(sheet); };
  const up = (n: number): string => (n > 0 ? `+${n}` : String(n));
  return (
    <div class="online-modal-backdrop" onClick={onClose}>
      <div class="online-welcome-card" style="max-width:440px;padding:20px;width:92%;max-height:88vh;overflow-y:auto;" role="dialog" aria-label="Selamat datang kembali" onClick={(e) => e.stopPropagation()}>
        <button type="button" class="online-modal-close" onClick={onClose} aria-label="Tutup">✕</button>
        <h2 style="margin:0 0 4px;font-size:1.25rem;font-weight:900;">Selamat datang kembali! 👋</h2>
        <p style="margin:0 0 12px;color:#64748b;font-size:.86rem;">{r.days} hari berlalu selagi kamu pergi.</p>
        <ul style="list-style:none;margin:0 0 12px;padding:0;display:grid;gap:6px;font-size:.9rem;text-align:left;">
          <li>💰 Kas berubah <b class={r.cashDelta < 0 ? 'neg' : ''}>{r.cashDelta >= 0 ? '+' : ''}{formatRupiah(r.cashDelta)}</b></li>
          {r.moveIns > 0 && <li>🏠 {r.moveIns} penghuni baru masuk</li>}
          {r.tenantsDelta !== 0 && <li>👥 Jumlah penghuni {up(r.tenantsDelta)}</li>}
          {r.pondokDelta !== 0 && <li>🛖 Penghuni pondok cabang {up(r.pondokDelta)}</li>}
          {r.newMessages > 0 && <li>💬 {r.newMessages} pesan baru</li>}
          {r.overdue > 0 && <li class="neg">⚠️ {r.overdue} tagihan terlambat</li>}
        </ul>
        {(r.prospectsWaiting > 0 || r.pondokProspects > 0 || r.momentReady) && <b style="display:block;margin-bottom:6px;text-align:left;">Menunggu kamu</b>}
        <div style="display:grid;gap:6px;margin-bottom:12px;">
          {r.prospectsWaiting > 0 && <button type="button" onClick={() => go('calon')}>📋 {r.prospectsWaiting} calon penghuni menunggu</button>}
          {r.pondokProspects > 0 && <button type="button" onClick={() => go('cabang')}>🛖 {r.pondokProspects} lamaran di pondok cabang</button>}
          {r.momentReady && <button type="button" onClick={() => go('moment')}>{r.festivalReady ? '🎉 Festival kota sedang berlangsung' : '✨ Momen kota hari ini'}</button>}
          {r.overdue > 0 && <button type="button" onClick={() => go('tagih')}>💸 Tagih sewa sekarang</button>}
        </div>
        <button type="button" class="primary" style="width:100%;min-height:44px;font-weight:800;" onClick={onClose}>Lanjut main</button>
      </div>
    </div>
  );
}
