import type { Board, Color, Move, Pos } from './types';

export const SIZE = 8;

export function initBoard(): Board {
  const b: Board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < SIZE; c++) {
      if ((r + c) % 2 === 1) b[r][c] = { color: 'b', king: false };
    }
  }
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < SIZE; c++) {
      if ((r + c) % 2 === 1) b[r][c] = { color: 'w', king: false };
    }
  }
  return b;
}

export function cloneBoard(b: Board): Board {
  return b.map(row => row.map(p => (p ? { ...p } : null)));
}

const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function inBounds(r: number, c: number) { return r >= 0 && r < SIZE && c >= 0 && c < SIZE; }

function genCaptures(board: Board, r: number, c: number, color: Color, king: boolean, captured: Pos[], visited: Set<string>): Move[] {
  const results: Move[] = [];
  for (const [dr, dc] of DIRS) {
    if (king) {
      let rr = r + dr, cc = c + dc;
      while (inBounds(rr, cc) && board[rr][cc] === null) { rr += dr; cc += dc; }
      if (!inBounds(rr, cc)) continue;
      const target = board[rr][cc];
      if (!target || target.color === color) continue;
      let lr = rr + dr, lc = cc + dc;
      while (inBounds(lr, lc) && board[lr][lc] === null && !visited.has(`${lr},${lc}`)) {
        const savedTarget = board[rr][cc];
        const savedPiece = board[r][c];
        board[rr][cc] = null;
        board[lr][lc] = savedPiece;
        board[r][c] = null;
        const newCap = [...captured, { r: rr, c: cc }];
        const newVisited = new Set(visited); newVisited.add(`${lr},${lc}`);
        const further = genCaptures(board, lr, lc, color, king, newCap, newVisited);
        if (further.length === 0) {
          results.push({ from: { r, c }, to: { r: lr, c: lc }, captures: newCap });
        } else {
          results.push(...further);
        }
        board[r][c] = savedPiece;
        board[rr][cc] = savedTarget;
        board[lr][lc] = null;
        lr += dr; lc += dc;
      }
    } else {
      const tr = r + dr, tc = c + dc;
      const lr = r + 2 * dr, lc = c + 2 * dc;
      if (!inBounds(tr, tc) || !inBounds(lr, lc)) continue;
      const target = board[tr][tc];
      if (!target || target.color === color) continue;
      if (board[lr][lc] !== null) continue;
      if (visited.has(`${lr},${lc}`)) continue;
      const savedTarget = board[tr][tc];
      const savedPiece = board[r][c];
      board[tr][tc] = null;
      board[lr][lc] = savedPiece;
      board[r][c] = null;
      const newCap = [...captured, { r: tr, c: tc }];
      const newVisited = new Set(visited); newVisited.add(`${lr},${lc}`);
      const further = genCaptures(board, lr, lc, color, king, newCap, newVisited);
      if (further.length === 0) {
        results.push({ from: { r, c }, to: { r: lr, c: lc }, captures: newCap });
      } else {
        results.push(...further);
      }
      board[r][c] = savedPiece;
      board[tr][tc] = savedTarget;
      board[lr][lc] = null;
    }
  }
  return results;
}

export function getMoves(board: Board, color: Color): Move[] {
  const all: Move[] = [];
  const captures: Move[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      if ((r + c) % 2 !== 1) continue;
      const caps = genCaptures(board, r, c, color, p.king, [], new Set([`${r},${c}`]));
      captures.push(...caps);
      if (p.king) {
        for (const [dr, dc] of DIRS) {
          let rr = r + dr, cc = c + dc;
          while (inBounds(rr, cc) && board[rr][cc] === null) {
            all.push({ from: { r, c }, to: { r: rr, c: cc }, captures: [] });
            rr += dr; cc += dc;
          }
        }
      } else {
        const fwd = color === 'w' ? -1 : 1;
        for (const dc of [-1, 1]) {
          const rr = r + fwd, cc = c + dc;
          if (inBounds(rr, cc) && board[rr][cc] === null) {
            all.push({ from: { r, c }, to: { r: rr, c: cc }, captures: [] });
          }
        }
      }
    }
  }
  if (captures.length > 0) return captures;
  return all;
}

export function applyMove(board: Board, move: Move): Board {
  const b = cloneBoard(board);
  const piece = b[move.from.r][move.from.c]!;
  for (const cap of move.captures) b[cap.r][cap.c] = null;
  b[move.from.r][move.from.c] = null;
  const lastRow = piece.color === 'w' ? 0 : SIZE - 1;
  if (!piece.king && move.to.r === lastRow) piece.king = true;
  b[move.to.r][move.to.c] = piece;
  return b;
}

export function hasMoves(board: Board, color: Color): boolean {
  return getMoves(board, color).length > 0;
}

export function countPieces(board: Board, color: Color): number {
  let n = 0;
  for (const row of board) for (const p of row) if (p && p.color === color) n++;
  return n;
}
