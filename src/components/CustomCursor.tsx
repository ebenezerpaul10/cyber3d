import React, { useEffect, useRef, useState } from 'react';

/**
 * Architectural precision reticle cursor:
 * - Zero-latency micro-diamond focal point
 * - Damped 4-corner hairline lock-on bracket frame that tightens/rotates subtly with velocity
 * - Editorial slender focus mode over kinetic display text and interactive controls
 */
export const CustomCursor: React.FC = () => {
  const frameRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [textHovered, setTextHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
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
    const pos = { x: target.x, y: target.y };
    const prev = { x: target.x, y: target.y };
    let tilt = 0;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
      setVisible(true);
      if (coreRef.current) {
        coreRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      }
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    const onOver = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (el.closest('.fluid-kinetic-text, .zoop-link')) {
        setTextHovered(true);
        setHovered(false);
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
      pos.x += (target.x - pos.x) * 0.18;
      pos.y += (target.y - pos.y) * 0.18;

      const vx = pos.x - prev.x;
      prev.x = pos.x;
      prev.y = pos.y;
      const desiredTilt = Math.max(-8, Math.min(8, vx * 0.45));
      tilt += (desiredTilt - tilt) * 0.16;

      if (frameRef.current) {
        frameRef.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
    };
  }, []);

  if (isTouch) return null;

  return (
    <div className={`custom-cursor-layer ${visible ? 'is-visible' : ''}`} aria-hidden="true">
      <div
        ref={frameRef}
        className={`cursor-reticle ${hovered ? 'is-hovered' : ''} ${textHovered ? 'is-text-focus' : ''} ${pressed ? 'is-pressed' : ''}`}
      >
        <span className="reticle-corner rc-tl" />
        <span className="reticle-corner rc-tr" />
        <span className="reticle-corner rc-bl" />
        <span className="reticle-corner rc-br" />
      </div>
      <div
        ref={coreRef}
        className={`cursor-diamond ${hovered ? 'is-hovered' : ''} ${textHovered ? 'is-text-focus' : ''} ${pressed ? 'is-pressed' : ''}`}
      />
    </div>
  );
};
