export type Color = 'white' | 'black';
export type Phase = 'obertura' | 'mig joc' | 'final';
export type Severity = 'imprecisio' | 'error' | 'greu';
export type Kind = 'penjada' | 'tactica-permesa' | 'tactica-no-vista' | 'mat-permes' | 'mat-no-vist' | 'posicio';
export interface Game {
  id: string; url: string; endTime: number; timeClass: string; timeControl: string;
  color: Color; rating: number; opp: string; oppRating: number;
  result: 'win' | 'loss' | 'draw'; reason: string; opening: string; pgn: string;
}
/** Avaluació des del punt de vista de les blanques. */
export interface Line { cp?: number; mate?: number; pv: string[] }
export interface Mistake {
  ply: number; fen: string; prev?: string; played: string; best: string; line: string[]; reply: string[];
  loss: number; before: number; after: number; sev: Severity; kind: Kind; phase: Phase;
  clock?: number; spent?: number; missedChance: boolean; text: string;
  /** Tipus d'error de posició. Sense definir: encara no s'ha mirat. */
  theme?: string | null;
  /** Jugades acceptades (UCI) si la posició serveix d'exercici. */
  solutions?: string[];
}
export interface Analysis {
  id: string; win: number[]; mistakes: Mistake[];
  moves: Record<Phase, number>; loss: Record<Phase, number>;
  /** Jugades pròpies bones i difícils. Sense definir: encara no s'han buscat. */
  good?: Good[];
}
export interface Good { ply: number; gap: number }
export interface Card {
  id: string; gameId: string; ply: number; fen: string; prev?: string; color: Color; kind: Kind; phase: Phase;
  played: string; solutions: string[]; line: string[]; text: string; box: number; due: string; seen: number;
  /** Continuació: resposta del rival i jugades acceptades. Sense definir: encara no s'ha calculat. */
  steps?: Step[];
  /** Només als problemes públics: dificultat a Lichess. */
  rate?: number;
}
export interface Step { reply: string; solutions: string[] }
export interface Attempt { date: string; card: string; ok: boolean }
export interface DayPlan { date: string; target: number; done: number; review?: string; reviewed: boolean; habit: string; habitDone: boolean; /** Punt feble de l'objectiu, quan va començar el pla i què ha trobat l'app a la partida. */ objectiu?: string; inici?: number; resultat?: string; complete: boolean; min: 10 | 20 | 30; extras: Extra[] }
export interface Prefs { size: 'normal' | 'gran' | 'molt-gran'; plan: 'curt' | 'complet' | 'llarg'; theme?: 'auto' | 'clar' | 'fosc'; board?: 'granat' | 'fusta' | 'verd' | 'blau'; sound?: boolean }
/** Pràctica del dia: una lliçó, una obertura o un final. */
export interface Extra { type: 'llico' | 'obertura' | 'final' | 'escola' | 'repas'; id: string; name: string; done: boolean; min?: number }
