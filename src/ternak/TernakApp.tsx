import { useEffect, useRef, useState } from 'preact/hooks';
import { ANIMALS, GOODS, levelById, LEVELS, UPGRADE_ORDER, UPGRADES } from './catalog';
import {
  buyAnimal, collectDrop, createLevelState, goalProgress, interactProcessor, refillWell, sellAllWarehouse, sendTruck, stepFarm, tapPest, warehouseUsed, waterAt,
  type SimEvent,
} from './engine';
import { buyUpgrade, loadTernakSave, persistTernakSave, recordLevelWin } from './save';
import { playTernakSfx, setTernakMuted } from './audio';
import { FarmScene } from './FarmScene';
import type { AnimalKind, FarmState, GoodId, Medal, ProcessorId, TernakSave, UpgradeId } from './types';

type Screen = 'map' | 'shop' | 'play';

const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const MEDAL_ICON: Record<Medal, string> = { gold: '🥇', silver: '🥈', bronze: '🥉' };
const MEDAL_LABEL: Record<Medal, string> = { gold: 'Medali Emas', silver: 'Medali Perak', bronze: 'Medali Perunggu' };

export function TernakApp() {
  const [save, setSave] = useState<TernakSave>(() => {
    const s = loadTernakSave();
    setTernakMuted(s.muted);
    return s;
  });
  const [screen, setScreen] = useState<Screen>('map');
  const [paused, setPaused] = useState(false);
  const [fast, setFast] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [cargoPick, setCargoPick] = useState<Partial<Record<GoodId, number>>>({});
  const [winSummary, setWinSummary] = useState<{ medal: Medal; elapsed: number; starsAwarded: number; levelId: number } | null>(null);

  const stateRef = useRef<FarmState | null>(null);
  const [, setTick] = useState(0);
  const recordedWinRef = useRef(false);

  const commitSave = (next: TernakSave): void => {
    setSave(next);
    persistTernakSave(next);
  };

  const flushEvents = (events: SimEvent[]): void => {
    for (const ev of events) playTernakSfx(ev.kind);
  };

  const startLevel = (levelId: number): void => {
    recordedWinRef.current = false;
    setWinSummary(null);
    setMarketOpen(false);
    setPaused(false);
    stateRef.current = createLevelState(levelId, save.upgrades);
    setScreen('play');
    setTick((v) => v + 1);
  };

  const toggleMute = (): void => {
    const nextMuted = !save.muted;
    setTernakMuted(nextMuted);
    commitSave({ ...save, muted: nextMuted });
  };

  const handleUpgrade = (id: UpgradeId): void => {
    const next = buyUpgrade(save, id);
    if (!next) return;
    playTernakSfx('coin');
    commitSave(next);
  };

  // Loop permainan 30 FPS ringan
  useEffect(() => {
    if (screen !== 'play') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number): void => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      if (st && !paused && !marketOpen && st.status === 'playing') {
        const events: SimEvent[] = [];
        stepFarm(st, dt * (fast ? 1.5 : 1), events);
        if (events.length > 0) flushEvents(events);
        const curStatus = st.status as FarmState['status'];
        if (curStatus === 'won' && st.medal && !recordedWinRef.current) {
          recordedWinRef.current = true;
          const res = recordLevelWin(save, st.levelId, st.medal, st.elapsed, st.starsEarned, st.coinsEarned, st.pestsCaught);
          commitSave(res.next);
          setWinSummary({ medal: st.medal, elapsed: st.elapsed, starsAwarded: res.starsAwarded, levelId: st.levelId });
        }
        acc += dt;
        if (acc >= 0.033 || curStatus !== 'playing') {
          acc = 0;
          setTick((v) => v + 1);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen, paused, fast, marketOpen, save]);

  const act = (fn: (st: FarmState, evs: SimEvent[]) => void): void => {
    const st = stateRef.current;
    if (!st) return;
    const evs: SimEvent[] = [];
    fn(st, evs);
    if (evs.length > 0) flushEvents(evs);
    if (st.status === 'won' && st.medal && !recordedWinRef.current) {
      recordedWinRef.current = true;
      const res = recordLevelWin(save, st.levelId, st.medal, st.elapsed, st.starsEarned, st.coinsEarned, st.pestsCaught);
      commitSave(res.next);
      setWinSummary({ medal: st.medal, elapsed: st.elapsed, starsAwarded: res.starsAwarded, levelId: st.levelId });
    }
    setTick((v) => v + 1);
  };

  if (screen === 'map') {
    const cleared = Object.keys(save.records).length;
    return (
      <div class="tk-shell">
        <header class="tk-top">
          <div class="tk-brand">
            <a class="tk-back" href="/">← Pilih Game</a>
            <h1>🐄 Nge-Ternak</h1>
            <small>Arcade Peternakan Nusantara · ala Farm Frenzy</small>
          </div>
          <div class="tk-pills">
            <span class="tk-pill star">⭐ {save.stars} Bintang</span>
            <span class="tk-pill">🏆 {cleared}/{LEVELS.length} Level</span>
            <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Toko Upgrade</button>
            <button type="button" class="tk-btn ghost" onClick={toggleMute} aria-label="Suara">
              {save.muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        <section class="tk-intro">
          <div>
            <strong>Kelola peternakan desa secara cepat!</strong>
            <p>Siram rumput, beri makan ayam, bebek & sapi, kurung musang & babi hutan yang menyerbu, olah jadi telur asin, martabak & keju, lalu kirim ke pasar!</p>
          </div>
          <button type="button" class="tk-btn primary big" onClick={() => startLevel(save.highestUnlocked)}>
            ▶ Main Level {save.highestUnlocked}
          </button>
        </section>

        <main class="tk-levels">
          {LEVELS.map((lv) => {
            const unlocked = lv.id <= save.highestUnlocked;
            const rec = save.records[lv.id];
            return (
              <button
                key={lv.id}
                type="button"
                disabled={!unlocked}
                class={`tk-lv-card ${unlocked ? 'open' : 'locked'} ${rec ? `m-${rec.medal}` : ''}`}
                onClick={() => startLevel(lv.id)}
              >
                <div class="tk-lv-head">
                  <span class="tk-lv-num">Lv {lv.id}</span>
                  <span class="tk-lv-medal">{rec ? MEDAL_ICON[rec.medal] : unlocked ? '▶' : '🔒'}</span>
                </div>
                <strong>{lv.name}</strong>
                <small>{lv.subtitle}</small>
                <div class="tk-lv-goals">
                  {lv.goals.map((g, i) => (
                    <span key={i}>
                      {g.kind === 'coins' ? `💰${g.target}` : g.kind === 'animal' ? `${ANIMALS[g.animal!].icon}×${g.target}` : `${GOODS[g.good!].icon}×${g.target}`}
                    </span>
                  ))}
                </div>
                {rec && <em class="tk-best">Tercepat {fmtTime(rec.bestSec)}</em>}
              </button>
            );
          })}
        </main>
      </div>
    );
  }

  if (screen === 'shop') {
    return (
      <div class="tk-shell">
        <header class="tk-top">
          <div class="tk-brand">
            <button type="button" class="tk-back" onClick={() => setScreen('map')}>← Peta Level</button>
            <h1>🛠️ Toko Upgrade Ternak</h1>
            <small>Belanjakan Bintang hasil panen untuk memperkuat peternakan di semua level!</small>
          </div>
          <div class="tk-pills">
            <span class="tk-pill star">⭐ {save.stars} Bintang</span>
          </div>
        </header>

        <main class="tk-shop-grid">
          {UPGRADE_ORDER.map((id) => {
            const def = UPGRADES[id];
            const cur = save.upgrades[id];
            const maxed = cur >= def.maxLevel;
            const costIdx = id === 'kucing' || id === 'anjing' ? cur : cur - 1;
            const cost = maxed ? 0 : (def.costs[costIdx] ?? 0);
            const canBuy = !maxed && save.stars >= cost;
            return (
              <div key={id} class={`tk-up-card ${maxed ? 'maxed' : ''}`}>
                <div class="tk-up-head">
                  <span class="tk-up-icon">{def.icon}</span>
                  <div>
                    <strong>{def.name}</strong>
                    <small>Level {cur} / {def.maxLevel}</small>
                  </div>
                </div>
                <p>{def.desc}</p>
                <div class="tk-up-cur">{def.detail(cur)}</div>
                <div class="tk-up-bars">
                  {Array.from({ length: def.maxLevel }, (_, i) => (
                    <i key={i} class={i < cur ? 'on' : ''} />
                  ))}
                </div>
                <button type="button" class={`tk-btn ${canBuy ? 'primary' : 'ghost'}`} disabled={!canBuy} onClick={() => handleUpgrade(id)}>
                  {maxed ? '✓ Maksimal' : `Upgrade ⭐ ${cost}`}
                </button>
              </div>
            );
          })}
        </main>
      </div>
    );
  }

  const st = stateRef.current!;
  const lv = levelById(st.levelId);
  const whUsed = warehouseUsed(st);
  const whList = (Object.entries(st.warehouse) as [GoodId, number][]).filter(([, q]) => q > 0);
  const cargoSelectedSlots = (Object.entries(cargoPick) as [GoodId, number][]).reduce((s, [id, q]) => s + q * GOODS[id].size, 0);
  const cargoSelectedVal = (Object.entries(cargoPick) as [GoodId, number][]).reduce((s, [id, q]) => s + q * GOODS[id].price, 0);

  return (
    <div class="tk-play-wrap">
      {/* HUD Atas */}
      <header class="tk-hud">
        <div class="tk-hud-left">
          <span class="tk-lv-tag">Lv {lv.id} · {lv.name}</span>
          <span class="tk-coin">💰 {st.coins}</span>
          <span class={`tk-timer ${st.elapsed <= lv.goldSec ? 'gold' : st.elapsed <= lv.silverSec ? 'silver' : ''}`}>
            ⏱ {fmtTime(st.elapsed)} <small>(🥇{fmtTime(lv.goldSec)})</small>
          </span>
        </div>

        <div class="tk-goals-bar">
          {lv.goals.map((g, i) => {
            const cur = goalProgress(st, g);
            const done = cur >= g.target;
            const icon = g.kind === 'coins' ? '💰' : g.kind === 'animal' ? ANIMALS[g.animal!].icon : GOODS[g.good!].icon;
            return (
              <span key={i} class={`tk-goal ${done ? 'done' : ''}`}>
                {icon} {Math.min(cur, g.target)}/{g.target} {done ? '✓' : ''}
              </span>
            );
          })}
        </div>

        <div class="tk-hud-right">
          <button type="button" class={`tk-btn sm ${fast ? 'accent' : 'ghost'}`} onClick={() => setFast((v) => !v)}>{fast ? '1.5×' : '1×'}</button>
          <button type="button" class="tk-btn sm ghost" onClick={() => setPaused((v) => !v)}>{paused ? '▶' : '⏸'}</button>
          <button type="button" class="tk-btn sm ghost" onClick={toggleMute}>{save.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="tk-btn sm ghost" onClick={() => startLevel(lv.id)} title="Ulangi">↺</button>
          <button type="button" class="tk-btn sm ghost" onClick={() => setScreen('map')}>Peta</button>
        </div>
      </header>

      {/* Bar Beli Hewan + Tip Level */}
      <div class="tk-action-bar">
        <div class="tk-buy-row">
          {(['ayam', 'bebek', 'sapi'] as AnimalKind[]).filter((k) => lv.unlockedAnimals.includes(k)).map((k) => {
            const def = ANIMALS[k];
            const ok = st.coins >= def.cost && st.status === 'playing';
            return (
              <button key={k} type="button" class={`tk-buy-btn ${ok ? '' : 'off'}`} disabled={!ok} onClick={() => act((s, e) => { buyAnimal(s, k, e); })}>
                <span>{def.icon}</span>
                <b>{def.name.split(' ')[0]}</b>
                <em>{def.cost}</em>
              </button>
            );
          })}
        </div>

        <div class="tk-quick-row">
          <button
            type="button"
            class="tk-btn sm primary"
            disabled={st.truck.status !== 'idle' || whUsed === 0}
            onClick={() => act((s, e) => { sellAllWarehouse(s, e); })}
          >
            🚚 Jual Cepat ({whUsed}/{st.warehouseCap})
          </button>
          <button
            type="button"
            class="tk-btn sm accent"
            disabled={st.truck.status !== 'idle' || whUsed === 0}
            onClick={() => { setCargoPick({}); setMarketOpen(true); }}
          >
            📦 Pilih Jual
          </button>
        </div>
      </div>

      {lv.tip && st.elapsed < 18 && <div class="tk-tip">💡 {lv.tip}</div>}

      {/* Arena Padang Rumput Interaktif */}
      <div class="tk-stage">
        <FarmScene
          state={st}
          onWater={(x, y) => act((s, e) => { waterAt(s, x, y, e); })}
          onRefillWell={() => act((s, e) => { refillWell(s, e); })}
          onCollectDrop={(id) => act((s, e) => { collectDrop(s, id, e); })}
          onTapPest={(id) => act((s, e) => { tapPest(s, id, e); })}
          onProcessor={(pid: ProcessorId) => act((s, e) => { interactProcessor(s, pid, e); })}
          onOpenMarket={() => { setCargoPick({}); setMarketOpen(true); }}
          onQuickSell={() => act((s, e) => { sellAllWarehouse(s, e); })}
        />
        {paused && (
          <div class="tk-overlay">
            <div class="tk-modal">
              <h2>⏸ Permainan Dijeda</h2>
              <div class="tk-modal-btns">
                <button type="button" class="tk-btn primary" onClick={() => setPaused(false)}>▶ Lanjut</button>
                <button type="button" class="tk-btn ghost" onClick={() => startLevel(lv.id)}>↺ Ulangi Level</button>
                <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta Level</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Pasar (Pilih Muatan Truk) */}
      {marketOpen && (
        <div class="tk-overlay" onClick={() => setMarketOpen(false)}>
          <div class="tk-modal market" onClick={(e) => e.stopPropagation()}>
            <div class="tk-modal-head">
              <h2>🚚 Muat Kendaraan ke Pasar</h2>
              <button type="button" class="tk-btn sm ghost" onClick={() => setMarketOpen(false)}>✕</button>
            </div>
            <small>Kapasitas muatan: {cargoSelectedSlots} / {st.truckCapacity} slot · Estimasi: 💰 {cargoSelectedVal}</small>
            {whList.length === 0 ? (
              <p>Gudang masih kosong. Pungut telur, susu, atau hasil olahan dulu!</p>
            ) : (
              <div class="tk-market-list">
                {whList.map(([id, qty]) => {
                  const def = GOODS[id];
                  const picked = cargoPick[id] ?? 0;
                  const canAdd = picked < qty && cargoSelectedSlots + def.size <= st.truckCapacity;
                  return (
                    <div key={id} class="tk-market-row">
                      <span>{def.icon} <b>{def.name}</b> <small>(Rp {def.price} · {def.size} slot)</small></span>
                      <div class="tk-stepper">
                        <button type="button" disabled={picked <= 0} onClick={() => setCargoPick({ ...cargoPick, [id]: Math.max(0, picked - 1) })}>−</button>
                        <b>{picked}/{qty}</b>
                        <button type="button" disabled={!canAdd} onClick={() => setCargoPick({ ...cargoPick, [id]: picked + 1 })}>+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div class="tk-modal-btns">
              <button
                type="button"
                class="tk-btn primary"
                disabled={cargoSelectedVal <= 0}
                onClick={() => {
                  act((s, e) => { sendTruck(s, cargoPick, e); });
                  setMarketOpen(false);
                }}
              >
                🚚 Kirim Pilihan (💰 {cargoSelectedVal})
              </button>
              <button
                type="button"
                class="tk-btn accent"
                disabled={whList.length === 0}
                onClick={() => {
                  act((s, e) => { sellAllWarehouse(s, e); });
                  setMarketOpen(false);
                }}
              >
                ⚡ Jual Terbanyak Otomatis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Menang */}
      {winSummary && (
        <div class="tk-overlay">
          <div class="tk-modal win">
            <div class="tk-win-medal">{MEDAL_ICON[winSummary.medal]}</div>
            <h2>Level {winSummary.levelId} Selesai!</h2>
            <p><b>{MEDAL_LABEL[winSummary.medal]}</b> · Waktu {fmtTime(winSummary.elapsed)}</p>
            <div class="tk-reward-pill">⭐ +{winSummary.starsAwarded} Bintang (Total: ⭐ {save.stars})</div>
            <div class="tk-modal-btns">
              {winSummary.levelId < LEVELS.length && (
                <button type="button" class="tk-btn primary" onClick={() => startLevel(winSummary.levelId + 1)}>
                  ▶ Level {winSummary.levelId + 1}
                </button>
              )}
              <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Toko Upgrade</button>
              <button type="button" class="tk-btn ghost" onClick={() => startLevel(winSummary.levelId)}>↺ Ulangi</button>
              <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kalah */}
      {st.status === 'lost' && (
        <div class="tk-overlay">
          <div class="tk-modal">
            <h2>😢 Peternakan Kehabisan Ternak</h2>
            <p>Jangan khawatir! Coba lagi dengan menjaga rumput tetap hijau dan cepat mengurung Musang/Babi Hutan.</p>
            <div class="tk-modal-btns">
              <button type="button" class="tk-btn primary" onClick={() => startLevel(lv.id)}>↺ Coba Lagi</button>
              <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Beli Upgrade</button>
              <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
