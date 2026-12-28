import { openings } from './openings-data.js';
import { openingPositions } from './openings.js';
import { initialPosition, applyMove, notation } from './chess.js';
import type { Move, Position } from './chess.js';
import type { PgnGame } from './pgn.js';

export class Study {
  readonly tokens: string[];
  readonly positions: Position[];
  readonly name: string;
  readonly type: 'opening' | 'pgn';
  readonly moves: Move[];
  index = 0;

  constructor(group: string, variant: string, pgn?: PgnGame) {
    if (pgn) {
      this.type = 'pgn';
      this.name = variant;
      this.moves = pgn.moves.slice();
      this.positions = [initialPosition()];
      this.tokens = [];
      for (const move of this.moves) {
        const position = this.positions[this.positions.length-1];
        this.tokens.push(notation(position,move));
        this.positions.push(applyMove(position,move));
      }
    } else {
      this.type = 'opening';
      this.tokens = openings[group][variant];
      this.positions = openingPositions(this.tokens);
      this.name = group + ' · ' + variant;
      this.moves = [];
    }
  }

  static fromPgn(pgn: PgnGame): Study {
    const {White, Black, Event} = pgn.tags;
    const name = White || Black ? `${White ?? '?'} – ${Black ?? '?'}` : Event ?? 'Importierte Partie';
    return new Study('PGN',name,pgn);
  }

  get lastMove(): Move | null { return this.index > 0 ? this.moves[this.index-1] ?? null : null; }

  step(direction: number) {
    this.index = Math.min(this.tokens.length, Math.max(0,this.index + direction));
  }
}
