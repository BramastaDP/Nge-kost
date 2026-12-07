import { render } from 'preact';
import '../ui/fonts.css';
import './hub.css';
import { Hub } from './Hub';

export function mountHub(root: HTMLElement): void {
  document.title = 'Nge Game — Pilih Tempat';
  render(<Hub />, root);
}
