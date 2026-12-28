export type Color = 'w' | 'b';
export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Promotion = 'q' | 'r' | 'b' | 'n';
export type Piece = { color: Color; kind: Kind };
export type Move = { from: number; to: number; promotion?: Promotion; castle?: 'k' | 'q'; enPassant?: boolean };
export type Position = {
  board: (Piece | null)[];
  turn: Color;
  rights: string;
  ep: number | null;
  halfmove: number;
  fullmove: number;
};
export const other = (c: Color): Color => c === 'w' ? 'b' : 'w';
export const squareName = (s: number): string => 'abcdefgh'[s % 8] + (8 - Math.floor(s / 8));
export const squareAt = (r: number, f: number): number | null =>
  r >= 0 && r < 8 && f >= 0 && f < 8 ? r * 8 + f : null;

export function initialPosition(): Position {
  const board: (Piece | null)[] = Array(64).fill(null);
  const back: Kind[] = ['r','n','b','q','k','b','n','r'];
  for (let f = 0; f < 8; f++) {
    board[f] = { color: 'b', kind: back[f] };
    board[8 + f] = { color: 'b', kind: 'p' };
    board[48 + f] = { color: 'w', kind: 'p' };
    board[56 + f] = { color: 'w', kind: back[f] };
  }
  return { board, turn: 'w', rights: 'KQkq', ep: null, halfmove: 0, fullmove: 1 };
}
const diagonal = [[1,1],[1,-1],[-1,1],[-1,-1]];
const straight = [[1,0],[-1,0],[0,1],[0,-1]];
const knight = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];

