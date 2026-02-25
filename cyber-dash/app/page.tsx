'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import StartScreen from '@/components/UI/StartScreen';
import GameOverScreen from '@/components/UI/GameOverScreen';
import ScoreDisplay from '@/components/UI/ScoreDisplay';
import ComboDisplay from '@/components/UI/ComboDisplay';
import { useGameStore } from '@/lib/gameStore';

const GameCanvas = dynamic(() => import('@/components/GameCanvas'), { ssr: false });

export default function HomePage() {
  const { isPlaying, gameOver, shakeIntensity } = useGameStore();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shakeIntensity > 0 && containerRef.current) {
      const el = containerRef.current;
      el.style.transform = `translate(${(Math.random() - 0.5) * shakeIntensity * 2}px, ${(Math.random() - 0.5) * shakeIntensity * 2}px)`;
      const id = setTimeout(() => {
        el.style.transform = 'translate(0, 0)';
      }, 100);
      return () => clearTimeout(id);
    }
  }, [shakeIntensity]);

  return (
    <main
      ref={containerRef}
      className="relative w-screen h-screen overflow-hidden bg-[#020010] transition-transform duration-100"
      style={{ touchAction: 'none' }}
    >
      {/* Game Canvas — always mounted after hydration */}
      {(isPlaying || gameOver) && <GameCanvas />}

      {/* HUD overlay — only while playing */}
      <AnimatePresence>
        {isPlaying && !gameOver && (
          <motion.div
            key="hud"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute inset-0 pointer-events-none z-10"
          >
            <ScoreDisplay />
            <ComboDisplay />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Start screen */}
      <AnimatePresence>
        {!isPlaying && !gameOver && (
          <motion.div
            key="start"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 z-20"
          >
            <StartScreen />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game over screen */}
      <AnimatePresence>
        {gameOver && (
          <motion.div
            key="gameover"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            transition={{ duration: 0.4, type: 'spring', stiffness: 200 }}
            className="absolute inset-0 z-20"
          >
            <GameOverScreen />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Corner decorations */}
      <div className="absolute top-0 left-0 w-16 h-16 border-l-2 border-t-2 border-[#00f5ff] opacity-40 pointer-events-none z-30" />
      <div className="absolute top-0 right-0 w-16 h-16 border-r-2 border-t-2 border-[#00f5ff] opacity-40 pointer-events-none z-30" />
      <div className="absolute bottom-0 left-0 w-16 h-16 border-l-2 border-b-2 border-[#00f5ff] opacity-40 pointer-events-none z-30" />
      <div className="absolute bottom-0 right-0 w-16 h-16 border-r-2 border-b-2 border-[#00f5ff] opacity-40 pointer-events-none z-30" />
    </main>
  );
}
