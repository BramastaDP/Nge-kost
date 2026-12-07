import { useEffect, useState } from 'preact/hooks';
import type { FunctionComponent } from 'preact';
import { StartScreen } from './StartScreen';
import { MaintenanceGate } from './MaintenanceGate';
import { UpdateBanner } from './UpdateBanner';
import { VisitDeepLink } from './VisitDeepLink';
import { useStore } from './store';

let cachedGameScreen: FunctionComponent | null = null;
let gameScreenPromise: Promise<FunctionComponent> | null = null;

function loadGameScreen(): Promise<FunctionComponent> {
  if (cachedGameScreen) return Promise.resolve(cachedGameScreen);
  if (!gameScreenPromise) {
    gameScreenPromise = import('./GameScreen').then((m) => {
      cachedGameScreen = m.GameScreen;
      return m.GameScreen;
    });
  }
  return gameScreenPromise;
}

function LazyGameScreen() {
  const [Comp, setComp] = useState<FunctionComponent | null>(() => cachedGameScreen);
  useEffect(() => {
    if (Comp) return;
    let alive = true;
    void loadGameScreen().then((c) => { if (alive) setComp(() => c); });
    return () => { alive = false; };
  }, [Comp]);
  if (!Comp) {
    return (
      <div class="boot-splash">
        <div class="boot-card">
          <div class="boot-ico" aria-hidden="true">🏠</div>
          <b>Memuat Peta Kost...</b>
          <small>Menyiapkan lingkungan Jakarta &amp; kamar kost</small>
        </div>
      </div>
    );
  }
  return <Comp />;
}

export function App() {
  const s = useStore();
  // Saat berada di layar awal, muat bundel peta secara diam-diam saat idle agar tombol Mulai terasa instan.
  useEffect(() => {
    if (s.state || cachedGameScreen) return;
    const id = window.setTimeout(() => { void loadGameScreen(); }, 1200);
    return () => window.clearTimeout(id);
  }, [Boolean(s.state)]);

  return (
    <>
      {s.state ? <LazyGameScreen /> : <StartScreen />}
      <MaintenanceGate />
      <UpdateBanner />
      <VisitDeepLink />
    </>
  );
}
