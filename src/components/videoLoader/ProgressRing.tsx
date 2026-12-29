import React, { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import {
  computeContinuousTarget,
  stepSpringProgress,
} from '../../utils/progressAnimator';

export type ProgressRingPhase =
  | 'idle'
  | 'fetching'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'error';

interface ProgressRingProps {
  phase: ProgressRingPhase;
  progress: number;
  size?: number;
  strokeWidth?: number;
  isDark: boolean;
  accentHex: string;
  ringStartHex: string;
  ringMidHex: string;
  ringEndHex: string;
  errorColor: string;
  statusLabel: string;
  downloadingLabel: string;
  showCompletedCheck: boolean;
  onSweepComplete: () => void;
}

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = String(hex || '').trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [56, 189, 248];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

/**
 * Isolated HiDPI Canvas circular progress ring.
 * Runs at native 60/120fps with ZERO React re-renders per frame and ZERO
 * expensive SVG feGaussianBlur repaints.
 */
export const ProgressRing: React.FC<ProgressRingProps> = ({
  phase,
  progress,
  size = 188,
  strokeWidth = 5,
  isDark,
  accentHex,
  ringStartHex,
  ringMidHex,
  ringEndHex,
  errorColor,
  statusLabel,
  downloadingLabel,
  showCompletedCheck,
  onSweepComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const percentTextRef = useRef<HTMLSpanElement | null>(null);
  const labelTextRef = useRef<HTMLSpanElement | null>(null);

  const phaseRef = useRef<ProgressRingPhase>(phase);
  const targetRef = useRef<number>(progress);
  const displayRef = useRef<number>(phase === 'completed' && showCompletedCheck ? 100 : 0);
  const velocityRef = useRef<number>(0);
  const lastIntRef = useRef<number>(-1);
  const completedNotifiedRef = useRef<boolean>(showCompletedCheck);
  const finishTimerRef = useRef<number | null>(null);
  const onSweepCompleteRef = useRef(onSweepComplete);

  const themeRef = useRef({
    isDark,
    accentHex,
    ringStartHex,
    ringMidHex,
    ringEndHex,
    errorColor,
    statusLabel,
    downloadingLabel,
    showCompletedCheck,
  });

  phaseRef.current = phase;
  targetRef.current = progress;
  onSweepCompleteRef.current = onSweepComplete;
  themeRef.current = {
    isDark,
    accentHex,
    ringStartHex,
    ringMidHex,
    ringEndHex,
    errorColor,
    statusLabel,
    downloadingLabel,
    showCompletedCheck,
  };

  const wakeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (phase === 'idle' || phase === 'error') {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
      displayRef.current = 0;
      velocityRef.current = 0;
      lastIntRef.current = 0;
      completedNotifiedRef.current = false;
      if (percentTextRef.current) percentTextRef.current.textContent = '0';
      if (labelTextRef.current) labelTextRef.current.textContent = statusLabel;
    } else if (phase !== 'completed') {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
      completedNotifiedRef.current = false;
    }
    wakeLoopRef.current?.();
  }, [
    phase,
    progress,
    isDark,
    accentHex,
    ringStartHex,
    ringMidHex,
    ringEndHex,
    statusLabel,
    downloadingLabel,
    showCompletedCheck,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const center = size / 2;
    const radius = (size - 28) / 2;
    const startAngle = -Math.PI / 2;
    let rafId = 0;
    let lastTime = performance.now();

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const drawFrame = (now: number) => {
      rafId = 0;
      const dtMs = Math.max(4, Math.min(50, now - lastTime));
      lastTime = now;

      const curPhase = phaseRef.current;
      const theme = themeRef.current;

      if (curPhase === 'idle' || curPhase === 'error') {
        displayRef.current = 0;
        velocityRef.current = 0;
      } else if (prefersReducedMotion) {
        displayRef.current = curPhase === 'completed' ? 100 : targetRef.current;
        velocityRef.current = 0;
      } else {
        const dynamicTarget = computeContinuousTarget(
          curPhase,
          targetRef.current,
          displayRef.current,
          dtMs
        );
        const nextSpring = stepSpringProgress(
          { value: displayRef.current, velocity: velocityRef.current },
          dynamicTarget,
          dtMs
        );
        displayRef.current = nextSpring.value;
        velocityRef.current = nextSpring.velocity;
      }

      const pctFloat = displayRef.current;
      const pctInt = Math.max(0, Math.min(100, Math.round(pctFloat)));

      // Update percentage & label DOM text directly without React re-renders
      if (percentTextRef.current && pctInt !== lastIntRef.current) {
        lastIntRef.current = pctInt;
        percentTextRef.current.textContent = String(pctInt);
      }
      if (labelTextRef.current) {
        const nextLabel =
          curPhase === 'completed' && pctFloat < 99.5
            ? theme.downloadingLabel
            : theme.statusLabel;
        if (labelTextRef.current.textContent !== nextLabel) {
          labelTextRef.current.textContent = nextLabel;
        }
      }

      // Schedule checkmark transition right after ring smoothly reaches 100%
      if (
        curPhase === 'completed' &&
        pctFloat >= 99.85 &&
        !completedNotifiedRef.current &&
        finishTimerRef.current === null
      ) {
        completedNotifiedRef.current = true;
        finishTimerRef.current = window.setTimeout(() => {
          finishTimerRef.current = null;
          onSweepCompleteRef.current();
        }, prefersReducedMotion ? 0 : 170);
      }

      // Render crisp HiDPI frame
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      // 1. Recessed base ring track
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.strokeStyle = theme.isDark
        ? 'rgba(255, 255, 255, 0.10)'
        : 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = strokeWidth;
      ctx.stroke();

      // 2. Completed concentric halo ring
      if (theme.showCompletedCheck && curPhase === 'completed') {
        ctx.beginPath();
        ctx.arc(center, center, radius - 14, 0, Math.PI * 2);
        ctx.fillStyle = rgba(theme.accentHex, 0.1);
        ctx.fill();
        ctx.strokeStyle = rgba(theme.accentHex, 0.32);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 3. Smooth glowing progress arc
      if (pctFloat > 0.08) {
        const sweepAngle = (pctFloat / 100) * Math.PI * 2;
        const endAngle = startAngle + sweepAngle;
        const arcFade = Math.min(1, pctFloat / 2.5);

        // Soft outer glow pass (layered translucent stroke — much faster & smoother than SVG blur)
        ctx.save();
        ctx.beginPath();
        ctx.arc(center, center, radius, startAngle, endAngle);
        ctx.strokeStyle = rgba(
          theme.accentHex,
          (theme.isDark ? 0.24 : 0.16) * arcFade
        );
        ctx.lineWidth = strokeWidth + 7;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();

        // Main gradient progress arc
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, theme.ringStartHex);
        grad.addColorStop(0.58, theme.ringMidHex);
        grad.addColorStop(1, theme.ringEndHex);

        ctx.save();
        ctx.globalAlpha = arcFade;
        ctx.beginPath();
        ctx.arc(center, center, radius, startAngle, endAngle);
        ctx.strokeStyle = grad;
        ctx.lineWidth =
          theme.showCompletedCheck && curPhase === 'completed'
            ? strokeWidth + 1
            : strokeWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();

        // 4. Flowing trailing sparks & luminous comet head while sweeping
        if (!theme.showCompletedCheck && pctFloat < 99.6) {
          const headX = center + Math.cos(endAngle) * radius;
          const headY = center + Math.sin(endAngle) * radius;
          const headFade =
            Math.min(1, pctFloat / 10) * Math.min(1, (100 - pctFloat) / 5);
          if (headFade > 0.01) {
            const tPhase = now * 0.0055;

            // Trailing micro-sparks fanned cleanly behind comet tip
            for (let i = 1; i <= 20; i += 1) {
              const trailRad = endAngle - i * 0.034;
              const wave = Math.sin(tPhase + i * 1.35) * 2.2;
              const spread = (((i * 7) % 5) - 2) * 2.6 + wave;
              const rDot = radius + spread;
              const dx = center + Math.cos(trailRad) * rDot;
              const dy = center + Math.sin(trailRad) * rDot;
              const dotRadius = i < 5 ? 1.7 : i < 12 ? 1.25 : 0.85;
              const alpha = Math.max(0, (0.78 - i * 0.036) * headFade);
              if (alpha <= 0.01) continue;
              ctx.beginPath();
              ctx.arc(dx, dy, dotRadius, 0, Math.PI * 2);
              ctx.fillStyle = rgba(theme.ringEndHex, alpha);
              ctx.fill();
            }

            // Radiant radial glow aura at comet tip (faded in smoothly from 0% to prevent bright flashes)
            const headGlow = ctx.createRadialGradient(
              headX,
              headY,
              0.5,
              headX,
              headY,
              15
            );
            headGlow.addColorStop(0, `rgba(255, 255, 255, ${0.95 * headFade})`);
            headGlow.addColorStop(0.28, rgba(theme.ringEndHex, 0.85 * headFade));
            headGlow.addColorStop(0.62, rgba(theme.accentHex, 0.34 * headFade));
            headGlow.addColorStop(1, rgba(theme.accentHex, 0));

            ctx.beginPath();
            ctx.arc(headX, headY, 15, 0, Math.PI * 2);
            ctx.fillStyle = headGlow;
            ctx.fill();

            // Crisp white spark core (also faded smoothly with headFade)
            ctx.beginPath();
            ctx.arc(headX, headY, 2.7, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${headFade})`;
            ctx.fill();
          }
        }
      }

      ctx.restore();

      const shouldContinue =
        curPhase === 'fetching' ||
        curPhase === 'downloading' ||
        (curPhase === 'completed' && !theme.showCompletedCheck);

      if (shouldContinue && !prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const wake = () => {
      if (rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    wakeLoopRef.current = wake;
    wake();

    return () => {
      wakeLoopRef.current = null;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
  }, [size, strokeWidth]);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
    };
  }, []);

  const isError = phase === 'error';
  const showCheck = phase === 'completed' && showCompletedCheck;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: `${size}px`, height: `${size}px` }}
      data-testid="videoloader-ring-container"
    >
      <canvas
        ref={canvasRef}
        style={{ width: `${size}px`, height: `${size}px` }}
        aria-hidden="true"
      />

      {/* Center Readout: smooth 60fps percentage sweep -> crisp checkmark */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        {showCheck ? (
          <div
            data-testid="videoloader-done-check"
            style={{
              backgroundColor: rgba(accentHex, isDark ? 0.22 : 0.14),
              borderColor: rgba(accentHex, 0.55),
              boxShadow: `0 0 28px ${rgba(accentHex, 0.35)}`,
            }}
            className="w-16 h-16 rounded-full border flex items-center justify-center transition-transform duration-200 scale-100"
          >
            <Check
              className="w-7 h-7"
              strokeWidth={2.5}
              style={{ color: isDark ? '#FFFFFF' : accentHex }}
            />
          </div>
        ) : (
          <>
            <div className="flex items-baseline leading-none">
              <span
                ref={percentTextRef}
                data-testid="videoloader-percent"
                className="text-[42px] font-semibold tracking-tight tabular-nums"
                style={{ color: 'var(--text-primary)' }}
              >
                {Math.max(0, Math.min(100, Math.round(displayRef.current)))}
              </span>
              <span
                className="text-base font-medium ml-0.5 tabular-nums"
                style={{ color: 'var(--text-muted)' }}
              >
                %
              </span>
            </div>
            <span
              ref={labelTextRef}
              data-testid="videoloader-status-label"
              className="text-[11.5px] font-medium mt-1.5"
              style={{ color: isError ? errorColor : 'var(--text-muted)' }}
            >
              {statusLabel}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
