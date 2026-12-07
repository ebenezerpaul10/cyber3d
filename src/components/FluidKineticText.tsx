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
  const currentWeightsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);

  const nonSpaceCount = text.replace(/ /g, '').length;

  useEffect(() => {
    reducedMotionRef.current =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    currentWeightsRef.current = new Array(nonSpaceCount).fill(0);
    charRefs.current.length = nonSpaceCount;
  }, [nonSpaceCount]);

  useEffect(() => {
    if (reducedMotionRef.current) return;

    const animate = () => {
      const { x, y, active } = pointerRef.current;
      let anyMoving = false;

      charRefs.current.forEach((el, idx) => {
        if (!el) return;
        let target = 0;

        if (active) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const dist = Math.hypot(x - cx, y - cy);
          if (dist < radius) {
            const norm = 1 - dist / radius;
            // Smooth Gaussian-like bell falloff
            target = norm * norm * (3 - 2 * norm);
          }
        }

        const prev = currentWeightsRef.current[idx] ?? 0;
        const next = prev + (target - prev) * 0.16;
        currentWeightsRef.current[idx] = Math.abs(next) < 0.002 ? 0 : next;

        if (Math.abs(next - prev) > 0.001 || next > 0.002) {
          anyMoving = true;
        }

        const lift = -next * 7.5 * strength;
        const scale = 1 + next * 0.11 * strength;
        const tilt = next * -3.5 * strength;

        el.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(3)}) skewX(${tilt.toFixed(2)}deg)`;
        if (next > 0.08) {
          el.style.color = `color-mix(in srgb, currentColor ${Math.round((1 - next * 0.85) * 100)}%, #dec89f)`;
          el.style.textShadow = `0 6px 22px rgba(185, 138, 61, ${(next * 0.45).toFixed(2)})`;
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
      const pad = radius * 0.75;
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
  }, [radius, strength, enableSound]);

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
