import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Moon,
  Terminal as TerminalIcon,
  Copy,
  Check,
  ExternalLink,
  X,
  Cpu,
  GraduationCap,
  MapPin,
  Sparkles,
  ArrowDown,
  ArrowUpRight,
  RotateCcw,
  Navigation,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import { DRIVE_ZONES, DriveControlState, RobotGait } from './components/DriveWorldComponents';
import { TerminalDrawer } from './components/TerminalDrawer';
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
  { id: 'drive', label: '05 Cyber Drive' },
  { id: 'contact', label: '06 Observatory' },
];

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('ep_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [istTime, setIstTime] = useState('--:--');
  const [utcTime, setUtcTime] = useState('--:--');
  const [activeNav, setActiveNav] = useState('home');
  const [scrolledHeader, setScrolledHeader] = useState(false);
  const [transitionVeil, setTransitionVeil] = useState(false);

  // Act 2: Cyber Land interactive camera fly-to (my-3d-resume)
  const [cyberFocusKey, setCyberFocusKey] = useState<CyberFocusKey>(null);
  const [hotspotToast, setHotspotToast] = useState<string | null>(null);

  // Act 3: Solar System domain selection (CodeItAlone)
  const [focusedDomainIdx, setFocusedDomainIdx] = useState(0);

  // Act 4: Labs & GLSL Particle Sphere
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeLab, setActiveLab] = useState<LabProject | null>(null);

  // Act 5: Bruno Simon Drivable Car World
  const driveControlsRef = useRef<DriveControlState>({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    hop: false,
  });
  const [activeDriveZone, setActiveDriveZone] = useState<string>(DRIVE_ZONES[0].id);
  const [autopilotTarget, setAutopilotTarget] = useState<{ x: number; z: number } | null>(null);
  const [arrowsDriveEnabled, setArrowsDriveEnabled] = useState(false);
  const [driveFreeRoam, setDriveFreeRoam] = useState(false);
  const [hoveredTool, setHoveredTool] = useState<{ name: string; role: string } | null>(null);
  const [activeDump, setActiveDump] = useState<CoreDumpEntry | null>(null);
  const [splineLabOpen, setSplineLabOpen] = useState(false);
  const [resetPropsSignal, setResetPropsSignal] = useState(0);
  const realmHudRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Act 6: Infinite-Loop Walking Robo Spidey
  const [robotGait, setRobotGait] = useState<RobotGait>('Walk');
  const cycleRobotGait = () => {
    soundEngine.playClick();
    setRobotGait((prev) =>
      prev === 'Walk' ? 'Run' : prev === 'Run' ? 'Jump' : prev === 'Jump' ? 'Idle' : 'Walk'
    );
  };

  // Audio, Terminal & Contact
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [jazzOn, setJazzOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const jazzWantedRef = useRef(true);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('ep_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Lo-Fi Jazz ON by default with seamless first-gesture unlock
  useEffect(() => {
    soundEngine.startJazz();
    const unlock = () => {
      if (jazzWantedRef.current) {
        soundEngine.resumeIfUnlocked();
        if (!soundEngine.isJazzEnabled()) {
          soundEngine.startJazz();
        }
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('wheel', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('wheel', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('wheel', unlock);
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

    const updateScrollAndRealms = () => {
      rafId = 0;
      const y = window.scrollY;
      const vh = window.innerHeight || 900;

      setScrolledHeader(y > 40);

      const tops = ids.map((id) => {
        const el = document.getElementById(id);
        return el ? el.offsetTop : 0;
      });

      let p = 0;
      if (y <= tops[0]) {
        p = 0;
      } else if (y >= tops[tops.length - 1]) {
        p = tops.length - 1;
      } else {
        for (let i = 0; i < tops.length - 1; i++) {
          if (y >= tops[i] && y <= tops[i + 1]) {
            p = i + (y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]);
            break;
          }
        }
      }

      realmHudRefs.current.forEach((hudEl, idx) => {
        if (!hudEl) return;
        const dist = Math.abs(p - idx);
        const norm = Math.max(0, dist - 0.12);
        const blurPx = Math.min(14, norm * 22);
        const opacity = Math.max(0.05, 1 - norm * 1.48);
        const scale = 1 - Math.min(0.075, norm * 0.11);
        const shiftY = (idx - p) * 28;
        hudEl.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
        hudEl.style.opacity = opacity.toFixed(3);
        hudEl.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      });

      const probe = y + vh * 0.35;
      let current = 'home';
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= probe) {
          current = ids[i];
          break;
        }
      }

      if (current !== lastChapter) {
        if (lastChapter === 'cyber-land') setCyberFocusKey(null);
        lastChapter = current;
        setActiveNav(current);
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollAndRealms);
    };

    updateScrollAndRealms();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // WASD (+ optional Arrow keys) controls for Cyber Drive car
  useEffect(() => {
    const handleKey = (e: KeyboardEvent, down: boolean) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.key.toLowerCase();
      if (k === 'w') driveControlsRef.current.up = down;
      else if (k === 's') driveControlsRef.current.down = down;
      else if (k === 'a') driveControlsRef.current.left = down;
      else if (k === 'd') driveControlsRef.current.right = down;
      else if (e.key === 'Shift') driveControlsRef.current.boost = down;
      else if (e.code === 'Space' && activeNav === 'drive') {
        e.preventDefault();
        driveControlsRef.current.hop = down;
      } else if (arrowsDriveEnabled) {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          driveControlsRef.current.up = down;
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          driveControlsRef.current.down = down;
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          driveControlsRef.current.left = down;
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          driveControlsRef.current.right = down;
        }
      }

      if (down && (k === 'w' || k === 'a' || k === 's' || k === 'd')) {
        setAutopilotTarget(null);
      }
    };

    const onDown = (e: KeyboardEvent) => handleKey(e, true);
    const onUp = (e: KeyboardEvent) => handleKey(e, false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [arrowsDriveEnabled, activeNav]);

  const handleToggleTheme = (next?: 'light' | 'dark') => {
    soundEngine.playClick();
    setTheme((prev) => next ?? (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleJazz = () => {
    const next = soundEngine.toggleJazz();
    jazzWantedRef.current = next;
    setJazzOn(next);
  };

  const handleToggleSfx = () => {
    const next = !sfxOn;
    soundEngine.setSfxEnabled(next);
    setSfxOn(next);
    if (next) soundEngine.playClick();
  };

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

  const handleSelectCyberFocus = (key: CyberFocusKey, label?: string) => {
    setCyberFocusKey(key);
    if (label) {
      setHotspotToast(label);
      window.setTimeout(() => setHotspotToast(null), 2600);
    }
  };

  const scrollToChapter = (id: string) => {
    soundEngine.playClick();
    setTransitionVeil(true);
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => setTransitionVeil(false), 450);
    }, 110);
  };

  const driveToZone = (zoneId: string) => {
    const found = DRIVE_ZONES.find((z) => z.id === zoneId);
    if (!found) return;
    soundEngine.playClick();
    setActiveDriveZone(zoneId);
    setAutopilotTarget({ x: found.x, z: found.z });
  };

  const filteredLabs =
    selectedCategory === 'All'
      ? LAB_PROJECTS
      : LAB_PROJECTS.filter((p) => p.category === selectedCategory);

  const activeSkillGroup = SKILL_GROUPS.find((g) => g.category === activeDriveZone);

  return (
    <div className="editorial-shell">
      <CustomCursor />

      <div className="ambient-gold-glow" aria-hidden="true" />

      {/* 6-World 3D Stage */}
      <StageErrorBoundary>
        <Unified3DStage
          theme={theme}
          cyberFocusKey={cyberFocusKey}
          onSelectCyberFocus={handleSelectCyberFocus}
          focusedDomainIdx={focusedDomainIdx}
          onSelectDomain={setFocusedDomainIdx}
          onOpenLab={setActiveLab}
          driveControlsRef={driveControlsRef}
          autopilotTarget={autopilotTarget}
          activeDriveZone={activeDriveZone}
          onDriveZoneEnter={setActiveDriveZone}
          onAutopilotArrive={() => setAutopilotTarget(null)}
          onOpenSplineLab={() => setSplineLabOpen(true)}
          resetPropsSignal={resetPropsSignal}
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

          <div className="pill-header-right">
            <span className="pill-clock" title="Coimbatore IST to UTC">
              CBE {istTime} · UTC {utcTime}
            </span>
            <button
              type="button"
              className="theme-pill-btn hoverable"
              onClick={() => handleToggleTheme()}
              onMouseEnter={() => soundEngine.playHover()}
              aria-label="Toggle Paper and Obsidian Theme"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'PAPER' : 'OBSIDIAN'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Right-Edge Vertical Chapter Progress Rail */}
      <aside className="chapter-rail" aria-label="Chapter Progress">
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
              <div className="hero-status-bar">
                <span className="status-beacon" aria-hidden="true" />
                <span className="editorial-kicker">
                  REALM 01 // THE SANCTUARY · OPEN TO INTERNSHIPS &amp; SOC ROLES
                </span>
              </div>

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
                3D Solar System, GLSL resonance labs, a drivable expanse, and an endless horizon.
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
                <button
                  type="button"
                  className="editorial-btn-ghost hoverable"
                  onClick={() => {
                    soundEngine.playClick();
                    handleToggleJazz();
                  }}
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  <span>{jazzOn ? 'Jazz: Playing' : 'Play Lo-Fi Jazz'}</span>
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

        {/* ACT II: 02 CYBER LAND (KEPT SAFE + INTERACTIVE ROOM CAMERA FLY-TO) */}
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
            <span className="editorial-kicker">REALM 02 // FLOATING SOC CITADEL</span>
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
              . Click any 3D pin on the island (or below) to fly the camera right up to it.
            </p>

            {/* Camera Fly-To Station Controls */}
            <div className="editorial-filter-row">
              {(
                [
                  ['desk', '💻 Kali Desk'],
                  ['radar', '🖥️ SIEM Radar'],
                  ['server', '🗄️ Lab Server'],
                  ['dish', '📡 Recon Dish'],
                  ['bot', '🤖 R4X Bot'],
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
                onClick={() => {
                  const next = !terminalOpen;
                  soundEngine.playDrawerToggle(next);
                  setTerminalOpen(next);
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <TerminalIcon size={15} />
                <span>Open Interactive Shell</span>
              </button>
              <button
                type="button"
                className="editorial-btn-ghost hoverable"
                onClick={() => scrollToChapter('galaxy')}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>Next: Solar System</span>
                <ArrowDown size={14} />
              </button>
            </div>
            </motion.div>
          </div>
        </section>

        {/* ACT III: 03 SOLAR SYSTEM & GALAXY */}
        <section id="galaxy" className="chapter">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[2] = el;
            }}
          >
            <motion.div
              className="chapter-panel realm-hud"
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
                Each planet in orbit represents a core pillar of my security craft. Select a domain
                to illuminate its trajectory.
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
              <span className="editorial-kicker">REALM 04 // RESONANCE SPHERE · CASE STUDIES</span>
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

        {/* ACT V: 05 BRUNO SIMON DRIVABLE 3D WORLD (POLY PIZZA CAR + ARSENAL + CORE DUMP) */}
        <section id="drive" className="chapter">
          <div
            className="realm-portal-wrap"
            ref={(el) => {
              realmHudRefs.current[4] = el;
            }}
          >
            <motion.div
              className={`chapter-panel realm-hud drive-hud-compact ${driveFreeRoam ? 'is-freeroam' : ''}`}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.78, ease: GRAND_EASE }}
            >
              <div className="drive-hud-head">
                <span className="editorial-kicker">REALM 05 // OPEN SANDBOX · 36×32M</span>
                <button
                  type="button"
                  className={`editorial-chip hoverable ${driveFreeRoam ? 'is-selected' : ''}`}
                  onClick={() => {
                    soundEngine.playClick();
                    setDriveFreeRoam((v) => !v);
                  }}
                >
                  {driveFreeRoam ? 'Show Controls' : 'Free Roam'}
                </button>
              </div>
              {!driveFreeRoam && (
                <>
                  <h2 className="editorial-h2">
                    <FluidKineticText text="Drive the" as="span" radius={110} strength={0.95} />{' '}
                    <FluidKineticText
                      text="Cyber World"
                      as="span"
                      className="gold-italic"
                      radius={110}
                      strength={0.95}
                    />
                  </h2>
                  <p className="editorial-body">
                    Cruise anywhere with <strong>W / A / S / D</strong>, <strong>Shift</strong>{' '}
                    turbo boost &amp; <strong>Space</strong> hop — hit stunt ramps, dribble the
                    cyber sphere, bowl a strike, or drive onto a beacon zone.
                  </p>
                </>
              )}

            {/* Drive Controls + Autopilot Zone Selector */}
            {!driveFreeRoam && (
              <>
            <div className="drive-hud-row">
              <div className="drive-dpad" role="group" aria-label="3D Car Drive Controls">
                <button
                  type="button"
                  className="dpad-btn dpad-up hoverable"
                  onPointerDown={() => {
                    setAutopilotTarget(null);
                    driveControlsRef.current.up = true;
                  }}
                  onPointerUp={() => (driveControlsRef.current.up = false)}
                  onPointerLeave={() => (driveControlsRef.current.up = false)}
                  aria-label="Drive Forward"
                >
                  <ChevronUp size={15} />
                </button>
                <div className="dpad-mid">
                  <button
                    type="button"
                    className="dpad-btn hoverable"
                    onPointerDown={() => {
                      setAutopilotTarget(null);
                      driveControlsRef.current.left = true;
                    }}
                    onPointerUp={() => (driveControlsRef.current.left = false)}
                    onPointerLeave={() => (driveControlsRef.current.left = false)}
                    aria-label="Steer Left"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="dpad-btn hoverable"
                    onPointerDown={() => {
                      setAutopilotTarget(null);
                      driveControlsRef.current.down = true;
                    }}
                    onPointerUp={() => (driveControlsRef.current.down = false)}
                    onPointerLeave={() => (driveControlsRef.current.down = false)}
                    aria-label="Reverse"
                  >
                    <ChevronDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="dpad-btn hoverable"
                    onPointerDown={() => {
                      setAutopilotTarget(null);
                      driveControlsRef.current.right = true;
                    }}
                    onPointerUp={() => (driveControlsRef.current.right = false)}
                    onPointerLeave={() => (driveControlsRef.current.right = false)}
                    aria-label="Steer Right"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>

              <div className="drive-zone-pills">
                {DRIVE_ZONES.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    className={`editorial-chip hoverable ${activeDriveZone === z.id ? 'is-selected' : ''}`}
                    onClick={() => driveToZone(z.id)}
                  >
                    <Navigation size={11} /> {z.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`editorial-chip hoverable ${arrowsDriveEnabled ? 'is-selected' : ''}`}
                  onClick={() => setArrowsDriveEnabled((v) => !v)}
                >
                  {arrowsDriveEnabled ? 'Arrows: Driving' : 'Enable Arrow Keys'}
                </button>
                <button
                  type="button"
                  className="editorial-chip hoverable"
                  onClick={() => {
                    soundEngine.playClick();
                    setResetPropsSignal((s) => s + 1);
                  }}
                >
                  <RotateCcw size={11} /> Reset Playground
                </button>
              </div>
            </div>

            {/* Active Zone Output (Arsenal Group OR Core Dump Playbooks) */}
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

            <div className="arsenal-spline-bar">
              <button
                type="button"
                className="editorial-btn-ghost hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setSplineLabOpen(true);
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <Sparkles size={14} />
                <span>Interactive 3D Glass Lab (Spline)</span>
              </button>
            </div>
              </>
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
                ({PROFILE.location.tzLabel}). Robo Spidey traverses this endless terrain in a locked
                stride loop — click it or switch its gait below, or reach out directly.
              </p>

              <div className="editorial-filter-row">
                {(['Walk', 'Run', 'Jump', 'Idle'] as const).map((gait) => (
                  <button
                    key={gait}
                    type="button"
                    className={`editorial-chip hoverable ${robotGait === gait ? 'is-selected' : ''}`}
                    onClick={() => {
                      soundEngine.playClick();
                      setRobotGait(gait);
                    }}
                    onMouseEnter={() => soundEngine.playHover()}
                  >
                    Spidey: {gait}
                  </button>
                ))}
              </div>

              <div className="hero-actions-row">
                <button
                  type="button"
                  className="editorial-btn-primary hoverable"
                  onClick={handleCopyEmail}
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
                  onClick={() => soundEngine.playClick()}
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
                  onClick={() => soundEngine.playClick()}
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

      {/* Interactive Spline 3D Glass Lab Modal (CC BY 4.0 Attribution) */}
      <AnimatePresence>
        {splineLabOpen && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSplineLabOpen(false)}
          >
            <motion.div
              className="modal-panel spline-lab-panel glass-card"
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
                  setSplineLabOpen(false);
                }}
                aria-label="Close 3D Glass Lab"
              >
                <X size={18} />
              </button>
              <span className="editorial-kicker">SPLINE INTERACTIVE SANDBOX · CC BY 4.0</span>
              <h3 className="modal-serif-title">Distorting Typography — Glass Refraction</h3>
              <p className="modal-summary">
                Move your cursor across the glass spheres to inspect real-time refraction. Scene by{' '}
                <a
                  href="https://community.spline.design/file/9f5b8706-bf32-440d-b35e-e6b7db9090e0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spline-credit-link"
                >
                  @sanny.verkissen
                </a>{' '}
                (Made with Spline · CC BY 4.0).
              </p>
              <div className="spline-iframe-wrap">
                <iframe
                  title="Distorting Typography — Spline 3D Scene"
                  src="https://my.spline.design/distortingtypography-8bpAqehO7aG73QI9bQvH37po/"
                  loading="lazy"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalDrawer
        theme={theme}
        onToggleTheme={handleToggleTheme}
        jazzOn={jazzOn}
        onToggleJazz={handleToggleJazz}
        sfxOn={sfxOn}
        onToggleSfx={handleToggleSfx}
        isOpen={terminalOpen}
        setIsOpen={setTerminalOpen}
      />
    </div>
  );
}

export default App;
