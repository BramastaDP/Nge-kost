import type { CityId, GameState, Tenant } from '../../engine/types';
import { weekday, type GameDate } from '../../engine/calendar';
import { isWeekend } from '../../engine/helpers';
import type { WorldBuilding } from '../../data/world';
import { tenantVisual } from '../scene/activity';
import { destinationOf } from './trips';

export type NorthStyle = 'tower' | 'flat' | 'shop' | 'mall' | 'ruko' | 'wellness';

export interface NorthBuildingInfo {
  name: string;
  tag: string;
  style: NorthStyle;
  wall: string;
  accent: string;
  desc: string;
}

/** Identitas dan gaya arsitektur 7 gedung Kawasan Utara (lk1–lk7) setelah kawasan dibuka. */
export const NORTH_BUILDINGS: Record<string, NorthBuildingInfo> = {
  lk1: {
    name: 'Menara Inovasi Utara',
    tag: 'Hub Startup',
    style: 'tower',
    wall: '#c7dce8',
    accent: '#2a9d8f',
    desc: 'Pusat startup dan ruang teknologi yang menarik banyak karyawan muda serta pekerja digital.',
  },
  lk2: {
    name: 'Apartemen Menteng Hijau',
    tag: 'Hunian Hijau',
    style: 'flat',
    wall: '#d8eadb',
    accent: '#2f7d4f',
    desc: 'Hunian bertingkat dengan taman atap rindang yang mengangkat gengsi kawasan utara.',
  },
  lk3: {
    name: 'Wisma Eksekutif Utara',
    tag: 'Menara Kantor',
    style: 'tower',
    wall: '#86a7be',
    accent: '#1d5fa8',
    desc: 'Gedung perkantoran tinggi dengan helipad atap — magnet penyewa profesional bergaji tinggi.',
  },
  lk4: {
    name: 'Studio & Co-Working',
    tag: 'Ruang Kreatif',
    style: 'ruko',
    wall: '#f2dfb8',
    accent: '#e8794f',
    desc: 'Ruang kerja bersama dengan internet kencang, jadi tempat nongkrong favorit freelancer & mahasiswa.',
  },
  lk5: {
    name: 'Kafe & Kuliner Utara',
    tag: 'Kuliner Malam',
    style: 'shop',
    wall: '#f5d2c4',
    accent: '#c0392b',
    desc: 'Deretan kedai kopi dan kuliner kekinian yang selalu ramai selepas jam pulang kantor.',
  },
  lk6: {
    name: 'Galeri & Plaza Utara',
    tag: 'Pusat Gaya Hidup',
    style: 'mall',
    wall: '#d6e2ee',
    accent: '#e9a23b',
    desc: 'Pusat belanja butik dan galeri komunitas yang turut mendongkrak omzet warung kost.',
  },
  lk7: {
    name: 'Klinik & Gym Utara',
    tag: 'Kesehatan 24 Jam',
    style: 'wellness',
    wall: '#edf3f0',
    accent: '#2a9d8f',
    desc: 'Pusat kebugaran dan klinik modern 24 jam yang membuat lingkungan sekitar makin nyaman.',
  },
};

/** Pohon tambahan di petak kosong Kawasan Utara (x: 0..18, y: 0..3) yang muncul setelah kawasan dibuka. */
export const NORTH_EXTRA_TREES: readonly [number, number][] = [
  [2, 1],
  [6, 1],
  [9, 2],
  [12, 2],
  [5, 2],
  [6, 3],
  [15, 2],
  [18, 2],
];

/** Car Free Day Jl. Sudirman: Minggu pukul 06.00 – 10.00. */
export function isCfdActive(date: GameDate, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return weekday(date) === 0 && h >= 6 && h < 10;
}

/** Pasar Malam Lapangan Gang Mawar: Jumat & Sabtu malam pukul 18.00 – 23.00. */
export function isNightMarketActive(date: GameDate, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  const w = weekday(date);
  return (w === 5 || w === 6) && h >= 18 && h < 23;
}

export interface BuildingActivity {
  level: 'ramai' | 'sedang' | 'sepi';
  badge: string;
  tone: 'bad' | 'gold' | 'alt';
  note: string;
}

