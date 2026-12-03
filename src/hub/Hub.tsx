import { useEffect, useState } from 'preact/hooks';

/** Halaman pilih game: satu jalan, dua bangunan. Gaya gambar sama dengan layar awal Nge-Kost (datar, garis cokelat, krem). */

function KostBuilding() {
  return (
    <svg viewBox="0 0 240 262" role="img" aria-label="Bangunan kost dua lantai" class="hub-svg">
      {/* atap dak, listplang, tandon */}
      <rect x={6} y={62} width={228} height={9} rx={2} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
      <rect x={4} y={69} width={232} height={11} rx={1.5} fill="#5b7c99" stroke="#415d78" stroke-width={1.2} />
      <rect x={34} y={52} width={18} height={10} rx={1} fill="#d7dde2" />
      <rect x={190} y={42} width={14} height={20} fill="#7da0b8" />
      <ellipse cx={197} cy={42} rx={7} ry={3} fill="#a9c4d6" />
      {/* dinding mint */}
      <rect x={14} y={80} width={212} height={170} fill="#b9e6da" stroke="#1f7a70" stroke-width={2.4} />
      <rect x={14} y={150} width={212} height={7} fill="#f4f1e8" stroke="#cfc9b8" stroke-width={1} />
      {[0, 1, 2].map((c) => (
        <g key={c}>
          <rect x={30 + c * 66} y={96} width={40} height={32} rx={2.5} fill={c === 1 ? '#cfe9f5' : '#ffe08a'} stroke="#5a3a24" stroke-width={1.6} />
          <line x1={50 + c * 66} y1={96} x2={50 + c * 66} y2={128} stroke="#fff" stroke-width={1.4} />
        </g>
      ))}
      {/* plang kost */}
      <rect x={48} y={164} width={144} height={30} rx={4} fill="#fff6d6" stroke="#8a5a3c" stroke-width={2.4} />
      <text x={120} y={186} text-anchor="middle" font-size={19} font-weight={900} fill="#1f7a70" letter-spacing={2}>NGE KOST</text>
      {/* lantai bawah: jendela & pintu */}
      <rect x={30} y={206} width={40} height={30} rx={2.5} fill="#ffe08a" stroke="#5a3a24" stroke-width={1.6} />
      <line x1={50} y1={206} x2={50} y2={236} stroke="#fff" stroke-width={1.4} />
      <rect x={100} y={202} width={40} height={48} fill="#6b4a33" stroke="#4a3220" stroke-width={1.6} />
      <circle cx={133} cy={228} r={2} fill="#ffe08a" />
      <rect x={170} y={206} width={40} height={30} rx={2.5} fill="#cfe9f5" stroke="#5a3a24" stroke-width={1.6} />
      <line x1={190} y1={206} x2={190} y2={236} stroke="#fff" stroke-width={1.4} />
    </svg>
  );
}

