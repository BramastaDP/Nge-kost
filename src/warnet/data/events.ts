import { chance, pick, rand, randInt } from '../engine/rng';
import type { WarnetState } from '../engine/types';
import type { IconName } from '../ui/Icon';

export interface EvOption { label: string; cost?: number; apply: (s: WarnetState) => string }
export interface EvDef {
  id: string; title: string; icon: IconName; text: (s: WarnetState) => string;
  when: (s: WarnetState) => boolean; weight: number; cooldown: number; options: EvOption[];
}

const hit = (s: WarnetState, p: number): boolean => chance(s, p);
const rate = (s: WarnetState, d: number): void => { s.rating = Math.min(5, Math.max(1, s.rating + d)); };
const sat = (s: WarnetState, d: number): void => { for (const c of s.customers) c.satisfaction = Math.min(100, Math.max(0, c.satisfaction + d)); };
const lose = (s: WarnetState, n: number): void => { s.cash = Math.max(0, s.cash - n); s.today.lain -= n; };
const gain = (s: WarnetState, n: number): void => { s.cash += n; s.today.lain += n; s.stats.totalCuan += n; };
const wear = (s: WarnetState, d: number, n = 1): void => {
  const pool = s.stations.filter((x) => x.status !== 'rusak');
  for (let i = 0; i < n && pool.length; i++) { const st = pool.splice(Math.floor(rand(s) * pool.length), 1)[0]!; st.condition = Math.max(0, st.condition + d); }
};
const any = (s: WarnetState): boolean => s.customers.some((c) => c.state === 'main');
const regName = (s: WarnetState, kind: string): string => s.regulars.find((r) => r.kind === kind)?.name ?? s.regulars[0]?.name ?? 'Pelanggan';