/** Status keramaian langsung tiap bangunan kota berdasarkan jam, hari, dan kota aktif. */
export function buildingActivity(b: Pick<WorldBuilding, 'id' | 'type'>, hour: number, weekend: boolean, cityId: CityId = 'jakarta'): BuildingActivity {
  const h = ((hour % 24) + 24) % 24;
  const yogya = cityId === 'yogyakarta';
  if (b.type === 'angkringan') {
    if (h >= 16 || h < 3) {
      return { level: 'ramai', badge: '🏮 Ramai Kopi Joss', tone: 'bad', note: 'Mahasiswa & warga Pogung memenuhi tikar lesehan sambil menyeruput kopi joss dan nasi kucing.' };
    }
    return { level: 'sepi', badge: '☀️ Persiapan Sore', tone: 'alt', note: 'Gerobak sedang disiapkan; angkringan mulai hidup menjelang sore hingga dini hari.' };
  }
  if (b.type === 'joglo') {
    if (h >= 16 && h < 21) {
      return { level: 'ramai', badge: '🎶 Ramai Kegiatan', tone: 'gold', note: 'Pendopo ramai latihan karawitan, kumpul warga kampung, dan acara mahasiswa.' };
    }
    return { level: 'sedang', badge: '🟢 Teduh & Asri', tone: 'alt', note: 'Bangunan pendopo bergaya Jawa yang sejuk dan menjadi pusat kebersamaan warga.' };
  }
  if (b.type === 'mrt' || b.type === 'halte') {
    if (!weekend && ((h >= 6.5 && h < 9.5) || (h >= 16.5 && h < 20))) {
      return {
        level: 'ramai',
        badge: '🔴 Jam Sibuk',
        tone: 'bad',
        note: yogya ? 'Mahasiswa dan pekerja memadati halte Trans Jogja menuju kampus dan pusat kota.' : 'Antrean komuter memadati peron dan koridor berangkat/pulang kerja.',
      };
    }
    if (h >= 9.5 && h < 21.5) {
      return {
        level: 'sedang',
        badge: '🟡 Cukup Ramai',
        tone: 'gold',
        note: yogya ? 'Bus Trans Jogja hijau-kuning melintas teratur melayani koridor Kaliurang–UGM.' : 'Lalu-lalang penumpang lancar sepanjang hari.',
      };
    }
    return { level: 'sepi', badge: '🌙 Lengang', tone: 'alt', note: 'Operasional melambat menjelang istirahat malam.' };
  }
  if (b.type === 'tower' || (b.type === 'locked' && (b.id === 'lk1' || b.id === 'lk3'))) {
    if (!weekend && h >= 8 && h < 18) {
      return { level: 'ramai', badge: '🔴 Jam Kantor', tone: 'bad', note: 'Gedung perkantoran penuh aktivitas karyawan; waktu ideal bidik penyewa kantoran.' };
    }
    if (!weekend && h >= 18 && h < 21) {
      return { level: 'sedang', badge: '🟡 Lembur & Pulang', tone: 'gold', note: 'Sebagian pekerja masih lembur dan mampir makan di sekitar gang.' };
    }
    return { level: 'sepi', badge: '🟢 Tenang', tone: 'alt', note: weekend ? 'Akhir pekan lengang; lobi hanya dijaga petugas.' : 'Lampu ruang kantor sebagian besar sudah padam.' };
  }
  if (b.type === 'campus' || b.type === 'school') {
    if (!weekend && h >= 7 && h < 16.5) {
      return { level: 'ramai', badge: '🔴 Jam Kuliah / Belajar', tone: 'bad', note: 'Kawasan pendidikan sedang padat aktivitas mahasiswa dan pengajar.' };
    }
    if (h >= 16.5 && h < 20) {
      return { level: 'sedang', badge: '🟡 Kegiatan Sore', tone: 'gold', note: 'Banyak kegiatan organisasi, ekskul, dan nongkrong sore.' };
    }
    return { level: 'sepi', badge: '🟢 Sepi', tone: 'alt', note: 'Area kampus tenang di luar jam kegiatan belajar.' };
  }
  if (b.type === 'mall' || b.type === 'cinema' || (b.type === 'locked' && b.id === 'lk6')) {
    if ((weekend && h >= 11 && h < 22) || (!weekend && h >= 17 && h < 21.5)) {
      return { level: 'ramai', badge: '🔴 Sangat Ramai', tone: 'bad', note: 'Pengunjung memadati gerai kuliner, belanja, dan hiburan.' };
    }
    if (h >= 10 && h < 22) {
      return { level: 'sedang', badge: '🟡 Cukup Ramai', tone: 'gold', note: 'Pengunjung datang silih berganti menikmati fasilitas mal.' };
    }
    return { level: 'sepi', badge: '🌙 Tutup', tone: 'alt', note: 'Pusat perbelanjaan tutup dan bersiap untuk esok hari.' };
  }
  if (b.type === 'shop' || b.type === 'ruko' || (b.type === 'locked' && (b.id === 'lk4' || b.id === 'lk5'))) {
    if ((h >= 11.5 && h < 14) || (h >= 18 && h < 21.5)) {
      return { level: 'ramai', badge: '🔴 Jam Makan / Nongkrong', tone: 'bad', note: 'Antrean pembeli ramai — warga kost dan pekerja sekitar mencari makan & kopi.' };
    }
    if (h >= 7 && h < 22) {
      return { level: 'sedang', badge: '🟡 Buka & Aktif', tone: 'gold', note: 'Usaha lokal beroperasi normal melayani warga sekitar.' };
    }
    return { level: 'sepi', badge: '🌙 Tutup / Sepi', tone: 'alt', note: 'Sebagian besar kios sudah menutup rolling door.' };
  }
  if (b.type === 'masjid') {
    if ((h >= 4.5 && h < 6) || (h >= 11.5 && h < 13.5) || (h >= 17.5 && h < 20)) {
      return { level: 'ramai', badge: '🟢 Waktu Ibadah', tone: 'gold', note: 'Warga dan penghuni kost berdatangan untuk beribadah berjamaah.' };
    }
    return { level: 'sedang', badge: '🟢 Teduh & Tenang', tone: 'alt', note: 'Suasana masjid damai dan sejuk untuk beristirahat sejenak.' };
  }
  if (b.type === 'monumen') {
    if (yogya) {
      if (b.id === 'monjali') {
        if (h >= 8 && h < 17) return { level: 'ramai', badge: '🏛️ Wisata Pelajar', tone: 'gold', note: 'Rombongan wisatawan dan pelajar mengunjungi museum kerucut Monumen Jogja Kembali.' };
        return { level: 'sedang', badge: '🌙 Taman Malam', tone: 'alt', note: 'Taman Monjali dan kolam refleksi tampak tenang berlatar siluet Merapi.' };
      }
      if (weekend && h >= 6 && h < 11) {
        return { level: 'ramai', badge: '☀️ Ramai Sunmor', tone: 'bad', note: 'Warga dan mahasiswa ramai berolahraga serta berbelanja pagi di Sunmor UGM.' };
      }
      return { level: 'sedang', badge: '🎓 Ikon Kampus', tone: 'gold', note: 'Tugu Bundaran UGM menjadi titik temu favorit mahasiswa dari arah Jl. Kaliurang.' };
    }
    if (weekend && h >= 6 && h < 10) {
      return { level: 'ramai', badge: '🔴 Ramai CFD Pagi', tone: 'bad', note: 'Warga Jakarta berolahraga pagi mengelilingi bundaran dan taman.' };
    }
    if (h >= 16 && h < 21) {
      return { level: 'sedang', badge: '🟡 Ramai Sore', tone: 'gold', note: 'Air mancur bundaran berkilau jadi spot foto favorit sore dan malam.' };
    }
    return { level: 'sepi', badge: '🟢 Lancar', tone: 'alt', note: 'Landmark ikonik kota berdiri megah di tengah persimpangan.' };
  }
  if (b.type === 'bridge') {
    if (yogya) {
      if (!weekend && ((h >= 7 && h < 9.5) || (h >= 16.5 && h < 19.5))) {
        return { level: 'ramai', badge: '🔴 Ramai Mahasiswa', tone: 'bad', note: 'Motor dan sepeda ontel melintas ramai di atas aliran Selokan Mataram.' };
      }
      return { level: 'sedang', badge: '🟢 Lancar', tone: 'alt', note: 'Penghubung kawasan kampus Pogung–UGM dan koridor Monjali di atas Selokan Mataram.' };
    }
    if (!weekend && ((h >= 7 && h < 9.5) || (h >= 17 && h < 20))) {
      return { level: 'ramai', badge: '🔴 Padat Melintas', tone: 'bad', note: 'Arus kendaraan melintasi Kanal Banjir menuju Setiabudi dan Tebet.' };
    }
    return { level: 'sedang', badge: '🟢 Lancar', tone: 'alt', note: 'Penghubung vital kawasan utara dan selatan Kanal Banjir.' };
  }
  return {
    level: 'sedang',
    badge: '🟢 Aktif',
    tone: 'alt',
    note: yogya ? 'Kawasan Pogung–Sinduadi Yogyakarta berjalan dinamis mengikuti ritme kota pelajar.' : 'Kawasan sekitar berjalan dinamis mengikuti ritme kota Jakarta.',
  };
}

