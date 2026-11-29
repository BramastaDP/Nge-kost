export interface StoryEndingDef {
  id: string;
  flag: string;
}

export interface StoryArcDef {
  id: string;
  chapters: string[];
  endings: StoryEndingDef[];
}

export const STORY_ARCS: StoryArcDef[] = [
  {
    id: 'skripsi_larut',
    chapters: ['cerita_skripsi_1', 'cerita_skripsi_2', 'cerita_skripsi_3'],
    endings: [
      { id: 'syukuran', flag: 'x_story_skripsi_end_syukuran' },
      { id: 'hangat', flag: 'x_story_skripsi_end_hangat' },
      { id: 'formal', flag: 'x_story_skripsi_end_formal' },
      { id: 'lewat', flag: 'x_story_skripsi_end_lewat' },
    ],
  },
  {
    id: 'penggusuran_gang',
    chapters: ['cerita_pengembang_1', 'cerita_pengembang_2', 'cerita_pengembang_3'],
    endings: [
      { id: 'bangkit', flag: 'x_story_gang_end_bangkit' },
      { id: 'mandiri', flag: 'x_story_gang_end_mandiri' },
      { id: 'tenang', flag: 'x_story_gang_end_tenang' },
      { id: 'lewat', flag: 'x_story_gang_end_lewat' },
    ],
  },
  {
    id: 'liputan_media',
    chapters: ['cerita_liputan_1', 'cerita_liputan_2', 'cerita_liputan_3'],
    endings: [
      { id: 'privat', flag: 'x_story_liputan_end_privat' },
      { id: 'reuni', flag: 'x_story_liputan_end_reuni' },
      { id: 'terkenal', flag: 'x_story_liputan_end_terkenal' },
      { id: 'sederhana', flag: 'x_story_liputan_end_sederhana' },
      { id: 'lewat', flag: 'x_story_liputan_end_lewat' },
    ],
  },
  {
    id: 'paguyuban_juragan',
    chapters: ['cerita_paguyuban_1', 'cerita_paguyuban_2', 'cerita_paguyuban_3'],
    endings: [
      { id: 'mandiri', flag: 'x_story_paguyuban_end_mandiri' },
      { id: 'ketua', flag: 'x_story_paguyuban_end_ketua' },
      { id: 'aktif', flag: 'x_story_paguyuban_end_aktif' },
      { id: 'ringan', flag: 'x_story_paguyuban_end_ringan' },
      { id: 'lewat', flag: 'x_story_paguyuban_end_lewat' },
    ],
  },
];

export const STORY_BY_ID = Object.fromEntries(STORY_ARCS.map((s) => [s.id, s])) as Record<string, StoryArcDef>;
