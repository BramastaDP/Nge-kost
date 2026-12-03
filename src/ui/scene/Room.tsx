import { t } from '../../i18n';
import type { Room as RoomT, Tenant } from '../../engine/types';
import { C } from './palette';
import { Person } from './Person';
import { hashStr, tenantVisual } from './activity';
import { ROOM_THEME_BY_ID } from '../../data/decor';

export const ROOM_W = 112;
export const ROOM_H = 92;
const FLOOR_Y = 78;

interface Props {
  room: RoomT;
  tenant: Tenant | null;
  x: number;
  y: number;
  hour: number;
  weekend: boolean;
  dayKey: number;
  overdue: boolean;
  night: number; // 0..1
  /** Mati listrik: lampu kamar padam. */
  blackout?: boolean;
  selected: boolean;
  /** Penghuni sedang berada di fasilitas bersama (dapur/taman/warung), bukan di dalam kamar. */
  inCommon?: boolean;
  facadeWall?: string;
  onClick: () => void;
  /** Ketuk slot perabot kosong (AC/meja): buka toko kamar ini. */
  onShop?: () => void;
}

/** Gelembung harga sewa. Digambar terpisah di atas pagar balkon supaya tidak terpotong. */
export function RentPill({ x, y, room, tenant, overdue }: { x: number; y: number; room: RoomT; tenant: Tenant | null; overdue: boolean }) {
  return (
    <g transform={`translate(${x + ROOM_W / 2},${y + ROOM_H - 14.5})`} pointer-events="none">
      <rect x={-21} y={-9} width={42} height={13} rx={6.5} fill={overdue ? '#d9534f' : tenant ? '#fffaf0' : C.lampu} stroke="#00000033" stroke-width={0.7} />
      <text y={0.5} font-size={8} text-anchor="middle" font-weight={800} fill={overdue ? '#fff' : '#2b2b2b'}>
        {shortRp(tenant ? tenant.rent : room.rent)}
      </text>
    </g>
  );
}

