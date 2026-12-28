import type { Kind, Color } from './chess.js';

// Original vector silhouettes, drawn in a shared 48 × 48 coordinate space.
const artwork: Record<Kind, string> = {
  p: `<path d="M17 17a7 7 0 1 1 14 0c0 3-2 5-4 7l2 5 5 5 2 5H12l2-5 5-5 2-5c-2-2-4-4-4-7Z"/><path class="detail" d="M17 33h14 M14 37h20"/>`,
  n: `<path d="M11 39h27l-2-5-4-3c2-7 1-13-3-18l-5-5-2 5-6 2-7 10 2 5 6-1 6-5c-1 5-4 8-8 11l-3 4Z"/><path class="detail" d="M22 14l-2 5 M26 17c5 5 5 11 2 15 M14 27l3-1 M14 35h19 M16 37h17"/><circle class="eye" cx="20" cy="21" r="1.5"/>`,
  b: `<path d="M24 7c-2 4-9 9-9 15 0 4 3 7 6 9l-5 4-2 5h20l-2-5-5-4c4-3 6-6 6-10 0-5-5-10-9-14Z"/><path class="detail" d="M25 14l-5 8 M18 30h12 M16 35h16 M15 38h18"/>`,
  r: `<path d="M12 9h5v5h5v-5h4v5h5v-5h5v11l-4 4 1 9 4 4v3H11v-3l4-4 1-9-4-4Z"/><path class="detail" d="M13 19h22 M16 24h16 M15 33h18 M13 37h22"/>`,
  q: `<path d="M12 15l5 8 3-12 4 11 4-11 3 12 5-8-4 18 4 5v3H12v-3l4-5Z"/><circle cx="11" cy="13" r="2.6"/><circle cx="20" cy="9" r="2.6"/><circle cx="28" cy="9" r="2.6"/><circle cx="37" cy="13" r="2.6"/><path class="detail" d="M16 30h16 M16 34h16 M14 38h20"/>`,
  k: `<path d="M22 6h4v4h4v4h-4v4c6-5 12 0 10 6l-5 9 5 4v4H12v-4l5-4-5-9c-2-6 4-11 10-6v-4h-4v-4h4Z"/><path class="detail" d="M24 18v12 M16 31h16 M16 35h16 M14 38h20"/>`
};
export function pieceSvg(kind: Kind, color: Color): string {
  return `<svg class="piece piece-${color}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${artwork[kind]}</svg>`;
}
