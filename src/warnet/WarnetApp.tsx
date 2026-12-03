import { GameScreen } from './ui/GameScreen';
import { StartScreen } from './ui/StartScreen';
import { useStore } from './ui/store';
import { sound } from './ui/audio';
import { ConfirmModal } from './ui/kit';

export function WarnetApp() {
  const s = useStore();
  return <div class={`wn-root${s.state && s.paused ? ' paused' : ''}`} onPointerDown={() => sound.unlock()}>{s.state ? <GameScreen /> : <><StartScreen /><ConfirmModal /></>}</div>;
}
