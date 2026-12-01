/** Jendela pandang peta dalam koordinat proyeksi (sx, sy): pejalan dan kendaraan di luarnya tak perlu digambar. */
export const view = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 };

const MARGIN = 140; // supaya tak muncul mendadak di tepi layar saat digeser

export function setViewport(cx: number, cy: number, w: number, h: number, zoom: number): void {
  const hw = w / 2 / zoom + MARGIN, hh = h / 2 / zoom + MARGIN;
  view.x0 = cx - hw; view.x1 = cx + hw; view.y0 = cy - hh; view.y1 = cy + hh;
}

export const inView = (sx: number, sy: number): boolean => sx >= view.x0 && sx <= view.x1 && sy >= view.y0 && sy <= view.y1;
