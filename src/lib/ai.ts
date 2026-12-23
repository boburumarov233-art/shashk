import type { Board, Color, Move } from './types';
import { getMoves, applyMove } from './rules';

function evaluate(board: Board, color: Color): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = p.king ? 3 : 1;
      const pos = p.color === 'w' ? (7 - r) : r;
      const bonus = pos * 0.05;
      if (p.color === color) score += val + bonus;
      else score -= val + bonus;
    }
  }
  return score;
}

function minimax(board: Board, depth: number, alpha: number, beta: number, maximizing: boolean, color: Color): number {
  const moves = getMoves(board, maximizing ? color : (color === 'w' ? 'b' : 'w'));
  if (depth === 0 || moves.length === 0) return evaluate(board, color);
  if (maximizing) {
    let maxEval = -Infinity;
    for (const m of moves) {
      const nb = applyMove(board, m);
      const e = minimax(nb, depth - 1, alpha, beta, false, color);
      maxEval = Math.max(maxEval, e);
      alpha = Math.max(alpha, e);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of moves) {
      const nb = applyMove(board, m);
      const e = minimax(nb, depth - 1, alpha, beta, true, color);
      minEval = Math.min(minEval, e);
      beta = Math.min(beta, e);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function bestMove(board: Board, color: Color, difficulty: string): Move | null {
  const moves = getMoves(board, color);
  if (moves.length === 0) return null;
  if (difficulty === 'easy') {
    const caps = moves.filter(m => m.captures.length > 0);
    const pool = caps.length && Math.random() < 0.6 ? caps : moves;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const depth = difficulty === 'medium' ? 3 : difficulty === 'hard' ? 5 : 7;
  let best: Move | null = null;
  let bestScore = -Infinity;
  const shuffled = [...moves].sort(() => Math.random() - 0.5);
  for (const m of shuffled) {
    const nb = applyMove(board, m);
    const score = minimax(nb, depth - 1, -Infinity, Infinity, false, color);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}
