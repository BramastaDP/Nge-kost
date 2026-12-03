import { useState } from 'preact/hooks';
import { Bar, Sheet, Tabs, rupiah } from '../kit';
import { Icon } from '../Icon';
import { store, useStore } from '../store';
import { CHEST_REWARD, achievementProgress, missionProgress, weeklyProgress } from '../../engine/commands';
import { ACHIEVEMENTS, MISSION_TEMPLATES, WEEKLY_TEMPLATES } from '../../data/catalog';

export function MisiSheet() {
  const s = useStore(); const g = s.state!;
  const [tab, setTab] = useState<'misi' | 'capai'>('misi');
  const done = g.missions.filter((m) => m.claimed).length;
  const left = 24 - g.hour;
  return (
    <Sheet title="Misi Harian" icon="list" coin={false} tabs={<Tabs value={tab} onChange={setTab} items={[{ id: 'misi', label: `Misi Harian (${g.missions.filter((m) => !m.claimed && missionProgress(g, m.kind) >= m.target).length} Siap)` }, { id: 'capai', label: 'Pencapaian' }]} />}>
      {tab === 'misi' && (
        <>
          <article class="card" style="background:#fef3c7">
            <div class="row"><div class="thumb"><Icon n="bag" /></div><div class="grow"><div class="title">Bonus Peti Harian ({done}/{g.missions.length} Selesai)</div><div class="small muted">Reset dalam {left} jam permainan</div></div>
              <button type="button" class="btn sm green num" disabled={g.chestClaimed || done < g.missions.length} onClick={() => store.act({ type: 'claim_chest' }, `+${rupiah(CHEST_REWARD)}`)}>{g.chestClaimed ? 'Diklaim' : `+${rupiah(CHEST_REWARD)}`}</button></div>
          </article>
          {g.weekly && (() => {
            const w = g.weekly; const t = WEEKLY_TEMPLATES.find((x) => x.kind === w.kind)!;
            const p = Math.min(w.target, weeklyProgress(g)); const left = 7 - ((g.day - w.startDay) % 7);
            return (
              <article class="card" style="background:#e0f2fe">
                <div class="row">
                  <div class="grow">
                    <div class="row" style="gap:6px"><span class="chip lv">MINGGUAN</span><span class="small muted">sisa {left} hari</span></div>
                    <div class="title">{t.text.replace(w.kind === 'billing' ? 'Rp {n}' : '{n}', w.kind === 'billing' ? rupiah(w.target) : String(w.target))}</div>
                    <div class="small muted">Progres: <b class="num">{w.kind === 'billing' ? rupiah(p) : p}/{w.kind === 'billing' ? rupiah(w.target) : w.target}</b></div>
                    <Bar pct={(p / w.target) * 100} />
                  </div>
                  <button type="button" class="btn sm green num" disabled={w.claimed || p < w.target} onClick={() => store.act({ type: 'claim_weekly' }, `+${rupiah(w.reward)}`)}>{w.claimed ? 'Diklaim' : `+${rupiah(w.reward)}`}</button>
                </div>
              </article>
            );
          })()}
          {g.missions.map((m) => {
            const t = MISSION_TEMPLATES.find((x) => x.kind === m.kind)!;
            const p = Math.min(m.target, missionProgress(g, m.kind));
            const ready = !m.claimed && p >= m.target;
            return (
              <article class="card upg">
                <div class="row">
                  <div class="grow">
                    <div class="title">{t.text.replace(m.kind === 'billing' ? 'Rp {n}' : '{n}', m.kind === 'billing' ? rupiah(m.target) : String(m.target))}</div>
                    <div class="small muted">Progres: <b class="num">{m.kind === 'billing' ? rupiah(p) : p}/{m.kind === 'billing' ? rupiah(m.target) : m.target}</b></div>
                    <Bar pct={(p / m.target) * 100} />
                  </div>
                  <button type="button" class="btn sm green num" disabled={!ready} onClick={() => store.act({ type: 'claim_mission', id: m.id }, `+${rupiah(m.reward)}`)}>{m.claimed ? 'Selesai' : `+${rupiah(m.reward)}`}</button>
                </div>
              </article>
            );
          })}
        </>
      )}
      {tab === 'capai' && ACHIEVEMENTS.map((a) => {
        const claimed = g.achievements.includes(a.id); const p = achievementProgress(g, a.id);
        return (
          <article class="card upg">
            <div class="row">
              <div class="thumb"><Icon n={claimed ? 'trophy' : 'star'} /></div>
              <div class="grow"><div class="title">{a.name}</div><div class="small muted">{a.text}</div><Bar pct={p * 100} /></div>
              <button type="button" class="btn sm green num" disabled={claimed || p < 1} onClick={() => store.act({ type: 'claim_achievement', id: a.id }, `+${rupiah(a.reward)}`)}>{claimed ? 'Diklaim' : `+${rupiah(a.reward)}`}</button>
            </div>
          </article>
        );
      })}
    </Sheet>
  );
}
