import React, { useEffect, useRef, useState } from 'react';

// Smooth lerped custom cursor inspired by pierre.io's Cursor component.
export const CustomCursor: React.FC = () => {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (coarse) {
      setIsTouch(true);
      return;
    }

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const current = { x: target.x, y: target.y };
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
      if (el?.closest('.hoverable, a, button, input')) {
        setHovered(true);
      }
    };

    const onOut = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('.hoverable, a, button, input')) {
        setHovered(false);
      }
    };

    const tick = () => {
      current.x += (target.x - current.x) * 0.14;
      current.y += (target.y - current.y) * 0.14;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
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
      <div ref={ringRef} className={`cursor-ring ${hovered ? 'is-hovered' : ''}`} />
      <div ref={dotRef} className={`cursor-dot ${hovered ? 'is-hovered' : ''}`} />
    </div>
  );
};
