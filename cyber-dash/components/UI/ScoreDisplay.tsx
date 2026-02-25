'use client';

import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, animate } from 'framer-motion';
import { useGameStore } from '@/lib/gameStore';

export default function ScoreDisplay() {
  const { score, highScore, difficulty } = useGameStore();
  const prevScoreRef = useRef(score);
  const displayScore = useMotionValue(score);
  const springScore = useSpring(displayScore, { stiffness: 100, damping: 20 });

  useEffect(() => {
    animate(displayScore, score, { duration: 0.4, ease: 'easeOut' });
    prevScoreRef.current = score;
  }, [score, displayScore]);

  const diffColors: Record<string, string> = {
    easy: '#39ff14',
    medium: '#00f5ff',
    insane: '#ff00ff',
  };
  const diffColor = diffColors[difficulty] ?? '#00f5ff';

  return (
    <div className="absolute top-4 left-0 right-0 flex justify-between items-start px-6 pointer-events-none">
      {/* Score */}
      <motion.div
        initial={{ x: -30, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className="bg-black/50 border border-[#00f5ff]/30 rounded px-4 py-2 backdrop-blur-sm"
        style={{ boxShadow: '0 0 10px rgba(0,245,255,0.15)' }}
      >
        <p className="text-[#00f5ff]/50 font-mono text-xs tracking-widest">SCORE</p>
        <motion.p
          className="text-2xl font-black font-mono text-[#00f5ff]"
          style={{ textShadow: '0 0 10px #00f5ff' }}
        >
          {Math.round(score).toLocaleString()}
        </motion.p>
      </motion.div>

      {/* Center — difficulty badge */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-black/50 rounded px-3 py-1 backdrop-blur-sm border"
        style={{ borderColor: `${diffColor}50`, boxShadow: `0 0 10px ${diffColor}20` }}
      >
        <p
          className="font-mono text-xs font-bold tracking-widest"
          style={{ color: diffColor, textShadow: `0 0 8px ${diffColor}` }}
        >
          {difficulty.toUpperCase()}
        </p>
      </motion.div>

      {/* High score */}
      <motion.div
        initial={{ x: 30, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className="bg-black/50 border border-[#ff00ff]/30 rounded px-4 py-2 backdrop-blur-sm text-right"
        style={{ boxShadow: '0 0 10px rgba(255,0,255,0.15)' }}
      >
        <p className="text-[#ff00ff]/50 font-mono text-xs tracking-widest">BEST</p>
        <p
          className="text-2xl font-black font-mono text-[#ff00ff]"
          style={{ textShadow: '0 0 10px #ff00ff' }}
        >
          {highScore.toLocaleString()}
        </p>
      </motion.div>
    </div>
  );
}
