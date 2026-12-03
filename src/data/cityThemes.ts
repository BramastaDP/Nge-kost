import type { CityId } from '../engine/types';

export interface CityMapTheme {
  id: CityId;
  grass: [string, string];
  park: [string, string];
  water: string;
  paving: [string, string];
  seaBot: string;
  jumps: { east: string; south: string };
  landmarks: Partial<Record<string, string>>;
  buildings: Partial<Record<string, string>>;
}

export const CITY_THEMES: Record<CityId, CityMapTheme> = {
  jakarta: {
    id: 'jakarta',
    grass: ['#9bd37a', '#93cb72'],
    park: ['#7fbf66', '#78b860'],
    water: '#6fa39a',
    paving: ['#d9d5cb', '#d2cec4'],
    seaBot: '#5c8f87',
    jumps: { east: 'SCBD', south: 'Tebet' },
    landmarks: {},
    buildings: {},
  },
  bandung: {
    id: 'bandung',
    grass: ['#89cc7a', '#81c472'],
    park: ['#6bb365', '#64ac5e'],
    water: '#639bb0',
    paving: ['#d7d9d4', '#cfd2cc'],
    seaBot: '#4e7f91',
    jumps: { east: 'Dago', south: 'Cikapundung' },
    landmarks: {
      cross: 'SIMPANG DAGO',
      sudirman: 'JL. IR. H. DJUANDA',
      kanal: 'SUNGAI CIKAPUNDUNG',
      cbd: 'KAWASAN DAGO ATAS',
      taman: 'TAMAN LANSIA',
      rasuna: 'JL. DIPATIUKUR',
      scbd: 'DISTRIK CIHAMPELAS',
      tebet: 'JL. RIAU',
      ecopark: 'TAMAN BALAI KOTA',
    },
    buildings: {
      mrt: 'Stasiun Bandung',
      tugu: 'Tugu Gedung Sate',
      mall: 'Paris Van Java',
      mall2: 'Cihampelas Walk',
      kampus: 'Institut Teknologi',
      jembatan: 'Jembatan Pasupati',
    },
  },
  yogyakarta: {
    id: 'yogyakarta',
    grass: ['#a4cf74', '#9bc76c'],
    park: ['#81ba60', '#79b259'],
    water: '#6fa092',
    paving: ['#dfd4c1', '#d7cbb7'],
    seaBot: '#5a877a',
    jumps: { east: 'Kaliurang', south: 'Selatan' },
    landmarks: {
      cross: 'PEREMPATAN TUGU',
      sudirman: 'JL. MALIOBORO',
      kanal: 'KALI CODE',
      cbd: 'KAWASAN KALIURANG',
      taman: 'TAMAN PINTAR',
      rasuna: 'JL. GEJAYAN',
      scbd: 'DISTRIK SLEMAN',
      tebet: 'JL. PARANGTRITIS',
      ecopark: 'ALUN-ALUN SELATAN',
    },
    buildings: {
      mrt: 'Stasiun Tugu',
      tugu: 'Tugu Yogyakarta',
      mall: 'Plaza Ambarrukmo',
      mall2: 'Pakuwon Jogja',
      kampus: 'Universitas Gadjah',
      jembatan: 'Jembatan Gondolayu',
    },
  },
  surabaya: {
    id: 'surabaya',
    grass: ['#a8d172', '#9fc869'],
    park: ['#82bd63', '#7ab55b'],
    water: '#5d9fb2',
    paving: ['#dcd7cc', '#d4cfc3'],
    seaBot: '#498294',
    jumps: { east: 'Tunjungan', south: 'Bungkul' },
    landmarks: {
      cross: 'SIMPANG TUNJUNGAN',
      sudirman: 'JL. TUNJUNGAN',
      kanal: 'SUNGAI KALIMAS',
      cbd: 'KAWASAN BASUKI RAHMAT',
      taman: 'TAMAN SURYA',
      rasuna: 'JL. AHMAD YANI',
      scbd: 'DISTRIK RUNGKUT',
      tebet: 'JL. DARMO RAYA',
      ecopark: 'TAMAN BUNGKUL',
    },
    buildings: {
      mrt: 'Stasiun Gubeng',
      tugu: 'Tugu Pahlawan',
      mall: 'Tunjungan Plaza',
      mall2: 'Galaxy Mall',
      kampus: 'Universitas Airlangga',
      jembatan: 'Jembatan Merah',
    },
  },
};

export function cityThemeOf(cityId?: CityId): CityMapTheme {
  return (cityId && CITY_THEMES[cityId]) || CITY_THEMES.jakarta;
}
