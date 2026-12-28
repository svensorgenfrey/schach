import { initialPosition, legalMoves, applyMove, notation } from './chess.js';
import type { Position } from './chess.js';

// Replay the supplied German algebraic notation using only legal moves.
export function openingPositions(tokens: string[]): Position[] {
  const positions = [initialPosition()];
  const normalize = (s: string) => s.trim().replace(/0/g,'O').replace(/[+#?!]/g,'');
  for (const token of tokens) {
    const current = positions[positions.length-1];
    const matches = legalMoves(current).filter(m => normalize(notation(current,m)) === normalize(token));
    if (matches.length !== 1) throw new Error(`Zug „${token}“ ist nicht eindeutig ausführbar.`);
    positions.push(applyMove(current,matches[0]));
  }
  return positions;
}
