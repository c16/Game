'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore, type Difficulty } from '@/lib/gameStore';
import { clsx } from 'clsx';

const DIFFICULTIES: { id: Difficulty; label: string; desc: string; color: string }[] = [
  { id: 'easy',   label: 'ROOKIE',  desc: 'Slow speed · sparse obstacles',      color: '#39ff14' },
  { id: 'medium', label: 'CYBER',   desc: 'Standard speed · balanced run',       color: '#00f5ff' },
  { id: 'insane', label: 'GHOST',   desc: 'Blazing speed · maximum chaos',        color: '#ff00ff' },
];

export default function StartScreen() {
  const { startGame, highScore, difficulty, setDifficulty } = useGameStore();
  const [selected, setSelected] = useState<Difficulty>(difficulty);

  const handleStart = () => {
    setDifficulty(selected);
    startGame(selected);
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020010]/90 overflow-hidden">
      {/* Animated grid lines */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {Array.from({ length: 8 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute left-0 right-0 h-px bg-[#00f5ff]/10"
            style={{ top: `${(i + 1) * 12.5}%` }}
            animate={{ opacity: [0.05, 0.2, 0.05] }}
            transition={{ duration: 3, repeat: Infinity, delay: i * 0.3 }}
          />
        ))}
        {Array.from({ length: 6 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute top-0 bottom-0 w-px bg-[#00f5ff]/10"
            style={{ left: `${(i + 1) * 14.28}%` }}
            animate={{ opacity: [0.05, 0.15, 0.05] }}
            transition={{ duration: 4, repeat: Infinity, delay: i * 0.4 }}
          />
        ))}
      </div>

      {/* Title */}
      <motion.div
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.1 }}
        className="text-center mb-8 z-10"
      >
        <motion.h1
          className="text-5xl md:text-7xl font-black tracking-widest glow-cyan text-neon-cyan font-mono"
          animate={{ textShadow: [
            '0 0 10px #00f5ff, 0 0 20px #00f5ff, 0 0 40px #00f5ff',
            '0 0 20px #00f5ff, 0 0 40px #00f5ff, 0 0 80px #00f5ff',
            '0 0 10px #00f5ff, 0 0 20px #00f5ff, 0 0 40px #00f5ff',
          ]}}
          transition={{ duration: 2, repeat: Infinity }}
        >
          CYBER
        </motion.h1>
        <motion.h1
          className="text-5xl md:text-7xl font-black tracking-widest text-[#ff00ff] font-mono"
          style={{ textShadow: '0 0 10px #ff00ff, 0 0 20px #ff00ff, 0 0 40px #ff00ff' }}
          animate={{ x: [0, -2, 2, -1, 1, 0] }}
          transition={{ duration: 0.2, repeat: Infinity, repeatDelay: 4 }}
        >
          DASH
        </motion.h1>
        <p className="text-[#00f5ff]/60 font-mono text-sm mt-2 tracking-widest">
          NEON NINJA ENDLESS RUNNER
        </p>
      </motion.div>

      {/* High score */}
      {highScore > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="mb-6 px-6 py-2 border border-[#ff00ff]/50 rounded font-mono text-sm z-10"
          style={{ boxShadow: '0 0 15px rgba(255,0,255,0.2)' }}
        >
          <span className="text-[#ff00ff]/70 mr-2">BEST:</span>
          <span className="text-[#ff00ff] font-bold">{highScore.toLocaleString()}</span>
        </motion.div>
      )}

      {/* Difficulty selector */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="mb-8 z-10 w-full max-w-sm px-4"
      >
        <p className="text-center text-[#00f5ff]/50 font-mono text-xs tracking-widest mb-3">
          SELECT DIFFICULTY
        </p>
        <div className="flex flex-col gap-2">
          {DIFFICULTIES.map((d) => (
            <motion.button
              key={d.id}
              onClick={() => setSelected(d.id)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className={clsx(
                'w-full px-4 py-3 border-2 rounded font-mono text-sm text-left transition-all duration-200',
                selected === d.id
                  ? 'bg-black/60'
                  : 'bg-black/20 border-white/10 text-white/50 hover:border-white/30'
              )}
              style={
                selected === d.id
                  ? {
                      borderColor: d.color,
                      boxShadow: `0 0 15px ${d.color}40`,
                      color: d.color,
                    }
                  : {}
              }
            >
              <span className="font-bold tracking-widest">{d.label}</span>
              <span className="text-xs ml-3 opacity-60">{d.desc}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* Start button */}
      <motion.button
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.6, type: 'spring', stiffness: 200 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.93 }}
        onClick={handleStart}
        className="z-10 px-12 py-4 border-2 border-[#00f5ff] text-[#00f5ff] font-mono font-bold text-xl tracking-widest rounded uppercase"
        style={{
          background: 'rgba(0,245,255,0.08)',
          boxShadow: '0 0 20px rgba(0,245,255,0.3), inset 0 0 20px rgba(0,245,255,0.05)',
        }}
      >
        ▶ JACK IN
      </motion.button>

      {/* Controls hint */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="mt-8 z-10 text-center font-mono text-xs text-white/30 space-y-1"
      >
        <p>← → / A D — change lane &nbsp;|&nbsp; ↑ / SPACE — jump</p>
        <p>SHIFT / Z — dash &nbsp;|&nbsp; Double tap — double jump</p>
        <p className="text-[#00f5ff]/30 mt-1">TOUCH: swipe left/right, tap = jump, swipe down = dash</p>
      </motion.div>
    </div>
  );
}
