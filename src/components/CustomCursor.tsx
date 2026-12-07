import React, { useEffect, useRef, useState } from 'react';

const TRAIL_COUNT = 5;

/**
 * Fluid physics-damped cursor with trailing amber droplets and text-lens expansion.
 */
export const CustomCursor: React.FC = () => {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const trailRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [hovered, setHovered] = useState(false);
  const [textHovered, setTextHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (coarse || reduced) {
      setIsTouch(true);
      return;
    }

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const ringPos = { x: target.x, y: target.y };
    const trail = Array.from({ length: TRAIL_COUNT }, () => ({ x: target.x, y: target.y }));
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
      setVisible(true);
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      }
    };

    const onLeave = () => setVisible(false);

    const onOver = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (el.closest('.fluid-kinetic-text, .zoop-link')) {
        setTextHovered(true);
        setHovered(true);
      } else if (el.closest('.hoverable, a, button, input')) {
        setHovered(true);
        setTextHovered(false);
      }
    };

    const onOut = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (el.closest('.fluid-kinetic-text, .zoop-link, .hoverable, a, button, input')) {
        setHovered(false);
        setTextHovered(false);
      }
    };

    const tick = () => {
      ringPos.x += (target.x - ringPos.x) * 0.14;
      ringPos.y += (target.y - ringPos.y) * 0.14;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
      }

      let leadX = target.x;
      let leadY = target.y;
      for (let i = 0; i < TRAIL_COUNT; i++) {
        const node = trail[i];
        const ease = 0.24 - i * 0.03;
        node.x += (leadX - node.x) * ease;
        node.y += (leadY - node.y) * ease;
        const el = trailRefs.current[i];
        if (el) {
          const speed = Math.hypot(leadX - node.x, leadY - node.y);
          const scale = Math.max(0.32, 1 - i * 0.15) * Math.min(1.45, 0.85 + speed * 0.015);
          el.style.transform = `translate3d(${node.x}px, ${node.y}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
        }
        leadX = node.x;
        leadY = node.y;
      }

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
    };
  }, []);

  if (isTouch) return null;

  return (
    <div className={`custom-cursor-layer ${visible ? 'is-visible' : ''}`} aria-hidden="true">
      {Array.from({ length: TRAIL_COUNT }).map((_, i) => (
        <div
          key={i}
          ref={(el) => {
            trailRefs.current[i] = el;
          }}
          className="cursor-fluid-drop"
          style={{ opacity: Math.max(0.12, 0.42 - i * 0.07) }}
        />
      ))}
      <div
        ref={ringRef}
        className={`cursor-ring ${hovered ? 'is-hovered' : ''} ${textHovered ? 'is-text-lens' : ''}`}
      />
      <div
        ref={dotRef}
        className={`cursor-dot ${hovered ? 'is-hovered' : ''} ${textHovered ? 'is-text-lens' : ''}`}
      />
    </div>
  );
};