/** Kejadian acak dengan pilihan. Setiap pilihan punya biaya dan akibat berbeda. */
export const EVENTS: EvDef[] = [
  { id: 'isp', title: 'INTERNET PUTUS!', icon: 'wifi', weight: 3, cooldown: 5, when: () => true,
    text: () => 'Jaringan dari provider mendadak mati. Pelanggan mulai berisik minta refund.',
    options: [
      { label: 'Panggil teknisi provider (-Rp 100.000, cepat beres)', cost: 100_000, apply: () => 'Teknisi datang, internet nyala lagi.' },
      { label: 'Tethering darurat dari HP (-Rp 30.000, agak lemot)', cost: 30_000, apply: (s) => { sat(s, -6); return 'Tethering seadanya, pelanggan agak kesal.'; } },
      { label: 'Tunggu saja (gratis, reputasi turun)', apply: (s) => { rate(s, -0.1); sat(s, -15); return 'Internet lama mati, reputasi turun.'; } },
    ] },
  { id: 'virus', title: 'VIRUS MENYERANG PC!', icon: 'alert', weight: 2, cooldown: 7, when: (s) => s.stations.length >= 3,
    text: () => 'Flashdisk pelanggan membawa virus. Beberapa PC mulai bertingkah aneh.',
    options: [
      { label: 'Install antivirus & bersihkan (-Rp 80.000)', cost: 80_000, apply: () => 'PC bersih lagi dan aman.' },
      { label: 'Reinstal sebagian PC sendiri (gratis, capek)', apply: (s) => { wear(s, -22, 2); return 'Dua PC jadi kurang prima setelah reinstal.'; } },
      { label: 'Abaikan dulu (berisiko)', apply: (s) => { if (hit(s, 0.5)) { wear(s, -45, 2); return 'Virus menyebar, dua PC parah kondisinya.'; } return 'Untung virusnya jinak.'; } },
    ] },
  { id: 'sultan', title: 'PELANGGAN SULTAN MAMPIR', icon: 'diamond', weight: 2, cooldown: 8, when: (s) => s.rating >= 3.5 && s.day >= 4,
    text: () => 'Anak orang kaya mampir dan minta dilayani spesial. Dompetnya tebal.',
    options: [
      { label: 'Layani spesial: traktir kantin (-Rp 40.000, tip besar)', cost: 40_000, apply: (s) => { gain(s, 250_000); rate(s, 0.04); return 'Sultan puas dan meninggalkan tip Rp 250.000!'; } },
      { label: 'Layani biasa saja', apply: (s) => { gain(s, 60_000); return 'Tip kecil Rp 60.000.'; } },
    ] },
  { id: 'preman', title: 'PREMAN MINTA JATAH', icon: 'shield', weight: 2, cooldown: 10, when: (s) => s.day >= 5,
    text: () => 'Beberapa orang bertato datang minta uang "keamanan". Pelanggan menoleh ketakutan.',
    options: [
      { label: 'Bayar uang keamanan (-Rp 100.000)', cost: 100_000, apply: () => 'Aman untuk sementara.' },
      { label: 'Panggil OP/satpam menghadapi (aman bila ada OP)', apply: (s) => { if (s.ops.length || hit(s, 0.4)) return 'Mereka pergi tanpa ribut.'; lose(s, 200_000); rate(s, -0.1); return 'Gagal, kerugian Rp 200.000 dan reputasi turun.'; } },
      { label: 'Lapor Pak RT (70% beres)', apply: (s) => { if (hit(s, 0.7)) return 'Pak RT turun tangan, preman bubar.'; lose(s, 80_000); return 'Telat, kamu tetap rugi Rp 80.000.'; } },
    ] },
  { id: 'mouse', title: 'MOUSE RAIB!', icon: 'keyboard', weight: 3, cooldown: 4, when: any,
    text: () => 'Satu mouse hilang dari bilik. Siapa yang usil?',
    options: [
      { label: 'Cek rekaman CCTV (butuh CCTV)', apply: (s) => (s.facilities.includes('cctv') ? (hit(s, 0.85) ? 'Pelakunya ketahuan, mouse kembali.' : 'Rekaman buram, mouse raib.') : (lose(s, 60_000), 'Tanpa CCTV kamu terpaksa beli baru (-Rp 60.000).')) },
      { label: 'Beli mouse baru (-Rp 60.000)', cost: 60_000, apply: () => 'Mouse baru terpasang.' },
    ] },
  { id: 'listrik', title: 'TARIF LISTRIK NAIK', icon: 'bolt', weight: 2, cooldown: 12, when: (s) => s.day >= 6,
    text: () => 'PLN menaikkan tarif. Tagihan bulananmu bakal bengkak.',
    options: [
      { label: 'Naikkan tarif warnet Rp 500 (pelanggan sedikit berkurang)', apply: (s) => { s.tariff = Math.min(12000, s.tariff + 500); return 'Tarif naik Rp 500 per jam.'; } },
      { label: 'Tahan tarif, tanggung selisih (-Rp 120.000)', cost: 120_000, apply: () => 'Kamu menanggung kenaikan biaya.' },
    ] },
  { id: 'kontes', title: 'KONTES GAME KAMPUNG', icon: 'trophy', weight: 2, cooldown: 10, when: (s) => s.day >= 4,
    text: () => 'Karang taruna cari sponsor kontes game antar-RT.',
    options: [
      { label: 'Sponsori (-Rp 100.000, nama warnet terkenal)', cost: 100_000, apply: (s) => { rate(s, 0.05); return 'Warnetmu makin dikenal anak-anak.'; } },
      { label: 'Tolak halus', apply: () => 'Mereka maklum.' },
    ] },
  { id: 'tawuran', title: 'ADA TAWURAN PELAJAR!', icon: 'run', weight: 1, cooldown: 14, when: (s) => s.day >= 6 && s.hour >= 13,
    text: () => 'Dua kelompok pelajar saling kejar di depan warnet.',
    options: [
      { label: 'Tutup pintu 3 jam (pelanggan berkurang)', apply: (s) => { s.lockUntil = s.day * 24 + s.hour + 3; return 'Pintu dikunci sampai situasi tenang.'; } },
      { label: 'Biarkan buka (30% kaca pecah)', apply: (s) => { if (hit(s, 0.3)) { lose(s, 150_000); return 'Kaca depan pecah, ganti Rp 150.000.'; } return 'Untung tidak ada yang rusak.'; } },
    ] },
  { id: 'ortu', title: 'ORANG TUA CARI ANAKNYA', icon: 'user', weight: 2, cooldown: 8, when: (s) => s.customers.some((c) => c.kind === 'pelajar' || c.kind === 'bocil'),
    text: () => 'Seorang ibu menanyakan anaknya yang belum pulang sekolah.',
    options: [
      { label: 'Bantu cari dan antar pulang', apply: (s) => { rate(s, 0.04); return 'Ibu itu berterima kasih, citra warnet naik.'; } },
      { label: 'Pura-pura tidak tahu', apply: (s) => { rate(s, -0.05); return 'Ketahuan berbohong, citra turun.'; } },
    ] },
  { id: 'diskon', title: 'DISKON KOMPONEN', icon: 'tag', weight: 2, cooldown: 10, when: (s) => s.stations.some((x) => x.condition < 80),
    text: () => 'Pedagang komponen menawari paket servis massal dengan harga miring.',
    options: [
      { label: 'Ambil servis massal (-Rp 250.000)', cost: 250_000, apply: (s) => { for (const st of s.stations) if (st.status !== 'rusak') st.condition = Math.min(100, st.condition + 25); return 'Semua PC jadi lebih segar.'; } },
      { label: 'Lewati', apply: () => 'Mungkin lain kali.' },
    ] },
  { id: 'korslet', title: 'KORSLETING COLOKAN!', icon: 'bolt', weight: 2, cooldown: 8, when: any,
    text: () => 'Percikan api kecil muncul dari stopkontak. Bau gosong menyebar.',
    options: [
      { label: 'Panggil tukang listrik (-Rp 120.000)', cost: 120_000, apply: () => 'Instalasi diperbaiki, aman.' },
      { label: 'Cabut dan perbaiki sendiri (50% aman)', apply: (s) => { if (hit(s, 0.5)) return 'Berhasil, stopkontak aman lagi.'; wear(s, -60, 1); return 'Satu PC kena imbasnya, kondisinya parah.'; } },
    ] },
  { id: 'retribusi', title: 'PETUGAS RETRIBUSI DATANG', icon: 'receipt', weight: 2, cooldown: 14, when: (s) => s.day >= 7,
    text: () => 'Petugas menagih retribusi usaha.',
    options: [
      { label: 'Bayar sesuai tagihan (-Rp 75.000)', cost: 75_000, apply: () => 'Beres, surat resmi diterima.' },
      { label: 'Coba nego (60% hemat)', apply: (s) => { if (hit(s, 0.6)) { lose(s, 25_000); return 'Nego berhasil, cuma Rp 25.000.'; } lose(s, 150_000); return 'Nego gagal, kena Rp 150.000.'; } },
    ] },
  { id: 'ribut', title: 'DUA PELANGGAN RIBUT', icon: 'alert', weight: 2, cooldown: 6, when: (s) => s.customers.filter((c) => c.state === 'main').length >= 2,
    text: () => 'Rebutan siapa yang kena lag duluan. Suara mulai naik.',
    options: [
      { label: 'Lerai dan beri minuman gratis (-Rp 15.000)', cost: 15_000, apply: (s) => { sat(s, 3); return 'Damai lagi, suasana adem.'; } },
      { label: 'Biarkan saja', apply: (s) => { sat(s, -10); return 'Pelanggan lain terganggu.'; } },
    ] },
  { id: 'utang', title: 'BOCIL MINTA NGUTANG', icon: 'coin', weight: 2, cooldown: 6, when: (s) => s.customers.some((c) => c.kind === 'bocil'),
    text: () => '"Bang, ngutang sejam dulu ya, besok dibayar!"',
    options: [
      { label: 'Kasih ngutang (-Rp 5.000, kemungkinan jadi langganan)', cost: 5_000, apply: (s) => { if (s.regulars.length < 14 && hit(s, 0.4)) { s.regulars.push({ name: pick(s, ['Dika_Gaming', 'Bayu_Cilik', 'Zidan_Noob']), kind: 'bocil', game: 'Point Blank', visits: 1 }); return 'Besoknya dia bayar dan jadi langganan!'; } return 'Utangnya belum dibayar.'; } },
      { label: 'Tolak', apply: () => 'Dia pulang cemberut.' },
    ] },
  { id: 'hajatan', title: 'WARGA RT MAU HAJATAN', icon: 'home', weight: 1, cooldown: 14, when: (s) => s.day >= 5,
    text: () => 'Pak RT minta izin menyewa ruang warnet untuk rapat arisan.',
    options: [
      { label: 'Sewakan sore ini (+Rp 120.000, bilik penuh kena dampak)', apply: (s) => { gain(s, 120_000); sat(s, -5); return 'Sewa masuk Rp 120.000.'; } },
      { label: 'Tolak', apply: () => 'Pak RT maklum.' },
    ] },
  { id: 'tikus', title: 'TIKUS GIGIT KABEL', icon: 'wrench', weight: 2, cooldown: 8, when: (s) => s.stations.length >= 3,
    text: () => 'Terdengar suara aneh dari bawah meja. Kabel LAN digigit tikus.',
    options: [
      { label: 'Pasang perangkap & rapikan kabel (-Rp 40.000)', cost: 40_000, apply: () => 'Kabel aman dan rapi.' },
      { label: 'Biarkan saja', apply: (s) => { wear(s, -25, 1); return 'Satu PC kena imbas kabel putus.'; } },
    ] },
  { id: 'hujan', title: 'HUJAN DERAS!', icon: 'drop', weight: 3, cooldown: 4, when: any,
    text: () => 'Hujan lebat. Pelanggan terjebak dan ingin yang hangat-hangat.',
    options: [
      { label: 'Seduhkan teh hangat gratis (-Rp 30.000)', cost: 30_000, apply: (s) => { sat(s, 10); return 'Pelanggan betah dan senang.'; } },
      { label: 'Biarkan', apply: () => 'Hujan reda sendiri.' },
    ] },
  { id: 'wifihack', title: 'ADA YANG NUMPANG WI-FI', icon: 'wifi', weight: 2, cooldown: 8, when: () => true,
    text: () => 'Anak-anak sekitar warnet numpang Wi-Fi dari luar. Koneksi jadi lambat.',
    options: [
      { label: 'Ganti kata sandi (gratis)', apply: () => 'Wi-Fi kembali ngebut.' },
      { label: 'Biarkan (reputasi tetap, pelanggan agak kesal)', apply: (s) => { sat(s, -6); return 'Pelanggan mengeluh lemot.'; } },
    ] },
  { id: 'kreator', title: 'KONTEN KREATOR MAMPIR', icon: 'cam', weight: 1, cooldown: 20, when: (s) => s.rating >= 4.0,
    text: () => 'Seorang YouTuber lokal minta izin merekam tur warnetmu.',
    options: [
      { label: 'Izinkan dan sediakan snack (-Rp 60.000)', cost: 60_000, apply: (s) => { rate(s, 0.08); s.season = { id: 'viral', until: s.day }; return 'Videonya viral! Pelanggan membludak besok.'; } },
      { label: 'Tolak', apply: () => 'Dia pergi mencari tempat lain.' },
    ] },
  { id: 'titip', title: 'PENJUAL GORENGAN TITIP DAGANG', icon: 'ramen', weight: 2, cooldown: 12, when: (s) => s.day >= 3,
    text: () => 'Bu Tini minta menitipkan gorengan di kasirmu, bagi hasil.',
    options: [
      { label: 'Terima (+Rp 40.000 hari ini)', apply: (s) => { gain(s, 40_000); return 'Gorengan laris, bagi hasil masuk.'; } },
      { label: 'Tolak halus', apply: () => 'Bu Tini mencari tempat lain.' },
    ] },
  { id: 'bayar', title: 'LOMBA MABAR DADAKAN', icon: 'gamepad', weight: 2, cooldown: 7, when: (s) => any(s) && s.stations.length >= 5,
    text: () => 'Sekelompok pelanggan menantang tim lain, taruhannya traktir kantin.',
    options: [
      { label: 'Jadi wasit dan buka taruhan kantin (+Rp 90.000)', apply: (s) => { gain(s, 90_000); sat(s, 5); return 'Seru! Kantin laris.'; } },
      { label: 'Biarkan mereka main', apply: () => 'Mereka main sendiri.' },
    ] },

  // ---- Kejadian tambahan
  { id: 'nobar', title: 'NOBAR BOLA MALAM INI', icon: 'pc', weight: 2, cooldown: 12, when: (s) => s.day >= 5 && s.hour >= 15 && s.hour <= 19,
    text: () => 'Ada pertandingan besar malam ini. Anak-anak minta warnet jadi tempat nobar.',
    options: [
      { label: 'Sewa layar besar & jual tiket (-Rp 100.000, untung besar)', cost: 100_000, apply: (s) => { gain(s, 380_000); sat(s, 4); return 'Nobar ramai! Tiket terjual Rp 380.000.'; } },
      { label: 'Tolak, fokus billing', apply: () => 'Warnet tetap tenang seperti biasa.' },
    ] },
  { id: 'banjir', title: 'AIR MASUK KE WARNET!', icon: 'drop', weight: 1, cooldown: 20, when: (s) => s.day >= 8,
    text: () => 'Selokan meluap, air mulai merembes ke lantai.',
    options: [
      { label: 'Sewa pompa & bersihkan (-Rp 120.000)', cost: 120_000, apply: () => 'Lantai kering, PC selamat.' },
      { label: 'Pel sendiri seadanya', apply: (s) => { wear(s, -20, 2); return 'Dua PC agak terkena lembap.'; } },
    ] },
  { id: 'ojol', title: 'DRIVER OJOL NUMPANG CAS', icon: 'bolt', weight: 3, cooldown: 4, when: () => true,
    text: () => 'Beberapa driver ojol minta numpang cas HP sambil menunggu orderan.',
    options: [
      { label: 'Boleh, sambil jual es teh (+Rp 25.000)', apply: (s) => { gain(s, 25_000); return 'Mereka beli minum, jadi akrab.'; } },
      { label: 'Tolak (listrik mahal)', apply: () => 'Mereka maklum.' },
    ] },
  { id: 'kucing', title: 'KUCING MASUK WARNET', icon: 'user', weight: 2, cooldown: 8, when: any,
    text: () => 'Kucing kampung mengeong dan menggesek kaki pelanggan.',
    options: [
      { label: 'Biarkan, pelanggan senang', apply: (s) => { sat(s, 6); return 'Pelanggan gemas dan tambah betah.'; } },
      { label: 'Usir pelan-pelan', apply: () => 'Kucing pindah ke warung sebelah.' },
    ] },
  { id: 'bajakan', title: 'MINTA INSTALL GAME BAJAKAN', icon: 'alert', weight: 2, cooldown: 9, when: (s) => s.stations.length >= 3,
    text: () => 'Pelanggan memaksa minta game gratisan dari sumber tidak jelas.',
    options: [
      { label: 'Tolak tegas', apply: (s) => { sat(s, -3); return 'Dia sedikit kesal tapi warnet aman.'; } },
      { label: 'Izinkan (50% kena virus)', apply: (s) => { if (hit(s, 0.5)) { wear(s, -35, 2); return 'Ada virus! Dua PC bermasalah.'; } return 'Untung aman kali ini.'; } },
    ] },
  { id: 'gratis', title: 'MINTA GRATIS SEJAM', icon: 'coin', weight: 2, cooldown: 6, when: (s) => s.customers.some((c) => c.state === 'main'),
    text: () => 'Langganan lama minta bonus sejam karena baru kena musibah.',
    options: [
      { label: 'Kasih 1 jam gratis (-Rp 6.000)', cost: 6_000, apply: (s) => { rate(s, 0.03); return 'Dia terharu, ceritanya menyebar.'; } },
      { label: 'Maaf, tidak bisa', apply: () => 'Dia pulang tanpa komplain.' },
    ] },
  { id: 'pejabat', title: 'TAMU DARI KELURAHAN', icon: 'shield', weight: 1, cooldown: 20, when: (s) => s.day >= 10,
    text: () => 'Pak Lurah mampir mengecek usaha di wilayahnya.',
    options: [
      { label: 'Sambut ramah, suguh kopi (-Rp 30.000)', cost: 30_000, apply: (s) => { rate(s, 0.05); return 'Pak Lurah senang dan memuji warnetmu.'; } },
      { label: 'Sibuk melayani, sapa seperlunya', apply: () => 'Kunjungan singkat saja.' },
    ] },
  { id: 'sewa', title: 'PEMILIK RUKO NAIKKAN SEWA', icon: 'home', weight: 1, cooldown: 25, when: (s) => s.day >= 12,
    text: () => 'Bapak pemilik ruko ingin menaikkan uang sewa tahun depan.',
    options: [
      { label: 'Setuju, bayar uang muka (-Rp 150.000)', cost: 150_000, apply: () => 'Hubungan baik dengan pemilik ruko terjaga.' },
      { label: 'Nego keras (50% turun)', apply: (s) => { if (hit(s, 0.5)) { lose(s, 50_000); return 'Nego berhasil, hanya Rp 50.000.'; } lose(s, 200_000); return 'Nego gagal, kena Rp 200.000.'; } },
    ] },
  { id: 'motor', title: 'MOTOR PELANGGAN HILANG!', icon: 'run', weight: 1, cooldown: 15, when: (s) => any(s) && s.day >= 6,
    text: () => 'Seorang pelanggan panik: motornya raib dari parkiran.',
    options: [
      { label: 'Bantu cek CCTV dan lapor polisi', apply: (s) => { if (s.facilities.includes('cctv')) { rate(s, 0.05); return 'Pelaku terekam, pelanggan sangat berterima kasih.'; } return 'Tanpa CCTV kamu hanya bisa menemani lapor.'; } },
      { label: 'Bilang itu di luar tanggung jawab', apply: (s) => { rate(s, -0.08); return 'Pelanggan kecewa dan menyebarkannya.'; } },
    ] },
  { id: 'voltase', title: 'LISTRIK TIDAK STABIL', icon: 'bolt', weight: 2, cooldown: 10, when: (s) => s.stations.length >= 4,
    text: () => 'Lampu kedap-kedip, PC sempat restart sendiri.',
    options: [
      { label: 'Pasang stabilizer (-Rp 90.000)', cost: 90_000, apply: () => 'Tegangan jadi stabil.' },
      { label: 'Biarkan, semoga membaik', apply: (s) => { wear(s, -18, 2); return 'Dua PC jadi sering hang.'; } },
    ] },
  { id: 'tidur', title: 'PELANGGAN KETIDURAN', icon: 'moon', weight: 2, cooldown: 5, when: (s) => s.hour >= 1 && s.hour <= 5 && any(s),
    text: () => 'Seorang pelanggan tertidur di bilik. Billing terus jalan.',
    options: [
      { label: 'Bangunkan dan tawari kopi (-Rp 4.000)', cost: 4_000, apply: (s) => { sat(s, 4); return 'Dia melek lagi dan lanjut main.'; } },
      { label: 'Biarkan tidur', apply: () => 'Dia bangun sendiri lewat subuh.' },
    ] },
  { id: 'iklan', title: 'TAWARAN IKLAN SPANDUK', icon: 'megaphone', weight: 2, cooldown: 12, when: (s) => s.day >= 5,
    text: () => 'Percetakan menawari spanduk promo warnet dengan harga miring.',
    options: [
      { label: 'Pasang spanduk (-Rp 80.000, pelanggan naik besok)', cost: 80_000, apply: (s) => { s.season = { id: 'viral', until: s.day }; return 'Spanduk terpasang, pelanggan mulai berdatangan.'; } },
      { label: 'Lewati', apply: () => 'Mungkin lain waktu.' },
    ] },
  { id: 'acbocor', title: 'AC BOCOR MENETES', icon: 'ac', weight: 2, cooldown: 10, when: (s) => s.facilities.includes('ac'),
    text: () => 'Air menetes dari AC ke dekat keyboard pelanggan.',
    options: [
      { label: 'Panggil teknisi AC (-Rp 150.000)', cost: 150_000, apply: () => 'AC beres dan dingin lagi.' },
      { label: 'Taruh ember dulu', apply: (s) => { sat(s, -6); return 'Pelanggan terganggu suara tetesan.'; } },
    ] },
  { id: 'lomba', title: 'LOMBA TYPING DADAKAN', icon: 'keyboard', weight: 2, cooldown: 9, when: (s) => any(s) && s.stations.length >= 4,
    text: () => 'Anak-anak mengajak lomba ketik cepat, hadiahnya traktiran.',
    options: [
      { label: 'Jadi juri, siapkan hadiah (-Rp 25.000)', cost: 25_000, apply: (s) => { sat(s, 7); gain(s, 70_000); return 'Seru! Kantin laris Rp 70.000.'; } },
      { label: 'Biarkan mereka atur sendiri', apply: () => 'Mereka lomba sendiri.' },
    ] },

  // ---- Cerita pelanggan langganan
  { id: 'cerita_skripsi', title: 'LANGGANAN BUTUH BANTUAN SKRIPSI', icon: 'book', weight: 3, cooldown: 12, when: (s) => s.regulars.some((r) => r.kind === 'mahasiswa'),
    text: (s) => `${regName(s, 'mahasiswa')} deadline skripsi besok dan printernya rusak. Dia minta tolong cetak di warnetmu.`,
    options: [
      { label: 'Bantu cetakkan gratis (-Rp 15.000)', cost: 15_000, apply: (s) => { rate(s, 0.04); return 'Skripsinya selesai! Dia mentraktir satu kelas ke warnetmu.'; } },
      { label: 'Cetak dengan tarif normal (+Rp 20.000)', apply: (s) => { gain(s, 20_000); return 'Dia membayar dan berterima kasih.'; } },
    ] },
  { id: 'cerita_ultah', title: 'LANGGANAN ULANG TAHUN', icon: 'star', weight: 3, cooldown: 10, when: (s) => s.regulars.some((r) => r.kind === 'bocil' || r.kind === 'pelajar'),
    text: (s) => `${regName(s, 'bocil') || regName(s, 'pelajar')} ulang tahun hari ini dan main ditemani teman-temannya.`,
    options: [
      { label: 'Kasih kue kecil & es teh (-Rp 35.000)', cost: 35_000, apply: (s) => { sat(s, 8); rate(s, 0.03); return 'Dia senang sekali dan merekomendasikanmu ke teman sekelas.'; } },
      { label: 'Ucapkan selamat saja', apply: () => 'Dia tersenyum, cukup senang.' },
    ] },
  { id: 'cerita_juara', title: 'LANGGANAN IKUT LOMBA KOTA', icon: 'trophy', weight: 2, cooldown: 15, when: (s) => s.regulars.some((r) => r.kind === 'gamer'),
    text: (s) => `${regName(s, 'gamer')} lolos babak kota dan minta dukungan latihan di warnetmu.`,
    options: [
      { label: 'Sponsori jam latihan (-Rp 60.000)', cost: 60_000, apply: (s) => { rate(s, 0.06); return 'Dia juara! Namanya menyebut warnetmu di podium.'; } },
      { label: 'Doakan saja', apply: () => 'Dia tetap latihan di warnetmu dengan bayar normal.' },
    ] },
  { id: 'cerita_teman', title: 'LANGGANAN BAWA TEMAN', icon: 'user', weight: 3, cooldown: 8, when: (s) => s.regulars.length >= 2,
    text: (s) => `${s.regulars[0]?.name ?? 'Pelanggan'} datang membawa rombongan teman satu kelas.`,
    options: [
      { label: 'Beri diskon rombongan (-Rp 40.000)', cost: 40_000, apply: (s) => { s.season = { id: 'viral', until: s.day }; return 'Rombongan puas dan menyebar kabar. Besok ramai!'; } },
      { label: 'Tarif normal', apply: (s) => { gain(s, 50_000); return 'Rombongan membayar dan main beberapa jam.'; } },
    ] },
  { id: 'cerita_pamit', title: 'LANGGANAN PAMIT PINDAH', icon: 'home', weight: 1, cooldown: 25, when: (s) => s.regulars.length >= 3 && s.day >= 15,
    text: (s) => `${s.regulars[s.regulars.length - 1]?.name ?? 'Pelanggan'} mau pindah kota. Hari ini hari terakhirnya main.`,
    options: [
      { label: 'Kasih kenang-kenangan (-Rp 30.000)', cost: 30_000, apply: (s) => { s.regulars.pop(); rate(s, 0.03); return 'Dia terharu dan berjanji mampir kalau pulang.'; } },
      { label: 'Salam perpisahan saja', apply: (s) => { s.regulars.pop(); return 'Dia pamit dengan senyum.'; } },
    ] },
];
export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<string, EvDef>;
export const randomRange = randInt;
