# Entrenadora d'escacs

App web en català que analitza les teves partides acabades de Chess.com amb Stockfish i en fa exercicis, un diagnòstic i un pla diari. No té servidor: les dades es desen al navegador.

- `npm install`
- `npm run dev`: obre-la en local
- `npm test`: tests
- `npm run build`: genera `dist/index.html`, un sol fitxer que es pot obrir directament o publicar a GitHub Pages
- `npm run mostra`: torna a generar les partides d'exemple (uns 4 minuts)

**Límits:** els noms de les obertures són en anglès, com a Chess.com. Les explicacions surten de les variants del motor i del recompte de material.

Llicència GPL-3.0, la mateixa de Stockfish i Chessground.
