import React from 'react';
import { motion } from 'framer-motion';
import { soundEngine } from '../utils/soundEngine';

interface ZoopTextProps {
  children: string;
  href?: string;
  onClick?: (e: React.MouseEvent) => void;
  active?: boolean;
  external?: boolean;
  className?: string;
}

// Rolling character animation inspired by pierre.io's ZoopText component.
export const ZoopText: React.FC<ZoopTextProps> = ({
  children,
  href,
  onClick,
  active = false,
  external = false,
  className = '',
}) => {
  const chars = children.split('').map((ch) => (ch === ' ' ? '\u00A0' : ch));

  const content = (
    <>
      <span className="zoop-layer" aria-hidden="true">
        {chars.map((char, i) => (
          <motion.span
            key={`top-${i}`}
            className="zoop-char"
            variants={{
              initial: { y: 0 },
              hovered: { y: '-105%' },
            }}
            transition={{
              duration: 0.24,
              ease: 'easeInOut',
              delay: 0.02 * i,
            }}
          >
            {char}
          </motion.span>
        ))}
      </span>
      <span className="zoop-layer zoop-layer-accent" aria-hidden="true">
        {chars.map((char, i) => (
          <motion.span
            key={`bot-${i}`}
            className="zoop-char"
            variants={{
              initial: { y: '105%' },
              hovered: { y: 0 },
            }}
            transition={{
              duration: 0.24,
              ease: 'easeInOut',
              delay: 0.02 * i,
            }}
          >
            {char}
          </motion.span>
        ))}
      </span>
      <span className="sr-only">{children}</span>
    </>
  );

  if (href) {
    return (
      <motion.a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        onClick={(e) => {
          soundEngine.playClick();
          onClick?.(e);
        }}
        onMouseEnter={() => soundEngine.playHover()}
        initial="initial"
        whileHover="hovered"
        className={`zoop-link hoverable ${active ? 'is-active' : ''} ${className}`}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        soundEngine.playClick();
        onClick?.(e);
      }}
      onMouseEnter={() => soundEngine.playHover()}
      initial="initial"
      whileHover="hovered"
      className={`zoop-link hoverable ${active ? 'is-active' : ''} ${className}`}
    >
      {content}
    </motion.button>
  );
};
