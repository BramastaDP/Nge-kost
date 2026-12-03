import { GameScreen } from './ui/GameScreen';
import { StartScreen } from './ui/StartScreen';
import { useStore } from './ui/store';

export function WarnetApp() {
  const s = useStore();
  return <div class="wn-root">{s.state ? <GameScreen /> : <StartScreen />}</div>;
}
