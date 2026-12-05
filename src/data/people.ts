import type { Gender, LeaveReason, OccupationId, RegionId, Religion, ScheduleId } from '../engine/types';

export interface RegionData {
  id: RegionId;
  weight: number;
  first: Record<Gender, string[]>;
  last: string[];
  religions: [Religion, number][];
  /** Kata "permisi/maaf" khas, dipakai di pesan. */
  sorry: string;
}

export const REGIONS: RegionData[] = [
  {
    id: 'jawa', weight: 30, sorry: 'Nyuwun sewu',
    first: {
      L: ['Budi', 'Agus', 'Slamet', 'Bagas', 'Dimas', 'Joko', 'Wahyu', 'Eko', 'Aji', 'Rizky'],
      P: ['Sri', 'Ayu', 'Dewi', 'Wulan', 'Lestari', 'Rina', 'Tutik', 'Putri', 'Ratna', 'Fitri'],
    },
    last: ['Santoso', 'Wijaya', 'Pratama', 'Utomo', 'Handayani', 'Susanto', 'Kusuma', 'Wibowo'],
    religions: [['islam', 88], ['kristen', 6], ['katolik', 4], ['buddha', 2]],
  },
  {
    id: 'sunda', weight: 15, sorry: 'Punten',
    first: {
      L: ['Asep', 'Dede', 'Ujang', 'Rizal', 'Yayan', 'Cecep', 'Deni', 'Iwan'],
      P: ['Neng', 'Euis', 'Siti', 'Rina', 'Imas', 'Nia', 'Tini', 'Lia'],
    },
    last: ['Suryana', 'Kusumah', 'Permana', 'Nugraha', 'Hidayat', 'Sutisna', 'Gunawan'],
    religions: [['islam', 96], ['kristen', 3], ['katolik', 1]],
  },
  {
    id: 'batak', weight: 8, sorry: 'Mohon maaf',
    first: {
      L: ['Rudi', 'Tigor', 'Bonar', 'Parlin', 'Henry', 'Jonathan', 'Daniel', 'Marulitua'],
      P: ['Rosmauli', 'Sinta', 'Christine', 'Mawar', 'Ruth', 'Elisabeth', 'Debora', 'Lamria'],
    },
    last: ['Siregar', 'Nainggolan', 'Simanjuntak', 'Hutapea', 'Sitompul', 'Panjaitan', 'Harahap', 'Tambunan', 'Lubis'],
    religions: [['kristen', 65], ['katolik', 10], ['islam', 25]],
  },
  {
    id: 'minang', weight: 8, sorry: 'Maaf',
    first: {
      L: ['Rizal', 'Fauzi', 'Hendra', 'Yoga', 'Zulkifli', 'Rafi', 'Irfan', 'Dafri'],
      P: ['Nurhayati', 'Yuni', 'Rahmi', 'Elvi', 'Sari', 'Mutia', 'Dewi'],
    },
    last: ['Chaniago', 'Piliang', 'Koto', 'Tanjung', 'Sikumbang', 'Malik'],
    religions: [['islam', 99], ['kristen', 1]],
  },
  {
    id: 'betawi', weight: 10, sorry: 'Maap',
    first: {
      L: ['Rahmat', 'Fadli', 'Ridwan', 'Maman', 'Zainal', 'Soleh', 'Bahrudin', 'Ilham'],
      P: ['Nurul', 'Siti', 'Aisyah', 'Maemunah', 'Yati', 'Fatimah', 'Rohana'],
    },
    last: ['Saipudin', 'Mulyadi', 'Hasan', 'Sanusi', 'Marzuki'],
    religions: [['islam', 95], ['kristen', 3], ['katolik', 2]],
  },
  {
    id: 'bugis', weight: 6, sorry: 'Maaf',
    first: {
      L: ['Andi Fajar', 'Muh. Arif', 'Ilham', 'Syamsul', 'Hasanuddin', 'Rusdi', 'Ismail'],
      P: ['Andi Nurul', 'Besse', 'Sitti', 'Hasna', 'Nurfadilah', 'Rahmawati'],
    },
    last: ['Hamid', 'Basri', 'Mansur', 'Latief', 'Rasyid'],
    religions: [['islam', 97], ['kristen', 3]],
  },
  {
    id: 'manado', weight: 4, sorry: 'Maaf',
    first: {
      L: ['Jefry', 'Stevan', 'Rendy', 'Billy', 'Kevin', 'Ronald', 'Alfred'],
      P: ['Vanessa', 'Merry', 'Grace', 'Jessica', 'Fenny', 'Priskila', 'Christy'],
    },
    last: ['Mandagi', 'Rumbayan', 'Tumbel', 'Lumentut', 'Wowor', 'Pangemanan', 'Sumual'],
    religions: [['kristen', 80], ['katolik', 8], ['islam', 12]],
  },
  {
    id: 'bali', weight: 3, sorry: 'Ampura',
    first: {
      L: ['I Wayan', 'I Made', 'I Nyoman', 'I Ketut', 'I Komang', 'I Putu', 'I Gede', 'I Kadek'],
      P: ['Ni Wayan', 'Ni Made', 'Ni Nyoman', 'Ni Ketut', 'Ni Komang', 'Ni Putu', 'Ni Luh', 'Ni Kadek'],
    },
    last: ['Suartika', 'Mahendra', 'Wirawan', 'Adnyana', 'Sudarma', 'Yasa', 'Antara', 'Dharma'],
    religions: [['hindu', 92], ['islam', 5], ['buddha', 3]],
  },
  {
    id: 'papua', weight: 3, sorry: 'Maaf',
    first: {
      L: ['Yohanis', 'Markus', 'Yance', 'Dominggus', 'Otniel', 'Alberth', 'Obet'],
      P: ['Maria', 'Yuliana', 'Rosalina', 'Elisabeth', 'Agustina', 'Priskila', 'Debora'],
    },
    last: ['Wanimbo', 'Kogoya', 'Mote', 'Tabuni', 'Wenda', 'Kambu', 'Rumbiak'],
    religions: [['kristen', 60], ['katolik', 25], ['islam', 15]],
  },
  {
    id: 'madura', weight: 4, sorry: 'Ampun',
    first: {
      L: ['Hasan', 'Moh. Ali', 'Syaiful', 'Zainal', 'Imam', 'Hosnan', 'Abdul'],
      P: ['Siti', 'Nurhasanah', 'Maimunah', 'Halimah', 'Fatimah', 'Mariyam'],
    },
    last: ['Hidayat', 'Rahman', 'Sulaiman', 'Fauzi', 'Anwar', 'Munir'],
    religions: [['islam', 99], ['kristen', 1]],
  },
];

