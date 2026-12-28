import { puzzles } from './puzzles-data.js';
import type { PuzzleRecord } from './puzzles.js';

export const puzzleThemes = [
  {id:'mateIn1', label:'Matt in 1'},
  {id:'mateIn2', label:'Matt in 2'},
  {id:'mateIn3', label:'Matt in 3'}
];
export const ratingBands = [
  {id:'all', label:'Alle Stufen', min:600, max:1800},
  {id:'easy', label:'leicht', min:600, max:999},
  {id:'medium', label:'mittel', min:1000, max:1399},
  {id:'hard', label:'schwer', min:1400, max:1800}
];

export function matchingPuzzles(theme: string, band: string): PuzzleRecord[] {
  const range = ratingBands.find(b => b.id === band) ?? ratingBands[0];
  return puzzles.filter(p => (theme === 'all' || p.themes.includes(theme)) &&
    p.rating >= range.min && p.rating <= range.max);
}
