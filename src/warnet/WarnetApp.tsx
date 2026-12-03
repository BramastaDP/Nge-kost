import { GameScreen } from './ui/GameScreen';
import { StartScreen } from './ui/StartScreen';
import { useStore } from './ui/store';
import { sound } from './ui/audio';
import { ConfirmModal } from './ui/kit';
import { AkunSheet } from './ui/sheets/Akun';

export function WarnetApp() {
  const s = useStore();
  const st = s.settings;
  const cls = `wn-root${s.state && s.paused ? ' paused' : ''} ts-${st.text}${st.contrast ? ' hc' : ''}${st.lite || s.batteryLow ? ' lite' : ''}`;
  return <div class={cls} onPointerDown={() => sound.unlock()}>{s.state ? <GameScreen /> : <><StartScreen />{s.sheet === 'akun' && <AkunSheet />}<ConfirmModal />{s.toast && <div class={`toast${s.toast.bad ? ' bad' : ''}`} role="status">{s.toast.text}</div>}</>}</div>;
}
