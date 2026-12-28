import { initialPosition, legalMoves, applyMove, positionKey, gameStatus, notation } from './chess.js';
import type { Move, Position } from './chess.js';
import { ChessClock } from './clock.js';
import type { Times } from './clock.js';
import type { PgnGame } from './pgn.js';

export type GameEntry = { notation: string; move: Move; position: Position; times: Times };

export class Game {
  position = initialPosition();
  keys = [positionKey(this.position)];
  history: GameEntry[] = [];
  drawn = false;
  tags: Record<string,string> = {};
  declaredResult: string | null = null;
  readonly clock = new ChessClock();

  get status() { return gameStatus(this.position,this.keys); }
  get over() { return !!this.declaredResult || this.drawn || this.status.over; }
  get lastMove(): Move | null { return this.history.at(-1)?.move ?? null; }

  play(move: Move): boolean {
    if (this.over) return false;
    const legal = legalMoves(this.position,move.from).find(m =>
      m.to === move.to && m.promotion === move.promotion);
    if (!legal) return false;
    this.clock.pause();
    this.history.push({
      position: this.position, move: legal, notation: notation(this.position,legal),
      times: this.clock.snapshot()
    });
    this.position = applyMove(this.position,legal);
    this.keys.push(positionKey(this.position));
    this.resumeClock();
    return true;
  }
  resumeClock() {
    if (this.history.length && !this.over) this.clock.resume(this.position.turn);
  }
  agreeDraw() { this.clock.pause(); this.drawn = true; }
  load(pgn: PgnGame) {
    // Construct the complete replacement before changing the current game.
    let position = initialPosition();
    const keys = [positionKey(position)];
    const history: GameEntry[] = [];
    for (const move of pgn.moves) {
      if (gameStatus(position,keys).over) throw new Error('Züge nach beendetem Spiel.');
      history.push({position, move, notation: notation(position,move), times: {w:0,b:0}});
      position = applyMove(position,move);
      keys.push(positionKey(position));
    }
    this.clock.reset();
    this.position = position; this.keys = keys; this.history = history;
    this.tags = {...pgn.tags};
    this.declaredResult = pgn.result === '*' ? null : pgn.result;
    this.drawn = false;
    this.resumeClock();
  }
  undo() {
    if (this.drawn) { this.drawn = false; this.resumeClock(); return; }
    this.declaredResult = null;
    const entry = this.history.pop();
    if (!entry) return;
    this.position = entry.position;
    this.keys.pop();
    this.clock.restore(entry.times);
    this.resumeClock();
  }
  reset() {
    this.position = initialPosition();
    this.keys = [positionKey(this.position)];
    this.history = [];
    this.tags = {}; this.declaredResult = null;
    this.drawn = false;
    this.clock.reset();
  }
}
