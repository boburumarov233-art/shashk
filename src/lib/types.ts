export type Color = 'w' | 'b';
export interface Piece { color: Color; king: boolean; }
export type Board = (Piece | null)[][];
export interface Pos { r: number; c: number; }
export interface Move { from: Pos; to: Pos; captures: Pos[]; }
export type Mode = 'pvp' | 'bot';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
export interface GameState {
  board: Board;
  turn: Color;
  history: Move[];
  gameOver: boolean;
  winner: Color | 'draw' | null;
  mode: Mode;
  difficulty: Difficulty;
  playerColor: Color;
}
export interface GameRecord {
  date: string;
  winner: Color | 'draw';
  mode: Mode;
  difficulty?: Difficulty;
  moves: number;
}
export interface Stats { wins: number; losses: number; draws: number; total: number; }
