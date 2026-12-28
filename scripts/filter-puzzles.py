#!/usr/bin/env python3
"""Select 1,000 CC0 Lichess puzzles from the decompressed CSV on stdin."""
import csv
import heapq
import json
import sys
from pathlib import Path

themes = ("mateIn1", "mateIn2", "mateIn3")
# Keep the most popular entries per theme and rating band.
bins = {(theme, band): [] for theme in themes for band in range(3)}
for row in csv.DictReader(sys.stdin):
    tags = row["Themes"].split()
    try:
        rating = int(row["Rating"])
        popularity = int(row["Popularity"])
        plays = int(row["NbPlays"])
    except (ValueError, KeyError):
        continue
    matched = [theme for theme in themes if theme in tags]
    if len(matched) != 1 or not 600 <= rating <= 1800:
        continue
    moves = row["Moves"].split()
    if len(moves) < 2:
        continue
    band = min(2, (rating-600)//400)
    item = (popularity, plays, row["PuzzleId"], row)
    heap = bins[matched[0], band]
    if len(heap) < 120:
        heapq.heappush(heap, item)
    elif item[:3] > heap[0][:3]:
        heapq.heapreplace(heap, item)

selected = []
for i, theme in enumerate(themes):
    for band in range(3):
        count = 111 + (1 if i == 0 and band == 0 else 0)
        for _, _, _, row in sorted(bins[theme, band], reverse=True)[:count]:
            moves = row["Moves"].split()
            selected.append(dict(id=row["PuzzleId"], fen=row["FEN"], setupMove=moves[0],
                                 moves=moves[1:], rating=int(row["Rating"]),
                                 themes=row["Themes"].split(), gameUrl=row["GameUrl"]))
assert len(selected) == 1000, len(selected)
selected.sort(key=lambda p: (p["rating"], p["id"]))
root = Path(__file__).resolve().parent.parent
(root / "puzzles.json").write_text(json.dumps(selected, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
print(f"{len(selected)} Aufgaben gespeichert.", file=sys.stderr)
