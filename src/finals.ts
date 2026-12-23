import type { Goal } from './rival.ts';
export interface Final { id: string; name: string; fen: string; side: 'white' | 'black'; goal: Extract<Goal, 'guanyar' | 'taules'>; tip: string }
/** Resultat de cada posició comprovat amb Stockfish 19 complet (scripts/comprova-finals.ts). */
export const FINALS: Final[] = [
  { id: 'dues-torres', name: 'Mat amb dues torres', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Una torre talla una fila i l’altra fa escac a la següent. Si el rei s’hi acosta, porta la torre a l’altra banda.' },
  { id: 'dama', name: 'Mat amb la dama', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Tanca el rei amb la dama a distància de cavall i acosta-hi el teu rei. Vigila l’ofegat.' },
  { id: 'torre', name: 'Mat amb la torre', fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Talla el rei amb la torre i fes escac quan els dos reis quedin cara a cara.' },
  { id: 'peo-sisena', name: 'Rei davant del peó', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Amb el rei a la sisena fila davant del peó, sempre es guanya: aparta’l de costat i avança.' },
  { id: 'oposicio', name: 'Guanyar l’oposició', fen: '8/4k3/8/8/4K3/8/4P3/8 w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Avança primer el rei, no el peó. Busca quedar cara a cara amb el rei rival quan li toqui moure a ell.' },
  { id: 'peo-taules', name: 'Defensar contra un peó', fen: '8/4k3/8/4K3/4P3/8/8/8 w - - 0 1', side: 'black', goal: 'taules', tip: 'Queda’t davant del peó. Quan hagis de recular, fes-ho en línia recta, i recupera l’oposició.' },
  { id: 'peo-lateral', name: 'Defensar el peó de torre', fen: '7k/8/6K1/7P/8/8/8/8 w - - 0 1', side: 'black', goal: 'taules', tip: 'Contra un peó de la columna h, el teu rei només ha de quedar-se al racó.' },
  { id: 'quadrat', name: 'La regla del quadrat', fen: '8/8/8/7P/2k5/8/8/7K w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Si el rei rival no pot entrar al quadrat que va del peó a la vuitena fila, el peó corona sol.' },
  { id: 'dama-peo', name: 'Dama contra peó a punt de coronar', fen: '8/8/8/3K4/8/8/3pk3/7Q w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Fes escacs fins que el rei hagi de tapar el seu peó, i aprofita aquell moment per acostar el teu rei.' },
  { id: 'torre-peo', name: 'Torre contra peó', fen: '8/8/8/1p6/1k6/8/8/K6R w - - 0 1', side: 'white', goal: 'guanyar', tip: 'El teu rei ha d’arribar davant del peó. La torre sola no n’hi ha prou.' },
  { id: 'lucena', name: 'Torre i peó: el pont de Lucena', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', side: 'white', goal: 'guanyar', tip: 'Allunya el rei rival amb un escac, puja la torre a la quarta fila i tapa amb ella els escacs.' },
  { id: 'philidor', name: 'Torre i peó: la defensa de Philidor', fen: '4k3/7R/r7/3KP3/8/8/8/8 w - - 0 1', side: 'black', goal: 'taules', tip: 'Mantén la torre a la sisena fila. Quan el peó hi avanci, baixa-la del tot i fes escacs per darrere.' },
];
