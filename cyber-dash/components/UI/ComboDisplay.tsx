'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/lib/gameStore';

const MILESTONE_LABELS: Record<number, string> = {
  5:  '× 2 COMBO!',
  10: '× 3 COMBO!',
  20: '× 5 ULTRA!!',
};

const MULTIPLIER_COLORS: Record<number, string> = {
  1: '#00f5ff',
  2: '#39ff14',
  3: '#ff6600',
  5: '#ff00ff',
};

export default function ComboDisplay() {
  const { comboCount, multiplier, lastComboMilestone } = useGameStore();
  const prevMilestone = useRef(lastComboMilestone);
  const showMilestone = lastComboMilestone !== prevMilestone.current;

  useEffect(() => {
    prevMilestone.current = lastComboMilestone;
  }, [lastComboMilestone]);

  const color = MULTIPLIER_COLORS[multiplier] ?? '#00f5ff';
  const showCombo = comboCount >= 2;

  return (
    <div className="absolute bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-10 gap-2">
      {/* Milestone popup */}
      <AnimatePresence>
        {lastComboMilestone > 0 && MILESTONE_LABELS[lastComboMilestone] && (
          <motion.div
            key={`milestone-${lastComboMilestone}`}
            initial={{ y: 20, opacity: 0, scale: 0.6 }}
            animate={{ y: -10, opacity: 1, scale: 1.1 }}
            exit={{ y: -40, opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 300, damping: 15 }}
            className="font-mono font-black text-xl md:text-3xl tracking-widest"
            style={{
              color,
              textShadow: `0 0 15px ${color}, 0 0 30px ${color}`,
            }}
          >
            {MILESTONE_LABELS[lastComboMilestone]}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Combo counter */}
      <AnimatePresence>
        {showCombo && (
          <motion.div
            key="combo"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            className="flex items-center gap-2 bg-black/50 backdrop-blur-sm border rounded-full px-5 py-2"
            style={{ borderColor: `${color}60`, boxShadow: `0 0 15px ${color}30` }}
          >
            <motion.span
              key={comboCount}
              initial={{ scale: 1.5, color: '#ffffff' }}
              animate={{ scale: 1, color }}
              transition={{ duration: 0.2 }}
              className="font-mono font-black text-2xl tabular-nums"
              style={{ textShadow: `0 0 10px ${color}` }}
            >
              {comboCount}
            </motion.span>
            <span className="font-mono text-sm text-white/50 tracking-widest">COMBO</span>
            {multiplier > 1 && (
              <motion.span
                key={multiplier}
                initial={{ scale: 1.8 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400 }}
                className="font-mono font-black text-base"
                style={{ color, textShadow: `0 0 10px ${color}` }}
              >
                ×{multiplier}
              </motion.span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progress bar to next multiplier */}
      {showCombo && multiplier < 5 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="w-40 h-1 bg-white/10 rounded-full overflow-hidden"
        >
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
            animate={{
              width: `${Math.min(100, (comboCount / (multiplier >= 3 ? 20 : multiplier >= 2 ? 10 : 5)) * 100)}%`,
            }}
            transition={{ duration: 0.2 }}
          />
        </motion.div>
      )}
    </div>
  );
}
