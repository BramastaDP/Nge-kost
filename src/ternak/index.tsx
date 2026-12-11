import { render } from 'preact';
import './fonts.css';
import './ternak.css';
import { TernakApp } from './TernakApp';

export function mountTernak(root: HTMLElement): void {
  document.title = 'Nge-Ternak — Arcade Peternakan Nusantara';
  render(<TernakApp />, root);
}
