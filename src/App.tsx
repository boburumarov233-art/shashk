import { useState, useEffect, useRef, useCallback } from 'react';
import type { Board, Color, Move, Mode, Difficulty, GameState, GameRecord } from './lib/types';
import { initBoard, getMoves, applyMove, hasMoves, countPieces } from './lib/rules';
import { bestMove } from './lib/ai';

const STORAGE_GAME = 'shashka_game';
const STORAGE_HISTORY = 'shashka_history';

function loadGame(): GameState | null {
  try { const raw = localStorage.getItem(STORAGE_GAME); if (!raw) return null; return JSON.parse(raw); } catch { return null; }
}
function saveGame(s: GameState) { localStorage.setItem(STORAGE_GAME, JSON.stringify(s)); }
function loadHistory(): GameRecord[] { try { return JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '[]'); } catch { return []; } }
function saveHistory(h: GameRecord[]) { localStorage.setItem(STORAGE_HISTORY, JSON.stringify(h)); }

function playSound(type: 'move' | 'capture') {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = type === 'capture' ? 220 : 440;
    g.gain.value = 0.1;
    o.start();
    o.stop(ctx.currentTime + 0.12);
  } catch {}
}

export default function App() {
  const [mode] = useState<Mode>('pvp');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [started, setStarted] = useState(false);
  const [state, setState] = useState<GameState>(() => {
    const saved = loadGame();
    if (saved) return saved;
    return { board: initBoard(), turn: 'w', history: [], gameOver: false, winner: null, mode: 'pvp', difficulty: 'medium', playerColor: 'w' };
  });
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [legalMoves, setLegalMoves] = useState<Move[]>([]);
  const [history, setHistory] = useState<GameRecord[]>(loadHistory());
  const [showHistory, setShowHistory] = useState(false);
  const botThinking = useRef(false);

  const board = state.board;
  const turn = state.turn;

  const legalForSelected = selected ? legalMoves.filter(m => m.from.r === selected.r && m.from.c === selected.c) : [];
  const movableSquares = new Set(legalMoves.map(m => `${m.from.r},${m.from.c}`));

  const refreshMoves = useCallback((b: Board, color: Color) => {
    const moves = getMoves(b, color);
    setLegalMoves(moves);
    return moves;
  }, []);

  useEffect(() => {
    if (started) refreshMoves(board, turn);
  }, [board, turn, started, refreshMoves]);

  useEffect(() => {
    if (!started || state.gameOver) return;
    if (mode !== 'bot') return;
    if (turn === playerColor) return;
    if (botThinking.current) return;
    botThinking.current = true;
    const t = setTimeout(() => {
      const m = bestMove(board, turn, difficulty);
      if (m) {
        const nb = applyMove(board, m);
        const isCap = m.captures.length > 0;
        playSound(isCap ? 'capture' : 'move');
        const newTurn: Color = turn === 'w' ? 'b' : 'w';
        let gameOver = false, winner: Color | 'draw' | null = null;
        if (!hasMoves(nb, newTurn)) { gameOver = true; winner = turn; }
        else if (countPieces(nb, 'w') === 0) { gameOver = true; winner = 'b'; }
        else if (countPieces(nb, 'b') === 0) { gameOver = true; winner = 'w'; }
        setState(s => ({ ...s, board: nb, turn: newTurn, history: [...s.history, m], gameOver, winner }));
      }
      botThinking.current = false;
    }, 400);
    return () => clearTimeout(t);
  }, [started, state.gameOver, mode, turn, playerColor, board, difficulty]);

  const handleSquareClick = (r: number, c: number) => {
    if (!started || state.gameOver) return;
    if (mode === 'bot' && turn !== playerColor) return;
    const piece = board[r][c];
    if (selected) {
      const move = legalForSelected.find(m => m.to.r === r && m.to.c === c);
      if (move) {
        const nb = applyMove(board, move);
        const isCap = move.captures.length > 0;
        playSound(isCap ? 'capture' : 'move');
        const newTurn: Color = turn === 'w' ? 'b' : 'w';
        let gameOver = false, winner: Color | 'draw' | null = null;
        if (!hasMoves(nb, newTurn)) { gameOver = true; winner = turn; }
        else if (countPieces(nb, 'w') === 0) { gameOver = true; winner = 'b'; }
        else if (countPieces(nb, 'b') === 0) { gameOver = true; winner = 'w'; }
        setState(s => ({ ...s, board: nb, turn: newTurn, history: [...s.history, move], gameOver, winner }));
        setSelected(null);
        return;
      }
    }
    if (piece && piece.color === turn && movableSquares.has(`${r},${c}`)) {
      setSelected({ r, c });
    } else {
      setSelected(null);
    }
  };

  const undo = () => {
    if (state.history.length === 0) return;
    const stepsToUndo = mode === 'bot' ? 2 : 1;
    const targetLen = Math.max(0, state.history.length - stepsToUndo);
    const newHistory = state.history.slice(0, targetLen);
    let b = initBoard();
    let t: Color = 'w';
    for (const m of newHistory) {
      b = applyMove(b, m);
      t = t === 'w' ? 'b' : 'w';
    }
    setState(s => ({ ...s, board: b, turn: t, history: newHistory, gameOver: false, winner: null }));
    setSelected(null);
  };

  const startGame = (m: Mode) => {
    const s: GameState = { board: initBoard(), turn: 'w', history: [], gameOver: false, winner: null, mode: m, difficulty, playerColor };
    setState(s);
    saveGame(s);
    setStarted(true);
    setSelected(null);
  };

  useEffect(() => { if (started) saveGame(state); }, [state, started]);

  useEffect(() => {
    if (started && state.gameOver && state.winner) {
      const rec: GameRecord = { date: new Date().toLocaleString('uz-UZ'), winner: state.winner, mode: state.mode, difficulty: state.mode === 'bot' ? state.difficulty : undefined, moves: state.history.length };
      const nh = [rec, ...history].slice(0, 50);
      setHistory(nh);
      saveHistory(nh);
    }
    // eslint-disable-next-line
  }, [state.gameOver]);

  const stats = history.reduce((acc, r) => {
    acc.total++;
    if (r.winner === 'draw') acc.draws++;
    else if (r.winner === playerColor) acc.wins++;
    else acc.losses++;
    return acc;
  }, { wins: 0, losses: 0, draws: 0, total: 0 });

  if (!started) {
    return (
      <div className="app">
        <h1>♟ Shashka</h1>
        <div className="menu">
          <button onClick={() => startGame('pvp')}>Ikki kishi</button>
          <div className="botmenu">
            <label>Bot darajasi:</label>
            <select value={difficulty} onChange={e => setDifficulty(e.target.value as Difficulty)}>
              <option value="easy">Oson</option>
              <option value="medium">O'rta</option>
              <option value="hard">Qiyin</option>
              <option value="expert">Expert</option>
            </select>
            <label>Sizning rang:</label>
            <select value={playerColor} onChange={e => setPlayerColor(e.target.value as Color)}>
              <option value="w">Oq</option>
              <option value="b">Qora</option>
            </select>
            <button onClick={() => startGame('bot')}>Botga qarshi</button>
          </div>
          {loadGame() && <button onClick={() => { setStarted(true); const g = loadGame(); if (g) setState(g); }}>Davom ettirish</button>}
          <button onClick={() => setShowHistory(true)}>Tarix va statistika</button>
        </div>
        {showHistory && (
          <div className="modal">
            <div className="modalcard">
              <h2>Tarix</h2>
              <p>Yutuqlar: {stats.wins} | Mag'lubiyatlar: {stats.losses} | Durang: {stats.draws} | Jami: {stats.total}</p>
              <ul>{history.map((h, i) => <li key={i}>{h.date} — {h.winner === 'w' ? 'Oq' : h.winner === 'b' ? 'Qora' : 'Durang'} ({h.moves} yurish)</li>)}</ul>
              <button onClick={() => setShowHistory(false)}>Yopish</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const turnName = turn === 'w' ? 'Oq' : 'Qora';

  return (
    <div className="app">
      <h1>♟ Shashka</h1>
      <div className="status">Navbat: {turnName} {state.gameOver ? `— ${state.winner === 'draw' ? 'Durang' : state.winner === 'w' ? 'Oq yutdi' : 'Qora yutdi'}` : ''}</div>
      <div className="board">
        {board.map((row, r) => row.map((piece, c) => {
          const dark = (r + c) % 2 === 1;
          if (!dark) return <div key={`${r}-${c}`} className="cell light" />;
          const sel = selected && selected.r === r && selected.c === c;
          const target = legalForSelected.some(m => m.to.r === r && m.to.c === c);
          const movable = movableSquares.has(`${r},${c}`);
          return (
            <div key={`${r}-${c}`} className={`cell dark ${sel ? 'selected' : ''} ${target ? 'target' : ''} ${movable ? 'movable' : ''}`} onClick={() => handleSquareClick(r, c)}>
              {piece && <div className={`piece ${piece.color === 'w' ? 'white' : 'black'} ${piece.king ? 'king' : ''}`} />}
            </div>
          );
        }))}
      </div>
      <div className="controls">
        <button onClick={undo} disabled={state.history.length === 0}>Bekor qilish</button>
        <button onClick={() => startGame(mode)}>Yangi o'yin</button>
        <button onClick={() => { setStarted(false); }}>Menyu</button>
      </div>
    </div>
  );
}