export const shortRp = (n: number): string =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 2 : 0).replace(/0$/, '')}jt`
    : `${Math.round(n / 1000)}rb`;

const TYPE_ACCENT = {
  putri: '#e598ad',
  putra: '#6f9ec4',
  campur: '#5fbfae',
} as const;

export function RoomView({
  room, tenant, x, y, hour, weekend, dayKey, overdue, night, blackout = false, selected, inCommon = false, facadeWall = '#b9e6da', onClick, onShop,
}: Props) {
  const theme = room.theme ? ROOM_THEME_BY_ID[room.theme] : undefined;
  const vis = tenant ? tenantVisual(tenant, weekend, hour, dayKey) : null;
  const present = !!vis && vis.status !== 'out';
  const lightOn = present && night > 0.15 && !blackout;
  const dirty = room.cleanliness < 40;
  const worn = room.condition < 40;
  const h = tenant ? hashStr(tenant.id) : 0;
  const personX = 48 + (h % 14);
  const label = tenant ? `${room.name}: ${tenant.name}` : `${room.name}: ${t('room.vacant')}`;
  const accent = theme && theme.id !== 'polos' ? theme.accent : TYPE_ACCENT[room.type];
  const winFill = !tenant ? '#cfe6f2' : present ? (lightOn ? '#ffe08a' : '#cfe9f5') : '#5f7f93';

  return (
    <g
      transform={`translate(${x},${y})`}
      class={`room-hit ${selected ? 'sel' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* dinding interior bergradasi + panel bawah + plint kayu + lantai berubin */}
      <rect width={ROOM_W} height={ROOM_H} fill={theme?.wall ?? '#fbf7ee'} stroke="#cfc9b8" stroke-width={1.2} />
      <rect width={ROOM_W} height={4} fill="#0000000b" />
      <rect width={3} height={FLOOR_Y} fill="#0000000a" />
      <rect x={ROOM_W - 3} width={3} height={FLOOR_Y} fill="#0000000a" />
      <rect y={FLOOR_Y - 17} width={ROOM_W} height={17} fill={facadeWall} opacity={0.26} />
      <line x1={0} y1={FLOOR_Y - 17} x2={ROOM_W} y2={FLOOR_Y - 17} stroke="#d7cfbd" stroke-width={0.7} />
      <rect y={FLOOR_Y - 2.5} width={ROOM_W} height={2.5} fill="#8d5d3d" opacity={0.45} />

      <rect y={FLOOR_Y} width={ROOM_W} height={ROOM_H - FLOOR_Y} fill={C.kayu} />
      <g stroke="#00000018" stroke-width={0.6}>
        <line x1={0} y1={FLOOR_Y + 5} x2={ROOM_W} y2={FLOOR_Y + 5} />
        <line x1={0} y1={FLOOR_Y + 10} x2={ROOM_W} y2={FLOOR_Y + 10} />
        {[22, 44, 66, 88].map((lx) => (
          <line key={lx} x1={lx} y1={FLOOR_Y} x2={lx} y2={ROOM_H} />
        ))}
      </g>
      <rect y={FLOOR_Y - 1} width={ROOM_W} height={1.8} fill="#00000024" />

      {/* sinar matahari lembut dari jendela pada siang hari */}
      {night < 0.22 && (
        <polygon points={`40,36 72,36 88,${FLOOR_Y} 30,${FLOOR_Y}`} fill="#fff8d6" opacity={(1 - night * 4) * 0.2} pointer-events="none" />
      )}

      {/* jendela berkusen 3D + refleksi kaca + gorden berlipat */}
      <rect x={39} y={9} width={34} height={28} rx={2} fill="#6d482d" />
      <rect x={41} y={11} width={30} height={24} rx={1} fill={winFill} />
      <polygon points="44,12 52,12 43,27 41,27 41,20" fill="#ffffff" opacity={0.35} />
      <polygon points="56,12 61,12 48,34 44,34" fill="#ffffff" opacity={0.2} />
      <path d="M56 11 V35 M41 23 H71" stroke="#ffffffcc" stroke-width={1.3} />
      {/* gorden kiri & kanan */}
      <path d="M40.5 10.5 h6.5 q-1.8 11 0.5 24 h-7 Z" fill={accent} opacity={0.85} />
      <path d="M71.5 10.5 h-6.5 q1.8 11 -0.5 24 h7 Z" fill={accent} opacity={0.85} />
      <line x1={43} y1={11} x2={42.5} y2={34} stroke="#00000018" stroke-width={0.7} />
      <line x1={69} y1={11} x2={69.5} y2={34} stroke="#00000018" stroke-width={0.7} />
      <rect x={38} y={36.5} width={36} height={2.3} rx={0.8} fill="#8a5a3c" />

      {/* lampu langit-langit / LED */}
      {room.facilities.includes('led') ? (
        <g transform="translate(46,2.5)">
          <rect width={20} height={3} rx={1.2} fill={lightOn ? '#fff8d4' : '#dce6ee'} stroke="#b0bec5" stroke-width={0.5} />
        </g>
      ) : (
        <g transform="translate(56,2)">
          <line x1={0} y1={0} x2={0} y2={2.5} stroke="#5a6570" stroke-width={1} />
          <path d="M-4 4.5 a4 2.5 0 0 1 8 0 Z" fill={lightOn ? '#ffe794' : '#d5dde3'} stroke="#7a858f" stroke-width={0.5} />
        </g>
      )}

      {/* jam dinding & poster kamar jika terisi */}
      <circle cx={32} cy={17} r={3.6} fill="#fffaf0" stroke="#7a5233" stroke-width={0.8} />
      <path d="M32 17 V14.8 M32 17 L33.6 17.8" stroke="#2b2b2b" stroke-width={0.7} stroke-linecap="round" />
      {tenant && (
        <g transform="translate(79,22)">
          <rect width={11} height={14} rx={0.8} fill="#fffaf0" stroke="#8a5a3c" stroke-width={0.8} />
          <rect x={1.5} y={1.5} width={8} height={6} fill={accent} opacity={0.8} />
          <line x1={2} y1={9.8} x2={9} y2={9.8} stroke="#6b5a46" stroke-width={0.7} />
          <line x1={2} y1={11.8} x2={7} y2={11.8} stroke="#6b5a46" stroke-width={0.7} />
        </g>
      )}

      {/* AC split dengan kisi & indikator, atau kipas dinding berputar */}
      {room.facilities.includes('ac') && (
        <g transform="translate(78,7)">
          <rect width={27} height={8} rx={2} fill="#f2f6f9" stroke="#aebcc7" stroke-width={0.7} />
          <rect x={2} y={5.5} width={21} height={1.6} rx={0.6} fill="#7d8f9d" />
          <circle cx={24.2} cy={3} r={0.8} fill={present ? '#2ecc71' : '#95a5a6'} />
          {present && (
            <path d="M8 10.5 q-1 2 0 4 M14 10.5 q-1 2 0 4 M20 10.5 q-1 2 0 4" fill="none" stroke="#9fd7eb" stroke-width={0.9} stroke-linecap="round" opacity={0.75} />
          )}
        </g>
      )}
      {!room.facilities.includes('ac') && room.facilities.includes('kipas') && (
        <g transform="translate(97,17)">
          <rect x={-1.5} y={-2} width={3} height={5} rx={0.8} fill="#7f8c97" />
          <circle r={6} fill="#e8eff566" stroke="#6b7785" stroke-width={1} />
          <g class={present ? 'spin' : ''}>
            <line x1={-4.2} y1={0} x2={4.2} y2={0} stroke="#4e5d6c" stroke-width={1.4} stroke-linecap="round" />
            <line x1={0} y1={-4.2} x2={0} y2={4.2} stroke="#4e5d6c" stroke-width={1.4} stroke-linecap="round" />
          </g>
          <circle r={1.3} fill="#415d78" />
        </g>
      )}

      {/* lemari pakaian 2 pintu berpanel */}
      <g transform={`translate(5,25)`}>
        <rect x={-0.8} y={0} width={19.6} height={2.2} rx={0.6} fill="#7a5233" />
        <rect y={2} width={18} height={FLOOR_Y - 27} rx={1} fill="#9c6b45" stroke="#6d482d" stroke-width={0.7} />
        <rect x={2} y={4.5} width={6} height={FLOOR_Y - 35} rx={0.5} fill="#aa7850" />
        <rect x={10} y={4.5} width={6} height={FLOOR_Y - 35} rx={0.5} fill="#aa7850" />
        <line x1={9} y1={3} x2={9} y2={FLOOR_Y - 30} stroke="#5a3a24" stroke-width={0.7} />
        <circle cx={7.2} cy={24} r={0.8} fill="#d7c29e" />
        <circle cx={10.8} cy={24} r={0.8} fill="#d7c29e" />
        <rect y={FLOOR_Y - 27} width={18} height={2} fill="#5a3a24" />
      </g>

      {/* pintu kamar mandi dalam + water heater */}
      {room.bathroom === 'dalam' && (
        <g transform="translate(24,33)">
          <rect width={12} height={FLOOR_Y - 33} rx={1} fill="#d8e0e6" stroke="#8d9ca6" stroke-width={0.8} />
          <rect x={2} y={3} width={8} height={15} rx={0.6} fill="#b8d0de" stroke="#8d9ca6" stroke-width={0.5} />
          <path d="M2.5 34 H9.5 M2.5 37 H9.5 M2.5 40 H9.5" stroke="#8d9ca6" stroke-width={0.7} />
          <circle cx={10} cy={23} r={0.9} fill="#6c7a86" />
        </g>
      )}
      {room.bathroom === 'dalam' && room.facilities.includes('water_heater') && (
        <g transform="translate(25,15)">
          <rect width={10} height={14} rx={2.5} fill="#f4f8fb" stroke="#7da0b8" stroke-width={0.8} />
          <circle cx={5} cy={9.5} r={1.6} fill="#e76f51" opacity={0.8} />
          <line x1={3} y1={14} x2={3} y2={17} stroke="#4e89ae" stroke-width={1} />
          <line x1={7} y1={14} x2={7} y2={17} stroke="#e76f51" stroke-width={1} />
        </g>
      )}

      {/* meja belajar + kursi + laptop/gelas */}
      {room.facilities.includes('meja') && (
        <g transform={`translate(39,${FLOOR_Y - 15})`}>
          {/* kursi di balik meja */}
          <rect x={8} y={-4} width={8} height={5} rx={1} fill="#5b7c99" />
          <rect x={11.2} y={1} width={1.6} height={10} fill="#465969" />
          {/* meja */}
          <rect width={24} height={2.8} rx={0.6} fill="#a06c45" stroke="#6d482d" stroke-width={0.5} />
          <rect x={1.5} y={2.8} width={2} height={12.2} fill="#7a5233" />
          <rect x={20.5} y={2.8} width={2} height={12.2} fill="#7a5233" />
          <rect x={14} y={2.8} width={6.5} height={5} fill="#8d5d3d" />
          <line x1={16.2} y1={5.3} x2={18.3} y2={5.3} stroke="#d7c29e" stroke-width={0.8} />
          {tenant && (
            <>
              <rect x={4} y={-3.5} width={7} height={3.5} rx={0.4} fill="#cfd8df" stroke="#5b7c99" stroke-width={0.4} />
              <rect x={15} y={-2.5} width={2.5} height={2.5} rx={0.4} fill="#e76f51" />
            </>
          )}
        </g>
      )}

      {/* tempat tidur dipan kayu + bantal + guling + selimut */}
      <g transform={`translate(${ROOM_W - 38},${FLOOR_Y - 15})`}>
        <rect x={31.5} y={-6} width={3.5} height={21} rx={1} fill="#6d482d" />
        <rect x={0} y={1} width={2.5} height={14} rx={0.8} fill="#6d482d" />
        <rect x={2} y={7} width={30} height={4.5} fill="#7a5233" />
        <rect x={2} y={11.5} width={2.2} height={3.5} fill="#5a3a24" />
        <rect x={29.5} y={11.5} width={2.2} height={3.5} fill="#5a3a24" />
        {/* kasur */}
        <rect x={2.5} y={1.5} width={29} height={6.5} rx={1.8} fill={tenant ? '#fff7e6' : '#dfd6c3'} stroke="#c8bfa9" stroke-width={0.6} />
        {/* selimut aksen */}
        <rect x={12} y={1.5} width={19.5} height={6.5} rx={1.5} fill={accent} opacity={tenant ? 0.9 : 0.45} />
        <rect x={12} y={1.5} width={3.2} height={6.5} rx={1} fill="#ffffff" opacity={0.4} />
        {/* bantal & guling */}
        <rect x={3.2} y={-1.8} width={8.5} height={4} rx={1.8} fill="#ffffff" stroke="#d7d0be" stroke-width={0.5} />
        {tenant && <rect x={6} y={0} width={7} height={2.6} rx={1.3} fill="#f2f6f9" stroke="#cfd8df" stroke-width={0.4} />}
      </g>

      {/* barang khas pekerjaan penghuni: pakaian kerja di gantungan, dan berantakan bila sifatnya jorok */}
      {tenant && <Belongings tenant={tenant} />}

      {/* slot perabot kosong: ketuk untuk membeli (hanya saat tak ada penghuni terlihat menutupinya) */}
      {onShop && !room.renovation && !room.facilities.includes('ac') && !room.facilities.includes('kipas') && (
        <g class="slot-hint" onClick={(e: MouseEvent) => { e.stopPropagation(); onShop(); }}>
          <rect x={78} y={7} width={27} height={8} rx={2} fill="#ffffff55" stroke="#2a9d8f" stroke-width={0.9} stroke-dasharray="2.5 2" />
          <text x={91.5} y={13.4} text-anchor="middle" font-size={7} font-weight={800} fill="#2a9d8f">+ AC</text>
        </g>
      )}
      {onShop && !room.renovation && !room.facilities.includes('meja') && (
        <g class="slot-hint" onClick={(e: MouseEvent) => { e.stopPropagation(); onShop(); }}>
          <rect x={39} y={FLOOR_Y - 15} width={24} height={15} rx={2} fill="#ffffff44" stroke="#2a9d8f" stroke-width={0.9} stroke-dasharray="2.5 2" />
          <text x={51} y={FLOOR_Y - 5} text-anchor="middle" font-size={7} font-weight={800} fill="#2a9d8f">+ meja</text>
        </g>
      )}

      {/* kotor / sarang laba-laba / retak */}
      {dirty && (
        <g>
          <path d="M0 0 Q12 4 14 14 M0 5 Q8 6 10 12" fill="none" stroke="#9c9382" stroke-width={0.6} opacity={0.65} />
          <g fill="#6b5a46">
            <circle cx={28} cy={FLOOR_Y - 1.5} r={2} />
            <circle cx={56} cy={FLOOR_Y - 1} r={1.6} />
            <circle cx={68} cy={FLOOR_Y - 2.2} r={1.5} />
          </g>
        </g>
      )}
      {worn && <path d="M74 2 l-5 13 l4 5 l-5 12 l3 6" stroke="#00000044" stroke-width={1.2} fill="none" />}

      {/* kucing oren belang saat terungkap */}
      {tenant?.revealedHabits.includes('kucing_diam_diam') && (
        <g transform={`translate(28,${FLOOR_Y})`}>
          <ellipse cx={0} cy={-3.2} rx={4.6} ry={3} fill="#e89a54" />
          <path d="M-1 -5.8 v2 M1.2 -5.8 v2" stroke="#c76e24" stroke-width={0.8} />
          <circle cx={-3.2} cy={-6} r={2.5} fill="#e89a54" />
          <polygon points="-5.1,-7.6 -4.1,-10.2 -2.6,-8" fill="#e89a54" />
          <polygon points="-2.6,-8 -1.5,-10.2 -0.6,-7.6" fill="#e89a54" />
          <circle cx={-4} cy={-6.2} r={0.45} fill="#2b2b2b" />
          <circle cx={-2.5} cy={-6.2} r={0.45} fill="#2b2b2b" />
          <path d="M4 -3.2 q3.5 -3.4 2.2 -5.8" fill="none" stroke="#e89a54" stroke-width={1.3} stroke-linecap="round" />
        </g>
      )}

      {/* penghuni / sandal di depan pintu saat keluar atau sedang di fasilitas bersama */}
      {tenant && vis && vis.status !== 'out' && !inCommon && (
        <g style={night > 0.2 ? { filter: 'brightness(1.3) drop-shadow(0 0 1.4px #fff3c4)' } : undefined}>
        <Person
          id={tenant.id}
          x={vis.status === 'sleep' || vis.activity === 'sakit' ? ROOM_W - 22 : personX}
          y={vis.status === 'sleep' || vis.activity === 'sakit' ? FLOOR_Y - 7 : FLOOR_Y}
          activity={vis.activity}
          sleeping={vis.status === 'sleep'}
          delay={(h % 10) / 10}
          gender={tenant.gender}
          religion={tenant.religion}
          occupation={tenant.occupation}
        />
        </g>
      )}
      {tenant && (vis?.status === 'out' || inCommon) && (
        <g transform="translate(27,76.5)" opacity={0.85}>
          <ellipse cx={0} cy={0} rx={3.2} ry={1.3} fill="#4a5d6e" />
          <ellipse cx={5} cy={0.5} rx={3.2} ry={1.3} fill="#4a5d6e" />
          <path d="M-1.2 -0.7 q1.2 1.2 2.4 0 M3.8 -0.2 q1.2 1.2 2.4 0" fill="none" stroke="#fff" stroke-width={0.7} />
        </g>
      )}

      {/* indikator visual kondisi kamar: kotor (sarang laba-laba & sampah), rusak (retak & bocor), atau kinclong (kilau) */}
      {room.cleanliness < 45 && (
        <g pointer-events="none" opacity={0.88}>
          <path d="M2 2 L14 2 M2 2 L11 11 M2 2 L2 14 M4 8 q4 -1 6 -4 M3 12 q6 -2 9 -8" fill="none" stroke="#8a8578" stroke-width={0.55} opacity={0.7} />
          <ellipse cx={47} cy={FLOOR_Y - 1.2} rx={3.6} ry={1.3} fill="#9c8b70" opacity={0.75} />
          <rect x={54} y={FLOOR_Y - 3.6} width={4.2} height={3.2} rx={0.8} fill="#d97a54" opacity={0.85} />
          <circle cx={49} cy={FLOOR_Y - 6} r={0.7} fill="#2b2b2b" class="bob" />
          <circle cx={52} cy={FLOOR_Y - 8.5} r={0.6} fill="#2b2b2b" class="bob" style={{ animationDelay: '0.5s' }} />
        </g>
      )}
      {room.condition < 50 && (
        <g pointer-events="none">
          <path d="M62 12 L59 19 L63 25 L60 32" fill="none" stroke="#6c5f52" stroke-width={0.9} stroke-linecap="round" opacity={0.75} />
          <path d="M68 4 q1.2 2 0 3.4 q-1.2 -1.4 0 -3.4 Z" fill="#63b3ed" class="steam" />
          <ellipse cx={68} cy={FLOOR_Y - 0.8} rx={4.5} ry={1.1} fill="#63b3ed" opacity={0.45} />
        </g>
      )}
      {room.cleanliness >= 90 && room.condition >= 90 && (
        <g pointer-events="none">
          <path class="twinkle" d="M16 14 l0.9 -2.2 l0.9 2.2 l2.2 0.9 l-2.2 0.9 l-0.9 2.2 l-0.9 -2.2 l-2.2 -0.9 Z" fill="#f6d36b" />
          <path class="twinkle" style={{ animationDelay: '0.8s' }} d="M92 38 l0.7 -1.6 l0.7 1.6 l1.6 0.7 l-1.6 0.7 l-0.7 1.6 l-0.7 -1.6 l-1.6 -0.7 Z" fill="#fff7cc" />
        </g>
      )}

      {/* pencahayaan */}
      {tenant && !present && <rect width={ROOM_W} height={ROOM_H} fill="#0b1020" opacity={0.14 + night * 0.1} />}
      {lightOn && <rect width={ROOM_W} height={ROOM_H} fill="url(#lampGlow)" />}

      {/* visual renovasi aktif */}
      {room.renovation && (
        <g>
          <rect width={ROOM_W} height={ROOM_H} fill="#f4c95d" opacity={0.16} />
          <rect x={2} y={4} width={ROOM_W - 4} height={5} fill="#f4c95d" stroke="#2b2b2b" stroke-width={0.6} opacity={0.92} />
          <path d="M8 4l-3 5M18 4l-3 5M28 4l-3 5M38 4l-3 5M48 4l-3 5M58 4l-3 5M68 4l-3 5M78 4l-3 5M88 4l-3 5M98 4l-3 5" stroke="#2b2b2b" stroke-width={1.5} />
          <g transform={`translate(${ROOM_W - 22},${FLOOR_Y})`}>
            <rect x={-5.5} y={-9} width={11} height={9} rx={1} fill="#d7dde2" stroke="#5b7c99" stroke-width={0.8} />
            <rect x={-5.5} y={-9} width={11} height={2.3} fill="#2a9d8f" />
            <line x1={3} y1={-9} x2={7} y2={-16} stroke="#8a5a3c" stroke-width={1.2} />
            <rect x={5.5} y={-18} width={4} height={2.5} rx={0.6} fill="#fffaf0" stroke="#5b7c99" stroke-width={0.5} />
          </g>
        </g>
      )}

      {/* lencana kosong */}
      {!tenant && (
        <g transform={`translate(${ROOM_W / 2},49)`}>
          <rect x={-23} y={-7} width={46} height={14} rx={7} fill="#fffaf0" stroke={C.senja} stroke-width={1.1} />
          <text y={2.6} font-size={7.5} text-anchor="middle" font-weight={800} fill={C.senja}>{t('scene.vacant')}</text>
        </g>
      )}



      {/* lencana status vektor */}
      {overdue && (
        <g transform={`translate(${ROOM_W - 9},9)`}>
          <circle r={5.5} fill="#d9534f" stroke="#fff" stroke-width={0.9} />
          <text y={2.5} text-anchor="middle" font-size={7.5} font-weight={900} fill="#fff">!</text>
        </g>
      )}
      {tenant && !overdue && tenant.satisfaction < 45 && (
        <g transform={`translate(${ROOM_W - 9},9)`}>
          <circle r={5.5} fill="#f4c95d" stroke="#7a5a00" stroke-width={0.8} />
          <circle cx={-1.6} cy={-1} r={0.6} fill="#3a2b00" />
          <circle cx={1.6} cy={-1} r={0.6} fill="#3a2b00" />
          <path d="M-2 2.4 q2 -1.6 4 0" fill="none" stroke="#3a2b00" stroke-width={0.8} stroke-linecap="round" />
        </g>
      )}
      <text x={4.5} y={10.5} font-size={7.5} font-weight={800} fill="#00000066">{room.name.replace(/\D+/, '')}</text>
      {selected && <rect width={ROOM_W} height={ROOM_H} fill="none" stroke={C.lampu} stroke-width={3} />}
    </g>
  );
}

