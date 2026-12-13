import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../utils/soundEngine';

interface FluidKineticTextProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'span' | 'div';
  radius?: number;
  strength?: number;
  enableSound?: boolean;
}

/**
 * Fluid cursor-reactive typography: as the pointer sweeps over text,
 * nearby glyphs smoothly lift, scale, and shift toward warm gold along
 * a continuous Gaussian wave driven via direct DOM transforms at 60fps.
 */
export const FluidKineticText: React.FC<FluidKineticTextProps> = ({
  text,
  className = '',
  as: Tag = 'span',
  radius = 120,
  strength = 1,
  enableSound = false,
}) => {
  const containerRef = useRef<HTMLElement>(null);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const smoothPointerRef = useRef<{ x: number; y: number; init: boolean }>({
    x: -9999,
    y: -9999,
    init: false,
  });
  const currentWeightsRef = useRef<number[]>([]);
  const currentGlowsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);

  const nonSpaceCount = text.replace(/ /g, '').length;
  const isGoldBase = className.includes('gold-italic');

  useEffect(() => {
    reducedMotionRef.current =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    currentWeightsRef.current = new Array(nonSpaceCount).fill(0);
    currentGlowsRef.current = new Array(nonSpaceCount).fill(0);
    charRefs.current.length = nonSpaceCount;
  }, [nonSpaceCount]);

  useEffect(() => {
    if (reducedMotionRef.current) return;

    const sigma = Math.max(28, radius * 0.44);
    const twoSigmaSq = 2 * sigma * sigma;

    const animate = () => {
      const { x, y, active } = pointerRef.current;
      const sp = smoothPointerRef.current;

      if (active) {
        if (!sp.init) {
          sp.x = x;
          sp.y = y;
          sp.init = true;
        } else {
          sp.x += (x - sp.x) * 0.2;
          sp.y += (y - sp.y) * 0.2;
        }
      } else {
        sp.init = false;
      }

      let anyMoving = false;

      charRefs.current.forEach((el, idx) => {
        if (!el) return;
        let target = 0;

        if (active && sp.init) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const distSq = (sp.x - cx) * (sp.x - cx) + (sp.y - cy) * (sp.y - cy);
          target = Math.exp(-distSq / twoSigmaSq);
          if (target < 0.004) target = 0;
        }

        const prevDisp = currentWeightsRef.current[idx] ?? 0;
        const nextDisp = prevDisp + (target - prevDisp) * 0.125;
        currentWeightsRef.current[idx] = nextDisp < 0.0012 ? 0 : nextDisp;

        const prevGlow = currentGlowsRef.current[idx] ?? 0;
        const glowEase = target > prevGlow ? 0.11 : 0.062;
        const nextGlow = prevGlow + (target - prevGlow) * glowEase;
        currentGlowsRef.current[idx] = nextGlow < 0.0012 ? 0 : nextGlow;

        if (
          Math.abs(nextDisp - prevDisp) > 0.0005 ||
          Math.abs(nextGlow - prevGlow) > 0.0005 ||
          nextDisp > 0.0012 ||
          nextGlow > 0.0012
        ) {
          anyMoving = true;
        }

        const lift = -nextDisp * 5.8 * strength;
        const scale = 1 + nextDisp * 0.082 * strength;

        el.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;

        if (nextGlow > 0.0012) {
          const g = Math.min(1, nextGlow);
          if (isGoldBase) {
            const r = Math.round(222 + (255 - 222) * g);
            const gr = Math.round(200 + (246 - 200) * g);
            const b = Math.round(159 + (226 - 159) * g);
            el.style.color = `rgb(${r}, ${gr}, ${b})`;
          } else {
            const r = Math.round(244 + (255 - 244) * g);
            const gr = Math.round(239 + (232 - 239) * g);
            const b = Math.round(232 + (186 - 232) * g);
            el.style.color = `rgb(${r}, ${gr}, ${b})`;
          }
          const a1 = (g * 0.62).toFixed(3);
          const a2 = (g * 0.45).toFixed(3);
          const a3 = (g * 0.34).toFixed(3);
          el.style.textShadow = `0 0 ${(8 + g * 12).toFixed(1)}px rgba(255, 236, 188, ${a1}), 0 0 ${(18 + g * 24).toFixed(1)}px rgba(222, 200, 159, ${a2}), 0 6px ${(28 + g * 26).toFixed(1)}px rgba(185, 138, 61, ${a3})`;
        } else {
          el.style.color = '';
          el.style.textShadow = '';
        }
      });

      if (active || anyMoving) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        rafRef.current = null;
      }
    };

    const startLoop = () => {
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    const onMove = (e: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const pad = radius * 1.15;
      const inside =
        e.clientX >= rect.left - pad &&
        e.clientX <= rect.right + pad &&
        e.clientY >= rect.top - pad &&
        e.clientY <= rect.bottom + pad;

      if (inside) {
        if (!pointerRef.current.active && enableSound) {
          soundEngine.playHover();
        }
        pointerRef.current.x = e.clientX;
        pointerRef.current.y = e.clientY;
        pointerRef.current.active = true;
        startLoop();
      } else if (pointerRef.current.active) {
        pointerRef.current.active = false;
        startLoop();
      }
    };

    const onLeaveWindow = () => {
      if (pointerRef.current.active) {
        pointerRef.current.active = false;
        startLoop();
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeaveWindow);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeaveWindow);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [radius, strength, enableSound, isGoldBase]);

  let globalIdx = -1;
  const words = text.split(' ');

  return (
    <Tag
      ref={containerRef as React.RefObject<never>}
      className={`fluid-kinetic-text hoverable ${className}`}
      aria-label={text}
    >
      {words.map((word, wIdx) => (
        <React.Fragment key={wIdx}>
          <span className="fluid-kinetic-word" aria-hidden="true">
            {word.split('').map((char, cIdx) => {
              const idx = ++globalIdx;
              return (
                <span
                  key={cIdx}
                  ref={(el) => {
                    charRefs.current[idx] = el;
                  }}
                  className="fluid-kinetic-char"
                >
                  {char}
                </span>
              );
            })}
          </span>
          {wIdx < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </Tag>
  );
};
