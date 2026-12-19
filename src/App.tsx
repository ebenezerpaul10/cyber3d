import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy,
  Check,
  ExternalLink,
  X,
  Cpu,
  GraduationCap,
  MapPin,
  Sparkles,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  RotateCcw,
  HelpCircle,
  Magnet,
  Menu,
} from 'lucide-react';
import {
  CORE_DUMP_ENTRIES,
  CoreDumpEntry,
  LAB_PROJECTS,
  LabProject,
  PROFILE,
  SKILL_GROUPS,
} from './data/portfolioData';
import { CustomCursor } from './components/CustomCursor';
import { FluidKineticText } from './components/FluidKineticText';
import { ZoopText } from './components/ZoopText';
import { CyberFocusKey, Unified3DStage } from './components/Unified3DStage';
import { VAULT_NODES, RobotGait } from './components/DriveWorldComponents';
import { soundEngine } from './utils/soundEngine';

const GRAND_EASE = [0.16, 1, 0.3, 1] as const;

class StageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.error('3D Stage fallback engaged:', error);
  }
  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

const NAV_ITEMS = [
  { id: 'home', label: '01 Portrait' },
  { id: 'cyber-land', label: '02 Cyber Land' },
  { id: 'galaxy', label: '03 Solar System' },
  { id: 'labs', label: '04 GLSL Labs' },
  { id: 'vault', label: '05 Defense Vault' },
  { id: 'contact', label: '06 Observatory' },
];

