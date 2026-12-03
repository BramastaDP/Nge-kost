import { useState } from 'preact/hooks';
import { formatRupiah } from '../../i18n/format';
import { store } from '../store';

/** Tukar kode redeem / voucher dari admin (event, giveaway). Hadiah langsung masuk ke kost yang sedang dimainkan. */
export function RedeemModal({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (): Promise<void> => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 3 || busy) return;
    setBusy(true);
    setStatus(null);
    const r = await store.claimRedeemCode(clean);
    setBusy(false);
    if (r.ok && r.reward) {
      const items: string[] = [];
      if (r.reward.cash > 0) items.push(formatRupiah(r.reward.cash));
      if (r.reward.xp > 0) items.push(`+${r.reward.xp} XP`);
      if (r.reward.bless) items.push('✨ Berkah 100%');
      setCode('');
      setStatus({ ok: true, text: `Berhasil menukar ${r.reward.code}! Hadiah: ${items.join(' · ')}` });
    } else {
      setStatus({ ok: false, text: r.error || 'Kode voucher tidak valid.' });
    }
  };

  return (
    <div class="online-modal-backdrop" onClick={onClose}>
      <div class="online-welcome-card" style="max-width:440px;padding:24px;width:92%;" role="dialog" aria-label="Tukar kode redeem" onClick={(e) => e.stopPropagation()}>
        <button type="button" class="online-modal-close" onClick={onClose} aria-label="Tutup">✕</button>
        <div style="text-align:center;margin-bottom:14px;">
          <div style="font-size:2.6rem;line-height:1;">🎟️</div>
          <h2 style="font-size:1.3rem;font-weight:900;margin:6px 0 4px;">Tukar Kode Redeem</h2>
          <p style="font-size:.86rem;color:#64748b;margin:0;">Punya kode dari event atau giveaway? Masukkan di sini. Tiap kode hanya bisa ditukar sekali per akun.</p>
        </div>
        <div style="display:flex;gap:8px;">
          <input
            type="text" maxLength={24} value={code} autoFocus autocomplete="off" autocapitalize="characters" spellcheck={false}
            placeholder="Ketik kode (mis. NGEKOST2026)"
            onInput={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }}
            style="flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:1.5px solid #cbd5e1;font-weight:800;letter-spacing:.04em;font-size:.95rem;"
          />
          <button type="button" class="primary" disabled={busy || code.trim().length < 3} onClick={() => void submit()} style="min-height:44px;padding:0 18px;font-weight:800;">
            {busy ? '⏳' : 'Tukar'}
          </button>
        </div>
        {status && <div class={`online-alert ${status.ok ? 'pos' : 'neg'}`} style="margin-top:12px;font-size:.84rem;" role="status">{status.ok ? '🎉 ' : '⚠️ '}{status.text}</div>}
      </div>
    </div>
  );
}
