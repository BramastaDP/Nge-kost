interface GameCard {
  id: string;
  href: string;
  title: string;
  tag: string;
  blurb: string;
  points: string[];
  cta: string;
  soon?: boolean;
  theme: 'kost' | 'warnet';
}

const GAMES: GameCard[] = [
  {
    id: 'kost', href: '/kost', theme: 'kost', title: 'NGE-KOST', tag: 'Simulator Juragan Kost',
    blurb: 'Kelola kamar, hadapi drama penghuni, jaga stok dan reputasi, lalu bangun kerajaan kostmu di Jakarta.',
    points: ['Penghuni dengan sifat dan cerita', 'Peta Jakarta yang hidup', 'Ekspansi lantai, cabang, dan investasi'],
    cta: 'MAIN NGE-KOST',
  },
  {
    id: 'warnet', href: '/warnet', theme: 'warnet', title: 'NGE-WARNET', tag: 'Simulator Tycoon',
    blurb: 'Kelola PC gaming, mie instan, dan billing. Jaga warnet tetap ramai dari siang sampai dini hari.',
    points: ['Bilik PC dan upgrade spek', 'Pesanan pelanggan, dilayani langsung', 'Reputasi bintang dan persaingan'],
    cta: 'SEGERA HADIR', soon: true,
  },
];

export function Hub() {
  return (
    <div class="hub">
      <header class="hub-head">
        <span class="hub-badge">● Server Indo</span>
        <h1>Pilih permainanmu</h1>
        <p>Dua simulator tycoon bergaya Indonesia. Satu akun, progres tersimpan terpisah.</p>
      </header>
      <main class="hub-grid">
        {GAMES.map((g) => (
          <article class={`hub-card ${g.theme}${g.soon ? ' soon' : ''}`}>
            <div class="hub-art" aria-hidden="true">
              <span class="hub-emoji">{g.theme === 'kost' ? '🏠' : '🖥️'}</span>
            </div>
            <div class="hub-body">
              <span class="hub-tag">{g.tag}</span>
              <h2>{g.title}</h2>
              <p>{g.blurb}</p>
              <ul>{g.points.map((p) => <li>{p}</li>)}</ul>
              {g.soon
                ? <a class="hub-cta off" href={g.href}>{g.cta}</a>
                : <a class="hub-cta" href={g.href}>▶ {g.cta}</a>}
            </div>
          </article>
        ))}
      </main>
      <footer class="hub-foot">Dibuat untuk Juragan Nusantara</footer>
    </div>
  );
}
