import { GameScreen } from './ui/GameScreen';
import { StartScreen } from './ui/StartScreen';
import { store, useStore } from './ui/store';
import { sound } from './ui/audio';
import { ConfirmModal } from './ui/kit';
import { AkunSheet } from './ui/sheets/Akun';

export function WarnetApp() {
  const s = useStore();
  const st = s.settings;
  const cls = `wn-root${s.state && s.paused ? ' paused' : ''} ts-${st.text}${st.contrast ? ' hc' : ''}${st.lite || s.batteryLow ? ' lite' : ''}`;
  return <div class={cls} onPointerDown={() => sound.unlock()}>{s.state ? <GameScreen /> : <><StartScreen />{s.sheet === 'akun' && <AkunSheet />}<ConfirmModal />{s.toast && <div class={`toast${s.toast.bad ? ' bad' : ''}`} role="status">{s.toast.text}</div>}</>}{s.maintenance.active && <div class="wn-maint" role="alertdialog" aria-modal="true"><div class="wn-maint-card"><div aria-hidden="true" style="font-size:2.4rem">🛠️</div><h2>Sedang Pemeliharaan</h2><p>{s.maintenance.message || 'Server sedang dalam pemeliharaan singkat. Progresmu aman tersimpan.'}</p><small>Permainan dijeda dan lanjut otomatis setelah selesai.</small><button type="button" onClick={() => void store.pullMaintenance(true)}>Cek lagi</button></div></div>}</div>;
}
