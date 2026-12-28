import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Load the compiled modules without starting the browser entry point.
const bundle = readFileSync(new URL('../app.js',import.meta.url),'utf8')
  .replace('load("app");','globalThis.testModules = { load };');
const context = { performance, setTimeout, clearTimeout };
runInNewContext(bundle,context);
const {load} = context.testModules;

test('clock accumulates only running time', () => {
  const {ChessClock,formatTime} = load('clock');
  let now = 0;
  const clock = new ChessClock(() => now);
  clock.resume('w'); now = 2500; clock.pause();
  now = 10000; clock.resume('b'); now = 12000;
  assert.equal(clock.snapshot().w,2500);
  assert.equal(clock.snapshot().b,2000);
  assert.equal(formatTime(65000),'01:05');
  clock.reset();
  assert.equal(clock.isRunning('b'),false);
});
test('game starts clock after first move and supports undo', () => {
  const {Game} = load('game');
  const {legalMoves} = load('chess');
  const game = new Game();
  assert.equal(game.clock.isRunning('w'),false);
  assert.equal(game.play(legalMoves(game.position)[0]),true);
  assert.equal(game.clock.isRunning('b'),true);
  game.undo();
  assert.equal(game.history.length,0);
  assert.equal(game.clock.isRunning('b'),false);
});
test('all supplied opening variants replay and study steps are bounded', () => {
  const {openings} = load('openings-data');
  const {Study} = load('study');
  for (const [group,variants] of Object.entries(openings)) {
    for (const [variant,tokens] of Object.entries(variants)) {
      const study = new Study(group,variant);
      assert.equal(study.positions.length,tokens.length+1);
      study.step(1000); assert.equal(study.index,tokens.length);
      study.step(-1000); assert.equal(study.index,0);
    }
  }
});

test('Stockfish positions and UCI moves match the rules engine', () => {
  const chess = load('chess');
  const sf = load('stockfish');
  const p = chess.initialPosition();
  assert.equal(sf.toFen(p),'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const move = sf.fromUci(p,'e2e4');
  assert.ok(move);
  assert.match(sf.toFen(chess.applyMove(p,move)),/ b KQkq e3 0 1$/);
  assert.equal(sf.fromUci(p,'e2e5'),null);
});

test('PGN imports main lines and exports standard English SAN', () => {
  const {parsePgn,exportPgn} = load('pgn');
  const {Game} = load('game');
  const games = parsePgn('[Event "Test"]\n[White "Alice"]\n[Result "*"]\n\n1. e4 {Kommentar} e5 2. Nf3 (2. Bc4 Nc6) Nc6 $1 3. Bb5 a6 *');
  assert.equal(games.length,1);
  assert.equal(games[0].moves.length,6);
  const game = new Game(); game.load(games[0]);
  const output = exportPgn(game);
  assert.match(output,/Nf3/);
  assert.match(output,/Bb5/);
  assert.equal(parsePgn(output)[0].moves.length,6);
  assert.equal(game.tags.White,'Alice');
});
test('PGN supports multiple games, results and rejects illegal moves', () => {
  const {parsePgn,exportPgn} = load('pgn');
  const {Game} = load('game');
  const games = parsePgn('[Event "A"]\n\n1. f3 e5 2. g4 Qh4# 0-1\n\n[Event "B"]\n\n1. d4 d5 *');
  assert.equal(games.length,2);
  const game = new Game(); game.load(games[0]);
  assert.equal(game.over,true);
  assert.match(exportPgn(game),/Qh4#/);
  game.undo(); assert.equal(game.over,false);
  assert.throws(() => parsePgn('1. e4 e5 2. Qh9 *'));
  assert.throws(() => parsePgn('[SetUp "1"]\n[FEN "anything"]\n\n1. e4 *'));
});

test('PGN study starts at the initial position and steps through the full game', () => {
  const {parsePgn} = load('pgn');
  const {Study} = load('study');
  const chess = load('chess');
  const pgn = parsePgn('[White "Alice"]\n[Black "Bob"]\n\n1. e4 e5 2. Nf3 Nc6 *')[0];
  const study = Study.fromPgn(pgn);
  assert.equal(study.type,'pgn');
  assert.equal(study.index,0);
  assert.equal(study.positions.length,5);
  assert.equal(study.tokens[2],'Sf3');
  assert.equal(chess.positionKey(study.positions[0]),chess.positionKey(chess.initialPosition()));
  study.step(1); assert.equal(study.index,1);
  assert.ok(study.lastMove);
  study.step(10); assert.equal(study.index,4);
  study.step(-10); assert.equal(study.index,0);
  assert.equal(study.lastMove,null);
});

test('Stockfish UCI adapter sets skill, returns legal moves and terminates workers', async () => {
  const commands = [];
  let terminated = false;
  context.Worker = class {
    postMessage(command) {
      commands.push(command);
      const response = command === 'uci' ? 'uciok' : command === 'isready' ? 'readyok' :
        command.startsWith('go ') ? 'info depth 5 score cp 24' : null;
      if (response) queueMicrotask(() => this.onmessage({data:response}));
      if (command.startsWith('go ')) queueMicrotask(() => this.onmessage({data:'bestmove e2e4'}));
    }
    terminate() { terminated = true; }
  };
  try {
    const chess = load('chess'), sf = load('stockfish');
    const result = await sf.analyse(chess.initialPosition(),12,100,new AbortController().signal);
    assert.ok(commands.includes('setoption name Skill Level value 12'));
    assert.equal(result.move.from,52);
    assert.equal(result.score.value,24);
    assert.equal(terminated,true);
  } finally { delete context.Worker; }
});

test('all Lichess puzzles have legal setup and complete solution lines', () => {
  const {puzzles} = load('puzzles-data');
  const {PuzzleSession,fromFen} = load('puzzles');
  const {fromUci,toFen} = load('stockfish');
  const {applyMove,gameStatus} = load('chess');
  const json = JSON.parse(readFileSync(new URL('../puzzles.json',import.meta.url),'utf8'));
  assert.equal(puzzles.length,1000);
  assert.equal(json.length,puzzles.length);
  assert.equal(new Set(puzzles.map(p => p.id)).size,1000);
  for (const p of puzzles) {
    assert.ok(p.rating >= 600 && p.rating <= 1800,p.id);
    assert.ok(['mateIn1','mateIn2','mateIn3'].some(t => p.themes.includes(t)),p.id);
    let position = fromFen(p.fen);
    assert.equal(toFen(position),p.fen,p.id);
    for (const uci of [p.setupMove,...p.moves]) {
      const move = fromUci(position,uci);
      assert.ok(move, p.id + ': ' + uci);
      position = applyMove(position,move);
    }
    const finalStatus = gameStatus(position,[]);
    assert.ok(finalStatus.over && finalStatus.check,p.id + ': kein Matt');
    const session = new PuzzleSession(p);
    const wrong = {from:-1,to:-1};
    assert.equal(session.attempt(wrong),'wrong');
    assert.equal(session.index,0);
    while (!session.complete) {
      const move = fromUci(session.position,p.moves[session.index]);
      assert.ok(move,p.id);
      assert.notEqual(session.attempt(move),'wrong',p.id);
    }
    assert.equal(toFen(session.position),toFen(position),p.id);
  }
});
