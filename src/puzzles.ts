import { applyMove, notation } from './chess.js';
import type { Position, Piece, Move, Color } from './chess.js';
import { fromUci } from './stockfish.js';

export type PuzzleRecord = {
  id: string; fen: string; setupMove: string; moves: string[];
  rating: number; themes: string[]; gameUrl: string;
};

// Read the six fields of a standard FEN position.
export function fromFen(fen: string): Position {
  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 6) throw new Error('Ungültige FEN-Felder.');
  const [placement, turn, rights, ep, half, full] = fields;
  const ranks = placement.split('/');
  if (ranks.length !== 8 || !/^[wb]$/.test(turn) ||
      !/^(?:K?Q?k?q?|-)$/.test(rights) || !rights ||
      !/^(?:[a-h][36]|-)$/.test(ep) ||
      !/^\d+$/.test(half) || !/^[1-9]\d*$/.test(full)) throw new Error('Ungültige FEN.');
  const board: (Piece | null)[] = [];
  for (const rank of ranks) {
    const start = board.length;
    for (const ch of rank) {
      if (/^[1-8]$/.test(ch)) board.push(...Array(Number(ch)).fill(null));
      else if (/^[prnbqkPRNBQK]$/.test(ch))
        board.push({color: ch === ch.toUpperCase() ? 'w' : 'b', kind: ch.toLowerCase() as Piece['kind']});
      else throw new Error('Ungültige Figur.');
    }
    if (board.length - start !== 8) throw new Error('Ungültige Reihe.');
  }
  for (const color of ['w','b']) {
    if (board.filter(p => p?.color === color && p.kind === 'k').length !== 1)
      throw new Error('Ungültige Königsstellung.');
  }
  return {
    board, turn: turn as Position['turn'], rights: rights === '-' ? '' : rights,
    ep: ep === '-' ? null : (8-Number(ep[1]))*8 + 'abcdefgh'.indexOf(ep[0]),
    halfmove: Number(half), fullmove: Number(full)
  };
}

export class PuzzleSession {
  position: Position;
  index = 0;
  readonly player: Color;
  played: string[] = [];
  constructor(readonly record: PuzzleRecord) {
    const before = fromFen(record.fen);
    const setup = fromUci(before,record.setupMove);
    if (!setup || !record.moves.length) throw new Error('Ungültige Aufgabe.');
    this.position = applyMove(before,setup);
    this.player = this.position.turn;
  }
  get complete() { return this.index >= this.record.moves.length; }
  private play(move: Move) {
    this.played.push(notation(this.position,move));
    this.position = applyMove(this.position,move);
    this.index++;
  }
  attempt(move: Move): 'wrong' | 'correct' | 'complete' {
    if (this.complete) return 'wrong';
    const expected = fromUci(this.position,this.record.moves[this.index]);
    if (!expected || expected.from !== move.from || expected.to !== move.to ||
        expected.promotion !== move.promotion) return 'wrong';
    this.play(expected);
    if (!this.complete) {
      const reply = fromUci(this.position,this.record.moves[this.index]);
      if (!reply) throw new Error('Ungültiger Antwortzug in der Aufgabe.');
      this.play(reply);
    }
    return this.complete ? 'complete' : 'correct';
  }
}
