import type { Position, Move } from './chess.js';
import { legalMoves, squareName } from './chess.js';

export function toFen(p: Position): string {
  const ranks: string[] = [];
  for (let r=0;r<8;r++) {
    let rank = '', empty = 0;
    for (let f=0;f<8;f++) {
      const piece = p.board[r*8+f];
      if (!piece) { empty++; continue; }
      if (empty) { rank += empty; empty = 0; }
      rank += piece.color === 'w' ? piece.kind.toUpperCase() : piece.kind;
    }
    if (empty) rank += empty;
    ranks.push(rank);
  }
  return `${ranks.join('/')} ${p.turn} ${p.rights || '-'} ${p.ep === null ? '-' : squareName(p.ep)} ${p.halfmove} ${p.fullmove}`;
}
export function fromUci(p: Position, uci: string): Move | null {
  return legalMoves(p).find(m => squareName(m.from)+squareName(m.to)+(m.promotion ?? '') === uci) ?? null;
}
export type Analysis = { move: Move | null; score: {type: 'cp' | 'mate'; value: number} | null };

// Each request owns its worker, so cancellation also stops the engine search.
export function analyse(p: Position, skill: number, milliseconds: number, signal: AbortSignal): Promise<Analysis> {
  return new Promise((resolve,reject) => {
    if (signal.aborted) { reject(new Error('Abgebrochen')); return; }
    let worker: Worker;
    try { worker = new Worker('stockfish/stockfish-18-lite-single.js'); }
    catch (error) { reject(error); return; }
    let score: Analysis['score'] = null;
    let phase: 'uci' | 'ready' | 'search' = 'uci';
    const timeout = setTimeout(() => fail(new Error('Stockfish antwortet nicht.')),60000);
    function cleanup() {
      clearTimeout(timeout); signal.removeEventListener('abort',abort); worker.terminate();
    }
    function fail(error: Error) { cleanup(); reject(error); }
    function abort() { fail(new Error('Abgebrochen')); }
    signal.addEventListener('abort',abort,{once:true});
    worker.onerror = () => fail(new Error('Stockfish konnte nicht geladen werden. Bitte die Engine-Dateien auf dem Webserver prüfen.'));
    worker.onmessage = event => {
      for (const raw of String(event.data).split('\n')) {
        const line = raw.trim();
        if (phase === 'uci' && line === 'uciok') {
          phase = 'ready';
          worker.postMessage(`setoption name Skill Level value ${Math.max(0,Math.min(20,skill))}`);
          worker.postMessage('isready');
        } else if (phase === 'ready' && line === 'readyok') {
          phase = 'search';
          worker.postMessage('position fen ' + toFen(p));
          worker.postMessage('go movetime ' + milliseconds);
        } else if (phase === 'search' && line.startsWith('info ')) {
          const match = line.match(/\bscore (cp|mate) (-?\d+)/);
          if (match && !line.includes('bound')) score = {type:match[1] as 'cp' | 'mate', value:Number(match[2])};
        } else if (phase === 'search' && line.startsWith('bestmove ')) {
          const move = fromUci(p,line.split(/\s+/)[1]);
          cleanup();
          if (!move && line.split(/\s+/)[1] !== '(none)') reject(new Error('Stockfish lieferte keinen legalen Zug.'));
          else resolve({move,score});
          return;
        }
      }
    };
    worker.postMessage('uci');
  });
}
