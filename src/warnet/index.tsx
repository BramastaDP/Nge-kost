/**
 * Nge-Warnet — kode game ini SENGAJA dipisahkan dari Nge-Kost (lihat tests/separation.test.ts).
 * Folder ini tidak boleh mengimpor kode di luar src/warnet (kecuali src/shared bila nanti ada).
 */
import { render } from 'preact';
import '@fontsource-variable/fredoka/index.css';
import '@fontsource-variable/plus-jakarta-sans/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './styles.css';
import './pages.css';
import { WarnetApp } from './WarnetApp';
import { devStart } from './dev';
import { installErrorLog } from './errorLog';
import { online } from './online';

export function mountWarnet(root: HTMLElement): void {
  document.title = 'Nge-Warnet — Simulator Tycoon';
  installErrorLog();
  void online.handleHash(window.location.hash);
  if (import.meta.env.DEV) devStart(new URLSearchParams(window.location.search));
  render(<WarnetApp />, root);
}