export function App() {
  const [istTime, setIstTime] = useState('--:--');
  const [utcTime, setUtcTime] = useState('--:--');
  const [activeNav, setActiveNav] = useState('home');
  const [scrolledHeader, setScrolledHeader] = useState(false);
  const [transitionVeil, setTransitionVeil] = useState(false);
  const [autoSnap, setAutoSnap] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia?.('(pointer: coarse)').matches;
  });
  const [scrollHelpOpen, setScrollHelpOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const autoSnapRef = useRef(true);
  const programmaticScrollRef = useRef(0);
  const activeNavIdxRef = useRef(0);

  useEffect(() => {
    autoSnapRef.current = autoSnap;
  }, [autoSnap]);

  // Act 2: Cyber Land interactive camera fly-to
  const [cyberFocusKey, setCyberFocusKey] = useState<CyberFocusKey>(null);
  const [hotspotToast, setHotspotToast] = useState<string | null>(null);

  // Act 3: Solar System domain selection
  const [focusedDomainIdx, setFocusedDomainIdx] = useState(0);

  // Act 4: Custom GLSL Ferrofluid Labs
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeLab, setActiveLab] = useState<LabProject | null>(null);

  // Act 5: Zero-Trust Defense Architecture Vault
  const [activeVaultZone, setActiveVaultZone] = useState<string>(VAULT_NODES[0].id);
  const [hoveredTool, setHoveredTool] = useState<{ name: string; role: string } | null>(null);
  const [activeDump, setActiveDump] = useState<CoreDumpEntry | null>(null);
  const realmHudRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Act 6: Infinite-Loop Walking Robo Spidey + Outbound Sprint Transit
  const [robotGait, setRobotGait] = useState<RobotGait>('Walk');
  const [outboundTransit, setOutboundTransit] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const cycleRobotGait = () => {
    soundEngine.playClick();
  };

  const [copiedEmail, setCopiedEmail] = useState(false);

  // Permanent Obsidian Dark Aesthetic
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  }, []);

  // Background ambient music ON by default with seamless first-gesture unlock (no UI toggle)
  useEffect(() => {
    soundEngine.startJazz();
    const unlock = () => {
      soundEngine.resumeIfUnlocked();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };
  }, []);

  // Live Coimbatore IST & UTC clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setIstTime(
        now.toLocaleTimeString('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      );
      setUtcTime(
        now.toLocaleTimeString('en-GB', {
          timeZone: 'UTC',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  // Scroll tracking & synchronized 60fps realm portal blur/dissolve across the 6 worlds
  useEffect(() => {
    const ids = NAV_ITEMS.map((item) => item.id);
    let lastChapter = 'home';
    let rafId = 0;
    let snapTimer = 0;

    const getChapterTops = () =>
      ids.map((id) => {
        const el = document.getElementById(id);
        return el ? el.offsetTop : 0;
      });

    const computeScrollP = (y: number, tops: number[]) => {
      if (y <= tops[0]) return 0;
      if (y >= tops[tops.length - 1]) return tops.length - 1;
      for (let i = 0; i < tops.length - 1; i++) {
        if (y >= tops[i] && y <= tops[i + 1]) {
          return i + (y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]);
        }
      }
      return 0;
    };

    const updateScrollAndRealms = () => {
      rafId = 0;
      const y = window.scrollY;
      const vh = window.innerHeight || 900;

      setScrolledHeader(y > 40);

      const tops = getChapterTops();
      const p = computeScrollP(y, tops);

      realmHudRefs.current.forEach((hudEl, idx) => {
        if (!hudEl) return;
        const dist = Math.abs(p - idx);
        const norm = Math.max(0, dist - 0.08);
        const blurPx = Math.min(10, norm * 24);
        const opacity = Math.max(0, 1 - norm * 2.85);
        const scale = 1 - Math.min(0.06, norm * 0.14);
        const shiftY = (idx - p) * 44;
        hudEl.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
        hudEl.style.opacity = opacity.toFixed(3);
        hudEl.style.visibility = opacity <= 0.01 ? 'hidden' : 'visible';
        hudEl.style.pointerEvents = opacity <= 0.25 ? 'none' : 'auto';
        hudEl.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      });

      const probe = y + vh * 0.42;
      let current = 'home';
      let currentIdx = 0;
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= probe) {
          current = ids[i];
          currentIdx = i;
          break;
        }
      }
      activeNavIdxRef.current = currentIdx;

      if (current !== lastChapter) {
        if (lastChapter === 'cyber-land') setCyberFocusKey(null);
        lastChapter = current;
        setActiveNav(current);
      }
    };

    const scheduleSnap = () => {
      if (snapTimer) window.clearTimeout(snapTimer);
      if (!autoSnapRef.current || Date.now() < programmaticScrollRef.current) return;
      snapTimer = window.setTimeout(() => {
        if (!autoSnapRef.current || Date.now() < programmaticScrollRef.current) return;
        const tops = getChapterTops();
        const p = computeScrollP(window.scrollY, tops);
        const nearestIdx = Math.max(0, Math.min(ids.length - 1, Math.round(p)));
        if (Math.abs(p - nearestIdx) > 0.045) {
          programmaticScrollRef.current = Date.now() + 750;
          document.getElementById(ids[nearestIdx])?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 320);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollAndRealms);
      scheduleSnap();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'Escape') {
        setScrollHelpOpen(false);
        setMobileNavOpen(false);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        e.preventDefault();
        scrollToChapter(ids[idx]);
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        const nextIdx = Math.min(ids.length - 1, activeNavIdxRef.current + 1);
        if (nextIdx !== activeNavIdxRef.current) {
          e.preventDefault();
          scrollToChapter(ids[nextIdx]);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        const prevIdx = Math.max(0, activeNavIdxRef.current - 1);
        if (prevIdx !== activeNavIdxRef.current) {
          e.preventDefault();
          scrollToChapter(ids[prevIdx]);
        }
      }
    };

    updateScrollAndRealms();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (snapTimer) window.clearTimeout(snapTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const transitTimerRef = useRef<number[]>([]);

  const handleCopyEmail = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  const triggerOutboundRun = (
    title: string,
    subtitle: string,
    url?: string,
    onArrive?: () => void
  ) => {
    soundEngine.playClick();
    transitTimerRef.current.forEach((id) => window.clearTimeout(id));
    transitTimerRef.current = [];

    setRobotGait('Run');
    setOutboundTransit({ title, subtitle });

    const navTimer = window.setTimeout(() => {
      if (onArrive) onArrive();
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    }, 1050);

    const clearOverlayTimer = window.setTimeout(() => {
      setOutboundTransit(null);
    }, 1400);

    const resetGaitTimer = window.setTimeout(() => {
      setRobotGait('Walk');
    }, 1750);

    transitTimerRef.current = [navTimer, clearOverlayTimer, resetGaitTimer];
  };

  const handleSelectCyberFocus = (key: CyberFocusKey, label?: string) => {
    setCyberFocusKey(key);
    if (label) {
      setHotspotToast(label);
      window.setTimeout(() => setHotspotToast(null), 2600);
    }
  };

  const scrollToChapter = (id: string) => {
    soundEngine.playClick();
    programmaticScrollRef.current = Date.now() + 900;
    setScrollHelpOpen(false);
    setMobileNavOpen(false);
    setTransitionVeil(true);
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => setTransitionVeil(false), 450);
    }, 90);
  };

  const stepChapter = (delta: -1 | 1) => {
    const idx = NAV_ITEMS.findIndex((item) => item.id === activeNav);
    const cur = idx >= 0 ? idx : 0;
    const next = Math.max(0, Math.min(NAV_ITEMS.length - 1, cur + delta));
    if (next !== cur) {
      scrollToChapter(NAV_ITEMS[next].id);
    }
  };

  const handleSelectVaultZone = (zoneId: string) => {
    soundEngine.playClick();
    setActiveVaultZone(zoneId);
    setHoveredTool(null);
  };

  const filteredLabs =
    selectedCategory === 'All'
      ? LAB_PROJECTS
      : LAB_PROJECTS.filter((p) => p.category === selectedCategory);

  const activeSkillGroup = SKILL_GROUPS.find((g) => g.category === activeVaultZone);

  return (
    <div className="editorial-shell">
      <CustomCursor />

      <div className="ambient-gold-glow" aria-hidden="true" />

      {/* 6-World 3D Stage */}
      <StageErrorBoundary>
        <Unified3DStage
          cyberFocusKey={cyberFocusKey}
          onSelectCyberFocus={handleSelectCyberFocus}
          focusedDomainIdx={focusedDomainIdx}
          onSelectDomain={setFocusedDomainIdx}
          selectedLabCategory={selectedCategory}
          onOpenLab={setActiveLab}
          activeVaultZone={activeVaultZone}
          onSelectVaultZone={handleSelectVaultZone}
          robotGait={robotGait}
          onCycleRobotGait={cycleRobotGait}
        />
      </StageErrorBoundary>

      {/* Editorial Transition Veil */}
      <AnimatePresence>
        {transitionVeil && (
          <motion.div
            className="editorial-transition-veil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: GRAND_EASE }}
            aria-hidden="true"
          >
            <div className="veil-rule" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Pill Header */}
      <header className="pill-header-wrap">
        <div className={`floating-pill-header ${scrolledHeader ? 'is-scrolled' : ''}`}>
          <button
            type="button"
            className="brand-monogram hoverable"
            onClick={() => scrollToChapter('home')}
            onMouseEnter={() => soundEngine.playHover()}
          >
            EPG<span className="gold-dot">.</span>
          </button>

          <nav className="pill-nav-links" aria-label="Chapter Navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <div key={item.id} className="pill-nav-slot">
                  <ZoopText
                    active={isActive}
                    onClick={() => scrollToChapter(item.id)}
                    className="pill-zoop-item"
                  >
                    {item.label}
                  </ZoopText>
                  {isActive && (
                    <motion.span
                      layoutId="activeNavUnderline"
                      className="nav-gold-underline"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    />
                  )}
                </div>
              );
            })}
          </nav>

          {/* Compact Active Realm Indicator + Drawer Toggle for Tablets & Phones */}
          <button
            type="button"
            className="mobile-realm-trigger hoverable"
            onClick={() => {
              soundEngine.playClick();
              setMobileNavOpen((prev) => !prev);
            }}
            aria-expanded={mobileNavOpen}
            aria-label="Toggle Chapter Menu"
          >
            <span className="mobile-realm-label">
              {NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? '01 Portrait'}
            </span>
            {mobileNavOpen ? <X size={15} /> : <Menu size={15} />}
          </button>

          <div className="pill-header-right">
            <span className="pill-clock" title="Coimbatore IST to UTC">
              CBE {istTime} · UTC {utcTime}
            </span>
          </div>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.nav
              className="mobile-nav-drawer"
              aria-label="Mobile & Tablet Chapter Navigation"
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.24, ease: GRAND_EASE }}
            >
              <div className="mobile-nav-grid">
                {NAV_ITEMS.map((item) => {
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`mobile-nav-item hoverable ${isActive ? 'is-active' : ''}`}
                      onClick={() => scrollToChapter(item.id)}
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight size={13} />
                    </button>
                  );
                })}
              </div>
              <div className="mobile-nav-meta">
                <span>CBE {istTime} · UTC {utcTime}</span>
                <span>{PROFILE.osSetup.primary}</span>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Right-Edge Vertical Chapter Progress Rail + Scroll Help */}
      <aside className="chapter-rail" aria-label="Chapter Progress and Scroll Help">
        <button
          type="button"
          className="rail-icon-btn hoverable"
          onClick={() => stepChapter(-1)}
          disabled={activeNav === NAV_ITEMS[0].id}
          title="Previous Realm (↑)"
          aria-label="Previous Realm"
        >
          <ArrowUp size={13} />
        </button>

        {NAV_ITEMS.map((item, idx) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`rail-pip hoverable ${isActive ? 'is-active' : ''}`}
              onClick={() => scrollToChapter(item.id)}
              onMouseEnter={() => soundEngine.playHover()}
              title={item.label}
            >
              <span className="rail-index">{String(idx + 1).padStart(2, '0')}</span>
              <span className="rail-bar" />
            </button>
          );
        })}

        <button
          type="button"
          className="rail-icon-btn hoverable"
          onClick={() => stepChapter(1)}
          disabled={activeNav === NAV_ITEMS[NAV_ITEMS.length - 1].id}
          title="Next Realm (↓)"
          aria-label="Next Realm"
        >
          <ArrowDown size={13} />
        </button>

        <div className="rail-utility-row">
          <button
            type="button"
            className={`rail-icon-btn hoverable ${autoSnap ? 'is-toggled' : ''}`}
            onClick={() => {
              soundEngine.playClick();
              setAutoSnap((prev) => !prev);
            }}
            title={autoSnap ? 'Smart Realm Snap: ON' : 'Smart Realm Snap: OFF'}
            aria-label="Toggle Smart Realm Snap"
          >
            <Magnet size={13} />
          </button>

          <button
            type="button"
            className={`rail-icon-btn rail-help-btn hoverable ${scrollHelpOpen ? 'is-toggled' : ''}`}
            onClick={() => {
              soundEngine.playClick();
              setScrollHelpOpen((prev) => !prev);
            }}
            title="Scroll & Navigation Help (?)"
            aria-label="Toggle Scroll Help"
            aria-expanded={scrollHelpOpen}
          >
            <HelpCircle size={13} />
          </button>
        </div>

        <AnimatePresence>
          {scrollHelpOpen && (
            <motion.div
              className="scroll-help-popover"
              initial={{ opacity: 0, x: 10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 8, scale: 0.96 }}
              transition={{ duration: 0.22, ease: GRAND_EASE }}
            >
              <div className="scroll-help-head">
                <span>NAVIGATION GUIDE</span>
                <button
                  type="button"
                  className="scroll-help-close hoverable"
                  onClick={() => setScrollHelpOpen(false)}
                  aria-label="Close scroll help"
                >
                  <X size={12} />
                </button>
              </div>
              <ul className="scroll-help-list">
                <li>
                  <kbd>Wheel</kbd>
                  <span>Portal glide between realms</span>
                </li>
                <li>
                  <kbd>↑ / ↓</kbd>
                  <span>Step clean Prev / Next realm</span>
                </li>
                <li>
                  <kbd>1 – 6</kbd>
                  <span>Jump directly to any realm</span>
                </li>
              </ul>
              <button
                type="button"
                className={`scroll-snap-status hoverable ${autoSnap ? 'is-on' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  setAutoSnap((prev) => !prev);
                }}
              >
                <Magnet size={12} />
                <span>Smart Realm Snap: {autoSnap ? 'ON' : 'OFF'}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* 3D Scene Hotspot Toast */}
      <AnimatePresence>
        {hotspotToast && (
          <motion.div
            className="hotspot-toast"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
          >
            <Sparkles size={14} />
            <span>Camera Focused — {hotspotToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === 6-WORLD SURREAL EXPEDITION === */}
      <main className="editorial-main">
        {/* ACT I: 01 PORTRAIT (KEPT SAFE) */}
        <section id="home" className="chapter chapter-hero">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[0] = el;
            }}
          >
            <motion.div
              className="hero-editorial-block realm-hud realm-hud-hero"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: GRAND_EASE }}
            >
              <h1 className="display-serif hero-fluid-heading">
                <FluidKineticText text="Ebenezer" as="span" radius={140} strength={1.1} enableSound />
                <br />
                <FluidKineticText
                  text="Paul G."
                  as="span"
                  className="gold-italic"
                  radius={140}
                  strength={1.15}
                  enableSound
                />
              </h1>

              <p className="editorial-lead">
                Cybersecurity student at <strong>{PROFILE.education.institution}</strong> &amp;
                aspiring <strong>Security Analyst</strong>. Drift across a levitating SOC citadel, a
                3D Solar System, GLSL resonance labs, a defense vault, and an endless horizon.
              </p>

              <div className="hero-telemetry-pills">
                <span className="telemetry-chip">SOC &amp; Threat Triage</span>
                <span className="telemetry-chip">Kali Hyprland · Dual-Boot</span>
                <span className="telemetry-chip">Singanallur · IST</span>
              </div>

              <div className="hero-actions-row">
                <button
                  type="button"
                  className="editorial-btn-primary hoverable"
                  onClick={() => scrollToChapter('cyber-land')}
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  <span>Enter Cyber Land</span>
                  <ArrowDown size={15} className="bounce-subtle" />
                </button>
              </div>

              <button
                type="button"
                className="hero-scroll-horizon hoverable"
                onClick={() => scrollToChapter('cyber-land')}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span className="horizon-line" />
                <span className="horizon-label">DESCEND INTO THE WORLDS · 01 / 06</span>
              </button>
            </motion.div>
          </div>
        </section>

        {/* ACT II: 02 CYBER LAND */}
        <section id="cyber-land" className="chapter">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[1] = el;
            }}
          >
            <motion.div
              className="chapter-panel realm-hud"
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.78, ease: GRAND_EASE }}
            >
            <span className="editorial-kicker">REALM 02 // KALI LINUX WORKSTATION</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Command Desk &" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Daily Ops"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>
            <p className="editorial-body">
              Studying Cybersecurity at <strong>{PROFILE.education.institution}</strong> from{' '}
              <strong>
                {PROFILE.location.neighborhood}, {PROFILE.location.city}
              </strong>
              . Click the cmatrix display, PC tower, server rack, or telemetry bus to inspect.
            </p>

            {/* Camera Fly-To Station Controls */}
            <div className="editorial-filter-row">
              {(
                [
                  ['desk', 'Kali Monitor'],
                  ['cpu', 'Workstation PC'],
                  ['server', 'Lab Server'],
                  ['logs', 'Telemetry Bus'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`editorial-chip hoverable ${cyberFocusKey === key ? 'is-selected' : ''}`}
                  onClick={() => handleSelectCyberFocus(cyberFocusKey === key ? null : key, label)}
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  {label}
                </button>
              ))}
              {cyberFocusKey && (
                <button
                  type="button"
                  className="editorial-chip hoverable"
                  onClick={() => {
                    soundEngine.playClick();
                    setCyberFocusKey(null);
                  }}
                >
                  <RotateCcw size={11} /> Reset Orbit
                </button>
              )}
            </div>

            <div className="editorial-spec-grid">
              <div>
                <span className="micro-label">AVAILABILITY</span>
                <p className="spec-val status-ok">Open to Internships &amp; SOC Roles</p>
              </div>
              <div>
                <span className="micro-label">TIMEZONE</span>
                <p className="spec-val">IST (Delhi UTC+5:30)</p>
              </div>
              <div>
                <span className="micro-label">CERTIFICATIONS</span>
                <p className="spec-val">Hands-On Lab Practitioner</p>
              </div>
              <div>
                <span className="micro-label">ENVIRONMENT</span>
                <p className="spec-val">Kali Hyprland · Windows</p>
              </div>
            </div>

            <div className="hero-actions-row">
              <button
                type="button"
                className="editorial-btn-primary hoverable"
                onClick={() => scrollToChapter('galaxy')}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>Explore Solar System</span>
                <ArrowDown size={14} />
              </button>
            </div>
            </motion.div>
          </div>
        </section>

        {/* ACT III: 03 SOLAR SYSTEM & GALAXY */}
        <section id="galaxy" className="chapter">
          <div
            className="realm-portal-wrap galaxy-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[2] = el;
            }}
          >
            <motion.div
              className="chapter-panel realm-hud galaxy-hud"
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.78, ease: GRAND_EASE }}
            >
              <span className="editorial-kicker">REALM 03 // ASTRAL ORBIT · SECURITY DOMAINS</span>
              <h2 className="editorial-h2">
                <FluidKineticText text="Five Orbiting" as="span" radius={110} strength={0.95} />{' '}
                <FluidKineticText
                  text="Domains"
                  as="span"
                  className="gold-italic"
                  radius={110}
                  strength={0.95}
                />
              </h2>
              <p className="editorial-body">
                Core cybersecurity pillars orbiting the astral field. Select any domain or planet to
                highlight its path.
              </p>

              <ol className="editorial-hairline-list">
                {PROFILE.focusAreas.map((area, idx) => (
                  <li
                    key={area.code}
                    className={`hairline-row hoverable ${focusedDomainIdx === idx ? 'is-focused-domain' : ''}`}
                    onMouseEnter={() => {
                      soundEngine.playHover();
                      setFocusedDomainIdx(idx);
                    }}
                    onClick={() => {
                      soundEngine.playClick();
                      setFocusedDomainIdx(idx);
                    }}
                  >
                    <span className="row-index">{area.code}</span>
                    <div>
                      <h3>
                        <FluidKineticText text={area.title} as="span" radius={95} strength={0.75} />
                      </h3>
                      <p>{area.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </motion.div>
          </div>
        </section>

        {/* ACT IV: 04 GLSL PARTICLE SPHERE & 3D FLOATING PROJECT CARDS */}
        <section id="labs" className="chapter">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[3] = el;
            }}
          >
            <motion.div
              className="chapter-panel realm-hud"
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.78, ease: GRAND_EASE }}
            >
              <span className="editorial-kicker">REALM 04 // FERROFLUID REACTOR · CASE STUDIES</span>
              <h2 className="editorial-h2">
                <FluidKineticText text="Interactive" as="span" radius={110} strength={0.95} />{' '}
                <FluidKineticText
                  text="Security Labs"
                  as="span"
                  className="gold-italic"
                  radius={110}
                  strength={0.95}
                />
              </h2>

              <div className="editorial-filter-row">
                {['All', 'SOC / Blue Team', 'Network & DFIR', 'AppSec / Offensive', 'System Hardening'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`editorial-chip hoverable ${selectedCategory === cat ? 'is-selected' : ''}`}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedCategory(cat);
                      }}
                      onMouseEnter={() => soundEngine.playHover()}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              <div className="editorial-labs-list">
                {filteredLabs.map((lab) => (
                  <article
                    key={lab.id}
                    className="editorial-lab-row hoverable"
                    onMouseEnter={() => soundEngine.playHover()}
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveLab(lab);
                    }}
                  >
                    <div className="lab-row-head">
                      <span className="micro-label">{lab.category}</span>
                      <ArrowUpRight size={15} className="row-arrow" />
                    </div>
                    <h3>
                      <FluidKineticText text={lab.title} as="span" radius={95} strength={0.75} />
                    </h3>
                    <p>{lab.summary}</p>
                  </article>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* ACT V: 05 ZERO-TRUST DEFENSE ARCHITECTURE VAULT */}
        <section id="vault" className="chapter">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[4] = el;
            }}
          >
            <motion.div
              className="chapter-panel realm-hud drive-hud-compact"
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.78, ease: GRAND_EASE }}
            >
              <span className="editorial-kicker">REALM 05 // ZERO-TRUST ARCHITECTURE VAULT</span>
              <h2 className="editorial-h2">
                <FluidKineticText text="Defense" as="span" radius={110} strength={0.95} />{' '}
                <FluidKineticText
                  text="Architecture"
                  as="span"
                  className="gold-italic"
                  radius={110}
                  strength={0.95}
                />
              </h2>
              <p className="editorial-body">
                Select any architectural monolith in the 3D constellation below to inspect telemetry
                pipelines, security tooling, and field playbooks.
              </p>

              <div className="editorial-filter-row">
                {VAULT_NODES.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    className={`editorial-chip hoverable ${activeVaultZone === node.id ? 'is-selected' : ''}`}
                    onClick={() => handleSelectVaultZone(node.id)}
                    onMouseEnter={() => soundEngine.playHover()}
                  >
                    {node.code} · {node.label}
                  </button>
                ))}
              </div>

              {activeSkillGroup ? (
                <div className="drive-zone-card">
                  <span className="micro-label">{activeSkillGroup.category}</span>
                  <p className="editorial-body arsenal-hover-caption">
                    {hoveredTool
                      ? `${hoveredTool.name} — ${hoveredTool.role}`
                      : activeSkillGroup.subtitle}
                  </p>
                  <div className="arsenal-tags-wrap">
                    {activeSkillGroup.items.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        className="tool-pill hoverable"
                        onMouseEnter={() => {
                          soundEngine.playHover();
                          setHoveredTool(item);
                        }}
                        onMouseLeave={() => setHoveredTool(null)}
                        onClick={() => {
                          soundEngine.playClick();
                          setHoveredTool(item);
                        }}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="drive-zone-card">
                  <span className="micro-label">CORE DUMP // FIELD NOTES</span>
                  <div className="editorial-labs-list">
                    {CORE_DUMP_ENTRIES.map((entry) => (
                      <article
                        key={entry.id}
                        className="editorial-lab-row hoverable"
                        onMouseEnter={() => soundEngine.playHover()}
                        onClick={() => {
                          soundEngine.playClick();
                          setActiveDump(entry);
                        }}
                      >
                        <div className="lab-row-head">
                          <span className="micro-label">{entry.code}</span>
                          <span className="micro-label">{entry.readTime}</span>
                        </div>
                        <h3>
                          <FluidKineticText text={entry.title} as="span" radius={95} strength={0.75} />
                        </h3>
                      </article>
                    ))}
                  </div>
                </div>
              )}

            </motion.div>
          </div>
        </section>

        {/* ACT VI: 06 INFINITE HORIZON & WALKING ROBO SPIDEY */}
        <section id="contact" className="chapter chapter-contact">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[5] = el;
            }}
          >
            <motion.div
              className="chapter-panel realm-hud"
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.78, ease: GRAND_EASE }}
            >
              <span className="editorial-kicker">REALM 06 // THE INFINITE HORIZON</span>
              <h2 className="editorial-h2">
                <FluidKineticText text="Available for" as="span" radius={110} strength={0.95} />{' '}
                <FluidKineticText
                  text="Security Internships"
                  as="span"
                  className="gold-italic"
                  radius={110}
                  strength={0.95}
                />
              </h2>
              <p className="editorial-body">
                Based in{' '}
                <strong>
                  {PROFILE.location.neighborhood}, {PROFILE.location.city}
                </strong>{' '}
                ({PROFILE.location.tzLabel}). Robo Spidey paces this endless fluid corridor — select
                Email, GitHub, or LinkedIn below and watch it sprint directly to your destination.
              </p>

              <div className="hero-actions-row">
                <button
                  type="button"
                  className="editorial-btn-primary hoverable"
                  onClick={() =>
                    triggerOutboundRun(PROFILE.email, 'DIRECT MAIL DISPATCH', undefined, handleCopyEmail)
                  }
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  {copiedEmail ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedEmail ? 'Email Copied' : PROFILE.email}</span>
                </button>

                <a
                  href={PROFILE.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-btn-ghost hoverable"
                  onClick={(e) => {
                    e.preventDefault();
                    triggerOutboundRun('GitHub Profile', 'REPOSITORY UPLINK', PROFILE.github);
                  }}
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  <span>GitHub</span>
                  <ExternalLink size={14} />
                </a>

                <a
                  href={PROFILE.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-btn-ghost hoverable"
                  onClick={(e) => {
                    e.preventDefault();
                    triggerOutboundRun('LinkedIn Network', 'IDENTITY HANDSHAKE', PROFILE.linkedin);
                  }}
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  <span>LinkedIn</span>
                  <ExternalLink size={14} />
                </a>
              </div>

              <div className="contact-meta-foot">
                <span>
                  <MapPin size={13} /> {PROFILE.location.neighborhood}, {PROFILE.location.city}
                </span>
                <span>
                  <GraduationCap size={13} /> {PROFILE.education.institution}
                </span>
                <span>
                  <Cpu size={13} /> {PROFILE.osSetup.primary}
                </span>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Lab Case Study Modal */}
      <AnimatePresence>
        {activeLab && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveLab(null)}
          >
            <motion.div
              className="modal-panel glass-card"
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              transition={{ duration: 0.4, ease: GRAND_EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveLab(null);
                }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
              <span className="editorial-kicker">
                {activeLab.category} · {activeLab.year}
              </span>
              <h3 className="modal-serif-title">{activeLab.title}</h3>
              <p className="modal-summary">{activeLab.summary}</p>
              <h4>Key Takeaways</h4>
              <ul className="modal-list">
                {activeLab.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
              <div className="arsenal-tags-wrap">
                {activeLab.stack.map((tech) => (
                  <span key={tech} className="tool-pill">
                    {tech}
                  </span>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Core Dump Reader Modal */}
      <AnimatePresence>
        {activeDump && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveDump(null)}
          >
            <motion.div
              className="modal-panel glass-card"
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              transition={{ duration: 0.4, ease: GRAND_EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveDump(null);
                }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
              <span className="editorial-kicker">
                {activeDump.code} · {activeDump.readTime}
              </span>
              <h3 className="modal-serif-title">{activeDump.title}</h3>
              <div className="modal-prose">
                {activeDump.content.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              <h4>Analyst Commands</h4>
              <div className="modal-code-box">
                {activeDump.commands.map((c, i) => (
                  <code key={i}>$ {c}</code>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Observatory Full-Viewport Robo Spidey Sprint Loading Overlay */}
      <AnimatePresence>
        {outboundTransit && (
          <motion.div
            className="observatory-transit-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32, ease: GRAND_EASE }}
          >
            <div className="transit-readout">
              <span className="transit-kicker">ROBO SPIDEY // {outboundTransit.subtitle}</span>
              <h3 className="transit-title">{outboundTransit.title}</h3>
              <div className="transit-track">
                <motion.div
                  className="transit-fill"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="footer-dock-wrap">
        <footer className="site-footer">
          <div className="footer-socials">
            <ZoopText href={PROFILE.github} external>
              GitHub
            </ZoopText>
            <ZoopText href={PROFILE.linkedin} external>
              LinkedIn
            </ZoopText>
            <ZoopText href={`mailto:${PROFILE.email}`}>Email</ZoopText>
            <span className="footer-sep">·</span>
            <span className="footer-meta-text">
              {PROFILE.location.neighborhood}, {PROFILE.location.city}
            </span>
          </div>

          <div className="footer-controls">
            <div className="footer-step-controls" aria-label="Realm Stepper">
              <button
                type="button"
                className="rail-icon-btn hoverable"
                onClick={() => stepChapter(-1)}
                disabled={activeNav === NAV_ITEMS[0].id}
                aria-label="Previous Realm"
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="rail-icon-btn hoverable"
                onClick={() => stepChapter(1)}
                disabled={activeNav === NAV_ITEMS[NAV_ITEMS.length - 1].id}
                aria-label="Next Realm"
              >
                <ArrowDown size={13} />
              </button>
            </div>
            <span className="footer-meta-text">CYBERSECURITY PORTFOLIO · ARCHIVE 2026</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
