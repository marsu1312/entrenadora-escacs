"""Tria problemes de la mostra CC0 de Lichess: python3 -I scripts/gen-problemes.py mostra.ndjson.bz2 src/problemes.json"""
import bz2, json, random, sys, collections
T = ['fork','pin','skewer','discoveredAttack','doubleCheck','hangingPiece','trappedPiece','deflection','attraction','defensiveMove','quietMove','sacrifice','backRankMate','mateIn1','mateIn2','mateIn3','promotion','advancedPawn','pawnEndgame','rookEndgame','queenEndgame','bishopEndgame','knightEndgame','endgame','opening','middlegame']
rows = []
with bz2.open(sys.argv[1], 'rt') as f:
    for l in f:
        p = json.loads(l)['puzzle']; r = int(p['Rating']); mv = p['Moves'].split()
        if not 500 <= r < 2300 or int(p['RatingDeviation']) > 95 or int(p['Popularity']) < 85 or int(p['NbPlays']) < 200 or len(mv) > 8: continue
        th = [T.index(t) for t in p['Themes'].split() if t in T]
        if th: rows.append([p['PuzzleId'], p['FEN'], ' '.join(mv), r, th])
random.Random(1).shuffle(rows); by = collections.defaultdict(list)
for x in rows: by[x[3] // 100].append(x)
out = []
for b in sorted(by):
    n = collections.Counter(); pick = []; pool = by[b]
    while pool and len(pick) < 170:  # a cada nivell, primer els temes menys representats
        x = min(pool[:60], key=lambda x: sum(n[t] for t in x[4][:3]) / len(x[4][:3]) + (3 if len(x[2].split()) < 4 else 0)); pool.remove(x); pick.append(x); n.update(x[4])
    print(b * 100, len(pick), 'de', len(pick) + len(pool)); out += pick
json.dump({'temes': T, 'llista': out}, open(sys.argv[2], 'w'), separators=(',', ':')); print(len(out), collections.Counter(T[t] for x in out for t in x[4]))
