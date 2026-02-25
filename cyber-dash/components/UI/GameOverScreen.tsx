'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '@/lib/gameStore';

export default function GameOverScreen() {
  const { score, highScore, restartGame, setDifficulty, difficulty } = useGameStore();
  const isNewHigh = score >= highScore && score > 0;
  const hasShownRef = useRef(false);

  useEffect(() => {
    hasShownRef.current = true;
  }, []);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.2 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 200, damping: 15 } },
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#020010]/85 backdrop-blur-sm overflow-hidden">
      {/* Particle bg effect */}
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 20 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 rounded-full bg-[#ff003c]"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              y: [0, -Math.random() * 200 - 50],
              x: [(Math.random() - 0.5) * 100],
              opacity: [0.8, 0],
              scale: [1, 0],
            }}
            transition={{
              duration: 1.5 + Math.random(),
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="z-10 flex flex-col items-center gap-4 px-6 w-full max-w-md"
      >
        {/* GAME OVER title */}
        <motion.div variants={itemVariants} className="text-center">
          <motion.h2
            className="text-4xl md:text-6xl font-black font-mono tracking-widest text-[#ff003c]"
            style={{ textShadow: '0 0 20px #ff003c, 0 0 40px #ff003c' }}
            animate={{ scale: [1, 1.02, 1] }}
            transition={{ duration: 0.5, repeat: Infinity }}
          >
            SYSTEM
          </motion.h2>
          <motion.h2
            className="text-4xl md:text-6xl font-black font-mono tracking-widest text-[#ff003c]"
            style={{ textShadow: '0 0 20px #ff003c, 0 0 40px #ff003c' }}
            animate={{ x: [0, -3, 3, -2, 2, 0] }}
            transition={{ duration: 0.3, repeat: Infinity, repeatDelay: 2 }}
          >
            FLATLINE
          </motion.h2>
        </motion.div>

        {/* Score */}
        <motion.div
          variants={itemVariants}
          className="text-center border border-[#00f5ff]/30 rounded px-8 py-4 w-full"
          style={{ background: 'rgba(0,245,255,0.04)', boxShadow: '0 0 15px rgba(0,245,255,0.1)' }}
        >
          <p className="text-[#00f5ff]/50 font-mono text-xs tracking-widest mb-1">FINAL SCORE</p>
          <motion.p
            className="text-4xl font-black font-mono text-[#00f5ff]"
            style={{ textShadow: '0 0 15px #00f5ff' }}
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, delay: 0.5 }}
          >
            {score.toLocaleString()}
          </motion.p>
        </motion.div>

        {/* New high score */}
        {isNewHigh && (
          <motion.div
            variants={itemVariants}
            className="text-center"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          >
            <p
              className="text-xl font-black font-mono tracking-widest text-[#ff00ff]"
              style={{ textShadow: '0 0 15px #ff00ff, 0 0 30px #ff00ff' }}
            >
              ★ NEW HIGH SCORE ★
            </p>
          </motion.div>
        )}

        {/* High score */}
        <motion.div variants={itemVariants} className="text-center">
          <p className="font-mono text-sm text-white/40">
            Best: <span className="text-[#ff00ff]/80">{highScore.toLocaleString()}</span>
          </p>
        </motion.div>

        {/* Buttons */}
        <motion.div variants={itemVariants} className="flex flex-col gap-3 w-full mt-2">
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.95 }}
            onClick={restartGame}
            className="w-full py-4 border-2 border-[#00f5ff] text-[#00f5ff] font-mono font-bold text-lg tracking-widest rounded uppercase"
            style={{
              background: 'rgba(0,245,255,0.08)',
              boxShadow: '0 0 20px rgba(0,245,255,0.3)',
            }}
          >
            ↺ RESPAWN
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setDifficulty(difficulty);
              useGameStore.setState({ isPlaying: false, gameOver: false });
            }}
            className="w-full py-3 border border-white/20 text-white/50 font-mono text-sm tracking-widest rounded uppercase hover:border-white/40 hover:text-white/70 transition-all"
          >
            ← MAIN MENU
          </motion.button>
        </motion.div>
      </motion.div>
    </div>
  );
}
