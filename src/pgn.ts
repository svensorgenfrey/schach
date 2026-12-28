import { initialPosition, legalMoves, applyMove, notation, squareName } from './chess.js';
import type { Move, Position } from './chess.js';
import type { Game } from './game.js';

export type PgnGame = { tags: Record<string,string>; moves: Move[]; result: string };
const results = new Set(['1-0','0-1','1/2-1/2','*']);
const english = (san: string) => san.replace(/^[KDTLS]/, c => ({K:'K',D:'Q',T:'R',L:'B',S:'N'} as Record<string,string>)[c])
  .replace(/=([DTLS])/g, (_,c: string) => '=' + ({D:'Q',T:'R',L:'B',S:'N'} as Record<string,string>)[c]);
const normalize = (san: string) => san.replace(/0/g,'O').replace(/[+#?!]/g,'');
function parseMove(position: Position, san: string): Move {
  const clean = normalize(san);
  const target = clean.match(/([a-h][1-8])(?:=[QRBN])?$/)?.[1];
  const candidates = legalMoves(position).filter(m => target ? squareName(m.to) === target : !!m.castle);
  const matches = candidates.filter(m => normalize(english(notation(position,m))) === clean);
  if (matches.length !== 1) throw new Error(`Ungültiger oder mehrdeutiger Zug „${san}“.`);
  return matches[0];
}

// Parse main lines of one or more games. Comments and recursive variations are skipped.
export function parsePgn(text: string): PgnGame[] {
  const input = text.replace(/^\uFEFF/,'');
  const games: PgnGame[] = [];
  let tags: Record<string,string> = {};
  let tokens: string[] = [];
  let depth = 0;
  let result = '*';
  let ended = false;
  function finish() {
    if (!tokens.length && !Object.keys(tags).length) return;
    if (tags.SetUp === '1' || tags.FEN) throw new Error('PGN mit abweichender Anfangsstellung (FEN) wird derzeit nicht unterstützt.');
    let position = initialPosition();
    const moves: Move[] = [];
    for (const token of tokens) {
      try {
        const move = parseMove(position,token);
        moves.push(move); position = applyMove(position,move);
      } catch (error) {
        throw new Error(`Halbzug ${moves.length+1}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const finalResult = ended ? result : tags.Result ?? '*';
    if (!results.has(finalResult)) throw new Error('Ungültiges Partieergebnis.');
    if (ended && tags.Result && tags.Result !== finalResult) throw new Error('Ergebnis im Kopf und in der Zugfolge widersprechen sich.');
    games.push({tags,moves,result:finalResult});
    tags = {}; tokens = []; result = '*'; ended = false;
  }
  for (let i=0;i<input.length;) {
    const c = input[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '{') {
      const end = input.indexOf('}',i+1);
      if (end < 0) throw new Error('Nicht geschlossener PGN-Kommentar.');
      i = end+1; continue;
    }
    if (c === ';' || (c === '%' && (i === 0 || input[i-1] === '\n'))) {
      const end = input.indexOf('\n',i); i = end < 0 ? input.length : end+1; continue;
    }
    if (c === '(') { depth++; i++; continue; }
    if (c === ')') {
      if (!depth) throw new Error('Unerwartetes Variantenende.');
      depth--; i++; continue;
    }
    if (depth) { i++; continue; }
    if (c === '[') {
      const match = input.slice(i).match(/^\[\s*([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\s*\]/);
      if (!match) throw new Error('Ungültiger PGN-Kopf.');
      if (tokens.length || ended) finish();
      tags[match[1]] = match[2].replace(/\\(["\\])/g,'$1');
      i += match[0].length; continue;
    }
    if (c === '$') {
      const match = input.slice(i).match(/^\$\d+/);
      if (!match) throw new Error('Ungültige numerische Annotation.');
      i += match[0].length; continue;
    }
    const number = input.slice(i).match(/^\d+\.(?:\.\.)?/);
    if (number) { i += number[0].length; continue; }
    const word = input.slice(i).match(/^[^\s{}();\[\]$]+/);
    if (!word) throw new Error('Unerwartetes Zeichen in PGN.');
    const token = word[0]; i += token.length;
    if (results.has(token)) { result = token; ended = true; continue; }
    if (token === 'e.p.' || /^[!?]+$/.test(token)) continue;
    if (ended) finish();
    tokens.push(token);
  }
  if (depth) throw new Error('Nicht geschlossene PGN-Variante.');
  finish();
  if (!games.length || games.every(g => !g.moves.length)) throw new Error('Keine Spielzüge gefunden.');
  return games;
}

export function exportPgn(game: Game): string {
  const status = game.status;
  const result = game.declaredResult ?? (game.drawn ? '1/2-1/2' : status.over
    ? status.check ? game.position.turn === 'w' ? '0-1' : '1-0' : '1/2-1/2' : '*');
  const tags: Record<string,string> = {
    Event:'Schachpartie', Site:'?', Date:new Date().toISOString().slice(0,10).replace(/-/g,'.'),
    Round:'?', White:'Weiß', Black:'Schwarz', ...game.tags, Result:result
  };
  const escape = (s: string) => s.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/[\r\n]/g,' ');
  const header = Object.entries(tags).map(([k,v]) => `[${k} "${escape(v)}"]`).join('\n');
  const moves: string[] = [];
  game.history.forEach((entry,i) => {
    if (i%2 === 0) moves.push(`${Math.floor(i/2)+1}.`);
    moves.push(english(entry.notation));
  });
  return header + '\n\n' + [...moves,result].join(' ') + '\n';
}
