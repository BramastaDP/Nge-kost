import { store, useStore } from '../store';
import { UpgradeSheet } from './Upgrade';
import { KantinSheet } from './Kantin';
import { TarifSheet } from './Tarif';
import { OpSheet } from './Op';
import { TokoSheet, VipSheet } from './Toko';
import { MisiSheet } from './Misi';
import { PanduanSheet, ProfilSheet, RankSheet, ReviewSheet, SettingSheet } from './Meta';
import { BilikSheet } from './Bilik';
import { CctvSheet } from './Cctv';
import { TurnamenSheet } from './Turnamen';
import { KabarSheet, KeuanganSheet, KodeSheet } from './Extra';
import { AkunSheet } from './Akun';

export function SheetHost() {
  const s = useStore();
  const id = s.sheet;
  if (!id || !s.state) return null;
  if (id.startsWith('bilik:')) return <BilikSheet id={id.slice(6)} />;
  switch (id) {
    case 'upgrade': return <UpgradeSheet />;
    case 'kantin': return <KantinSheet />;
    case 'tarif': return <TarifSheet />;
    case 'op': return <OpSheet />;
    case 'toko': return <TokoSheet />;
    case 'vip': return <VipSheet />;
    case 'misi': return <MisiSheet />;
    case 'review': return <ReviewSheet />;
    case 'profil': return <ProfilSheet />;
    case 'rank': return <RankSheet />;
    case 'setting': return <SettingSheet />;
    case 'panduan': return <PanduanSheet />;
    case 'cctv': return <CctvSheet />;
    case 'turnamen': return <TurnamenSheet />;
    case 'kabar': return <KabarSheet />;
    case 'akun': return <AkunSheet />;
    case 'keuangan': return <KeuanganSheet />;
    case 'kode': return <KodeSheet />;
    default: store.openSheet(null); return null;
  }
}