export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, RegionData>;

export interface OccupationData {
  id: OccupationId;
  weight: number;
  age: [number, number];
  income: [number, number]; // Rupiah/bulan
  stayMonths: [number, number];
  reasons: LeaveReason[];
  reliabilityShift: number;
  schedules: [ScheduleId, number][];
  /** [peluang uang masuk telat, maks hari telat] — kiriman ortu / gaji belum cair. */
  incomeDelay: [number, number];
}

export const OCCUPATIONS: OccupationData[] = [
  { id: 'mahasiswa', weight: 30, age: [18, 24], income: [1_500_000, 4_500_000], stayMonths: [8, 48], reasons: ['lulus', 'pulang_kampung'], reliabilityShift: -0.1, schedules: [['kuliah_pagi', 55], ['kuliah_siang', 45]], incomeDelay: [0.18, 10] },
  { id: 'karyawan', weight: 22, age: [22, 38], income: [3_800_000, 14_000_000], stayMonths: [6, 60], reasons: ['pindah_kerja', 'menikah'], reliabilityShift: 0.1, schedules: [['kantor', 85], ['shift_pagi', 15]], incomeDelay: [0.08, 7] },
  { id: 'pekerja_pabrik', weight: 14, age: [19, 35], income: [3_200_000, 5_500_000], stayMonths: [4, 36], reasons: ['pulang_kampung', 'pindah_kerja'], reliabilityShift: 0.05, schedules: [['shift_pagi', 55], ['shift_malam', 45]], incomeDelay: [0.05, 5] },
  { id: 'freelancer', weight: 8, age: [21, 35], income: [2_500_000, 13_000_000], stayMonths: [4, 36], reasons: ['pindah_kerja', 'pulang_kampung'], reliabilityShift: -0.1, schedules: [['wfh', 80], ['nokturnal', 20]], incomeDelay: [0.3, 14] },
  { id: 'ojol', weight: 8, age: [20, 40], income: [2_800_000, 5_500_000], stayMonths: [3, 30], reasons: ['pulang_kampung', 'pindah_kerja'], reliabilityShift: 0, schedules: [['ojol', 100]], incomeDelay: [0.05, 4] },
  { id: 'guru_honorer', weight: 5, age: [22, 35], income: [2_000_000, 4_500_000], stayMonths: [6, 48], reasons: ['menikah', 'pindah_kerja'], reliabilityShift: -0.05, schedules: [['guru', 100]], incomeDelay: [0.35, 15] },
  { id: 'perawat', weight: 6, age: [22, 34], income: [3_500_000, 10_000_000], stayMonths: [6, 48], reasons: ['pindah_kerja', 'menikah'], reliabilityShift: 0.1, schedules: [['shift_pagi', 50], ['shift_malam', 50]], incomeDelay: [0.05, 5] },
];

export const OCCUPATION_BY_ID = Object.fromEntries(OCCUPATIONS.map((o) => [o.id, o])) as Record<OccupationId, OccupationData>;
