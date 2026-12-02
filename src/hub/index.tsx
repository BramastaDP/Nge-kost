import { render } from 'preact';
import '@fontsource-variable/chivo/index.css';
import '@fontsource-variable/outfit/index.css';
import './hub.css';
import { Hub } from './Hub';

export function mountHub(root: HTMLElement): void {
  document.title = 'Nge Game — Pilih Permainan';
  render(<Hub />, root);
}