function WarnetBuilding() {
  const monitors = [0, 1, 2, 3, 4, 5];
  return (
    <svg viewBox="0 0 240 262" role="img" aria-label="Ruko warnet dengan spanduk buka 24 jam" class="hub-svg">
      <defs>
        <filter id="neon" x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {/* atap dak + tandon */}
      <rect x={6} y={62} width={228} height={9} rx={2} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
      <rect x={4} y={69} width={232} height={11} rx={1.5} fill="#5b7c99" stroke="#415d78" stroke-width={1.2} />
      <rect x={150} y={44} width={30} height={18} rx={2} fill="#d7dde2" stroke="#b8c0c6" />
      <line x1={158} y1={44} x2={158} y2={62} stroke="#b8c0c6" /><line x1={166} y1={44} x2={166} y2={62} stroke="#b8c0c6" /><line x1={174} y1={44} x2={174} y2={62} stroke="#b8c0c6" />
      {/* dinding ruko */}
      <rect x={14} y={80} width={212} height={170} fill="#8d9bd0" stroke="#3f4b86" stroke-width={2.4} />
      <rect x={14} y={150} width={212} height={7} fill="#f4f1e8" stroke="#cfc9b8" stroke-width={1} />
      {/* jendela lantai atas, tirai */}
      {[0, 1, 2].map((c) => (
        <g key={c}>
          <rect x={30 + c * 66} y={96} width={40} height={32} rx={2.5} fill="#cfe9f5" stroke="#5a3a24" stroke-width={1.6} />
          <rect x={30 + c * 66} y={96} width={40} height={14} rx={2} fill="#e9a24a" opacity={0.85} />
        </g>
      ))}
      {/* plang neon */}
      <rect x={40} y={162} width={160} height={34} rx={4} fill="#1d2447" stroke="#5deaff" stroke-width={2.4} />
      <text x={120} y={187} text-anchor="middle" font-size={22} font-weight={900} fill="#ffc176" letter-spacing={3} filter="url(#neon)">WARNET</text>
      {/* etalase kaca berisi deretan monitor menyala */}
      <rect x={24} y={202} width={120} height={46} rx={2} fill="#1d2447" stroke="#3f4b86" stroke-width={1.6} />
      {monitors.map((m) => (
        <g key={m}>
          <rect x={30 + (m % 3) * 38} y={208 + Math.floor(m / 3) * 20} width={28} height={14} rx={1.5} fill="#5deaff" opacity={0.9} />
          <rect x={41 + (m % 3) * 38} y={222 + Math.floor(m / 3) * 20} width={6} height={3} fill="#3f4b86" />
        </g>
      ))}
      {/* pintu kaca */}
      <rect x={156} y={202} width={44} height={48} fill="#2a3358" stroke="#5deaff" stroke-width={1.6} />
      <rect x={162} y={208} width={14} height={36} fill="#5deaff" opacity={0.25} />
      <rect x={180} y={208} width={14} height={36} fill="#5deaff" opacity={0.25} />
      {/* spanduk SEGERA BUKA, miring diikat tali */}
      <g transform="rotate(-4 120 130)">
        <line x1={8} y1={118} x2={26} y2={134} stroke="#5a3a24" stroke-width={1.6} />
        <line x1={232} y1={146} x2={214} y2={132} stroke="#5a3a24" stroke-width={1.6} />
        <rect x={20} y={124} width={200} height={26} rx={3} fill="#1f9d55" stroke="#14653a" stroke-width={2} />
        <text x={120} y={143} text-anchor="middle" font-size={15} font-weight={900} fill="#fff" letter-spacing={2}>BUKA 24 JAM!</text>
      </g>
    </svg>
  );
}

function Street() {
  return (
    <div class="hub-street" aria-hidden="true">
      <div class="hub-grass" />
      <div class="hub-walk" />
      <div class="hub-road"><i /></div>
    </div>
  );
}

interface CrossGameProfile {
  accountName?: string;
  kost?: { name: string; days: number };
  warnet?: { days: number };
  kudos?: number;
}

function readLocalCrossGame(): CrossGameProfile {
  const out: CrossGameProfile = {};
  try {
    const rawAuth = window.localStorage?.getItem('nge-kost:supabase:session');
    if (rawAuth) {
      const s = JSON.parse(rawAuth) as { user?: { user_metadata?: { username?: string; full_name?: string }; email?: string } };
      const name = s.user?.user_metadata?.username || s.user?.user_metadata?.full_name || s.user?.email?.split('@')[0];
      if (name) out.accountName = name;
    }
  } catch { /* abaikan */ }
  try {
    const rawK = window.localStorage?.getItem('nge-kost:slot:auto');
    if (rawK) {
      const parsed = JSON.parse(rawK) as { state?: { properties?: { name?: string }[]; clock?: { elapsedDays?: number } } };
      const name = parsed.state?.properties?.[0]?.name;
      const days = parsed.state?.clock?.elapsedDays;
      if (name && typeof days === 'number') out.kost = { name, days };
    }
  } catch { /* abaikan */ }
  try {
    const rawW = window.localStorage?.getItem('warnet:save:v1');
    if (rawW) {
      const parsed = JSON.parse(rawW) as { day?: number; clock?: { day?: number } };
      const days = typeof parsed.day === 'number' ? parsed.day : typeof parsed.clock?.day === 'number' ? parsed.clock.day : 1;
      out.warnet = { days };
    } else if (window.localStorage?.getItem('nge-kost:warnet-cloud') === '1') {
      out.warnet = { days: 1 };
    }
  } catch { /* abaikan */ }
  return out;
}

