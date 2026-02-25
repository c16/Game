'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useGameStore } from '@/lib/gameStore';
import {
  rectsOverlap,
  randInt,
  randFloat,
  lerp,
  easeOutCubic,
  drawGlowRect,
  drawGlowCircle,
  drawRoundedRect,
  clamp,
  cappedDelta,
  rgbToRgba,
} from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Player {
  lane: number;
  targetLane: number;
  x: number;
  y: number;
  w: number;
  h: number;
  velY: number;
  isJumping: boolean;
  jumpCount: number;
  groundY: number;
  scaleX: number;
  scaleY: number;
  trailPoints: Array<{ x: number; y: number; alpha: number }>;
  invincible: number; // frames of invincibility after hit
  dashCooldown: number;
  isDashing: boolean;
  dashTimer: number;
}

interface Obstacle {
  id: number;
  lane: number;
  x: number;
  y: number;
  w: number;
  h: number;
  type: 'laser' | 'drone' | 'wall';
  color: string;
  glowColor: string;
  sinOffset: number;
}

interface Orb {
  id: number;
  lane: number;
  x: number;
  y: number;
  r: number;
  collected: boolean;
  pulsePhase: number;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  color: string;
  type: 'spark' | 'orb' | 'trail';
}

interface BuildingBg {
  x: number;
  w: number;
  h: number;
  color: string;
  windowRows: number;
  windowCols: number;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const LANES = 4;
const GRAVITY = 1800;
const JUMP_VELOCITY = -620;
const DOUBLE_JUMP_VELOCITY = -520;
const DASH_DURATION = 0.15;
const DASH_SPEED_MULTIPLIER = 3;
const LANE_CHANGE_SPEED = 18;

const DIFFICULTY_CONFIGS = {
  easy:    { baseSpeed: 320, speedIncrement: 8,  obstacleInterval: 2.2, orbInterval: 1.2 },
  medium:  { baseSpeed: 440, speedIncrement: 12, obstacleInterval: 1.6, orbInterval: 0.9 },
  insane:  { baseSpeed: 600, speedIncrement: 18, obstacleInterval: 1.0, orbInterval: 0.65 },
};

const OBSTACLE_COLORS: Record<Obstacle['type'], { fill: string; glow: string }> = {
  laser: { fill: '#ff003c', glow: '#ff003c' },
  drone: { fill: '#ff6600', glow: '#ffaa00' },
  wall:  { fill: '#bf00ff', glow: '#bf00ff' },
};

const ORB_COLOR = '#00f5ff';
const PLAYER_COLOR = '#00f5ff';
const PLAYER_BODY_COLOR = '#00aaff';

let _idCounter = 0;
const nextId = () => ++_idCounter;

// ─── Sound Manager (Howler lazy-loaded) ───────────────────────────────────────

interface SoundManager {
  playJump: () => void;
  playCollect: () => void;
  playHit: () => void;
  playCombo: (milestone: number) => void;
  startBgm: () => void;
  stopBgm: () => void;
}

let soundManager: SoundManager | null = null;

const initSounds = async (): Promise<SoundManager> => {
  if (soundManager) return soundManager;
  // Howler is loaded client-side only
  const { Howl } = await import('howler');

  // Using short programmatic beeps via AudioContext as fallback since we have no assets
  const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();

  const beep = (freq: number, duration: number, type: OscillatorType = 'square', vol = 0.15) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, ctx.currentTime + duration);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch (_) { /* silent */ }
  };

  let bgmInterval: ReturnType<typeof setInterval> | null = null;
  const bgmNotes = [220, 261, 293, 349, 392, 440, 392, 349];
  let bgmIdx = 0;

  const manager: SoundManager = {
    playJump: () => beep(440, 0.12, 'sine', 0.12),
    playCollect: () => { beep(880, 0.08, 'sine', 0.1); beep(1100, 0.08, 'sine', 0.1); },
    playHit: () => { beep(110, 0.3, 'sawtooth', 0.2); beep(80, 0.4, 'square', 0.15); },
    playCombo: (milestone) => {
      const mult = milestone >= 20 ? 3 : milestone >= 10 ? 2 : 1.5;
      beep(660 * mult, 0.1, 'sine', 0.15);
      setTimeout(() => beep(880 * mult, 0.15, 'sine', 0.15), 100);
    },
    startBgm: () => {
      if (bgmInterval) return;
      bgmInterval = setInterval(() => {
        beep(bgmNotes[bgmIdx % bgmNotes.length], 0.18, 'square', 0.04);
        bgmIdx++;
      }, 220);
    },
    stopBgm: () => {
      if (bgmInterval) { clearInterval(bgmInterval); bgmInterval = null; }
    },
  };

  // Suppress unused Howl warning – we loaded it for side effects / future use
  void Howl;

  soundManager = manager;
  return manager;
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { isPlaying, gameOver, difficulty, addScore, incrementCombo, resetCombo, endGame, triggerShake, lastComboMilestone } = useGameStore();

  // We keep all mutable game state in a ref to avoid re-renders inside the rAF loop
  const stateRef = useRef<{
    player: Player;
    obstacles: Obstacle[];
    orbs: Orb[];
    particles: Particle[];
    floatingTexts: FloatingText[];
    buildings: BuildingBg[];
    gameSpeed: number;
    speedIncrement: number;
    obstacleTimer: number;
    obstacleInterval: number;
    orbTimer: number;
    orbInterval: number;
    time: number;
    frameCount: number;
    bgOffset: number;
    laneXs: number[];
    canvasW: number;
    canvasH: number;
    groundY: number;
    lanePlatformY: number;
    isAlive: boolean;
    slowMoTimer: number;
    flashTimer: number;
    sounds: SoundManager | null;
    lastMilestone: number;
    scoreAccumulator: number;
    scoreTimer: number;
  } | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef<{ startX: number; startY: number; startTime: number } | null>(null);
  const lastTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const addScoreRef = useRef(addScore);
  const incrementComboRef = useRef(incrementCombo);
  const resetComboRef = useRef(resetCombo);
  const endGameRef = useRef(endGame);
  const triggerShakeRef = useRef(triggerShake);

  useEffect(() => { addScoreRef.current = addScore; }, [addScore]);
  useEffect(() => { incrementComboRef.current = incrementCombo; }, [incrementCombo]);
  useEffect(() => { resetComboRef.current = resetCombo; }, [resetCombo]);
  useEffect(() => { endGameRef.current = endGame; }, [endGame]);
  useEffect(() => { triggerShakeRef.current = triggerShake; }, [triggerShake]);

  useEffect(() => {
    if (stateRef.current && lastComboMilestone !== stateRef.current.lastMilestone) {
      stateRef.current.lastMilestone = lastComboMilestone;
      if (lastComboMilestone > 0) {
        stateRef.current.sounds?.playCombo(lastComboMilestone);
      }
    }
  }, [lastComboMilestone]);

  const getLaneX = useCallback((lane: number, laneXs: number[]): number => {
    return laneXs[clamp(lane, 0, LANES - 1)];
  }, []);

  const spawnObstacle = useCallback((gs: NonNullable<typeof stateRef.current>) => {
    const lane = randInt(0, LANES - 1);
    const type = randChoice<Obstacle['type']>(['laser', 'drone', 'wall']);
    const colors = OBSTACLE_COLORS[type];
    let h = 40, y = gs.lanePlatformY - 40;

    if (type === 'laser') {
      h = randInt(20, 60);
      y = gs.lanePlatformY - h;
    } else if (type === 'drone') {
      h = 30;
      y = gs.lanePlatformY - 80 - randInt(0, 40);
    } else {
      h = randInt(50, 90);
      y = gs.lanePlatformY - h;
    }

    gs.obstacles.push({
      id: nextId(),
      lane,
      x: gs.canvasW + 40,
      y,
      w: type === 'laser' ? 12 : 36,
      h,
      type,
      color: colors.fill,
      glowColor: colors.glow,
      sinOffset: Math.random() * Math.PI * 2,
    });
  }, []);

  const spawnOrb = useCallback((gs: NonNullable<typeof stateRef.current>) => {
    const lane = randInt(0, LANES - 1);
    gs.orbs.push({
      id: nextId(),
      lane,
      x: gs.canvasW + 20,
      y: gs.lanePlatformY - 50,
      r: 12,
      collected: false,
      pulsePhase: Math.random() * Math.PI * 2,
    });
  }, []);

  const spawnParticles = useCallback((
    gs: NonNullable<typeof stateRef.current>,
    x: number,
    y: number,
    count: number,
    color: string,
    type: Particle['type'] = 'spark'
  ) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + randFloat(-0.3, 0.3);
      const speed = randFloat(80, 280);
      gs.particles.push({
        id: nextId(),
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - randFloat(50, 150),
        life: 1,
        maxLife: randFloat(0.4, 0.9),
        r: type === 'orb' ? randFloat(3, 8) : randFloat(2, 5),
        color,
        type,
      });
    }
  }, []);

  const spawnFloatingText = useCallback((
    gs: NonNullable<typeof stateRef.current>,
    x: number,
    y: number,
    text: string,
    color: string
  ) => {
    gs.floatingTexts.push({
      id: nextId(),
      x,
      y,
      text,
      color,
      life: 1,
      maxLife: 1.2,
    });
  }, []);

  const generateBuildings = useCallback((canvasW: number, canvasH: number): BuildingBg[] => {
    const bgs: BuildingBg[] = [];
    let x = 0;
    while (x < canvasW + 200) {
      const w = randInt(60, 120);
      const h = randInt(canvasH * 0.2, canvasH * 0.6);
      const brightness = randInt(10, 25);
      bgs.push({
        x,
        w,
        h,
        color: `rgb(${brightness},${brightness},${brightness + 10})`,
        windowRows: randInt(3, 8),
        windowCols: randInt(2, 5),
      });
      x += w + randInt(5, 20);
    }
    return bgs;
  }, []);

  const initGame = useCallback(async (canvas: HTMLCanvasElement) => {
    const W = canvas.width;
    const H = canvas.height;
    const groundY = H - 60;
    const lanePlatformY = groundY;

    const padding = W * 0.12;
    const laneW = (W - padding * 2) / LANES;
    const laneXs = Array.from({ length: LANES }, (_, i) => padding + laneW * i + laneW / 2 - 18);

    const cfg = DIFFICULTY_CONFIGS[useGameStore.getState().difficulty];

    const player: Player = {
      lane: 1,
      targetLane: 1,
      x: laneXs[1],
      y: lanePlatformY - 48,
      w: 36,
      h: 48,
      velY: 0,
      isJumping: false,
      jumpCount: 0,
      groundY: lanePlatformY - 48,
      scaleX: 1,
      scaleY: 1,
      trailPoints: [],
      invincible: 0,
      dashCooldown: 0,
      isDashing: false,
      dashTimer: 0,
    };

    const sounds = await initSounds();
    sounds.startBgm();

    stateRef.current = {
      player,
      obstacles: [],
      orbs: [],
      particles: [],
      floatingTexts: [],
      buildings: generateBuildings(W, H),
      gameSpeed: cfg.baseSpeed,
      speedIncrement: cfg.speedIncrement,
      obstacleTimer: 0,
      obstacleInterval: cfg.obstacleInterval,
      orbTimer: 0,
      orbInterval: cfg.orbInterval,
      time: 0,
      frameCount: 0,
      bgOffset: 0,
      laneXs,
      canvasW: W,
      canvasH: H,
      groundY,
      lanePlatformY,
      isAlive: true,
      slowMoTimer: 0,
      flashTimer: 0,
      sounds,
      lastMilestone: 0,
      scoreAccumulator: 0,
      scoreTimer: 0,
    };
  }, [generateBuildings]);

  const handleJump = useCallback(() => {
    const gs = stateRef.current;
    if (!gs || !gs.isAlive) return;
    const p = gs.player;
    if (!p.isJumping) {
      p.velY = JUMP_VELOCITY;
      p.isJumping = true;
      p.jumpCount = 1;
      p.scaleX = 0.7;
      p.scaleY = 1.4;
      gs.sounds?.playJump();
      spawnParticles(gs, p.x + p.w / 2, p.y + p.h, 6, '#00f5ff', 'spark');
    } else if (p.jumpCount < 2) {
      p.velY = DOUBLE_JUMP_VELOCITY;
      p.jumpCount = 2;
      p.scaleX = 1.3;
      p.scaleY = 0.7;
      gs.sounds?.playJump();
      spawnParticles(gs, p.x + p.w / 2, p.y + p.h / 2, 10, '#bf00ff', 'spark');
    }
  }, [spawnParticles]);

  const handleDash = useCallback(() => {
    const gs = stateRef.current;
    if (!gs || !gs.isAlive) return;
    const p = gs.player;
    if (p.dashCooldown <= 0) {
      p.isDashing = true;
      p.dashTimer = DASH_DURATION;
      p.dashCooldown = 0.8;
      p.invincible = 20;
      p.scaleX = 1.6;
      p.scaleY = 0.6;
      spawnParticles(gs, p.x + p.w / 2, p.y + p.h / 2, 15, '#ff00ff', 'spark');
    }
  }, [spawnParticles]);

  const handleLaneChange = useCallback((dir: number) => {
    const gs = stateRef.current;
    if (!gs || !gs.isAlive) return;
    const p = gs.player;
    p.targetLane = clamp(p.targetLane + dir, 0, LANES - 1);
  }, []);

  // ─── Update ──────────────────────────────────────────────────────────────────

  const update = useCallback((dtRaw: number) => {
    const gs = stateRef.current;
    if (!gs || !gs.isAlive) return;

    const slowMoScale = gs.slowMoTimer > 0 ? 0.2 : 1;
    const dt = cappedDelta(dtRaw) / 1000 * slowMoScale;
    gs.time += dt;
    gs.frameCount++;

    if (gs.slowMoTimer > 0) gs.slowMoTimer -= dtRaw / 1000;
    if (gs.flashTimer > 0) gs.flashTimer -= dtRaw / 1000;

    const speed = gs.gameSpeed * (gs.player.isDashing ? DASH_SPEED_MULTIPLIER : 1);
    gs.bgOffset = (gs.bgOffset + speed * 0.3 * dt) % gs.canvasW;

    // Speed ramp
    gs.gameSpeed = Math.min(gs.gameSpeed + gs.speedIncrement * dt, 1200);

    // Spawning
    gs.obstacleTimer -= dt;
    if (gs.obstacleTimer <= 0) {
      spawnObstacle(gs);
      gs.obstacleTimer = gs.obstacleInterval * (1 + randFloat(-0.2, 0.2));
      gs.obstacleInterval = Math.max(gs.obstacleInterval - 0.002, 0.5);
    }

    gs.orbTimer -= dt;
    if (gs.orbTimer <= 0) {
      spawnOrb(gs);
      gs.orbTimer = gs.orbInterval * (1 + randFloat(-0.3, 0.3));
    }

    // Score ticker
    gs.scoreTimer += dt;
    if (gs.scoreTimer >= 0.1) {
      addScoreRef.current(1);
      gs.scoreTimer = 0;
    }

    // Player
    const p = gs.player;
    if (p.invincible > 0) p.invincible--;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      if (p.dashTimer <= 0) p.isDashing = false;
    }

    // Lane movement
    const targetX = getLaneX(p.targetLane, gs.laneXs);
    p.x = lerp(p.x, targetX, LANE_CHANGE_SPEED * dt);

    // Gravity & jumping
    if (p.isJumping) {
      p.velY += GRAVITY * dt;
      p.y += p.velY * dt;
      if (p.y >= p.groundY) {
        p.y = p.groundY;
        p.velY = 0;
        p.isJumping = false;
        p.jumpCount = 0;
        p.scaleX = 1.3;
        p.scaleY = 0.7;
      }
    }

    // Squash/stretch recovery
    p.scaleX = lerp(p.scaleX, 1, 12 * dt);
    p.scaleY = lerp(p.scaleY, 1, 12 * dt);

    // Trail
    p.trailPoints.unshift({ x: p.x + p.w / 2, y: p.y + p.h / 2, alpha: 1 });
    p.trailPoints = p.trailPoints.slice(0, 18).map((pt, i) => ({ ...pt, alpha: 1 - i / 18 }));

    // Obstacles
    for (let i = gs.obstacles.length - 1; i >= 0; i--) {
      const obs = gs.obstacles[i];
      obs.x -= speed * dt;
      if (obs.type === 'drone') {
        obs.y = gs.lanePlatformY - 80 - Math.sin(gs.time * 3 + obs.sinOffset) * 20;
      }
      if (obs.x + obs.w < -50) {
        gs.obstacles.splice(i, 1);
        continue;
      }

      if (p.invincible <= 0 && rectsOverlap({ x: p.x, y: p.y, w: p.w, h: p.h }, { x: obs.x, y: obs.y, w: obs.w, h: obs.h })) {
        // CRASH
        gs.isAlive = false;
        gs.slowMoTimer = 1.5;
        gs.flashTimer = 0.3;
        triggerShakeRef.current(16);
        spawnParticles(gs, p.x + p.w / 2, p.y + p.h / 2, 40, '#ff003c', 'spark');
        spawnParticles(gs, p.x + p.w / 2, p.y + p.h / 2, 20, '#ff6600', 'orb');
        gs.sounds?.playHit();
        gs.sounds?.stopBgm();
        resetComboRef.current();
        setTimeout(() => endGameRef.current(), 1200);
        return;
      }
    }

    // Orbs
    for (let i = gs.orbs.length - 1; i >= 0; i--) {
      const orb = gs.orbs[i];
      orb.x -= speed * dt;
      orb.pulsePhase += dt * 4;
      if (orb.x + orb.r < -10) {
        if (!orb.collected) resetComboRef.current();
        gs.orbs.splice(i, 1);
        continue;
      }
      if (!orb.collected && rectsOverlap(
        { x: p.x, y: p.y, w: p.w, h: p.h },
        { x: orb.x - orb.r, y: orb.y - orb.r, w: orb.r * 2, h: orb.r * 2 }
      )) {
        orb.collected = true;
        incrementComboRef.current();
        const { multiplier } = useGameStore.getState();
        addScoreRef.current(10);
        spawnParticles(gs, orb.x, orb.y, 16, ORB_COLOR, 'orb');
        spawnFloatingText(gs, orb.x, orb.y - 20, multiplier > 1 ? `+${10 * multiplier} ×${multiplier}` : '+10', '#00f5ff');
        gs.sounds?.playCollect();
        gs.orbs.splice(i, 1);
      }
    }

    // Particles
    for (let i = gs.particles.length - 1; i >= 0; i--) {
      const pt = gs.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.life -= dt / pt.maxLife;
      if (pt.life <= 0) gs.particles.splice(i, 1);
    }

    // Floating texts
    for (let i = gs.floatingTexts.length - 1; i >= 0; i--) {
      const ft = gs.floatingTexts[i];
      ft.y -= 60 * dt;
      ft.life -= dt / ft.maxLife;
      if (ft.life <= 0) gs.floatingTexts.splice(i, 1);
    }

    // Key input continuous
    if (keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA')) {
      // handled on keydown
    }
  }, [getLaneX, spawnObstacle, spawnOrb, spawnParticles, spawnFloatingText]);

  // ─── Draw ─────────────────────────────────────────────────────────────────────

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    const gs = stateRef.current;
    if (!gs) return;
    const { canvasW: W, canvasH: H } = gs;

    // Background
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#020010');
    grad.addColorStop(0.6, '#0a0025');
    grad.addColorStop(1, '#10002a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    ctx.save();
    for (let i = 0; i < 60; i++) {
      const sx = ((i * 137.5 + gs.bgOffset * 0.1) % W);
      const sy = (i * 73) % (H * 0.5);
      const brightness = 0.3 + 0.5 * Math.sin(gs.time * 2 + i);
      ctx.fillStyle = `rgba(255,255,255,${brightness})`;
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.restore();

    // Buildings (parallax background)
    ctx.save();
    for (const b of gs.buildings) {
      const bx = ((b.x - gs.bgOffset * 0.4) % (W + 200)) - 100;
      ctx.fillStyle = b.color;
      ctx.fillRect(bx, H - gs.groundY - b.h + 60, b.w, b.h);

      // Windows
      const ww = b.w / b.windowCols * 0.45;
      const wh = b.h / b.windowRows * 0.4;
      for (let r = 0; r < b.windowRows; r++) {
        for (let c = 0; c < b.windowCols; c++) {
          const wx = bx + (b.w / b.windowCols) * c + (b.w / b.windowCols) * 0.25;
          const wy = H - gs.groundY - b.h + 60 + (b.h / b.windowRows) * r + (b.h / b.windowRows) * 0.2;
          const on = Math.sin(gs.time * 0.3 + r * c + b.x) > 0.1;
          if (on) {
            ctx.shadowBlur = 6;
            ctx.shadowColor = '#00f5ff';
            ctx.fillStyle = Math.random() > 0.97 ? '#ff00ff' : '#00f5ff';
            ctx.globalAlpha = 0.5 + 0.3 * Math.sin(gs.time + r * c);
            ctx.fillRect(wx, wy, ww, wh);
            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;
          }
        }
      }
    }
    ctx.restore();

    // Ground platform
    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#00f5ff';
    ctx.fillStyle = '#00f5ff';
    ctx.fillRect(0, gs.lanePlatformY + 48, W, 3);
    ctx.shadowBlur = 0;

    // Lane dividers
    for (let i = 0; i <= LANES; i++) {
      const padding = W * 0.12;
      const laneW = (W - padding * 2) / LANES;
      const lx = padding + laneW * i;
      ctx.strokeStyle = 'rgba(0,245,255,0.12)';
      ctx.lineWidth = 1;
      ctx.setLineDash([8, 16]);
      ctx.lineDashOffset = -(gs.bgOffset * 0.5) % 24;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Obstacles
    for (const obs of gs.obstacles) {
      ctx.save();
      ctx.shadowBlur = 20;
      ctx.shadowColor = obs.glowColor;
      ctx.fillStyle = obs.color;
      if (obs.type === 'laser') {
        drawRoundedRect(ctx, obs.x, obs.y, obs.w, obs.h, 4);
        ctx.fill();
        // Laser beam horizontal
        ctx.shadowBlur = 30;
        ctx.fillStyle = rgbToRgba(obs.glowColor, 0.5);
        ctx.fillRect(-10, obs.y + obs.h / 2 - 2, obs.x + obs.w, 4);
      } else if (obs.type === 'drone') {
        // Drone body
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, obs.h / 2, 0, Math.PI * 2);
        ctx.fill();
        // Rotors
        ctx.strokeStyle = obs.glowColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx - obs.w / 2, cy, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + obs.w / 2, cy, 8, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Wall
        drawRoundedRect(ctx, obs.x, obs.y, obs.w, obs.h, 6);
        ctx.fill();
        // Grid pattern
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        for (let yi = obs.y; yi < obs.y + obs.h; yi += 12) {
          ctx.beginPath();
          ctx.moveTo(obs.x, yi);
          ctx.lineTo(obs.x + obs.w, yi);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Orbs
    for (const orb of gs.orbs) {
      const pulse = 1 + 0.2 * Math.sin(orb.pulsePhase);
      drawGlowCircle(ctx, orb.x, orb.y, orb.r * pulse, ORB_COLOR, 25);
      // Inner glow
      ctx.save();
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r * 0.4 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player trail
    const p = gs.player;
    ctx.save();
    for (let i = p.trailPoints.length - 1; i >= 0; i--) {
      const pt = p.trailPoints[i];
      const a = pt.alpha * (p.isDashing ? 0.8 : 0.25);
      ctx.shadowBlur = p.isDashing ? 20 : 10;
      ctx.shadowColor = p.isDashing ? '#ff00ff' : PLAYER_COLOR;
      ctx.fillStyle = p.isDashing
        ? `rgba(255,0,255,${a})`
        : `rgba(0,245,255,${a})`;
      const sz = (p.w * 0.5) * (1 - i / p.trailPoints.length);
      ctx.fillRect(pt.x - sz / 2, pt.y - sz / 2, sz, sz);
    }
    ctx.restore();

    // Player
    if (gs.isAlive || gs.flashTimer > 0) {
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      ctx.scale(p.scaleX, p.scaleY);

      const flash = gs.flashTimer > 0;
      const playerColor = flash ? '#ffffff' : (p.invincible % 4 < 2 ? PLAYER_BODY_COLOR : '#00aaff');

      ctx.shadowBlur = flash ? 40 : 20;
      ctx.shadowColor = flash ? '#ffffff' : PLAYER_COLOR;

      // Body
      ctx.fillStyle = playerColor;
      drawRoundedRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 6);
      ctx.fill();

      // Visor
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#00f5ff';
      ctx.fillStyle = '#00f5ff';
      ctx.fillRect(-p.w * 0.3, -p.h * 0.25, p.w * 0.6, p.h * 0.12);

      // Legs animation
      const legOff = p.isJumping ? 0 : Math.sin(gs.time * 8) * 5;
      ctx.fillStyle = '#0066cc';
      ctx.fillRect(-p.w * 0.35, p.h * 0.2, p.w * 0.25, p.h * 0.3 + legOff);
      ctx.fillRect(p.w * 0.1, p.h * 0.2, p.w * 0.25, p.h * 0.3 - legOff);

      // Katana glow
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#ff00ff';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.moveTo(p.w * 0.3, -p.h * 0.4);
      ctx.lineTo(p.w * 0.7, -p.h * 0.1);
      ctx.stroke();

      ctx.restore();
    }

    // Particles
    for (const pt of gs.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.shadowBlur = pt.type === 'orb' ? 15 : 8;
      ctx.shadowColor = pt.color;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating texts
    for (const ft of gs.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = ft.life;
      ctx.shadowBlur = 12;
      ctx.shadowColor = ft.color;
      ctx.fillStyle = ft.color;
      ctx.font = `bold ${Math.round(14 + (1 - ft.life) * 6)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Flash overlay
    if (gs.flashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = gs.flashTimer * 0.6;
      ctx.fillStyle = '#ff003c';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.85);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, 'rgba(2,0,16,0.7)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }, []);

  // ─── Game Loop ────────────────────────────────────────────────────────────────

  const loop = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dt = lastTimeRef.current ? timestamp - lastTimeRef.current : 16;
    lastTimeRef.current = timestamp;

    update(dt);
    draw(ctx);

    if (useGameStore.getState().isPlaying) {
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [update, draw]);

  // ─── Resize ───────────────────────────────────────────────────────────────────

  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (stateRef.current) {
      stateRef.current.canvasW = canvas.width;
      stateRef.current.canvasH = canvas.height;
      stateRef.current.groundY = canvas.height - 60;
      stateRef.current.lanePlatformY = canvas.height - 60;
      const W = canvas.width;
      const padding = W * 0.12;
      const laneW = (W - padding * 2) / LANES;
      stateRef.current.laneXs = Array.from({ length: LANES }, (_, i) => padding + laneW * i + laneW / 2 - 18);
    }
  }, []);

  // ─── Input ────────────────────────────────────────────────────────────────────

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current?.isAlive) return;
      keysRef.current.add(e.code);
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          handleLaneChange(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          handleLaneChange(1);
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          handleJump();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyZ':
          e.preventDefault();
          handleDash();
          break;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleJump, handleDash, handleLaneChange]);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      touchRef.current = { startX: t.clientX, startY: t.clientY, startTime: Date.now() };
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!touchRef.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchRef.current.startX;
      const dy = t.clientY - touchRef.current.startY;
      const dt = Date.now() - touchRef.current.startTime;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (dt < 250 && absDx < 20 && absDy < 20) {
        // Tap = jump
        handleJump();
      } else if (absDx > 40 && absDx > absDy) {
        handleLaneChange(dx > 0 ? 1 : -1);
      } else if (absDy > 40 && dy < 0) {
        handleJump();
      } else if (absDy > 40 && dy > 0) {
        handleDash();
      }
      touchRef.current = null;
    };
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [handleJump, handleDash, handleLaneChange]);

  // ─── Lifecycle ────────────────────────────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isPlaying) return;

    resize();
    window.addEventListener('resize', resize);

    initGame(canvas).then(() => {
      lastTimeRef.current = 0;
      rafRef.current = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
      stateRef.current?.sounds?.stopBgm();
      stateRef.current = null;
    };
  }, [isPlaying, initGame, loop, resize]);

  // Mobile on-screen buttons
  const buttonClass =
    'pointer-events-auto select-none active:opacity-60 bg-black/40 border border-[#00f5ff]/40 text-[#00f5ff] font-mono text-lg rounded-lg px-4 py-3 touch-none';

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Mobile controls */}
      <div className="absolute bottom-6 left-0 right-0 flex justify-between px-6 pointer-events-none md:hidden z-10">
        <div className="flex gap-3">
          <button className={buttonClass} onTouchStart={(e) => { e.preventDefault(); handleLaneChange(-1); }}>◀</button>
          <button className={buttonClass} onTouchStart={(e) => { e.preventDefault(); handleLaneChange(1); }}>▶</button>
        </div>
        <div className="flex gap-3">
          <button className={buttonClass} onTouchStart={(e) => { e.preventDefault(); handleDash(); }}>DASH</button>
          <button className={buttonClass} onTouchStart={(e) => { e.preventDefault(); handleJump(); }}>JUMP</button>
        </div>
      </div>
    </div>
  );
}

function randChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
