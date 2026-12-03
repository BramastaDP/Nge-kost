import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon';
import { store } from './store';

export interface CamOpts { storageKey?: string; min?: number; max?: number; initial?: number; focus?: { x: number; y: number }; className?: string }

const initialOf = (o: Required<Pick<CamOpts, 'storageKey' | 'min' | 'max'>> & CamOpts): number => {
  try { const v = Number(window.localStorage.getItem(o.storageKey)); if (v >= o.min && v <= o.max) return v; } catch { /* abaikan */ }
  return o.initial ?? (window.innerWidth < 700 ? 1.3 : 1);
};

/** Kamera ruangan: zoom (tombol, cubit, Ctrl+roda) dan geser (sentuh atau seret mouse). */
export function Camera({ children, storageKey = 'warnet:zoom', min = 0.85, max = 2.4, initial, focus, className }: CamOpts & { children: ComponentChildren }) {
  const MIN = min; const MAX = max; const KEY = storageKey;
  const [zoom, setZoom] = useState(() => initialOf({ storageKey, min, max, initial }));
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; sl: number; st: number; moved: boolean } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const first = useRef(true);

  const apply = (z: number, keepCenter = true) => {
    const el = box.current; const nz = Math.min(MAX, Math.max(MIN, z));
    if (el && keepCenter) {
      const cx = (el.scrollLeft + el.clientWidth / 2) / (el.scrollWidth || 1);
      const cy = (el.scrollTop + el.clientHeight / 2) / (el.scrollHeight || 1);
      setZoom(nz);
      requestAnimationFrame(() => { el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2; el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2; });
    } else setZoom(nz);
    try { window.localStorage.setItem(KEY, String(nz)); } catch { /* abaikan */ }
  };

  // Awal: tampilkan bagian tengah ruangan; beri petunjuk geser/cubit sekali.
  useEffect(() => {
    const el = box.current; if (!el || !first.current) return;
    first.current = false;
    try { if (!focus && !window.localStorage.getItem('warnet:camhint')) { window.localStorage.setItem('warnet:camhint', '1'); setTimeout(() => store.say('Geser, cubit, atau tombol +/− untuk menjelajah ruangan'), 1500); } } catch { /* abaikan */ }
    requestAnimationFrame(() => {
      if (focus) { el.scrollLeft = focus.x * el.scrollWidth - el.clientWidth / 2; el.scrollTop = focus.y * el.scrollHeight - el.clientHeight / 2; }
      else el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
  }, []);

  const down = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = box.current!; drag.current = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 5) d.moved = true;
    if (d.moved) { const el = box.current!; el.scrollLeft = d.sl - dx; el.scrollTop = d.st - dy; el.classList.add('grabbing'); }
  };
  const up = () => { box.current?.classList.remove('grabbing'); setTimeout(() => { drag.current = null; }, 0); };
  const click = (e: MouseEvent) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); } };

  const tdist = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
  const ts = (e: TouchEvent) => { if (e.touches.length === 2) pinch.current = { d: tdist(e.touches), z: zoom }; };
  const tm = (e: TouchEvent) => { if (e.touches.length === 2 && pinch.current) apply(pinch.current.z * (tdist(e.touches) / pinch.current.d)); };
  const te = () => { pinch.current = null; };
  const wheel = (e: WheelEvent) => { if (e.ctrlKey) { e.preventDefault(); apply(zoom * (e.deltaY < 0 ? 1.1 : 0.9)); } };

  return (
    <div class="cam-wrap">
      <div class={`cam${className ? ' ' + className : ''}`} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onClickCapture={click} onTouchStart={ts} onTouchMove={tm} onTouchEnd={te} onWheel={wheel}>
        <div class="stage" style={`width:${zoom * 100}%`}>{children}</div>
      </div>
      <div class="zoombar" aria-label="Zoom ruangan">
        <button type="button" class="ibtn" aria-label="Perbesar" onClick={() => apply(zoom * 1.2)}><Icon n="plus" /></button>
        <button type="button" class="ibtn" aria-label="Perkecil" onClick={() => apply(zoom / 1.2)}><Icon n="minus" /></button>
        <button type="button" class="ibtn" aria-label="Pas layar" onClick={() => { apply(1, false); requestAnimationFrame(() => { const el = box.current; if (el) el.scrollLeft = 0; }); }}><Icon n="eye" /></button>
      </div>
    </div>
  );
}
