import { Icon } from './Icon';
import { store, useStore } from './store';
import type { WarnetState } from '../engine/types';

interface Tip { id: string; text: string; when: (s: WarnetState) => boolean }
const TIPS: Tip[] = [
  { id: 'order', text: 'Ada pesanan! Ketuk balon mi di bilik untuk mengantarnya sebelum pelanggan kecewa. Pita warnanya menunjukkan sisa waktu.', when: (s) => s.orders.length > 0 },
  { id: 'kotor', text: 'Bilik kotor bikin pelanggan kesal. Ketuk balon sapu, atau tombol Bersihkan di bawah (berbayar Rp 3.000 per bilik).', when: (s) => s.stations.some((x) => x.cleanliness < 45 && x.status !== 'rusak') },
  { id: 'rusak', text: 'PC rusak! Ketuk bilik lalu pilih Perbaiki PC. Servis berkala mencegah kerusakan.', when: (s) => s.stations.some((x) => x.status === 'rusak') },
  { id: 'stok', text: 'Stok kantin menipis. Ketuk rak di dinding atau menu Kantin, lalu Restok.', when: (s) => (['mie', 'esteh', 'kopi'] as const).some((k) => s.stock[k] <= 3) },
  { id: 'upgrade', text: 'Uangmu cukup untuk upgrade. Buka menu Bilik: monitor lebih bagus menaikkan tarif per jam dan kenyamanan.', when: (s) => s.cash >= 450_000 && s.gear.monitor === 1 && s.day >= 2 },
  { id: 'tarif', text: 'Atur tarif dan paket promo lewat tombol Promo. Terlalu mahal membuat warnet sepi, terlalu murah membuat rugi.', when: (s) => s.day >= 2 },
  { id: 'op', text: 'Rekrut OP supaya pesanan diantar dan bilik dibersihkan otomatis. Buka menu OP.', when: (s) => s.day >= 3 && s.ops.length === 0 && s.cash >= 300_000 },
];

export function Coach() {
  const s = useStore(); const g = s.state!;
  if (s.sheet || g.pendingEvent || s.report || s.confirmBox || s.welcome || s.daily || s.ending) return null;
  const seen = s.seenTips();
  const tip = TIPS.find((t) => !seen.includes(t.id) && t.when(g));
  if (!tip) return null;
  return (
    <aside class="coach" role="note">
      <Icon n="bolt" />
      <p>{tip.text}</p>
      <button type="button" class="btn sm" onClick={() => store.markTip(tip.id)}>Mengerti</button>
    </aside>
  );
}
