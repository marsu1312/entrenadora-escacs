import type { Color } from './types.ts';
/** pos: posició FEN o jugades des del començament. marks: fletxes ("e2e4") o caselles. */
export interface Fitxa { t: string; x: string; pos: string; marks?: string[]; side?: Color }
export interface Prova { q: string; pos: string; ok?: string[]; opts?: string[]; good?: number; why: string; marks?: string[]; side?: Color }
/** temes: problemes per practicar-ho. final: posició de la secció de finals. joc: posició per jugar contra el motor. */
export interface Llico { id: string; name: string; tag: string; fitxes: Fitxa[]; proves: Prova[]; sum: string; temes?: string[]; final?: string; joc?: { fen: string; side: Color; goal: 'guanyar' | 'taules' } }
export interface Bloc { name: string; x: string; l: Llico[] }

const ITALIANA = 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', GREC = 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 Nf3 Bb4 Bd3 O-O', DRAC = 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O';
export const ESCOLA: Bloc[] = [
{ name: 'Les bases', x: 'El que decideix més partides: no regalar res i saber què mirar.', l: [
  { id: 'valor', name: 'Quant valen les peces', tag: 'Saber quan un canvi et convé',
    fitxes: [
      { t: 'Els punts', x: 'Peó 1, cavall 3, alfil 3, torre 5 i dama 9. No són una regla exacta, però et diuen si un canvi és bo: donar una torre per un cavall és perdre’n dos.', pos: '', marks: ['a1', 'b1', 'c1', 'd1'] },
      { t: 'Compta atacants i defensors', x: 'Al peó de e5 l’ataca una peça, el cavall, i el defensen dues, el cavall negre i la torre. Si el captures, perds un cavall per un peó.', pos: '4r1k1/5ppp/2n5/4p3/8/5N2/5PPP/3R2K1 w - - 0 1', marks: ['f3e5'] },
    ],
    proves: [
      { q: 'Ara al peó de e5 l’ataquen dues peces i el defensa una. Guanya’l.', pos: '3r2k1/5ppp/2n5/4p3/8/5N1P/5PP1/4R1K1 w - - 0 1', ok: ['Nxe5'], why: 'Cxe5 Cxe5 Txe5: has donat un cavall i has guanyat un cavall i un peó.', marks: ['e1e5'] },
      { q: 'La torre pot capturar el cavall de c6, que està defensat pel peó de b7. Ho fas?', pos: '3r2k1/pp3ppp/2n5/8/8/8/PP3PPP/2R3K1 w - - 0 1', opts: ['Sí, són 3 punts', 'No, donaria 5 punts per 3'], good: 1, why: 'El peó recaptura i et quedes amb dos punts menys.', marks: ['c1c6', 'b7c6'] },
    ], sum: 'Abans de capturar, compta què dones i què reps quan s’acaben totes les captures.', temes: ['hangingPiece'] },
  { id: 'penjades', name: 'Peces sense defensa', tag: 'Veure les teves i les del rival',
    fitxes: [
      { t: 'Una peça sola és un objectiu', x: 'El cavall de h5 no el defensa ningú. Una peça així es pot capturar gratis o atacar amb guany de temps.', pos: '6k1/5pp1/7p/7n/8/8/4QPPP/6K1 w - - 0 1', marks: ['e2h5'] },
      { t: 'Moure també desprotegeix', x: 'Cada jugada té dues cares: el que ataques i el que deixes de defensar. Si la torre de d1 marxa de la fila, l’alfil de b1 es queda sol davant la torre negra.', pos: '1r4k1/5ppp/8/8/8/7P/5PP1/1B1R2K1 w - - 0 1', marks: ['d1b1', 'b8b1'] },
    ],
    proves: [
      { q: 'Una peça negra no té cap defensa. Captura-la.', pos: 'r5k1/ppp2ppp/5n2/8/1b6/1Q6/PPP2PPP/3R2K1 w - - 0 1', ok: ['Qxb4'], why: 'L’alfil de b4 estava sol.', marks: ['b4'] },
      { q: 'El negre acaba de jugar el peó a c5. Què amenaça?', pos: 'r1b2rk1/pp3ppp/4pn2/2p5/3N4/4B3/PPP2PPP/R4RK1 w - - 0 1', opts: ['Capturar el cavall de d4', 'Fer escac', 'Res, només avança'], good: 0, why: 'Un peó que ataca una peça sempre és una amenaça, encara que la peça estigui defensada.', marks: ['c5d4'] },
    ], sum: 'Després de cada jugada del rival, pregunta’t què ataca ara i què ha deixat sense defensa.', temes: ['hangingPiece', 'trappedPiece'] },
  { id: 'objectius', name: 'Els tres objectius de l’obertura', tag: 'Val per a qualsevol obertura',
    fitxes: [
      { t: 'Centre, peces i rei', x: 'Ocupa o controla el centre, treu cavalls i alfils, i enroca. El blanc ho fa tot alhora: peó a e4, dues peces fora i ja pot enrocar.', pos: 'e4 e5 Nf3 Nc6 Bc4 Bc5', marks: ['e4', 'c4', 'f3', 'e1g1'] },
      { t: 'La dama, amb calma', x: 'Si la dama surt massa aviat, el rival es desenvolupa atacant-la. Aquí el negre ja ha tret dos cavalls i el blanc només ha mogut la dama i un alfil.', pos: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6', marks: ['f3', 'f6', 'c6'] },
    ],
    proves: [
      { q: 'El blanc ha tret la dama i ataca e5. Defensa’l traient una peça.', pos: 'e4 e5 Qh5', side: 'black', ok: ['Nc6'], why: 'Defenses i desenvolupes alhora. És el que busques a cada jugada de l’obertura.', marks: ['c6e5'] },
      { q: 'Quina jugada encaixa millor amb els tres objectius?', pos: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6', opts: ['Avançar el peó de h', 'Enrocar', 'Tornar a moure l’alfil'], good: 1, why: 'El rei queda segur i la torre entra en joc.', marks: ['e1g1'] },
    ], sum: 'Centre, peces fora i rei segur. Fins que no ho tinguis, no comencis cap atac.', temes: ['opening'] },
  { id: 'metode', name: 'Què mirar abans de moure', tag: 'Tres preguntes a cada jugada',
    fitxes: [
      { t: '1. Què vol el rival?', x: 'El cavall ha anat a g5. No és una visita: el cavall i l’alfil apunten tots dos a f7.', pos: ITALIANA, marks: ['g5f7', 'c4f7'], side: 'black' },
      { t: '2. Tinc escacs, captures o amenaces?', x: 'Són les jugades que obliguen el rival. Mira-les sempre primer, encara que semblin estranyes.', pos: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', marks: ['d1d8'] },
      { t: '3. I si jugo això, què em fan?', x: 'Abans de deixar anar la peça, busca la millor resposta del rival. És la pregunta que estalvia més derrotes.', pos: '3r2k1/5ppp/8/1p6/8/8/5PPP/1R4K1 w - - 0 1', marks: ['b1b5'] },
    ],
    proves: [
      { q: 'Primera pregunta: el blanc ataca f7 dues vegades. Tanca-li el pas a l’alfil.', pos: ITALIANA, side: 'black', ok: ['d5'], why: 'El peó talla la diagonal de l’alfil i obre el teu joc.', marks: ['c4d5'] },
      { q: 'Tercera pregunta: pots capturar el peó de b5?', pos: '3r2k1/5ppp/8/1p6/8/8/5PPP/1R4K1 w - - 0 1', opts: ['Sí, és gratis', 'No, em fan mat'], good: 1, why: 'La torre deixa la primera fila i Td1 és mat. Abans calia obrir una sortida al rei, per exemple amb h3.', marks: ['d8d1'] },
    ], sum: 'Què vol? Què puc forçar? Què em faran?', temes: ['defensiveMove'] },
] },
{ name: 'Tàctica', x: 'Combinacions curtes per guanyar material o fer mat.', l: [
  { id: 'doble', name: 'L’atac doble', tag: 'Una jugada, dues amenaces',
    fitxes: [
      { t: 'La forquilla', x: 'El cavall captura a c7 amb escac i ataca també la torre. El rival només en pot salvar un, i ha de ser el rei.', pos: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/6K1 w - - 0 1', marks: ['d5c7', 'c7e8', 'c7a8'] },
      { t: 'La dama, la reina dels atacs dobles', x: 'Un escac que alhora ataca una peça sense defensa la guanya. Per això les peces soles són perilloses.', pos: '6k1/5pp1/7p/8/7n/8/5PPP/3Q2K1 w - - 0 1', marks: ['d1d8', 'd8g8', 'd8h4'] },
    ],
    proves: [
      { q: 'Un peó també pot fer forquilla. Ataca dues peces alhora.', pos: '4k3/pp4pp/8/2n1n3/8/7P/PP1P1PP1/R5K1 w - - 0 1', ok: ['d4'], why: 'El peó ataca els dos cavalls. En guanyes un.', marks: ['d4c5', 'd4e5'] },
      { q: 'Busca l’escac de cavall que guanya la dama.', pos: '6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1', ok: ['Ne7+'], why: 'Escac al rei i atac a la dama.', marks: ['e7g8', 'e7c6'] },
    ], sum: 'Busca escacs i captures que ataquin una segona cosa.', temes: ['fork'] },
  { id: 'clavada', name: 'La clavada', tag: 'Una peça que no es pot moure',
    fitxes: [
      { t: 'Clavada al rei', x: 'El cavall de e6 no es pot moure: deixaria el rei en escac. Una peça clavada està quieta, i per tant la pots tornar a atacar.', pos: '4k3/5p2/4n3/8/3P4/8/5PPP/4R1K1 w - - 0 1', marks: ['e1e8', 'e6'] },
      { t: 'Clavada a la dama', x: 'Aquí el cavall sí que es pot moure, però el blanc hi perdria la dama. És una clavada més feble: a vegades es pot trencar.', pos: 'e4 e5 Nf3 d6 d4 Bg4', marks: ['g4d1', 'f3'] },
    ],
    proves: [
      { q: 'El cavall està clavat. Ataca’l amb la peça més barata.', pos: '4k3/5p2/4n3/8/3P4/8/5PPP/4R1K1 w - - 0 1', ok: ['d5'], why: 'El cavall no pot fugir i cau.', marks: ['d5e6', 'e1e8'] },
      { q: 'Fes tu la clavada.', pos: '4k3/pp3ppp/8/4q3/8/8/PP3PPP/3R1K2 w - - 0 1', ok: ['Re1'], why: 'La dama no pot sortir de la columna perquè té el rei darrere. Donaràs la torre per la dama.', marks: ['e1e8'] },
      { q: 'Una peça clavada tampoc no defensa. Aprofita-ho.', pos: '6k1/2q2pp1/6n1/7p/8/1B1Q3P/5PP1/6K1 w - - 0 1', ok: ['Qxg6'], why: 'El peó de f7 no pot capturar perquè l’alfil de b3 el clava al rei.', marks: ['b3g8', 'g6'] },
    ], sum: 'Quan una peça està clavada, suma-hi atacants i no comptis amb ella com a defensora.', temes: ['pin'] },
  { id: 'descobert', name: 'Enfilada i atac descobert', tag: 'Dues peces a la mateixa línia',
    fitxes: [
      { t: 'L’enfilada', x: 'És la clavada al revés: la peça valuosa va davant. El rei s’ha d’apartar i caurà la dama que té al darrere.', pos: '3q4/8/8/8/3k4/8/5PPP/1R4K1 w - - 0 1', marks: ['b1d1', 'd1d8'] },
      { t: 'L’atac descobert', x: 'Mous el cavall i la torre queda fent escac. Com que el rival s’ha d’ocupar de l’escac, el cavall pot anar on vulgui: aquí, a atacar la dama.', pos: '1q2k3/8/8/4N3/8/8/5PPP/4R1K1 w - - 0 1', marks: ['e5c6', 'c6b8', 'e1e8'] },
    ],
    proves: [
      { q: 'El rei i la torre són a la mateixa diagonal. Fes l’enfilada.', pos: '6r1/8/8/3k4/8/8/2B2PPP/6K1 w - - 0 1', ok: ['Bb3+'], why: 'El rei s’aparta i captures la torre.', marks: ['b3g8'] },
      { q: 'Aparta l’alfil de manera que el rival no tingui temps de salvar la dama.', pos: '3qk3/pp3ppp/8/8/8/3B4/PP3PPP/3R2K1 w - - 0 1', ok: ['Bb5+'], why: 'L’alfil fa escac i, alhora, la torre ataca la dama.', marks: ['b5e8', 'd1d8'] },
    ], sum: 'Mira què hi ha darrere de cada peça, a les columnes, files i diagonals.', temes: ['skewer', 'discoveredAttack', 'doubleCheck'] },
  { id: 'defensor', name: 'Treure el defensor', tag: 'Atacar qui aguanta la posició',
    fitxes: [
      { t: 'Captura el que defensa', x: 'L’alfil de d6 només el defensa el cavall de f5. Elimina el cavall i l’alfil cau.', pos: '6k1/5p2/3b2pp/5n2/4B3/7P/5PP1/3R2K1 w - - 0 1', marks: ['e4f5', 'd1d6'] },
      { t: 'La peça amb massa feina', x: 'La torre de d8 defensa l’alfil i també la vuitena fila. No pot fer les dues coses: si captures a d5 i ella recaptura, Te8 és mat.', pos: '3r2k1/5ppp/8/3b4/8/8/5PPP/3RR1K1 w - - 0 1', marks: ['d1d5', 'e1e8'] },
    ],
    proves: [
      { q: 'L’alfil de d5 té un sol defensor. Què fas?', pos: '6k1/5pp1/5n1p/3b2B1/8/7P/5PP1/3R2K1 w - - 0 1', ok: ['Bxf6'], why: 'Després de gxf6, Txd5 guanya una peça.', marks: ['d1d5'] },
      { q: 'La torre de c8 té massa feina. Aprofita-ho.', pos: '2r3k1/5ppp/8/2n5/8/8/5PPP/2R1R1K1 w - - 0 1', ok: ['Rxc5'], why: 'Si la torre recaptura, Te8 és mat.', marks: ['e1e8'] },
    ], sum: 'Si una peça està defensada, pregunta’t si pots treure, desviar o sobrecarregar qui la defensa.', temes: ['deflection', 'attraction'] },
  { id: 'mats', name: 'Els mats que més surten', tag: 'Reconèixer-los d’un cop d’ull',
    fitxes: [
      { t: 'El mat del passadís', x: 'Els tres peons que protegeixen el rei també el tanquen. Una torre a la vuitena fila fa mat.', pos: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', marks: ['d1d8', 'f7', 'g7', 'h7'] },
      { t: 'La dama amb suport', x: 'La dama s’enganxa al rei i una altra peça la defensa. És el mat més freqüent de tots: el suport pot ser el rei, un alfil, un cavall o un peó.', pos: '7k/5K2/8/8/8/8/6Q1/8 w - - 0 1', marks: ['g2g7', 'f7g7'] },
    ],
    proves: [
      { q: 'La dama té el suport de l’alfil. Fes mat.', pos: '5rk1/5ppp/8/7Q/8/3B4/5PPP/6K1 w - - 0 1', ok: ['Qxh7#'], why: 'L’alfil defensa la dama i la torre tapa la fugida.', marks: ['d3h7'] },
      { q: 'El rei està tancat per les seves pròpies peces. Quin cavall fa mat?', pos: '6rk/6pp/8/6N1/8/8/5PPP/6K1 w - - 0 1', ok: ['Nf7#'], why: 'És el mat de l’ofegat: el rei no té cap casella i el cavall no es pot tapar.', marks: ['f7h8'] },
    ], sum: 'Mira quines caselles té el rei per fugir. Si no en té cap, busca l’escac.', temes: ['mateIn1', 'backRankMate', 'mateIn2'] },
  { id: 'calcular', name: 'Com calcular', tag: 'Pensar línies sense perdre’t',
    fitxes: [
      { t: 'Escacs, captures, amenaces', x: 'En aquest ordre. Com més obligat està el rival, menys respostes has de calcular i més lluny pots arribar.', pos: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', marks: ['c4f7', 'f3e5'] },
      { t: 'Atura’t quan tot estigui quiet', x: 'No paris a mitja captura. Segueix fins que no hi hagi més escacs ni captures, i compta el material allà. Aquí sembla que el blanc perd la dama, però ve mat.', pos: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7', marks: ['c3d5'] },
    ],
    proves: [
      { q: 'El cavall de f3 sembla clavat. Ho està de debò?', pos: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', ok: ['Nxe5'], why: 'Si el negre captura la dama, Axf7+ Re7 i Cd5 és mat. I si captura el cavall, Dxg4.', marks: ['c4f7', 'c3d5', 'd1g4'] },
      { q: 'I ara, acaba-ho.', pos: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7', ok: ['Nd5#'], why: 'Tres peces lleugeres fan mat, encara que el rival tingui una dama de més.', marks: ['d5e7', 'e5', 'f7'] },
    ], sum: 'Primer el que obliga, i calcula fins que la posició es calmi.', temes: ['sacrifice', 'mateIn3', 'mateIn2'] },
] },
{ name: 'Estratègia', x: 'Què fer quan no hi ha cap combinació.', l: [
  { id: 'pitjor', name: 'Millora la pitjor peça', tag: 'El pla quan no en tens cap',
    fitxes: [
      { t: 'Quina peça no fa res?', x: 'Quan no saps què jugar, busca la teva peça més passiva i porta-la a un lloc millor. Aquí és l’alfil de c8, tancat pels seus propis peons.', pos: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', marks: ['c8', 'd7', 'e6'], side: 'black' },
      { t: 'El cavall vol el centre', x: 'Des del centre, un cavall controla vuit caselles; des d’una cantonada, només dues.', pos: '6k1/5ppp/8/8/3N4/8/5PPP/N5K1 w - - 0 1', marks: ['d4', 'a1'] },
    ],
    proves: [
      { q: 'On aniria millor el cavall de a3?', pos: 'r4rk1/pp3ppp/2p1p3/8/3P4/N3P3/PP3PPP/R4RK1 w - - 0 1', opts: ['A c4, i després a e5 o d6', 'A b1', 'Ja està bé on és'], good: 0, why: 'De la vora al centre: a e5 i d6 molesta i és difícil de fer fora.', marks: ['a3c4', 'c4e5', 'c4d6'] },
      { q: 'I aquí, quina és la pitjor peça del negre?', pos: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3', side: 'black', opts: ['El cavall de c6', 'L’alfil de c8', 'La dama'], good: 1, why: 'El peó de e6 li tanca la sortida. És el problema típic de la francesa.', marks: ['c8', 'e6'] },
    ], sum: 'Sense tàctica a la vista, millora la peça que menys treballa.' },
  { id: 'forts', name: 'Caselles fortes', tag: 'Un lloc d’on no et poden fer fora',
    fitxes: [
      { t: 'El forat de d5', x: 'El negre ja no té peons a les columnes c i e que puguin controlar d5. Una peça blanca hi viurà tranquil·la.', pos: 'r4rk1/pp3ppp/3p1n2/4p3/4P3/2N5/PP3PPP/R4RK1 w - - 0 1', marks: ['d5', 'c3d5'] },
      { t: 'Compte amb els teus peons', x: 'Els peons no tornen enrere. Cada avanç guanya espai, però deixa caselles que ja no podràs defensar mai més.', pos: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5 Nb5 d6', marks: ['d5', 'e5'], side: 'black' },
    ],
    proves: [
      { q: 'Quina casella no pot defensar cap peó negre?', pos: 'r4rk1/pp3ppp/3p1n2/4p3/4P3/2N5/PP3PPP/R4RK1 w - - 0 1', opts: ['c6', 'd5', 'e6'], good: 1, why: 'Per defensar d5 caldria un peó a c6 o a e6, i les dues columnes són buides.', marks: ['d5'] },
      { q: 'El cavall negre és l’únic que vigila d5. Quina idea és bona?', pos: 'r4rk1/pp3ppp/3p1n1b/4p1B1/4P3/2N5/PP3PPP/R4RK1 w - - 0 1', opts: ['Canviar l’alfil pel cavall', 'Retirar l’alfil a c1', 'Avançar el peó de g'], good: 0, why: 'Sense el cavall de f6, d5 és tota teva.', marks: ['g5f6', 'c3d5'] },
    ], sum: 'Busca forats al camp rival, posa-hi un cavall i canvia les peces que els vigilen.' },
  { id: 'peons', name: 'Peons: febles i forts', tag: 'Passat, aïllat i doblat',
    fitxes: [
      { t: 'El peó passat', x: 'Cap peó negre pot aturar el de d5, ni de cara ni des del costat. Com menys peces queden, més val.', pos: '6k1/p4ppp/8/3P4/8/1P6/5PPP/6K1 w - - 0 1', marks: ['d5d6', 'd6d7', 'd7d8'] },
      { t: 'El peó aïllat', x: 'El de d5 no té peons al costat. L’han de defensar les peces, i la casella de davant, d4, és ideal per a un cavall blanc.', pos: 'r4rk1/pp3ppp/2n2n2/3p4/8/2N1PN2/PP3PPP/R4RK1 w - - 0 1', marks: ['d5', 'd4', 'f3d4'] },
      { t: 'Els peons doblats', x: 'Dos peons a la mateixa columna no es defensen entre ells. A canvi, solen obrir una columna per a les torres.', pos: 'r4rk1/p1p2ppp/2p5/8/8/8/PPP2PPP/R4RK1 w - - 0 1', marks: ['c6', 'c7'] },
    ],
    proves: [
      { q: 'Quin peó blanc és passat?', pos: '6k1/p4ppp/8/3P4/8/1P6/5PPP/6K1 w - - 0 1', opts: ['El de b3', 'El de d5', 'El de g2'], good: 1, why: 'Al de b3 encara el pot aturar el peó de a7.', marks: ['d5'] },
      { q: 'El rei negre és lluny. Guanya la partida.', pos: '6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1', ok: ['b6'], why: 'El rei no arriba a temps i el peó corona.', marks: ['b6b7', 'b7b8'] },
    ], sum: 'Ataca els peons sense companys i empeny els que no té qui aturar.', temes: ['advancedPawn', 'promotion'] },
  { id: 'columnes', name: 'Torres i columnes obertes', tag: 'Donar feina a les torres',
    fitxes: [
      { t: 'La columna oberta', x: 'La columna d no té peons. La primera torre que s’hi posa la controla i pot entrar al camp rival.', pos: 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/R4RK1 w - - 0 1', marks: ['a1d1', 'd1d7'] },
      { t: 'La setena fila', x: 'És on el rival encara té peons per defensar. Una torre a la setena els ataca de costat i tanca el rei.', pos: '5rk1/pp1R1ppp/8/8/8/8/PP3PPP/6K1 w - - 0 1', marks: ['d7b7', 'd7f7'] },
    ],
    proves: [
      { q: 'La columna d és teva. Entra-hi.', pos: '2r2rk1/pp3ppp/4p3/8/8/4P3/PP3PPP/3R1RK1 w - - 0 1', ok: ['Rd7'], why: 'La torre ataca b7 des de la setena fila.', marks: ['d7b7'] },
      { q: 'Quina columna has d’ocupar?', pos: 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/R4RK1 w - - 0 1', opts: ['La columna b', 'La columna h', 'La columna d'], good: 2, why: 'És oberta i porta directament a la setena fila. La columna e també és oberta: tens dues torres per a dues columnes.', marks: ['a1d1', 'f1e1'] },
    ], sum: 'Les torres volen columnes sense peons i, si poden, la setena fila.', temes: ['rookEndgame'] },
  { id: 'alfils', name: 'Alfil bo i alfil dolent', tag: 'Peons i caselles del mateix color',
    fitxes: [
      { t: 'L’alfil tancat', x: 'L’alfil negre va per caselles clares, i els seus peons també hi són. No pot atacar res i el tapen els seus.', pos: '6k1/5ppp/p1b1p3/1p1pP3/3P4/P2N4/1P3PPP/6K1 w - - 0 1', marks: ['c6', 'd5', 'e6', 'b5'] },
      { t: 'Alfil o cavall?', x: 'Amb posicions obertes i peons a les dues bandes, l’alfil arriba lluny. Amb el centre tancat, el cavall salta per sobre i sol ser millor.', pos: '6k1/5ppp/p1b1p3/1p1pP3/3P4/P2N4/1P3PPP/6K1 w - - 0 1', marks: ['d3c5', 'd3b4'] },
    ],
    proves: [
      { q: 'Et queda un alfil de caselles fosques. On et convenen els teus peons?', pos: '6k1/5ppp/8/8/8/2B5/PP3PPP/6K1 w - - 0 1', opts: ['A caselles fosques', 'A caselles clares', 'És igual'], good: 1, why: 'Així no el tapen, i entre peons i alfil controles els dos colors.', marks: ['c3g7'] },
      { q: 'El negre té l’alfil dolent. Quin canvi li convindria?', pos: '6k1/5ppp/p1b1p3/1p1pP3/3P4/P2N4/1P3PPP/6K1 w - - 0 1', side: 'black', opts: ['Canviar l’alfil pel cavall', 'Conservar l’alfil', 'Posar més peons a caselles clares'], good: 0, why: 'Donaria una peça passiva per una d’activa. Per això el blanc no hauria d’acceptar aquest canvi.', marks: ['c6', 'd3'] },
    ], sum: 'Posa els peons al color contrari del teu alfil i canvia les peces dolentes.' },
] },
{ name: 'Atac i defensa', x: 'Quan i com anar a buscar el rei.', l: [
  { id: 'h7', name: 'El sacrifici a h7', tag: 'L’atac clàssic al rei enrocat',
    fitxes: [
      { t: 'Què cal per atacar', x: 'Alfil que apunta a h7, cavall que pot arribar a g5, dama que pot arribar a h5, i cap cavall negre a f6 que ho defensi. Aquí hi és tot.', pos: GREC, marks: ['d3h7', 'f3g5', 'd1h5'] },
      { t: 'Més atacants que defensors', x: 'Un atac no surt perquè sí. Compta quantes peces teves hi arriben i quantes en té el rival a prop del rei. El cavall de d7 i les peces del flanc de dama arriben tard.', pos: GREC, marks: ['d7', 'c8', 'a8', 'b8'] },
    ],
    proves: [
      { q: 'Tot està a punt. Comença l’atac.', pos: GREC, ok: ['Bxh7+'], why: 'Obres el refugi del rei. Si captura, hi arriben el cavall i la dama amb guany de temps.', marks: ['f3g5', 'd1h5'] },
      { q: 'El rei ha capturat. Porta la segona peça.', pos: GREC + ' Bxh7+ Kxh7', ok: ['Ng5+'], why: 'Escac, i obres el camí de la dama cap a h5.', marks: ['d1h5'] },
      { q: 'I la tercera.', pos: GREC + ' Bxh7+ Kxh7 Ng5+ Kg8', ok: ['Qh5'], why: 'Amenaces mat a h7.', marks: ['h5h7'] },
    ], sum: 'Alfil, cavall i dama contra un rei sense defensors: aleshores el sacrifici val la pena.', temes: ['sacrifice', 'attraction'] },
  { id: 'centre', name: 'El rei al centre', tag: 'Castigar qui no enroca',
    fitxes: [
      { t: 'Obre línies', x: 'Si el rei rival encara és al mig, obre columnes i diagonals, encara que costi un peó. Cada línia oberta apunta cap a ell.', pos: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7', marks: ['d1f3', 'c4d5'] },
      { t: 'Totes les peces, de seguida', x: 'En aquesta partida famosa de Morphy, el blanc té totes les peces en joc i el negre, l’alfil i la torre de rei encara a casa.', pos: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O', marks: ['d1d7', 'b5d7', 'f8', 'h8'] },
    ],
    proves: [
      { q: 'El rei negre és a camp obert. Fes escac i ataca d5 una altra vegada.', pos: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7', ok: ['Qf3+'], why: 'La dama fa escac i s’afegeix a l’atac contra el cavall. El rei haurà de sortir a e6 per defensar-lo.', marks: ['f3d5', 'c4d5'] },
      { q: 'Morphy acaba la partida amb un sacrifici de dama. Troba’l.', pos: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7', ok: ['Qb8+'], why: 'El cavall ha de capturar i Td8 és mat. Totes les peces blanques han treballat.', marks: ['d1d8'] },
    ], sum: 'Contra un rei al centre, el temps val més que els peons: obre línies i porta-hi totes les peces.', temes: ['middlegame', 'sacrifice'] },
  { id: 'oposats', name: 'Enrocs a bandes diferents', tag: 'Una cursa de peons',
    fitxes: [
      { t: 'Qui arriba primer?', x: 'El blanc ha enrocat a un costat i el negre a l’altre. Cadascú pot avançar els peons contra el rei rival sense desprotegir el seu.', pos: DRAC, marks: ['h2h4', 'h4h5'] },
      { t: 'Obrir, no només avançar', x: 'L’objectiu dels peons és canviar-se i obrir columnes per a les torres. Amb h4, h5 i el canvi a g6, la torre de h1 ja ataca.', pos: DRAC, marks: ['h2h4', 'h4h5', 'h5g6'] },
    ],
    proves: [
      { q: 'Has enrocat llarg i el rival, curt. Quin pla segueixes?', pos: DRAC, opts: ['Avançar els peons de davant del meu rei', 'Avançar el peó de h', 'Canviar les dames de seguida'], good: 1, why: 'Ataques el seu rei i el teu queda intacte.', marks: ['h2h4', 'h4h5'] },
      { q: 'I el negre, què ha de fer?', pos: DRAC, side: 'black', opts: ['Defensar-se i esperar', 'Contraatacar al flanc de dama i al centre', 'Avançar el peó de h'], good: 1, why: 'En una cursa, només defensar-se és perdre temps. La columna c és seva.', marks: ['a8c8', 'c6e5'] },
    ], sum: 'Amb enrocs oposats, cada jugada compta: ataca abans que t’ataquin.' },
  { id: 'defensar', name: 'Saber defensar', tag: 'Aguantar sense posar-te nerviós',
    fitxes: [
      { t: 'Primer, l’amenaça concreta', x: 'El blanc vol fer mat a f7. No cal inventar res: identifica l’amenaça i atura-la amb una jugada que també et serveixi.', pos: 'e4 e5 Bc4 Nc6 Qh5', marks: ['h5f7', 'c4f7'], side: 'black' },
      { t: 'Canvia les peces que ataquen', x: 'Un atac amb menys peces és menys perillós. Si et pressionen, ofereix canvis, sobretot el de dames.', pos: '3r2k1/5ppp/8/8/3q4/8/3Q1PPP/3R2K1 w - - 0 1', marks: ['d2d4'] },
      { t: 'Obre una finestra', x: 'Un peó de h una casella endavant evita el mat del passadís durant tota la partida. Fes-ho quan tinguis una jugada tranquil·la.', pos: 'r5k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', marks: ['h2h3', 'g1h2'] },
    ],
    proves: [
      { q: 'Atura el mat a f7.', pos: 'e4 e5 Bc4 Nc6 Qh5', side: 'black', ok: ['g6', 'Qe7', 'Qf6'], why: 'La millor és g6: atures el mat i fas fora la dama. De7 i Df6 també ho aturen.', marks: ['g6h5'] },
      { q: 'El blanc va una torre per sota i el negre amenaça Td1 mat. Què és el primer?', pos: '3r2k1/5ppp/8/8/8/8/P4PPP/6K1 w - - 0 1', opts: ['Avançar el peó de a', 'Obrir una sortida al rei', 'Moure el rei a h1'], good: 1, why: 'Primer aturar el mat; la resta, després.', marks: ['h2h3', 'd8d1'] },
    ], sum: 'Troba l’amenaça, atura-la amb una jugada útil i busca canvis.', temes: ['defensiveMove'] },
] },
{ name: 'Finals', x: 'On es guanyen i se salven els mitjos punts.', l: [
  { id: 'oposicio', name: 'El rei actiu i l’oposició', tag: 'El rei també és una peça',
    fitxes: [
      { t: 'El rei al davant', x: 'Quan ja no hi ha dames, el rei ha de sortir. Amb un peó, el rei va davant obrint camí, no darrere empenyent.', pos: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', marks: ['e6d6', 'e5e6'] },
      { t: 'L’oposició', x: 'Els dos reis cara a cara amb una casella al mig: qui ha de moure s’ha d’apartar. Per això sovint et convé que li toqui al rival.', pos: '8/8/4k3/8/4K3/8/4P3/8 b - - 0 1', marks: ['e4', 'e6'], side: 'white' },
    ],
    proves: [
      { q: 'Agafa l’oposició. És l’única jugada que guanya.', pos: '8/8/5k2/8/8/4PK2/8/8 w - - 0 1', ok: ['Kf4'], why: 'Els reis queden cara a cara i li toca al negre: s’ha d’apartar i el teu rei avança.', marks: ['f4f6', 'f4e5'] },
      { q: 'El rei blanc ja és a la sisena fila. Aparta’l perquè passi el peó.', pos: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', ok: ['Kd6', 'Kf6'], why: 'A un costat o a l’altre: amb el rei a la sisena davant del peó, sempre guanyes, excepte amb els peons de les vores.', marks: ['e5e6', 'e6e7'] },
    ], sum: 'Rei endavant, oposició i després el peó.', temes: ['pawnEndgame'], final: 'oposicio' },
  { id: 'passat', name: 'Córrer amb el peó passat', tag: 'La regla del quadrat',
    fitxes: [
      { t: 'El quadrat', x: 'Dibuixa un quadrat des del peó fins a la fila on corona. Si el rei rival hi pot entrar, arriba a temps; si no, el peó corona sol.', pos: '8/8/8/P6k/8/8/8/K7 w - - 0 1', marks: ['a5', 'd5', 'd8', 'a8'] },
      { t: 'Crear un passat', x: 'Tres peons contra tres poden semblar aturats, però un sacrifici obre el pas a un dels altres.', pos: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1', marks: ['b5b6'] },
    ],
    proves: [
      { q: 'Juga el negre. Arriba a temps d’aturar el peó?', pos: '8/8/8/1P3k2/8/8/8/K7 b - - 0 1', side: 'white', opts: ['Sí, entra al quadrat', 'No, el peó corona'], good: 0, why: 'El quadrat va de b5 a e8. Des de f5 el rei hi entra amb una jugada.', marks: ['f5e6', 'e8', 'e5'] },
      { q: 'Trenca la muralla de peons.', pos: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1', ok: ['b6'], why: 'Si axb6, segueix c6; si cxb6, segueix a6. Sempre en passa un.', marks: ['c5c6', 'a5a6'] },
    ], sum: 'Compta el quadrat abans de córrer, i recorda que un peó pot obrir pas a un altre.', temes: ['promotion', 'pawnEndgame'], final: 'quadrat' },
  { id: 'torres', name: 'Finals de torres', tag: 'Els que surten més',
    fitxes: [
      { t: 'La torre, darrere del peó', x: 'Darrere del peó passat, la teva torre guanya espai a cada pas i la del rival en perd. Val per al teu peó i també per al seu.', pos: '8/5pk1/r5p1/8/P7/6P1/5P1K/R7 w - - 0 1', marks: ['a1a4', 'a4a5'] },
      { t: 'Torre activa', x: 'Una torre que ataca val més que una que defensa. Sovint és millor donar un peó que quedar-te amb la torre lligada.', pos: '8/R4pk1/6p1/8/8/6P1/r4P1K/8 w - - 0 1', marks: ['a7f7'] },
    ],
    proves: [
      { q: 'On ha d’anar la torre per ajudar el peó de a?', pos: '8/5pk1/r5p1/8/P7/6P1/5P1K/3R4 w - - 0 1', ok: ['Ra1'], why: 'Darrere del peó. Ara la torre negra s’ha de quedar bloquejant.', marks: ['a1a4'] },
      { q: 'El peó passat és del rival. On vols la torre?', pos: '8/5pk1/6p1/8/p7/6P1/5P1K/3R4 w - - 0 1', opts: ['Davant del peó', 'Darrere del peó', 'Lluny, al flanc de rei'], good: 1, why: 'Darrere també: com més avança, més espai té la teva torre.', marks: ['d1a1', 'd1d4'] },
    ], sum: 'Torre darrere del peó passat i sempre activa.', temes: ['rookEndgame'], final: 'lucena' },
] },
{ name: 'La partida sencera', x: 'Convertir el que saps en punts.', l: [
  { id: 'guanyant', name: 'Quan vas guanyant', tag: 'Acabar les partides bones',
    fitxes: [
      { t: 'Canvia peces, no peons', x: 'Amb avantatge de material, cada canvi de peces el fa més gran. Els peons conserva’ls: en necessites un per coronar.', pos: '6k1/5pp1/4q2p/8/8/4Q3/3R1PPP/6K1 w - - 0 1', marks: ['e3e6'] },
      { t: 'Primer, res de sorpreses', x: 'Quan guanyes, el teu enemic són les presses. Abans de cada jugada mira quins escacs té el rival.', pos: '6k1/5pp1/7p/8/8/8/1r3PPP/3RR1K1 w - - 0 1', marks: ['b2b1'] },
    ],
    proves: [
      { q: 'Tens una torre de més. Què et convé?', pos: '6k1/5pp1/4q2p/8/8/4Q3/3R1PPP/6K1 w - - 0 1', opts: ['Evitar el canvi de dames', 'Canviar les dames', 'Atacar amb tots els peons'], good: 1, why: 'Sense dames, el rival ja no té amb què complicar-te.', marks: ['e3e6'] },
      { q: 'Tens una dama contra un rei sol. De què t’has de vigilar?', pos: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', opts: ['De deixar-lo sense jugades', 'De fer massa escacs', 'De perdre un peó'], good: 0, why: 'Si no està en escac i no pot moure, és ofegat i són taules. Aquí, per sort, tens mat a g7.', marks: ['g1g7'] },
    ], sum: 'Simplifica, vigila els escacs i no tinguis pressa.', joc: { fen: 'r1bq1rk1/ppp2ppp/2n2n2/3p4/3P4/2N1PN2/PPP1BPPP/R1BQ1RK1 w - - 0 1', side: 'white', goal: 'guanyar' } },
  { id: 'perdent', name: 'Quan vas perdent', tag: 'Fer-li difícil al rival',
    fitxes: [
      { t: 'Complica', x: 'Si vas per sota, evita els canvis de peces i busca posicions amb amenaces. El rival ha de trobar bones jugades, i sota pressió no sempre ho fa.', pos: '6k1/5pp1/7p/8/8/8/1r3PPP/3RR1K1 b - - 0 1', marks: ['b2a2'], side: 'black' },
      { t: 'Les taules també valen', x: 'Escac perpetu, ofegat, o un final sense prou material: busca’ls abans d’abandonar. Aquí la dama va i torna fent escacs, i el rei no se’n pot escapar.', pos: '5rk1/5p2/8/7Q/8/8/q1r2PPP/6K1 w - - 0 1', marks: ['h5g5', 'g5h5'] },
    ],
    proves: [
      { q: 'Vas una torre per sota. Què intentes?', pos: '6k1/5pp1/7p/8/8/8/1r3PPP/3RR1K1 b - - 0 1', side: 'black', opts: ['Canviar-ho tot de pressa', 'Mantenir peces i crear problemes', 'Abandonar'], good: 1, why: 'Com més peces, més ocasions que el rival s’equivoqui.' },
      { q: 'Alfil i peó de la columna h contra un rei sol a la cantonada. Quan són taules?', pos: '7k/8/6KP/8/8/4B3/8/8 w - - 0 1', opts: ['Mai, sempre guanya l’alfil', 'Quan l’alfil va per l’altre color i no pot controlar h8'], good: 1, why: 'Aleshores ningú no pot treure el rei de la cantonada. Aquí l’alfil sí que controla h8, i el blanc guanya.', marks: ['e3d4', 'd4h8'] },
    ], sum: 'No canviïs peces, crea amenaces i recorda els recursos de taules.', temes: ['defensiveMove'] },
  { id: 'temps', name: 'El rellotge', tag: 'On val la pena pensar',
    fitxes: [
      { t: 'No totes les jugades són iguals', x: 'Recapturar o seguir l’obertura que coneixes vol pocs segons. Guarda el temps per quan hi ha captures possibles, canvia l’estructura de peons o el rival fa una cosa inesperada.', pos: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', marks: ['f7'], side: 'black' },
      { t: 'Reserva per al final', x: 'Intenta arribar a la jugada 20 amb una tercera part del temps com a mínim. Els finals s’han de calcular i amb segons no es pot.', pos: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', marks: ['e3e4'] },
    ],
    proves: [
      { q: 'El rival captura una peça i només tens una manera de recapturar. Quant de temps hi dediques?', pos: 'e4 d5 exd5', side: 'black', opts: ['Poc: recaptures després d’un cop d’ull', 'Un quart del rellotge'], good: 0, why: 'Aquí només la dama pot recapturar. Mira que no hi hagi cap trampa i endavant: el temps el necessitaràs després.', marks: ['d8d5'] },
      { q: 'Quin d’aquests moments demana aturar-se?', pos: ITALIANA, side: 'black', opts: ['La segona jugada de l’obertura de sempre', 'Quan el rival ataca f7 dues vegades'], good: 1, why: 'Hi ha una amenaça real. És el moment de fer-te les tres preguntes.', marks: ['g5f7', 'c4f7'] },
    ], sum: 'Ràpid quan és clar, a poc a poc quan hi ha amenaces o captures.' },
] },
];
export const LLICONS = ESCOLA.flatMap(b => b.l);
