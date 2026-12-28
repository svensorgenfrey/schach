import { parsePgn, exportPgn } from './pgn.js';
import type { PgnGame } from './pgn.js';
import { analyse } from './stockfish.js';
import { Game } from './game.js';
import { Study } from './study.js';
import { PuzzleSession } from './puzzles.js';
import { matchingPuzzles, puzzleThemes, ratingBands } from './puzzle-library.js';
import type { PuzzleRecord } from './puzzles.js';
import { openings } from './openings-data.js';
import { renderBoard, names, colorName } from './board-view.js';
import { pieceSvg } from './pieces.js';
import { showDialog } from './dialogs.js';
import { formatTime } from './clock.js';
import { legalMoves, gameStatus, canClaimDraw } from './chess.js';
import type { Color, Move, Promotion } from './chess.js';

const game = new Game();
let study: Study | null = null;
let puzzle: PuzzleSession | null = null;
let puzzleQueue: PuzzleRecord[] = [];
let puzzleTimer: ReturnType<typeof setTimeout> | null = null;
let puzzleMessage = '';
let puzzleResult = '';
let selected: number | null = null;
type Computer = { human: Color; skill: number };
let computer: Computer | null = null;
let search: AbortController | null = null;
let hintSearch: AbortController | null = null;
let arrowTimer: ReturnType<typeof setTimeout> | null = null;
let targets: Move[] = [];
let tableView = false;
const element = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

