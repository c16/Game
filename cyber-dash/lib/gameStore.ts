import { create } from 'zustand';

export type Difficulty = 'easy' | 'medium' | 'insane';

export interface GameState {
  isPlaying: boolean;
  gameOver: boolean;
  score: number;
  comboCount: number;
  multiplier: number;
  highScore: number;
  difficulty: Difficulty;
  shakeIntensity: number;
  lastComboMilestone: number;

  // Actions
  startGame: (difficulty: Difficulty) => void;
  endGame: () => void;
  restartGame: () => void;
  addScore: (base: number) => void;
  incrementCombo: () => void;
  resetCombo: () => void;
  triggerShake: (intensity: number) => void;
  setDifficulty: (d: Difficulty) => void;
}

const getMultiplier = (combo: number): number => {
  if (combo >= 20) return 5;
  if (combo >= 10) return 3;
  if (combo >= 5) return 2;
  return 1;
};

const loadHighScore = (): number => {
  if (typeof window === 'undefined') return 0;
  return parseInt(localStorage.getItem('cyberDashHighScore') ?? '0', 10);
};

const saveHighScore = (score: number) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('cyberDashHighScore', score.toString());
};

export const useGameStore = create<GameState>((set, get) => ({
  isPlaying: false,
  gameOver: false,
  score: 0,
  comboCount: 0,
  multiplier: 1,
  highScore: loadHighScore(),
  difficulty: 'medium',
  shakeIntensity: 0,
  lastComboMilestone: 0,

  startGame: (difficulty) => {
    set({
      isPlaying: true,
      gameOver: false,
      score: 0,
      comboCount: 0,
      multiplier: 1,
      difficulty,
      shakeIntensity: 0,
      lastComboMilestone: 0,
    });
  },

  endGame: () => {
    const { score, highScore } = get();
    const newHigh = Math.max(score, highScore);
    saveHighScore(newHigh);
    set({ isPlaying: false, gameOver: true, highScore: newHigh });
  },

  restartGame: () => {
    const { difficulty } = get();
    set({
      isPlaying: true,
      gameOver: false,
      score: 0,
      comboCount: 0,
      multiplier: 1,
      difficulty,
      shakeIntensity: 0,
      lastComboMilestone: 0,
    });
  },

  addScore: (base) => {
    const { multiplier } = get();
    set((s) => ({ score: s.score + base * multiplier }));
  },

  incrementCombo: () => {
    set((s) => {
      const newCombo = s.comboCount + 1;
      const newMult = getMultiplier(newCombo);
      return {
        comboCount: newCombo,
        multiplier: newMult,
        lastComboMilestone:
          newCombo === 5 || newCombo === 10 || newCombo === 20
            ? newCombo
            : s.lastComboMilestone,
      };
    });
  },

  resetCombo: () => {
    set({ comboCount: 0, multiplier: 1 });
  },

  triggerShake: (intensity) => {
    set({ shakeIntensity: intensity });
    setTimeout(() => set({ shakeIntensity: 0 }), 300);
  },

  setDifficulty: (d) => set({ difficulty: d }),
}));
