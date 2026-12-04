import { CHANGELOG, markVersionSeen } from '../../data/changelog';

function storage(): Storage | null { try { return window.localStorage; } catch { return null; } }

/** Daftar pembaruan; menandai versi terbaru sudah dibaca saat ditutup. */
export function WhatsNewModal({ onClose }: { onClose: () => void }) {
  const close = (): void => { markVersionSeen(storage()); onClose(); };
  return (
    <div class="online-modal-backdrop" onClick={close}>
      <div class="online-welcome-card" style="max-width:480px;padding:22px;width:92%;max-height:88vh;overflow-y:auto;" role="dialog" aria-label="Yang baru" onClick={(e) => e.stopPropagation()}>
        <button type="button" class="online-modal-close" onClick={close} aria-label="Tutup">✕</button>
        <h2 style="margin:0 0 4px;font-size:1.3rem;font-weight:900;">Yang Baru di Nge-Kost</h2>
        <p style="margin:0 0 14px;color:#64748b;font-size:.84rem;">Ringkasan pembaruan terakhir.</p>
        {CHANGELOG.slice(0, 3).map((e, i) => (
          <section key={e.version} style={`margin-bottom:16px;${i > 0 ? 'opacity:.85;' : ''}`}>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <span style="background:#1f7a70;color:#fff;border-radius:99px;padding:1px 10px;font-size:.74rem;font-weight:800;">v{e.version}</span>
              <b style="font-size:.95rem;">{e.title}</b>
            </div>
            <small style="color:#94a3b8;display:block;text-align:left;">{e.date}</small>
            <ul style="margin:6px 0 0;padding-left:18px;text-align:left;display:grid;gap:5px;font-size:.86rem;line-height:1.45;">
              {e.items.map((it) => <li key={it}>{it}</li>)}
            </ul>
          </section>
        ))}
        <button type="button" class="primary" style="width:100%;min-height:44px;font-weight:800;" onClick={close}>Siap, mengerti!</button>
      </div>
    </div>
  );
}