/** Daftar penghuni kost aktif yang saat ini sedang keluar menuju/berada di bangunan `buildingId`. */
export function tenantsAtBuilding(g: GameState, buildingId: string, hour: number): Tenant[] {
  const weekend = isWeekend(g.clock.date);
  const out: Tenant[] = [];
  for (const tn of Object.values(g.tenants)) {
    if (tn.status === 'pindah' || !tn.roomId) continue;
    if (destinationOf(tn.occupation, tn.id) !== buildingId) continue;
    if (tenantVisual(tn, weekend, hour, g.clock.elapsedDays).status === 'out') {
      out.push(tn);
    }
  }
  return out;
}

/** Tombol pintas promosi yang relevan dengan jenis bangunan yang sedang dilihat. */
export function promoHintForBuilding(b: Pick<WorldBuilding, 'id' | 'type'>): string | null {
  if (b.type === 'campus' || b.type === 'school') return '📣 Pasang Iklan Target Mahasiswa';
  if (b.type === 'tower' || b.type === 'mrt' || b.type === 'halte') return '📣 Pasang Iklan Target Karyawan';
  if (b.type === 'mall' || b.type === 'cinema' || b.type === 'shop' || b.type === 'ruko') return '📣 Promosikan Kost ke Pengunjung';
  if (b.type === 'locked') return '📣 Promosikan Kost di Kawasan Utara';
  return null;
}
