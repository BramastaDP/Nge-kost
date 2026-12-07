import { CITY_BY_ID } from '../data/cities';
import { hasWorld, worldIds } from '../data/world';
import { levelOf } from '../data/progress';
import { branchOf } from '../systems/branches';
import { store, useStore } from './store';

/** Pengalih peta kota di atas peta: kota asal dan kota cabang yang petanya sudah tersedia. */
export function CitySwitch() {
  const s = useStore();
  const g = s.state!;
  // Kota asal simpanan lama (mis. dimulai di Bandung) memakai peta utama, jadi tidak ditawarkan sebagai kota cabang.
  const cities = worldIds().filter((id) => hasWorld(id) && (id === 'jakarta' || id !== g.meta.cityId));
  // Tampil setelah juragan cukup berpengalaman atau sudah punya cabang; sebelum itu hanya satu kota yang relevan.
  const show = levelOf(g.progress.xp) >= 8 || g.branches.length > 0;
  if (!show || cities.length < 2) return null;
  return (
    <div class="city-switch" role="tablist" aria-label="Pilih kota">
      {cities.map((id) => {
        const home = id === 'jakarta';
        const owned = home || !!branchOf(g, id);
        return (
          <button key={id} type="button" role="tab" aria-selected={s.mapCity === id} class={s.mapCity === id ? 'on' : ''} onClick={() => store.setMapCity(id)}>
            {home ? '🏠' : owned ? '🏢' : '🔭'} {CITY_BY_ID[id].name}
          </button>
        );
      })}
    </div>
  );
}