const WORK_GARMENT: Record<string, { color: string; trim: string }> = {
  karyawan: { color: '#34495e', trim: '#fff' }, perawat: { color: '#f4a6c1', trim: '#fff' }, guru_honorer: { color: '#a9783f', trim: '#f4c95d' },
  pekerja_pabrik: { color: '#e8794f', trim: '#f4c95d' }, ojol: { color: '#1f8f4f', trim: '#fff' }, mahasiswa: { color: '#5b7c99', trim: '#fff' }, freelancer: { color: '#8a95a0', trim: '#fff' },
};

/** Gantungan baju kerja (warna sesuai pekerjaan), tas/helm kecil, dan sedikit berantakan bila penghuni berwatak jorok. */
function Belongings({ tenant }: { tenant: Tenant }) {
  const w = WORK_GARMENT[tenant.occupation] ?? WORK_GARMENT.freelancer!;
  const messy = tenant.traits.includes('jorok');
  const neat = tenant.traits.includes('rapi');
  return (
    <g pointer-events="none">
      <line x1={99} y1={24} x2={99} y2={27} stroke="#5a6570" stroke-width={0.8} />
      <path d="M95 28 L99 26 L103 28" fill="none" stroke="#5a6570" stroke-width={0.8} />
      <path d="M94.5 28 H103.5 L105 40 H93 Z" fill={w.color} stroke="#0003" stroke-width={0.4} />
      <rect x={97.8} y={28} width={2.4} height={5} fill={w.trim} opacity={0.7} />
      {tenant.occupation === 'ojol' && <ellipse cx={70} cy={FLOOR_Y - 3} rx={4.4} ry={3.6} fill="#1f8f4f" stroke="#0003" stroke-width={0.5} />}
      {tenant.occupation === 'mahasiswa' && <rect x={66} y={FLOOR_Y - 9} width={7} height={9} rx={1.4} fill="#c0392b" stroke="#0003" stroke-width={0.5} />}
      {messy && (
        <g>
          <ellipse cx={20} cy={FLOOR_Y - 1} rx={3} ry={1.1} fill="#7a828c" />
          <rect x={44} y={FLOOR_Y - 3} width={7} height={3} rx={1} fill="#e76f51" opacity={0.9} />
          <path d="M58 76 q4 -3 8 -1 q-2 3 -8 1" fill="#f4efe4" stroke="#0002" stroke-width={0.4} />
        </g>
      )}
      {neat && !messy && (
        <g>
          <rect x={14} y={FLOOR_Y - 4} width={10} height={2} fill="#8a5a3c" /><ellipse cx={17} cy={FLOOR_Y - 5.2} rx={2.4} ry={1} fill="#4a5d6e" /><ellipse cx={21} cy={FLOOR_Y - 5.2} rx={2.4} ry={1} fill="#4a5d6e" />
        </g>
      )}
    </g>
  );
}