// Attack detection deliberately includes pinned pieces and pawn diagonals.
export function attacked(p: Position, target: number, by: Color): boolean {
  const r = Math.floor(target / 8), f = target % 8;
  const pawnRow = r + (by === 'w' ? 1 : -1);
  for (const df of [-1, 1]) {
    const s = squareAt(pawnRow, f + df);
    if (s !== null && p.board[s]?.color === by && p.board[s]?.kind === 'p') return true;
  }
  for (const [dr, df] of knight) {
    const s = squareAt(r + dr, f + df);
    if (s !== null && p.board[s]?.color === by && p.board[s]?.kind === 'n') return true;
  }
  for (const [dirs, kind] of [[diagonal, 'b'], [straight, 'r']] as const) {
    for (const [dr, df] of dirs) {
      for (let d = 1; d < 8; d++) {
        const s = squareAt(r + dr*d, f + df*d);
        if (s === null) break;
        const piece = p.board[s];
        if (!piece) continue;
        if (piece.color === by && (piece.kind === kind || piece.kind === 'q' || (d === 1 && piece.kind === 'k'))) return true;
        break;
      }
    }
  }
  return false;
}
export function inCheck(p: Position, color: Color): boolean {
  const king = p.board.findIndex(x => x?.color === color && x.kind === 'k');
  return king < 0 || attacked(p, king, other(color));
}
function pseudoMoves(p: Position, from: number): Move[] {
  const piece = p.board[from];
  if (!piece || piece.color !== p.turn) return [];
  const r = Math.floor(from / 8), f = from % 8;
  const moves: Move[] = [];
  const add = (to: number, extra: Partial<Move> = {}) => {
    if (piece.kind === 'p' && (to < 8 || to >= 56)) {
      for (const promotion of ['q','r','b','n'] as Promotion[]) moves.push({ from, to, ...extra, promotion });
    } else moves.push({ from, to, ...extra });
  };
  const canLand = (s: number) => !p.board[s] || (p.board[s]!.color !== piece.color && p.board[s]!.kind !== 'k');
  if (piece.kind === 'p') {
    const d = piece.color === 'w' ? -1 : 1;
    const one = squareAt(r+d, f);
    if (one !== null && !p.board[one]) {
      add(one);
      const two = squareAt(r+2*d, f);
      if (r === (piece.color === 'w' ? 6 : 1) && two !== null && !p.board[two]) add(two);
    }
    for (const df of [-1,1]) {
      const to = squareAt(r+d, f+df);
      if (to === null) continue;
      if (p.board[to] && canLand(to)) add(to);
      else if (to === p.ep && !p.board[to]) {
        const victim = p.board[to - d*8];
        if (victim?.kind === 'p' && victim.color !== piece.color) add(to, { enPassant: true });
      }
    }
  } else if (piece.kind === 'n' || piece.kind === 'k') {
    const dirs = piece.kind === 'n' ? knight : [...diagonal, ...straight];
    for (const [dr,df] of dirs) {
      const to = squareAt(r+dr, f+df);
      if (to !== null && canLand(to)) add(to);
    }
    if (piece.kind === 'k') {
      const home = piece.color === 'w' ? 60 : 4;
      const enemy = other(piece.color);
      if (from === home && !attacked(p, home, enemy)) {
        for (const side of ['k','q'] as const) {
          const right = piece.color === 'w' ? side.toUpperCase() : side;
          const rook = home + (side === 'k' ? 3 : -4);
          const step = side === 'k' ? 1 : -1;
          const rookPiece = p.board[rook];
          if (!p.rights.includes(right) || rookPiece?.kind !== 'r' || rookPiece.color !== piece.color) continue;
          if ([1,2,...(side === 'q' ? [3] : [])].some(n => p.board[home+step*n])) continue;
          if (attacked(p,home+step,enemy) || attacked(p,home+2*step,enemy)) continue;
          add(home+2*step, { castle: side });
        }
      }
    }
  } else {
    const dirs = piece.kind === 'b' ? diagonal : piece.kind === 'r' ? straight : [...diagonal,...straight];
    for (const [dr,df] of dirs) {
      for (let d=1; d<8; d++) {
        const to = squareAt(r+dr*d, f+df*d);
        if (to === null) break;
        if (canLand(to)) add(to);
        if (p.board[to]) break;
      }
    }
  }
  return moves;
}
// Apply only a move produced by legalMoves.
export function applyMove(p: Position, m: Move): Position {
  const board = p.board.slice();
  const piece = board[m.from]!;
  const capture = !!board[m.to] || !!m.enPassant;
  board[m.from] = null;
  board[m.to] = m.promotion ? { color: piece.color, kind: m.promotion } : piece;
  if (m.enPassant) board[m.to + (piece.color === 'w' ? 8 : -8)] = null;
  if (m.castle) {
    const rookFrom = m.from + (m.castle === 'k' ? 3 : -4);
    const rookTo = m.from + (m.castle === 'k' ? 1 : -1);
    board[rookTo] = board[rookFrom]; board[rookFrom] = null;
  }
  let rights = p.rights;
  const remove = (chars: string) => { for (const c of chars) rights = rights.replace(c, ''); };
  if (piece.kind === 'k') remove(piece.color === 'w' ? 'KQ' : 'kq');
  for (const [sq, right] of [[0,'q'],[7,'k'],[56,'Q'],[63,'K']] as const) {
    if (m.from === sq || m.to === sq) remove(right);
  }
  return {
    board, turn: other(p.turn), rights,
    ep: piece.kind === 'p' && Math.abs(m.to-m.from) === 16 ? (m.to+m.from)/2 : null,
    halfmove: piece.kind === 'p' || capture ? 0 : p.halfmove+1,
    fullmove: p.fullmove + (p.turn === 'b' ? 1 : 0)
  };
}
export function legalMoves(p: Position, from?: number): Move[] {
  const squares = from === undefined ? Array.from({length:64}, (_,i) => i) : [from];
  return squares.flatMap(s => pseudoMoves(p,s)).filter(m => !inCheck(applyMove(p,m),p.turn));
}
export function positionKey(p: Position): string {
  // En passant matters for repetition only when a legal capture exists.
  const ep = p.ep !== null && legalMoves(p).some(m => m.enPassant) ? p.ep : '-';
  return p.board.map(x => x ? x.color+x.kind : '--').join('') + p.turn + p.rights + ep;
}
export function insufficientMaterial(p: Position): boolean {
  const pieces = p.board.map((piece,s) => ({piece,s})).filter(x => x.piece && x.piece.kind !== 'k');
  if (pieces.length === 0) return true;
  if (pieces.length === 1) return ['b','n'].includes(pieces[0].piece!.kind);
  return pieces.every(x => x.piece!.kind === 'b') &&
    new Set(pieces.map(x => (Math.floor(x.s/8)+x.s%8)%2)).size === 1;
}
export function gameStatus(p: Position, keys: string[]): { over: boolean; message: string; check: boolean } {
  const check = inCheck(p,p.turn);
  if (!legalMoves(p).length) return { over: true, check, message: check ? `Schachmatt · ${p.turn === 'w' ? 'Schwarz' : 'Weiß'} gewinnt` : 'Patt · Unentschieden' };
  if (insufficientMaterial(p)) return { over: true, check, message: 'Unzureichendes Material · Unentschieden' };
  if (keys.filter(k => k === positionKey(p)).length >= 5) return { over: true, check, message: 'Fünffache Stellungswiederholung · Unentschieden' };
  if (p.halfmove >= 150) return { over: true, check, message: '75-Züge-Regel · Unentschieden' };
  return { over: false, check, message: check ? 'Schach' : 'Am Zug' };
}
export function canClaimDraw(p: Position, keys: string[]): boolean {
  return p.halfmove >= 100 || keys.filter(k => k === positionKey(p)).length >= 3;
}
export function notation(p: Position, m: Move): string {
  const piece = p.board[m.from]!;
  let s: string;
  if (m.castle) s = m.castle === 'k' ? 'O-O' : 'O-O-O';
  else {
    const capture = !!p.board[m.to] || !!m.enPassant;
    const file = 'abcdefgh'[m.from%8];
    let disambiguation = '';
    if (piece.kind !== 'p') {
      const rivals = legalMoves(p).filter(x => x.to === m.to && x.from !== m.from && p.board[x.from]?.kind === piece.kind);
      if (rivals.length) {
        if (rivals.every(x => x.from%8 !== m.from%8)) disambiguation = file;
        else if (rivals.every(x => Math.floor(x.from/8) !== Math.floor(m.from/8))) disambiguation = squareName(m.from)[1];
        else disambiguation = squareName(m.from);
      }
    }
    const names: Record<Kind,string> = {p:'',n:'S',b:'L',r:'T',q:'D',k:'K'};
    s = names[piece.kind] + disambiguation + (capture ? (piece.kind === 'p' ? file : '')+'x' : '') + squareName(m.to);
    if (m.promotion) s += '=' + names[m.promotion];
  }
  const next = applyMove(p,m);
  if (inCheck(next,next.turn)) s += legalMoves(next).length ? '+' : '#';
  return s;
}
