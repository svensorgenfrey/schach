import { gameStatus, squareName } from './chess.js';
import type { Color, Kind, Move, Position } from './chess.js';
import { pieceSvg } from './pieces.js';

export const names: Record<Kind,string> = {p:'Bauer', n:'Springer', b:'Läufer', r:'Turm', q:'Dame', k:'König'};
export const colorName = (c: Color) => c === 'w' ? 'Weiß' : 'Schwarz';

export function renderBoard(view: Position, keys: string[], selected: number | null,
  targets: Move[], lastMove: Move | null, selectSquare: (s: number) => void) {
  const boardElement = document.querySelector<HTMLElement>('#board')!;
  const active = document.activeElement as HTMLElement | null;
  const focusSquare = active?.dataset.square;
  const fragment = document.createDocumentFragment();
  const status = gameStatus(view,keys);
  const targetSet = new Set(targets.map(m => m.to));
  for (let i=0;i<64;i++) {
    const s = i;
    const r = Math.floor(s/8), f = s%8;
    const piece = view.board[s];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.square = String(s);
    button.className = 'square ' + ((r+f)%2 ? 'dark' : 'light');
    if (selected === s) button.classList.add('selected');
    if (lastMove && (lastMove.from === s || lastMove.to === s)) button.classList.add('last-move');
    if (targetSet.has(s)) button.classList.add(piece ? 'capture-target' : 'move-target');
    if (piece?.kind === 'k' && piece.color === view.turn && status.check) button.classList.add('in-check');
    button.setAttribute('aria-label', squareName(s) + (piece ? `, ${colorName(piece.color)} ${names[piece.kind]}` : ', leer') + (targetSet.has(s) ? ', mögliches Zielfeld' : ''));
    button.setAttribute('aria-pressed', String(selected === s));
    if (piece) button.innerHTML = pieceSvg(piece.kind,piece.color);
    if (i%8 === 0) {
      const label = document.createElement('span');
      label.className = 'coordinate rank';
      label.textContent = String(8-r);
      button.append(label);
    }
    if (i >= 56) {
      const label = document.createElement('span');
      label.className = 'coordinate file';
      label.textContent = 'ABCDEFGH'[f];
      button.append(label);
    }
    button.addEventListener('click', () => selectSquare(s));
    button.addEventListener('keydown', e => {
      const offsets: Record<string,number> = {ArrowRight:1,ArrowLeft:-1,ArrowDown:8,ArrowUp:-8};
      if (!(e.key in offsets)) return;
      e.preventDefault();
      const next = i + offsets[e.key];
      if (next >= 0 && next < 64 && !(e.key === 'ArrowRight' && i%8 === 7) && !(e.key === 'ArrowLeft' && i%8 === 0))
        boardElement.querySelectorAll<HTMLButtonElement>('.square')[next]?.focus();
    });
    fragment.append(button);
  }
  boardElement.replaceChildren(fragment);
  if (focusSquare !== undefined) boardElement.querySelector<HTMLButtonElement>(`[data-square="${focusSquare}"]`)?.focus({preventScroll:true});
}
