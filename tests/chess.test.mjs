import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialPosition, legalMoves, applyMove, inCheck, gameStatus,
  positionKey, canClaimDraw, notation
} from '../src/chess.ts';

// FEN reader for test fixtures.
function fen(text) {
  const [placement, turn, rights, ep, half, full] = text.split(' ');
  const board = [];
  for (const ch of placement) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) board.push(...Array(Number(ch)).fill(null));
    else board.push({color: ch === ch.toUpperCase() ? 'w' : 'b', kind: ch.toLowerCase()});
  }
  const epSquare = ep === '-' ? null : (8-Number(ep[1]))*8 + 'abcdefgh'.indexOf(ep[0]);
  return {board, turn, rights: rights === '-' ? '' : rights, ep: epSquare, halfmove: Number(half), fullmove: Number(full)};
}
function sq(s) { return (8-Number(s[1]))*8 + 'abcdefgh'.indexOf(s[0]); }
function move(p, from, to, promotion) {
  const m = legalMoves(p,sq(from)).find(m => m.to === sq(to) && (!promotion || m.promotion === promotion));
  assert.ok(m, `Expected legal move ${from}-${to}`);
  return m;
}
function perft(p, depth) {
  if (!depth) return 1;
  return legalMoves(p).reduce((sum,m) => sum + perft(applyMove(p,m),depth-1),0);
}
test('starting position perft through depth 4', () => {
  const p = initialPosition();
  for (const [depth, count] of [[1,20],[2,400],[3,8902],[4,197281]]) assert.equal(perft(p,depth),count);
});
test('castling and complex pins: Kiwipete perft', () => {
  const p = fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  for (const [depth,count] of [[1,48],[2,2039],[3,97862]]) assert.equal(perft(p,depth),count);
});
test('white starts and only the active color can move', () => {
  const p = initialPosition();
  assert.equal(legalMoves(p,sq('e7')).length,0);
  assert.equal(legalMoves(p,sq('e2')).length,2);
  assert.equal(legalMoves(p,sq('c1')).length,0);
  assert.equal(legalMoves(p,sq('b1')).length,2);
});
test('en passant removes the pawn and expires after one turn', () => {
  let p = initialPosition();
  for (const [a,b] of [['e2','e4'],['a7','a6'],['e4','e5'],['d7','d5']]) p = applyMove(p,move(p,a,b));
  const ep = move(p,'e5','d6');
  assert.equal(ep.enPassant,true);
  const next = applyMove(p,ep);
  assert.equal(next.board[sq('d5')],null);
  assert.equal(next.board[sq('d6')].color,'w');
  p = applyMove(p,move(p,'g1','f3'));
  assert.equal(p.ep,null);
});
test('en passant cannot expose the king', () => {
  const p = fen('k7/8/8/r4pPK/8/8/8/8 w - f6 0 1');
  assert.ok(!legalMoves(p,sq('g5')).some(m => m.enPassant));
});
test('castling moves both pieces, loses rights and cannot cross check', () => {
  const p = fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const m = move(p,'e1','g1');
  assert.equal(m.castle,'k');
  const next = applyMove(p,m);
  assert.equal(next.board[sq('f1')].kind,'r');
  assert.equal(next.board[sq('g1')].kind,'k');
  assert.equal(next.rights,'kq');
  const attacked = fen('r3k2r/8/8/8/8/5r2/8/R3K2R w KQkq - 0 1');
  assert.ok(!legalMoves(attacked,sq('e1')).some(x => x.castle === 'k'));
  assert.ok(legalMoves(attacked,sq('e1')).some(x => x.castle === 'q'));
});
test('promotion offers all four choices including captures', () => {
  const p = fen('1r5k/P7/8/8/8/8/8/7K w - - 0 1');
  const moves = legalMoves(p,sq('a7'));
  assert.equal(moves.length,8);
  assert.deepEqual(new Set(moves.map(m=>m.promotion)),new Set(['q','r','b','n']));
  assert.equal(applyMove(p,move(p,'a7','b8','n')).board[sq('b8')].kind,'n');
});
test('checkmate and stalemate', () => {
  let p = initialPosition();
  for (const [a,b] of [['f2','f3'],['e7','e5'],['g2','g4']]) p = applyMove(p,move(p,a,b));
  const mate = move(p,'d8','h4');
  assert.equal(notation(p,mate),'Dh4#');
  p = applyMove(p,mate);
  assert.equal(inCheck(p,'w'),true);
  assert.match(gameStatus(p,[]).message,/Schachmatt/);
  const stale = fen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.match(gameStatus(stale,[]).message,/Patt/);
});
test('repetition and move-count draws', () => {
  const p = initialPosition();
  const key = positionKey(p);
  assert.equal(canClaimDraw(p,[key,key,key]),true);
  assert.equal(gameStatus(p,Array(5).fill(key)).over,true);
  assert.equal(canClaimDraw({...p,halfmove:100},[]),true);
  assert.equal(gameStatus({...p,halfmove:150},[]).over,true);
  const kings = fen('7k/8/8/8/8/8/8/K7 w - - 0 1');
  assert.equal(gameStatus(kings,[]).over,true);
});