export function Hub() {
  const [prof, setProf] = useState<CrossGameProfile>(() => readLocalCrossGame());
  useEffect(() => {
    let token: string | null = null;
    try {
      const raw = window.localStorage?.getItem('nge-kost:supabase:session');
      if (raw) token = (JSON.parse(raw) as { access_token?: string }).access_token ?? null;
    } catch { token = null; }
    if (!token) return;
    let live = true;
    fetch('/api/social/profile?me=1', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { kostName?: string | null; kostDays?: number; hasWarnet?: boolean; warnetDay?: number; kudosCount?: number } | null) => {
        if (!live || !d) return;
        try { window.localStorage?.setItem('nge-kost:warnet-cloud', d.hasWarnet ? '1' : '0'); } catch { /* abaikan */ }
        setProf((prev) => ({
          ...prev,
          kost: d.kostName ? { name: d.kostName, days: d.kostDays ?? prev.kost?.days ?? 0 } : prev.kost,
          warnet: d.hasWarnet ? { days: d.warnetDay ?? prev.warnet?.days ?? 1 } : prev.warnet,
          kudos: d.kudosCount ?? prev.kudos,
        }));
      })
      .catch(() => { /* fallback lokal */ });
    return () => { live = false; };
  }, []);

  const both = !!prof.kost && !!prof.warnet;
  return (
    <div class="hub">
      <div class="hub-clouds" aria-hidden="true">
        <svg class="hub-cloud" style="top:9%;animation-duration:170s;animation-delay:-30s" viewBox="0 0 120 50" width="150" height="62">
          <ellipse cx={34} cy={32} rx={28} ry={14} fill="#fff" /><ellipse cx={62} cy={24} rx={26} ry={18} fill="#fff" /><ellipse cx={88} cy={33} rx={24} ry={13} fill="#fff" />
        </svg>
        <svg class="hub-cloud" style="top:22%;animation-duration:210s;animation-delay:-120s" viewBox="0 0 120 50" width="100" height="42">
          <ellipse cx={34} cy={32} rx={28} ry={14} fill="#fff" /><ellipse cx={62} cy={24} rx={26} ry={18} fill="#fff" /><ellipse cx={88} cy={33} rx={24} ry={13} fill="#fff" />
        </svg>
      </div>

      <header class="hub-head">
        <div class="hub-plate">
          <h1>{prof.accountName ? `Halo, ${prof.accountName}!` : 'Mau ngurus apa hari ini?'}</h1>
          {(prof.kost || prof.warnet || (prof.kudos ?? 0) > 0) && (
            <div class="hub-synergy">
              {prof.kost && <span>🏠 {prof.kost.name} · Hari {prof.kost.days}</span>}
              {prof.warnet && <span>🖥️ Warnet · Hari {prof.warnet.days}</span>}
              {(prof.kudos ?? 0) > 0 && <span>👍 {prof.kudos} Jempol</span>}
              {both && <strong class="syn-badge">✨ Juragan Multi-Usaha (Cabang Warnet Aktif di Peta Kost!)</strong>}
            </div>
          )}
        </div>
      </header>

      <main class="hub-row">
        <a class="hub-shop kost" href="/kost" aria-label="Main Nge-Kost">
          <KostBuilding />
          <div class="hub-sign">
            <strong>Juragan Kost</strong>
            <span>Atur kamar, penghuni, dan uang kos.</span>
            <em class="go">Masuk</em>
          </div>
        </a>
        <a class="hub-shop warnet" href="/warnet" aria-label="Main Nge-Warnet">
          <WarnetBuilding />
          <div class="hub-sign">
            <strong>Juragan Warnet</strong>
            <span>Jaga PC, billing, dan mie instan.</span>
            <em class="go">Masuk</em>
          </div>
        </a>
      </main>
      <Street />
    </div>
  );
}