function clearSelection() { selected = null; targets = []; }
function clearArrow() {
  if (arrowTimer !== null) clearTimeout(arrowTimer);
  arrowTimer = null;
  document.querySelector('.board-arrow')?.remove();
}
function cancelEngine() {
  search?.abort(); search = null;
  hintSearch?.abort(); hintSearch = null;
  clearArrow();
}
function showArrow(move: Move) {
  clearArrow();
  const x = (s: number) => s%8 + 0.5;
  const y = (s: number) => Math.floor(s/8) + 0.5;
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 8 8');
  svg.setAttribute('class','board-arrow');
  svg.setAttribute('aria-hidden','true');
  const x1 = x(move.from), y1 = y(move.from), x2 = x(move.to), y2 = y(move.to);
  const length = Math.hypot(x2-x1,y2-y1);
  const dx = (x2-x1)/length, dy = (y2-y1)/length;
  const bx = x2-dx*0.42, by = y2-dy*0.42;
  svg.innerHTML = `<path d="M ${x1} ${y1} L ${bx} ${by}" stroke="#edb539" stroke-width=".19" stroke-linecap="round" opacity=".9"/><polygon points="${x2},${y2} ${bx-dy*.27},${by+dx*.27} ${bx+dy*.27},${by-dx*.27}" fill="#edb539" opacity=".95"/>`;
  element('.board-frame').append(svg);
  arrowTimer = setTimeout(clearArrow,3000);
}
function reportEngineError(error: unknown) {
  game.clock.pause();
  showDialog('Stockfish', '<p id="engine-error"></p>', [
    {label:'Erneut versuchen',primary:true,action:()=>{
      if (computer && !study && !game.over) {
        game.clock.resume(game.position.turn); scheduleComputer(); render();
      }
    }}
  ]);
  element('#engine-error').textContent = error instanceof Error ? error.message : String(error);
}
function scheduleComputer() {
  if (!computer || study || puzzle || game.over || game.position.turn === computer.human || search) return;
  const controller = new AbortController();
  search = controller;
  const config = computer;
  render();
  analyse(game.position,config.skill,500 + config.skill*75,controller.signal).then(result => {
    if (controller.signal.aborted || computer !== config) return;
    search = null;
    if (result.move) commit(result.move);
  }).catch(error => {
    if (controller.signal.aborted) return;
    search = null; render(); reportEngineError(error);
  });
}
function commit(move: Move) {
  if (puzzle) {
    const result = puzzle.attempt(move);
    puzzleResult = result;
    puzzleMessage = result === 'wrong' ? 'Dieser Zug gehört nicht zur Lösung. Versuche es erneut.' :
      result === 'complete' ? 'Aufgabe gelöst!' : 'Richtig. Finde den nächsten Zug.';
    clearSelection(); render();
    if (result === 'complete') {
      const completed = puzzle;
      puzzleTimer = setTimeout(() => {
        if (puzzle === completed) nextPuzzle();
      },1800);
    }
    return;
  }
  if (game.play(move)) {
    hintSearch?.abort(); hintSearch = null; clearArrow();
    clearSelection(); render(); scheduleComputer();
  }
}
function selectSquare(square: number) {
  if (study || (puzzle ? puzzle.complete : game.over || !!search || (computer && game.position.turn !== computer.human))) return;
  const position = puzzle ? puzzle.position : game.position;
  hintSearch?.abort(); hintSearch = null;
  const moves = targets.filter(m => m.to === square);
  if (selected !== null && moves.length) {
    if (moves[0].promotion) {
      const choices = moves.map(m => `<button class="promotion-choice" data-promotion="${m.promotion}" aria-label="${names[m.promotion!]}">${pieceSvg(m.promotion!,position.turn)}<span>${names[m.promotion!]}</span></button>`).join('');
      showDialog('Bauernumwandlung', `<p>Wähle die neue Figur für ${colorName(position.turn)}.</p><div class="promotion-choices ${position.turn === 'b' ? 'black-choices' : ''}">${choices}</div>`, [{label:'Abbrechen', action:()=>{}}]);
      document.querySelectorAll<HTMLButtonElement>('[data-promotion]').forEach(button => {
        button.addEventListener('click', () => {
          const move = moves.find(m => m.promotion === button.dataset.promotion as Promotion);
          if (move) { element<HTMLDialogElement>('#dialog').close(); commit(move); }
        });
      });
    } else commit(moves[0]);
    return;
  }
  if (position.board[square]?.color === position.turn && selected !== square) {
    selected = square;
    targets = legalMoves(position,square);
  } else clearSelection();
  render();
}
function renderClock() {
  const times = game.clock.snapshot();
  for (const color of ['w','b'] as Color[]) {
    element('#time-' + color).textContent = formatTime(times[color]);
    element('#clock-' + color).classList.toggle('running',game.clock.isRunning(color));
  }
}
function renderHistory() {
  const list = element('#move-list');
  const moves = puzzle ? [...(puzzle.player === 'b' ? ['…'] : []), ...puzzle.played] :
    study ? study.tokens : game.history.map(entry => entry.notation);
  list.replaceChildren();
  if (!moves.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-history'; empty.textContent = 'Noch keine Züge gespielt.'; list.append(empty);
  }
  for (let i=0;i<moves.length;i+=2) {
    const row = document.createElement('div'); row.className = 'numbered-move';
    for (const [offset,value] of [`${i/2+1}.`,moves[i],moves[i+1] ?? '–'].entries()) {
      const cell = document.createElement('span'); cell.textContent = value;
      if (study && study.index > 0 && study.index-1 === i+offset-1 && offset > 0)
        cell.classList.add('current-study-move');
      row.append(cell);
    }
    list.append(row);
  }
  const current = list.querySelector<HTMLElement>('.current-study-move');
  if (current) {
    const row = current.parentElement!;
    if (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop;
  } else if (!study) list.scrollTop = list.scrollHeight;
  else list.scrollTop = 0;
}
function render() {
  const view = puzzle ? puzzle.position : study ? study.positions[study.index] : game.position;
  element('.table').classList.toggle('puzzle-black',!!puzzle && view.turn === 'b');
  element('.clock-panel').classList.toggle('puzzle-mode',!!puzzle);
  const status = study || puzzle ? gameStatus(view,[]) : game.status;
  const over = !study && !puzzle && game.over;
  renderBoard(view,study || puzzle ? [] : game.keys,selected,targets,study || puzzle ? null : game.lastMove,selectSquare);
  for (const color of ['w','b'] as Color[]) {
    const panel = element('#player-' + color);
    const active = view.turn === color && !over;
    panel.classList.toggle('active',active);
    const state = over ? (game.declaredResult ? resultLabel(game.declaredResult) : game.drawn ? 'Unentschieden' :
      status.check ? (view.turn === 'w' ? 'Schwarz gewinnt' : 'Weiß gewinnt') : 'Unentschieden') :
      active ? (status.check ? 'Schach, am Zug' : 'Am Zug') : 'Wartet';
    panel.setAttribute('aria-label', `Spieler ${colorName(color)} · ${state}`);
  }
  element('#resign').hidden = !!study || !!puzzle;
  element('#puzzle-controls').hidden = !puzzle;
  element('.tools').hidden = !!puzzle;
  if (puzzle) {
    const theme = puzzleThemes.find(t => puzzle!.record.themes.includes(t.id));
    element('#puzzle-name').textContent = `${theme?.label ?? 'Schachaufgabe'} · ${puzzle.record.rating} Elo`;
    const feedback = element('#puzzle-feedback');
    feedback.textContent = puzzleMessage;
    feedback.dataset.result = puzzleResult;
    element<HTMLAnchorElement>('#puzzle-source').href = puzzle.record.gameUrl;
  }
  element<HTMLButtonElement>('#computer-hint').disabled = !!hintSearch || !!over || !!puzzle;
  element<HTMLButtonElement>('#resign').disabled = !!over;
  element<HTMLButtonElement>('#draw').disabled = !!study || !!puzzle || over || !!search;
  element<HTMLButtonElement>('#undo').disabled = !!study || !!puzzle || (!game.history.length && !game.drawn);
  element('#study-controls').hidden = !study;
  if (study) {
    element('#study-name').textContent = study.name;
    element('#study-progress').textContent = `${study.index} / ${study.tokens.length} Halbzüge`;
    element<HTMLButtonElement>('#study-prev').disabled = study.index === 0;
    element<HTMLButtonElement>('#study-next').disabled = study.index === study.tokens.length;
  }
  renderHistory(); renderClock();
}
function exitStudy() {
  if (!study) return;
  hintSearch?.abort(); hintSearch = null; clearArrow();
  study = null; game.resumeClock();
  if (computer && !game.over) game.clock.resume(game.position.turn);
  clearSelection(); render(); scheduleComputer();
}
function startStudy(group: string, variant: string) {
  const next = new Study(group,variant);
  cancelEngine(); clearPuzzleTimer(); game.clock.pause(); puzzle = null; study = next; clearSelection(); render();
}
element('#new-game').addEventListener('click', () => {
  const reset = () => { cancelEngine(); clearPuzzleTimer(); computer = null; study = null; puzzle = null; game.reset(); clearSelection(); render(); };
  if (!game.history.length && !game.drawn) { reset(); return; }
  showDialog('Neue Partie?', '<p>Die laufende Partie wird zurückgesetzt.</p>', [
    {label:'Abbrechen',action:()=>{}},{label:'Neue Partie',action:reset,primary:true}
  ]);
});
element('#undo').addEventListener('click', () => {
  cancelEngine();
  game.undo();
  if (computer && !game.over) {
    if (game.position.turn !== computer.human && game.history.length) game.undo();
    game.clock.resume(game.position.turn);
  }
  clearSelection(); render(); scheduleComputer();
});
element('#view-toggle').addEventListener('click', () => {
  tableView = !tableView;
  element('.table').classList.toggle('white-view',!tableView);
  const toggle = element<HTMLButtonElement>('#view-toggle');
  toggle.setAttribute('aria-pressed',String(tableView));
  toggle.querySelector('span')!.textContent = tableView ? 'Ansicht: Beide Seiten' : 'Ansicht: Weiß';
});
element('#draw').addEventListener('click', () => {
  const claim = canClaimDraw(game.position,game.keys);
  if (computer && !claim) {
    showDialog('Remis anbieten','<p>Der Computer prüft das Remisangebot.</p>',[
      {label:'Abbrechen',action:()=>{}},{label:'Remis anbieten',primary:true,action:offerComputerDraw}
    ]);
    return;
  }
  showDialog('Unentschieden', claim ? '<p>Ein regelbedingtes Unentschieden kann beansprucht werden.</p>' : '<p>Einigen sich beide Spieler auf ein Unentschieden?</p>', [
    {label:'Abbrechen',action:()=>{}},
    {label:claim ? 'Remis beanspruchen' : 'Remis vereinbaren',primary:true,action:()=>{cancelEngine();game.agreeDraw();clearSelection();render();}}
  ]);
});
const menuToggle = element<HTMLButtonElement>('#menu-toggle');
const menuItems = element('#menu-items');
function closeMenu() {
  menuItems.hidden = true;
  menuToggle.setAttribute('aria-expanded','false');
}
menuToggle.addEventListener('click', () => {
  menuItems.hidden = !menuItems.hidden;
  menuToggle.setAttribute('aria-expanded',String(!menuItems.hidden));
});
document.addEventListener('click', event => {
  if (!(event.target as Element).closest('.opening-menu')) closeMenu();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
element('#open-openings').addEventListener('click', () => {
  closeMenu();
  showDialog('Eröffnungen', '<label class="opening-label">Eröffnung<select id="opening-group"></select></label><label class="opening-label">Variante<select id="opening-variant"></select></label>', [
    {label:'Abbrechen',action:()=>{}},
    {label:'Üben',primary:true,action:()=> {
      const group = element<HTMLSelectElement>('#opening-group').value;
      const variant = element<HTMLSelectElement>('#opening-variant').value;
      try { startStudy(group,variant); }
      catch (error) {
        showDialog('Eröffnungen','<p id="opening-error" role="alert"></p>',[{label:'Schließen',action:()=>{}}]);
        element('#opening-error').textContent = String(error);
      }
    }}
  ]);
  const group = element<HTMLSelectElement>('#opening-group');
  const variant = element<HTMLSelectElement>('#opening-variant');
  for (const name of Object.keys(openings)) group.add(new Option(name,name));
  const refresh = () => {
    variant.replaceChildren();
    for (const name of Object.keys(openings[group.value])) variant.add(new Option(name,name));
  };
  group.addEventListener('change',refresh); refresh();
});
for (const [selector,direction] of [['#study-prev',-1],['#study-next',1]] as const) {
  element(selector).addEventListener('click', () => {
    hintSearch?.abort(); hintSearch = null; clearArrow();
    study?.step(direction); render();
  });
}
element('#study-exit').addEventListener('click',exitStudy);
setInterval(renderClock,200);
render();


function resultLabel(result: string) {
  return result === '1-0' ? 'Weiß gewinnt' : result === '0-1' ? 'Schwarz gewinnt' : 'Unentschieden';
}
function downloadPgn() {
  const blob = new Blob([exportPgn(game)], {type:'application/x-chess-pgn;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'schachpartie.pgn';
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
element('#pgn-export').addEventListener('click', () => {
  closeMenu();
  showDialog('PGN exportieren','<label class="opening-label">Partie als PGN<textarea id="pgn-output" rows="9" readonly></textarea></label>',[
    {label:'Schließen',action:()=>{}},{label:'Datei herunterladen',primary:true,action:downloadPgn}
  ]);
  element<HTMLTextAreaElement>('#pgn-output').value = exportPgn(game);
});
function importGame(pgn: PgnGame) {
  const next = Study.fromPgn(pgn);
  cancelEngine(); clearPuzzleTimer(); game.clock.pause();
  puzzle = null; study = next;
  clearSelection();
  render();
}
function choosePgn(games: PgnGame[]) {
  if (games.length === 1) { importGame(games[0]); return; }
  showDialog('Partie auswählen','<label class="opening-label">Partie<select id="pgn-games"></select></label>',[
    {label:'Abbrechen',action:()=>{}},{label:'Laden',primary:true,action:()=>{
      importGame(games[Number(element<HTMLSelectElement>('#pgn-games').value)]);
    }}
  ]);
  const select = element<HTMLSelectElement>('#pgn-games');
  games.forEach((g,i) => select.add(new Option(
    `${i+1}. ${g.tags.White ?? '?'} – ${g.tags.Black ?? '?'} (${g.tags.Event ?? 'Partie'})`,String(i))));
}
function importDialog(initial = '', error = '') {
  showDialog('PGN importieren','<label class="opening-label">PGN-Datei<input id="pgn-file" type="file" accept=".pgn,.txt,application/x-chess-pgn,text/plain"></label><label class="opening-label">Oder PGN einfügen<textarea id="pgn-input" rows="7"></textarea></label><p id="pgn-error" role="alert"></p>',[
    {label:'Abbrechen',action:()=>{}},{label:'Prüfen und laden',primary:true,action:()=>{
      const text = element<HTMLTextAreaElement>('#pgn-input').value;
      let games: PgnGame[];
      try { games = parsePgn(text); }
      catch (err) { importDialog(text,err instanceof Error ? err.message : String(err)); return; }
      choosePgn(games);
    }}
  ]);
  element<HTMLTextAreaElement>('#pgn-input').value = initial;
  element('#pgn-error').textContent = error;
  element<HTMLInputElement>('#pgn-file').addEventListener('change', async event => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const input = document.querySelector<HTMLTextAreaElement>('#pgn-input');
      if (input) input.value = text;
    } catch {
      const message = document.querySelector<HTMLElement>('#pgn-error');
      if (message) message.textContent = 'Datei konnte nicht gelesen werden.';
    }
  });
}
element('#pgn-import').addEventListener('click', () => { closeMenu(); importDialog(); });

function offerComputerDraw() {
  if (!computer || game.over || search || game.position.turn !== computer.human) return;
  hintSearch?.abort(); hintSearch = null; clearArrow();
  const controller = new AbortController();
  search = controller; render();
  analyse(game.position,20,1000,controller.signal).then(result => {
    if (controller.signal.aborted) return;
    search = null;
    // The score is from the side to move (the human).
    const accept = result.score && (result.score.type === 'cp' ? result.score.value >= -35 : result.score.value > 0);
    if (accept) game.agreeDraw();
    render();
    showDialog('Remisangebot', accept ? '<p>Stockfish nimmt das Remisangebot an.</p>' : '<p>Stockfish lehnt das Remisangebot ab.</p>',[{label:'Schließen',action:()=>{}}]);
  }).catch(error => {
    if (controller.signal.aborted) return;
    search = null; render(); reportEngineError(error);
  });
}
element('#computer-game').addEventListener('click', () => {
  closeMenu();
  showDialog('Partie vs. Computer',
    '<label class="opening-label">Deine Farbe<select id="computer-color"><option value="w">Weiß</option><option value="b">Schwarz</option></select></label>' +
    '<label class="opening-label">Spielstärke<select id="computer-skill"><option value="0">Anfänger</option><option value="3">Leicht</option><option value="7" selected>Mittel</option><option value="12">Fortgeschritten</option><option value="16">Experte</option><option value="20">Meister</option></select></label>' +
    '<p class="stockfish-credit"><a href="https://stockfishchess.org/" target="_blank" rel="noopener noreferrer">Powered by Stockfish</a></p>',[
    {label:'Abbrechen',action:()=>{}},{label:'Partie starten',primary:true,action:()=>{
      const config: Computer = {
        human: element<HTMLSelectElement>('#computer-color').value as Color,
        skill: Number(element<HTMLSelectElement>('#computer-skill').value)
      };
      const start = () => {
        cancelEngine(); clearPuzzleTimer(); computer = config; study = null; puzzle = null; game.reset(); clearSelection();
        game.clock.resume('w'); render(); scheduleComputer();
      };
      if (game.history.length || game.over || computer) {
        showDialog('Neue Computerpartie?', '<p>Die laufende Partie wird zurückgesetzt.</p>',[
          {label:'Abbrechen',action:()=>{}},{label:'Starten',primary:true,action:start}
        ]);
      } else start();
    }}
  ]);
  if (computer) {
    element<HTMLSelectElement>('#computer-color').value = computer.human;
    element<HTMLSelectElement>('#computer-skill').value = String(computer.skill);
  }
});
element('#computer-hint').addEventListener('click', () => {
  closeMenu();
  if (hintSearch || puzzle || (!study && game.over)) return;
  const position = study ? study.positions[study.index] : game.position;
  const controller = new AbortController();
  clearArrow(); hintSearch = controller; render();
  analyse(position,7,1500,controller.signal).then(result => {
    if (controller.signal.aborted) return;
    hintSearch = null; render();
    if (result.move) showArrow(result.move);
  }).catch(error => {
    if (controller.signal.aborted) return;
    hintSearch = null; render();
    showDialog('Zugvorschlag','<p id="hint-error"></p>',[{label:'Schließen',action:()=>{}}]);
    element('#hint-error').textContent = String(error);
  });
});
element('#resign').addEventListener('click', () => {
  if (game.over || study) return;
  const resigning = computer ? computer.human : game.position.turn;
  const winner = resigning === 'w' ? 'Schwarz' : 'Weiß';
  showDialog('Partie aufgeben?', `<p>${colorName(resigning)} gibt auf. ${winner} gewinnt die Partie.</p>`,[
    {label:'Abbrechen',action:()=>{}},{label:'Aufgeben',primary:true,action:()=>{
      cancelEngine(); game.clock.pause();
      game.declaredResult = resigning === 'w' ? '0-1' : '1-0';
      clearSelection(); render();
    }}
  ]);
});

function clearPuzzleTimer() {
  if (puzzleTimer !== null) clearTimeout(puzzleTimer);
  puzzleTimer = null;
}
function showPuzzle(record: PuzzleRecord) {
  clearPuzzleTimer();
  puzzle = new PuzzleSession(record);
  puzzleMessage = 'Finde den besten Zug für die Seite am Zug.';
  puzzleResult = '';
  clearSelection(); render();
}
function nextPuzzle() {
  if (!puzzleQueue.length) return;
  const previous = puzzle?.record.id;
  const choices = puzzleQueue.filter(p => p.id !== previous);
  const pool = choices.length ? choices : puzzleQueue;
  showPuzzle(pool[Math.floor(Math.random()*pool.length)]);
}
function exitPuzzle() {
  if (!puzzle) return;
  clearPuzzleTimer();
  puzzle = null; puzzleQueue = [];
  clearSelection(); game.resumeClock();
  if (computer && !game.over) game.clock.resume(game.position.turn);
  render(); scheduleComputer();
}
element('#open-puzzles').addEventListener('click', () => {
  closeMenu();
  showDialog('Schachaufgaben',
    '<label class="opening-label">Aufgabentyp<select id="puzzle-theme"></select></label>' +
    '<label class="opening-label">Schwierigkeit<select id="puzzle-band"></select></label>' +
    '<p id="puzzle-count"></p>' +
    '<p class="stockfish-credit">Aufgaben von <a href="https://lichess.org/training" target="_blank" rel="noopener noreferrer">Lichess</a> · CC0</p>',[
    {label:'Abbrechen',action:()=>{}},
    {label:'Üben',primary:true,action:()=>{
      const theme = element<HTMLSelectElement>('#puzzle-theme').value;
      const band = element<HTMLSelectElement>('#puzzle-band').value;
      const matches = matchingPuzzles(theme,band);
      if (!matches.length) return;
      cancelEngine(); game.clock.pause(); study = null;
      puzzleQueue = matches; nextPuzzle();
    }}
  ]);
  const theme = element<HTMLSelectElement>('#puzzle-theme');
  const band = element<HTMLSelectElement>('#puzzle-band');
  theme.add(new Option('Alle Mattaufgaben','all'));
  for (const t of puzzleThemes) theme.add(new Option(t.label,t.id));
  for (const b of ratingBands) band.add(new Option(b.label,b.id));
  const refresh = () => {
    const count = matchingPuzzles(theme.value,band.value).length;
    element('#puzzle-count').textContent = `${count} Aufgaben verfügbar`;
    element<HTMLButtonElement>('#dialog-actions .primary').disabled = count === 0;
  };
  theme.addEventListener('change',refresh); band.addEventListener('change',refresh); refresh();
});
element('#puzzle-retry').addEventListener('click', () => { if (puzzle) showPuzzle(puzzle.record); });
element('#puzzle-next').addEventListener('click', nextPuzzle);
element('#puzzle-exit').addEventListener('click', exitPuzzle);
