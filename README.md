# Entrenadora d'escacs

App web en català que analitza les teves partides acabades de Chess.com amb Stockfish i en fa exercicis de diverses jugades, un diagnòstic, un pla diari i un resum setmanal. També té problemes públics, un entrenador d'obertures, finals bàsics i partides contra el motor. Funciona sense connexió. No té servidor: les dades es desen al navegador.

- `npm install`
- `npm run dev`: obre-la en local
- `npm test`: tests
- `npm run build`: genera `dist/index.html`, un sol fitxer que es pot obrir directament o publicar a GitHub Pages
- `npm run mostra`: torna a generar les partides d'exemple (uns 4 minuts)
- `python3 -I scripts/gen-problemes.py mostra.ndjson.bz2 src/problemes.json`: torna a triar els problemes
- `node scripts/comprova-finals.ts`: comprova el resultat dels finals

Els problemes surten de la base pública de Lichess (CC0), a través de la [mostra de mcognetta](https://github.com/mcognetta/lichess-combined-puzzle-game-db).

A les partides analitzades, `src/comenta.ts` destaca les jugades bones i els errors del rival, i explica qualsevol jugada a petició.

**Lliçons d'obertures:** el contingut és a `src/cursos.ts`. `node scripts/comprova-cursos.ts` comprova amb el motor que cap lliçó ensenyi una jugada dolenta.

**Límits:** els noms de les obertures són en anglès, com a Chess.com. Les explicacions surten de les variants del motor i del recompte de material.

Llicència GPL-3.0, la mateixa de Stockfish i Chessground.
