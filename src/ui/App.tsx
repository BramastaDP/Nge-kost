import { StartScreen } from './StartScreen';
import { GameScreen } from './GameScreen';
import { useStore } from './store';

export function App() {
  const s = useStore();
  return s.state ? <GameScreen /> : <StartScreen />;
}
