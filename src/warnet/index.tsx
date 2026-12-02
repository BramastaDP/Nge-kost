/**
 * Nge-Warnet — kode game ini SENGAJA dipisahkan dari Nge-Kost (lihat tests/separation.test.ts).
 * Folder ini tidak boleh mengimpor dari ui/, systems/, data/, atau i18n/ milik Nge-Kost.
 * Bagian yang dipakai bersama nanti dipindah ke src/shared/ lebih dulu.
 */
import { render } from 'preact';
import '@fontsource-variable/chivo/index.css';
import '@fontsource-variable/outfit/index.css';
import './warnet.css';
import { WarnetApp } from './WarnetApp';

export function mountWarnet(root: HTMLElement): void {
  document.title = 'Nge-Warnet — Simulator Tycoon';
  render(<WarnetApp />, root);
}
