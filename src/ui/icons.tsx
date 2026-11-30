import type { JSX } from 'preact';

export type HudIconName =
  | 'hp'
  | 'misi'
  | 'toko'
  | 'hias'
  | 'juragan'
  | 'menu'
  | 'pesan'
  | 'stok'
  | 'warung'
  | 'pinjaman'
  | 'investasi'
  | 'tagih'
  | 'peta'
  | 'kos'
  | 'calon'
  | 'penghuni'
  | 'keuangan'
  | 'bell'
  | 'tips'
  | 'sun'
  | 'moon'
  | 'coin'
  | 'home'
  | 'bill'
  | 'challenge'
  | 'sound'
  | 'mute'
  | 'ambience'
  | 'ambience_off'
  | 'trophy'
  | 'cloud'
  | 'gift'
  | 'offline'
  | 'alert';

const C_TOSCA = '#2a9d8f';
const C_TOSCA_D = '#1f7a70';
const C_GOLD = '#f4c95d';
const C_GOLD_D = '#d49a22';
const C_SENJA = '#e76f51';
const C_SENG = '#5b7c99';
const C_WOOD = '#8a5a3c';

function glyph(name: HudIconName): JSX.Element {
  switch (name) {
    case 'hp':
      return (
        <>
          <rect x={5.2} y={1.6} width={9.6} height={16.8} rx={2.4} fill="#e9eef2" stroke="#b7c3cc" stroke-width={0.8} />
          <rect x={6.4} y={4} width={7.2} height={10.6} rx={1} fill={C_TOSCA} />
          <rect x={7.4} y={5.4} width={2.4} height={2.4} rx={0.6} fill="#fffaf0" />
          <rect x={10.4} y={5.4} width={2.4} height={2.4} rx={0.6} fill={C_GOLD} />
          <rect x={7.4} y={8.6} width={2.4} height={2.4} rx={0.6} fill={C_SENJA} />
          <rect x={10.4} y={8.6} width={2.4} height={2.4} rx={0.6} fill="#fffaf0" />
          <circle cx={10} cy={16.2} r={0.9} fill="#8a97a1" />
        </>
      );
    case 'misi':
      return (
        <>
          <circle cx={10} cy={10} r={8} fill={C_SENJA} />
          <circle cx={10} cy={10} r={5} fill="#fffaf0" />
          <circle cx={10} cy={10} r={2.3} fill={C_SENJA} />
        </>
      );
    case 'toko':
      return (
        <>
          <path d="M3 7h14l-1.2 9.5a1 1 0 0 1-1 .9H5.2a1 1 0 0 1-1-.9Z" fill={C_TOSCA} />
          <path d="M2.5 7l1.3-3.5h12.4L17.5 7Z" fill={C_SENJA} />
          <path d="M7 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="#fffaf0" stroke-width={1.6} />
        </>
      );
    case 'hias':
      return (
        <>
          <path d="M10 2l2.1 4.6L17 8.5l-3.6 3.3.9 4.9L10 14.4l-4.3 2.3.9-4.9L3 8.5l4.9-1.9Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1} />
          <circle cx={16} cy={4} r={1.3} fill={C_TOSCA} />
        </>
      );
    case 'juragan':
      return (
        <>
          <path d="M3 15l1.2-7.5 3.6 3.3L10 4.5l2.2 6.3 3.6-3.3L17 15Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1} stroke-linejoin="round" />
          <rect x={3.2} y={15.2} width={13.6} height={2.3} rx={1} fill={C_WOOD} />
        </>
      );
    case 'menu':
      return (
        <>
          <rect x={3} y={4.5} width={14} height={2.4} rx={1.2} fill={C_SENG} />
          <rect x={3} y={8.8} width={14} height={2.4} rx={1.2} fill={C_TOSCA_D} />
          <rect x={3} y={13.1} width={14} height={2.4} rx={1.2} fill={C_SENG} />
        </>
      );
    case 'pesan':
      return (
        <>
          <path d="M3 4.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H8l-4 3.2V14H5a2 2 0 0 1-2-2Z" fill={C_TOSCA} />
          <circle cx={7} cy={8.2} r={1.1} fill="#fffaf0" />
          <circle cx={10} cy={8.2} r={1.1} fill="#fffaf0" />
          <circle cx={13} cy={8.2} r={1.1} fill="#fffaf0" />
        </>
      );
    case 'stok':
      return (
        <>
          <path d="M10 3c3 3.7 5.2 6.5 5.2 9.1a5.2 5.2 0 1 1-10.4 0C4.8 9.5 7 6.7 10 3Z" fill={C_TOSCA} />
          <path d="M10.8 7.5L8.3 12h2.2l-.7 3.5 2.7-4.5h-2.1Z" fill={C_GOLD} />
        </>
      );
    case 'warung':
      return (
        <>
          <rect x={3.5} y={8} width={13} height={9} rx={1.5} fill="#f6efe0" stroke={C_WOOD} stroke-width={1.2} />
          <path d="M2.2 8L4 4h12l1.8 4Z" fill={C_SENJA} />
          <rect x={6.5} y={11} width={7} height={3.5} rx={0.8} fill={C_GOLD} />
        </>
      );
    case 'pinjaman':
      return (
        <>
          <rect x={2.5} y={5} width={15} height={10} rx={2} fill={C_SENG} />
          <rect x={2.5} y={7.5} width={15} height={2.5} fill="#2b2b2b" opacity={0.5} />
          <rect x={4.5} y={11.5} width={4} height={2} rx={0.6} fill={C_GOLD} />
        </>
      );
    case 'investasi':
      return (
        <>
          <rect x={3} y={11} width={3} height={6} rx={0.8} fill={C_SENG} />
          <rect x={8.5} y={8} width={3} height={9} rx={0.8} fill={C_TOSCA} />
          <rect x={14} y={4.5} width={3} height={12.5} rx={0.8} fill={C_GOLD} stroke={C_GOLD_D} stroke-width={0.6} />
          <path d="M3 8.5L8.5 5l3 1.5L16.5 3" fill="none" stroke={C_SENJA} stroke-width={1.6} stroke-linecap="round" />
        </>
      );
    case 'tagih':
    case 'coin':
      return (
        <>
          <circle cx={10} cy={10} r={7.5} fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1.2} />
          <circle cx={10} cy={10} r={5.2} fill="none" stroke="#fff7d6" stroke-width={1} />
          <text x={10} y={13} text-anchor="middle" font-size={8.5} font-weight={800} fill="#7a5a00">Rp</text>
        </>
      );
    case 'peta':
      return (
        <>
          <polygon points="2.5,5 7.5,3 12.5,5.5 17.5,3.5 17.5,15 12.5,17 7.5,14.5 2.5,16.5" fill="#9bd37a" stroke={C_TOSCA_D} stroke-width={1.1} stroke-linejoin="round" />
          <path d="M7.5 3v11.5M12.5 5.5V17" stroke="#fffaf0" stroke-width={1.1} />
          <circle cx={10} cy={8.5} r={2} fill={C_SENJA} />
        </>
      );
    case 'kos':
      return (
        <>
          <rect x={4} y={8.5} width={12} height={8.5} rx={1} fill="#b9e6da" stroke={C_TOSCA_D} stroke-width={1.1} />
          <polygon points="2.5,9 10,3 17.5,9" fill={C_SENG} />
          <rect x={8.2} y={11.5} width={3.6} height={5.5} fill={C_WOOD} />
        </>
      );
    case 'calon':
      return (
        <>
          <rect x={4} y={3.5} width={12} height={14} rx={2} fill="#fffaf0" stroke={C_SENG} stroke-width={1.3} />
          <rect x={7} y={2} width={6} height={2.8} rx={1} fill={C_WOOD} />
          <path d="M6.5 8h7M6.5 11.2h7M6.5 14.4h4.5" stroke={C_TOSCA} stroke-width={1.5} stroke-linecap="round" />
        </>
      );
    case 'penghuni':
      return (
        <>
          <circle cx={7.5} cy={7} r={2.8} fill={C_TOSCA} />
          <path d="M3 16c0-2.6 2-4.2 4.5-4.2S12 13.4 12 16Z" fill={C_TOSCA} />
          <circle cx={13.2} cy={7.8} r={2.3} fill={C_SENJA} />
          <path d="M10.5 16c.3-2.1 1.7-3.4 3.5-3.4 1.6 0 2.8 1.2 3 3.4Z" fill={C_SENJA} />
        </>
      );
    case 'keuangan':
      return (
        <>
          <rect x={2.8} y={5} width={14.4} height={10.5} rx={2} fill={C_TOSCA_D} />
          <rect x={4.2} y={6.4} width={11.6} height={7.7} rx={1} fill="#bfe6d8" />
          <circle cx={10} cy={10.2} r={2.3} fill={C_GOLD} stroke={C_GOLD_D} stroke-width={0.7} />
        </>
      );
    case 'bell':
      return (
        <>
          <path d="M10 3a4.5 4.5 0 0 0-4.5 4.5v3L4 13h12l-1.5-2.5v-3A4.5 4.5 0 0 0 10 3Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1.1} stroke-linejoin="round" />
          <circle cx={10} cy={15.2} r={1.6} fill={C_WOOD} />
        </>
      );
    case 'tips':
      return (
        <>
          <path d="M10 2.8a4.8 4.8 0 0 0-3 8.5c.6.5 1 1.2 1 2h4c0-.8.4-1.5 1-2a4.8 4.8 0 0 0-3-8.5Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1} />
          <rect x={8} y={14.2} width={4} height={2.2} rx={1} fill={C_SENG} />
        </>
      );
    case 'sun':
      return (
        <>
          <circle cx={10} cy={10} r={4.2} fill={C_GOLD} stroke={C_GOLD_D} stroke-width={0.8} />
          <path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" stroke={C_GOLD_D} stroke-width={1.4} stroke-linecap="round" />
        </>
      );
    case 'moon':
      return <path d="M13.5 12.8A6 6 0 0 1 7.2 6.5a5.5 5.5 0 1 0 6.3 6.3Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={0.9} />;
    case 'home':
      return (
        <>
          <rect x={4.5} y={9} width={11} height={7.5} rx={1} fill={C_TOSCA} />
          <polygon points="3,9.5 10,3.5 17,9.5" fill={C_SENJA} />
        </>
      );
    case 'bill':
      return (
        <>
          <path d="M5 3h10v14l-2-1.4L11 17l-2-1.4L7 17l-2-1.4Z" fill="#fffaf0" stroke={C_SENG} stroke-width={1.2} />
          <path d="M7.2 7h5.6M7.2 10h5.6M7.2 13h3.6" stroke={C_SENJA} stroke-width={1.3} stroke-linecap="round" />
        </>
      );
    case 'challenge':
      return (
        <>
          <rect x={4.2} y={3} width={2} height={14} rx={1} fill={C_WOOD} />
          <path d="M6.2 3.8h9.5l-2.2 3.3 2.2 3.3H6.2Z" fill={C_SENJA} />
        </>
      );
    case 'sound':
      return (
        <g fill="none" stroke="currentColor" stroke-width={1.8} stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7.5h3.2L10.5 4v12l-4.3-3.5H3Z" fill="currentColor" stroke="none" />
          <path d="M13.5 7a4 4 0 0 1 0 6M15.8 4.8a7.2 7.2 0 0 1 0 10.4" />
        </g>
      );
    case 'mute':
      return (
        <g fill="none" stroke="currentColor" stroke-width={1.8} stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7.5h3.2L10.5 4v12l-4.3-3.5H3Z" fill="currentColor" stroke="none" />
          <path d="M13 7l4 6m0-6l-4 6" />
        </g>
      );
    case 'ambience':
      return (
        <g fill="none" stroke="currentColor" stroke-width={1.7} stroke-linecap="round" stroke-linejoin="round">
          <path d="M8 14.5V5.5l7-1.5v9" />
          <circle cx={6} cy={14.5} r={2} fill="currentColor" stroke="none" />
          <circle cx={13} cy={13} r={2} fill="currentColor" stroke="none" />
        </g>
      );
    case 'ambience_off':
      return (
        <g fill="none" stroke="currentColor" stroke-width={1.7} stroke-linecap="round" stroke-linejoin="round">
          <path d="M8 14.5V5.5l7-1.5v9" opacity={0.45} />
          <circle cx={6} cy={14.5} r={2} fill="currentColor" stroke="none" opacity={0.45} />
          <circle cx={13} cy={13} r={2} fill="currentColor" stroke="none" opacity={0.45} />
          <line x1={3} y1={3} x2={17} y2={17} />
        </g>
      );
    case 'cloud':
      return (
        <>
          <path d="M6 15.5a3.5 3.5 0 0 1-.6-6.95A4.6 4.6 0 0 1 14.3 8a3.8 3.8 0 0 1 .2 7.5Z" fill="#dff1f7" stroke={C_SENG} stroke-width={1.2} stroke-linejoin="round" />
        </>
      );
    case 'gift':
      return (
        <>
          <rect x={3.5} y={8} width={13} height={9} rx={1.2} fill={C_SENJA} />
          <rect x={3} y={6} width={14} height={3.2} rx={1} fill="#f08a6f" />
          <rect x={9} y={6} width={2} height={11} fill={C_GOLD} />
          <path d="M10 6C8.4 3.4 5.6 3.8 6 5.4c.3 1 2.4 1 4 .6Zm0 0c1.6-2.6 4.4-2.2 4-.6-.3 1-2.4 1-4 .6Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={0.7} />
        </>
      );
    case 'offline':
      return (
        <g fill="none" stroke="currentColor" stroke-width={1.7} stroke-linecap="round">
          <path d="M3 8.5a10 10 0 0 1 14 0M5.5 11.3a6.4 6.4 0 0 1 9 0M8 14a2.8 2.8 0 0 1 4 0" opacity={0.55} />
          <line x1={3.5} y1={3.5} x2={16.5} y2={16.5} />
        </g>
      );
    case 'alert':
      return (
        <>
          <path d="M10 3 18 16.5H2Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1.2} stroke-linejoin="round" />
          <rect x={9.1} y={7.6} width={1.8} height={5} rx={0.9} fill="#7a5a00" />
          <circle cx={10} cy={14.3} r={1} fill="#7a5a00" />
        </>
      );
    case 'trophy':
      return (
        <>
          <path d="M6 4h8v4.5a4 4 0 0 1-8 0Z" fill={C_GOLD} stroke={C_GOLD_D} stroke-width={1} />
          <path d="M6 5H4a1.5 1.5 0 0 0 0 3h2M14 5h2a1.5 1.5 0 0 1 0 3h-2" fill="none" stroke={C_GOLD_D} stroke-width={1.2} />
          <rect x={8.8} y={12.2} width={2.4} height={2.8} fill={C_GOLD_D} />
          <rect x={6.5} y={15} width={7} height={2} rx={0.8} fill={C_WOOD} />
        </>
      );
  }
}

export function HudIcon({ name, size = 20 }: { name: HudIconName; size?: number }) {
  return (
    <svg class="hud-icon" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      {glyph(name)}
    </svg>
  );
}
