export interface DailyRewardItem {
  day: number;
  cash: number;
  xp: number;
  rep?: number;
  title: string;
  icon: string;
  desc: string;
}

export const DAILY_REWARDS: DailyRewardItem[] = [
  { day: 1, cash: 50_000, xp: 10, title: 'Uang Saku Juragan', icon: '💰', desc: 'Modal pembuka hari pertama' },
  { day: 2, cash: 75_000, xp: 15, title: 'Kopi & Gorengan', icon: '☕', desc: 'Penyemangat keliling cek kosan' },
  { day: 3, cash: 100_000, xp: 20, title: 'Voucher Wi-Fi Kost', icon: '📶', desc: 'Koneksi lancar penghuni betah' },
  { day: 4, cash: 150_000, xp: 25, title: 'Subsidi Token Listrik', icon: '⚡', desc: 'Meringankan beban utilitas' },
  { day: 5, cash: 200_000, xp: 30, title: 'Insentif Kebersihan', icon: '🧹', desc: 'Kost makin asri dan kinclong' },
  { day: 6, cash: 300_000, xp: 40, title: 'Material Cat & Kuas', icon: '🎨', desc: 'Peremajaan visual bangunan' },
  { day: 7, cash: 500_000, xp: 60, rep: 2, title: 'Paket Sultan Nusantara', icon: '👑', desc: 'Uang tunai jumbo & +2 Reputasi Kost!' },
];
